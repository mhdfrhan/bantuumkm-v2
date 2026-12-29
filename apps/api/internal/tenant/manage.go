package tenant

import (
	"context"
	"encoding/json"
	"slices"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/attendance"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/purchasing"
	"bantuumkm/api/internal/workspace"
)

// change membuka satu usaha untuk diubah pemiliknya, satu perubahan dalam satu waktu.
func (s Service) change(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, evenIfEnded bool, fn func(context.Context, *workspace.Space, workspace.Business) error) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		if !evenIfEnded {
			if err := w.NotEnded(); err != nil {
				return err
			}
		}
		return fn(ctx, w, b)
	})
}

type BusinessInput struct {
	Name, ReceiptAddress, ReceiptPhone, ReceiptFooter string
	// Design kosong berarti tidak diganti.
	Design *string
	// Identity kosong berarti hiasan notanya tidak disentuh.
	Identity        *contract.ReceiptIdentity
	ExpectedVersion int32
}

var receiptDesigns = []string{"tint", "bold", "neat", "framed"}

func (s Service) EditBusiness(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in BusinessInput) error {
	return s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		fields := map[string]string{}
		row := dbgen.UpdateBusinessParams{TenantID: tenant, ID: business, ExpectedVersion: in.ExpectedVersion, ReceiptDesign: in.Design}
		for _, f := range []struct {
			to           *string
			key, from, e string
			limit        int
		}{
			{&row.Name, "name", in.Name, "Nama usahanya belum diisi.", 80}, {&row.ReceiptAddress, "receipt_address", in.ReceiptAddress, "", 120},
			{&row.ReceiptPhone, "receipt_phone", in.ReceiptPhone, "", 30}, {&row.ReceiptFooter, "receipt_footer", in.ReceiptFooter, "", 80},
		} {
			var m string
			if *f.to, m = workspace.Text(f.from, f.limit, f.e, "Paling panjang "+itoa(int32(f.limit))+" huruf."); m != "" {
				fields[f.key] = m
			}
		}
		if in.Design != nil && *in.Design != workspace.StandardReceipt {
			if !slices.Contains(receiptDesigns, *in.Design) {
				fields["receipt_design"] = "Gayanya nggak ada."
			} else if !b.Brands(w.Plan) {
				fields["receipt_design"] = needsBrand
			}
		}
		if in.Identity != nil {
			if !b.Brands(w.Plan) {
				fields["receipt_identity"] = needsBrand
			}
			var err error
			if row.ReceiptIdentity, err = json.Marshal(tidyIdentity(*in.Identity, fields)); err != nil {
				return err
			}
		}
		if err := problem.Input(fields); err != nil {
			return err
		}
		if err := workspace.Changed(w.UpdateBusiness(ctx, row)); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "business.edit", Object: business, Business: &business, Before: map[string]any{"name": b.Name}, After: map[string]any{"name": row.Name}})
	})
}

// SetModule menyalakan atau mematikan satu fitur. Tetap boleh waktu masa paket habis, sama seperti di layar.
// Fitur yang urusannya belum beres tidak bisa dimatikan. Fase 5 menambah pekerjaan per kategori ke penahan ini.
func (s Service) SetModule(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, module string, on bool) error {
	return s.change(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		if !b.Template.Offered(module) {
			return problem.Rule("NOT_OFFERED", "Fitur ini nggak ada buat jenis usahamu.")
		}
		if !on && slices.Contains(b.FlowModules(), module) {
			return problem.Rule("STILL_USED", "Fitur ini dibutuhin cara usahamu sekarang. Ganti dulu caranya di Pengaturan.")
		}
		if on {
			if p := w.Plan.Locked(module, b.Template); p != nil {
				return plan.NeedsPlan(p)
			}
		}
		if slices.Contains(b.Chosen, module) == on {
			return nil
		}
		if !on && module == "pembelian" {
			if busy, err := purchasing.Busy(ctx, w, b); err != nil {
				return err
			} else if busy {
				return problem.Rule("STILL_USED", "Masih ada belanjaan yang belum datang atau belum lunas. Beresin dulu, ya.")
			}
		}
		if !on && module == catalog.OnlineStore {
			if open, err := w.HasOpenStoreOrder(ctx, dbgen.HasOpenStoreOrderParams{TenantID: tenant, BusinessID: business}); err != nil {
				return err
			} else if open {
				return problem.Rule("STILL_USED", "Masih ada pesanan toko online yang belum beres. Beresin dulu, baru dimatiin.")
			}
		}
		if !on && len(b.Template.Stages(module)) > 0 {
			if n, err := w.CountOpenOrders(ctx, dbgen.CountOpenOrdersParams{TenantID: tenant, BusinessID: business, Module: &module}); err != nil {
				return err
			} else if n > 0 {
				return problem.Rule("STILL_USED", "Masih ada yang jalan atau belum lunas di menu ini. Beresin dulu, baru dimatiin.")
			}
		}
		if err := w.Queries.SetModule(ctx, dbgen.SetModuleParams{TenantID: tenant, BusinessID: business, ModuleKey: module, Enabled: on}); err != nil {
			return err
		}
		if on && module == "absensi" {
			if err := attendance.Start(ctx, w, business); err != nil {
				return err
			}
		}
		return w.Audit(ctx, workspace.Change{Action: "module.set", Object: business, Business: &business, Before: map[string]any{module: !on}, After: map[string]any{module: on}})
	})
}

type TemplateChange struct {
	Added, Removed, Stopped []string
	Blocked                 string
}

func pages(keys []string) (out []string) {
	for _, k := range keys {
		if m, ok := catalog.FindModule(k); ok && m.Page {
			out = append(out, k)
		}
	}
	return out
}

func names(keys, except []string) []string {
	out := []string{}
	for _, k := range keys {
		if m, ok := catalog.FindModule(k); ok && !slices.Contains(except, k) {
			out = append(out, m.Name)
		}
	}
	return out
}

// kept adalah fitur pilihan yang masih cocok di jenis usaha baru, ditambah bawaannya.
func kept(chosen []string, t catalog.Template) []string {
	out := slices.Clone(t.Included)
	for _, m := range chosen {
		if t.Offered(m) && !slices.Contains(out, m) {
			out = append(out, m)
		}
	}
	return out
}

// keptFlows adalah alur yang masih cocok di jenis usaha baru. Kalau tidak ada yang cocok dipakai sarannya, dan yang belum pernah memilih tetap kosong.
func keptFlows(b workspace.Business, t catalog.Template) []string {
	if b.Flows == nil {
		return nil
	}
	fit := slices.DeleteFunc(slices.Clone(b.Flows), func(k string) bool { return !slices.Contains(t.Flows(), k) })
	if len(fit) == 0 {
		fit = t.Flows()[:1]
	}
	return fit
}

// SetFlows mengganti alur seluruh usaha, atau satu cabang kalau outlet diisi. flows kosong berarti cabangnya ikut usahanya lagi.
// Kerjaan yang sudah jalan menyimpan alurnya sendiri, jadi tidak ikut berubah.
func (s Service) SetFlows(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, outlet *uuid.UUID, flows *[]string, version int32) error {
	return s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		var next []string
		if flows != nil {
			var ok bool
			if next, ok = b.Template.PickFlows(*flows); !ok {
				return problem.Field("flows", "Pilih minimal satu cara.")
			}
			for _, k := range next {
				if f, _ := catalog.FindFlow(k); !slices.Contains(b.Flows, k) && !slices.Contains(b.OutletFlows, k) {
					if err := w.Sells(b, outlet, f); err != nil {
						return err
					}
				}
			}
		} else if outlet == nil {
			return problem.Field("flows", "Pilih minimal satu cara.")
		}
		log := workspace.Change{Action: "business.flows", Object: business, Business: &business, Before: map[string]any{"flows": b.Flows}, After: map[string]any{"flows": next}}
		if outlet == nil {
			if err := workspace.Changed(w.SetBusinessFlows(ctx, dbgen.SetBusinessFlowsParams{TenantID: tenant, ID: business, Flows: next, ExpectedVersion: version})); err != nil {
				return err
			}
			if err := keepsRunning(ctx, w, business, next); err != nil {
				return err
			}
			return w.Audit(ctx, log)
		}
		_, o, err := findOutlet(ctx, w, business, *outlet)
		if err != nil {
			return err
		}
		if err := workspace.Changed(w.SetOutletFlows(ctx, dbgen.SetOutletFlowsParams{TenantID: tenant, BusinessID: business, ID: *outlet, Flows: next, ExpectedVersion: version})); err != nil {
			return err
		}
		if err := keepsRunning(ctx, w, business, b.Flows); err != nil {
			return err
		}
		log.Action, log.Object, log.Outlet = "outlet.flows", *outlet, outlet
		log.Before, log.After = map[string]any{"flows": o.Flows}, map[string]any{"name": o.Name, "flows": next}
		return w.Audit(ctx, log)
	})
}

// keepsRunning menolak melepas cara yang masih punya langganan jalan atau barang di luar. Dibaca sesudah gantinya ditulis, jadi yang ditolak ikut batal.
func keepsRunning(ctx context.Context, w *workspace.Space, business uuid.UUID, flows []string) error {
	used, err := w.ListFlowsInUse(ctx, dbgen.ListFlowsInUseParams{TenantID: w.Tenant, BusinessID: business})
	if err != nil || len(used) == 0 {
		return err
	}
	outlets, err := w.ListOutlets(ctx, w.Tenant)
	if err != nil {
		return err
	}
	for _, u := range used {
		have := flows
		for _, o := range outlets {
			if o.ID == u.OutletID && o.Flows != nil {
				have = o.Flows
			}
		}
		if f, _ := catalog.FindFlow(u.Flow); !slices.Contains(have, u.Flow) {
			return problem.RuleField("STILL_USED", f.Name+" masih ada yang jalan. Beresin dulu, baru caranya dilepas.", "flows", "Masih ada yang jalan.")
		}
	}
	return nil
}

// Pindah pola ditahan selama masih ada kerjaan yang belum beres, atau riwayatnya masih memakai urutan kerja yang lama. Stopped berisi fitur tambahan yang sudah dibeli tapi tidak cocok dengan jenis barunya.
func previewTemplate(ctx context.Context, w *workspace.Space, b workspace.Business, t catalog.Template, ok bool) (TemplateChange, error) {
	out := TemplateChange{Added: []string{}, Removed: []string{}, Stopped: []string{}}
	if !ok || t.Key == b.TemplateID {
		out.Blocked = "Pilih jenis usaha yang lain."
		return out, nil
	}
	now, next := pages(b.Active), pages(w.Plan.Active(t, append(kept(b.Chosen, t), catalog.FlowModules(slices.Concat(keptFlows(b, t), b.OpenFlows))...)))
	out.Added, out.Removed = names(next, now), names(now, next)
	addons, err := w.ListAddonVersions(ctx)
	if err != nil {
		return out, err
	}
	for _, a := range addons {
		if w.Plan.Owns(a.Sku, b.ID, nil, b.Template) && !w.Plan.Owns(a.Sku, b.ID, nil, t) {
			out.Stopped = append(out.Stopped, a.Name)
		}
	}
	if used, err := w.ListFlowsInUse(ctx, dbgen.ListFlowsInUseParams{TenantID: w.Tenant, BusinessID: b.ID}); err != nil {
		return out, err
	} else if slices.ContainsFunc(used, func(u dbgen.ListFlowsInUseRow) bool { return !slices.Contains(t.Flows(), u.Flow) }) {
		out.Blocked = "Masih ada langganan yang jalan, atau barang yang dibawa atau dititip. Beresin dulu, ya."
		return out, nil
	}
	if t.Pattern == b.Template.Pattern {
		return out, nil
	}
	n, err := w.CountOpenOrders(ctx, dbgen.CountOpenOrdersParams{TenantID: w.Tenant, BusinessID: b.ID})
	if err != nil {
		return out, err
	}
	if n > 0 {
		out.Blocked = "Masih ada " + itoa(int32(n)) + " kerjaan yang belum beres atau belum lunas. Selesaiin atau batalin dulu, ya."
		return out, nil
	}
	old, err := w.HasOrders(ctx, dbgen.HasOrdersParams{TenantID: w.Tenant, BusinessID: b.ID})
	if old {
		out.Blocked = "Riwayat pesananmu masih pakai cara kerja yang sekarang. Biar aman, pindahnya dibantu tim kami."
	}
	return out, err
}

func (s Service) PreviewTemplate(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, template string) (out TemplateChange, err error) {
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		t, ok, err := released(ctx, w.Queries, template)
		if err != nil {
			return err
		}
		out, err = previewTemplate(ctx, w, b, t, ok)
		return err
	})
	return out, err
}

func (s Service) ChangeTemplate(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, template string, version int32) error {
	return s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		t, ok, err := released(ctx, w.Queries, template)
		if err != nil {
			return err
		}
		p, err := previewTemplate(ctx, w, b, t, ok)
		if err != nil {
			return err
		}
		if p.Blocked != "" {
			return problem.Rule("NOT_ALLOWED", p.Blocked)
		}
		if err := workspace.Changed(w.Queries.ChangeTemplate(ctx, dbgen.ChangeTemplateParams{TenantID: tenant, ID: business, TemplateID: t.Key, Flows: keptFlows(b, t), ExpectedVersion: version})); err != nil {
			return err
		}
		// Pilihan per cabang disusun untuk jenis usaha yang lama, jadi semuanya ikut usahanya lagi.
		if err := w.ClearOutletFlows(ctx, dbgen.ClearOutletFlowsParams{TenantID: tenant, BusinessID: business}); err != nil {
			return err
		}
		next := kept(b.Chosen, t)
		for _, m := range next {
			if err := w.Queries.SetModule(ctx, dbgen.SetModuleParams{TenantID: tenant, BusinessID: business, ModuleKey: m, Enabled: true}); err != nil {
				return err
			}
		}
		for _, m := range b.Chosen {
			if !slices.Contains(next, m) {
				if err := w.Queries.SetModule(ctx, dbgen.SetModuleParams{TenantID: tenant, BusinessID: business, ModuleKey: m, Enabled: false}); err != nil {
					return err
				}
			}
		}
		return w.Audit(ctx, workspace.Change{Action: "business.template", Object: business, Business: &business, Before: map[string]any{"template_id": b.TemplateID, "modules": b.Chosen}, After: map[string]any{"template_id": t.Key, "modules": next}})
	})
}

func outletName(rows []dbgen.ListOutletsRow, business, self uuid.UUID, name string) (string, error) {
	name, m := workspace.Text(name, 60, "Nama cabangnya belum diisi.", "Paling panjang 60 huruf.")
	if m == "" && slices.ContainsFunc(rows, func(r dbgen.ListOutletsRow) bool {
		return r.BusinessID == business && r.ID != self && strings.EqualFold(r.Name, name)
	}) {
		m = "Nama cabang ini udah ada."
	}
	if m != "" {
		return name, problem.Field("name", m)
	}
	return name, nil
}

func outletRoom(ctx context.Context, w *workspace.Space) error {
	n, err := w.CountOpenOutlets(ctx, w.Tenant)
	if err == nil && n >= int64(w.Plan.OutletLimit) {
		return problem.Rule("QUOTA_REACHED", "Paket "+w.Plan.Name+" cuma buat "+itoa(w.Plan.OutletLimit)+" cabang. Ganti paketnya dulu di menu Paket dan tagihan.")
	}
	return err
}

// AddOutlet bisa menyalin daftar barang dari cabang lain. Stoknya mulai dari nol.
func (s Service) AddOutlet(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, name string, from *uuid.UUID) (id uuid.UUID, err error) {
	err = s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Operation: "outlet.add", Key: key}
		id, _, err = idempotency.Do(ctx, w.Queries, cmd, []any{name, from}, func() (uuid.UUID, error) {
			rows, err := w.ListOutlets(ctx, tenant)
			if err != nil {
				return uuid.Nil, err
			}
			clean, err := outletName(rows, business, uuid.Nil, name)
			if err != nil {
				return uuid.Nil, err
			}
			if err := outletRoom(ctx, w); err != nil {
				return uuid.Nil, err
			}
			if from != nil && !slices.ContainsFunc(rows, func(r dbgen.ListOutletsRow) bool { return r.BusinessID == business && r.ID == *from }) {
				return uuid.Nil, access.ErrNotFound
			}
			zone := timezones[0]
			if i := slices.IndexFunc(rows, func(r dbgen.ListOutletsRow) bool { return r.BusinessID == business }); i >= 0 {
				zone = rows[i].Timezone
			}
			id := uuid.New()
			if err := w.InsertOutlet(ctx, dbgen.InsertOutletParams{TenantID: tenant, BusinessID: business, ID: id, Name: clean, Timezone: zone}); err != nil {
				return id, err
			}
			copied := int64(0)
			if from != nil {
				if copied, err = product.Copy(ctx, w, *from, id); err != nil {
					return id, err
				}
			}
			return id, w.Audit(ctx, workspace.Change{Action: "outlet.add", Object: id, Business: &business, Outlet: &id, After: map[string]any{"name": clean, "copied": copied}})
		})
		return err
	})
	return id, err
}

func findOutlet(ctx context.Context, w *workspace.Space, business, id uuid.UUID) (rows []dbgen.ListOutletsRow, o dbgen.ListOutletsRow, err error) {
	if rows, err = w.ListOutlets(ctx, w.Tenant); err != nil {
		return
	}
	i := slices.IndexFunc(rows, func(r dbgen.ListOutletsRow) bool { return r.BusinessID == business && r.ID == id })
	if i < 0 {
		return rows, o, access.ErrNotFound
	}
	return rows, rows[i], nil
}

// quiet menolak kalau cabangnya masih punya kasir terbuka, kiriman di jalan, atau stok yang nantinya tidak terurus.
func quiet(ctx context.Context, w *workspace.Space, business, id uuid.UUID, remove bool) error {
	open, err := w.CountOpenOrders(ctx, dbgen.CountOpenOrdersParams{TenantID: w.Tenant, BusinessID: business, OutletID: &id})
	if err != nil {
		return err
	}
	plans, err := w.CountBillPlans(ctx, dbgen.CountBillPlansParams{TenantID: w.Tenant, BusinessID: business, OutletID: &id})
	if err != nil {
		return err
	}
	carried, err := w.CountCarries(ctx, dbgen.CountCarriesParams{TenantID: w.Tenant, BusinessID: business, OutletID: &id})
	if err != nil {
		return err
	}
	n, err := w.CountShopRecords(ctx, dbgen.CountShopRecordsParams{TenantID: w.Tenant, OutletID: id})
	switch {
	case err != nil:
		return err
	case n.OpenShifts > 0:
		return problem.Rule("STILL_USED", "Kasirnya masih kebuka. Tutup kasirnya dulu, ya.")
	case n.Moving > 0:
		return problem.Rule("STILL_USED", "Masih ada kiriman stok yang belum sampai. Beresin dulu, ya.")
	case remove && n.HasRecords:
		return problem.Rule("HAS_HISTORY", "Cabang ini udah punya catatan, jadi nggak bisa dihapus. Istirahatin aja, ya.")
	case plans > 0:
		return problem.Rule("STILL_USED", "Masih ada langganan bulanan di cabang ini. Berhentiin dulu, ya.")
	case carried > 0:
		return problem.Rule("STILL_USED", "Masih ada barang cabang ini yang dibawa sales atau dititip. Beresin dulu, ya.")
	case open > 0:
		return problem.Rule("STILL_USED", "Masih ada kerjaan yang belum beres atau belum lunas di cabang ini.")
	case n.Arriving > 0:
		return problem.Rule("STILL_USED", "Masih ada belanjaan yang belum datang ke cabang ini. Terima atau batalin dulu, ya.")
	case n.Stocked > 0:
		return problem.Rule("STILL_USED", "Masih ada stok di cabang ini. Pindahin atau habisin dulu, ya.")
	}
	return nil
}

func (s Service) RenameOutlet(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, name string, version int32) error {
	return s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		rows, o, err := findOutlet(ctx, w, business, id)
		if err != nil {
			return err
		}
		clean, err := outletName(rows, business, id, name)
		if err != nil {
			return err
		}
		if _, err = w.Queries.RenameOutlet(ctx, dbgen.RenameOutletParams{Name: clean, TenantID: tenant, BusinessID: business, ID: id, ExpectedVersion: version}); err != nil {
			return workspace.Changed(0, err)
		}
		return w.Audit(ctx, workspace.Change{Action: "outlet.rename", Object: id, Business: &business, Outlet: &id, Before: map[string]any{"name": o.Name}, After: map[string]any{"name": clean}})
	})
}

var timezones = []string{"Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"}

type DeviceInput struct {
	ID        *uuid.UUID
	Name      string
	PrinterMM *int
}

type OutletSettings struct {
	Zone            string
	OpensAt, ClosAt *string
	Devices         []DeviceInput
	ExpectedVersion int32
}

const maxDevices = 20

func (s Service) SetOutlet(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, in OutletSettings) error {
	return s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		_, o, err := findOutlet(ctx, w, business, id)
		if err != nil {
			return err
		}
		fields := map[string]string{}
		row := dbgen.SetOutletSettingsParams{TenantID: tenant, BusinessID: business, ID: id, Timezone: in.Zone, ExpectedVersion: in.ExpectedVersion}
		if !slices.Contains(timezones, in.Zone) {
			fields["timezone"] = "Pilih zona waktunya."
		}
		if in.OpensAt != nil || in.ClosAt != nil {
			var x, y bool
			if in.OpensAt != nil && in.ClosAt != nil {
				row.OpensAt, x = workspace.Clock(*in.OpensAt)
				row.ClosesAt, y = workspace.Clock(*in.ClosAt)
			}
			if !x || !y || row.OpensAt == row.ClosesAt {
				fields["hours"] = "Isi jam buka dan tutupnya."
			}
		}
		if len(in.Devices) > maxDevices {
			fields["devices"] = "Paling banyak 20 perangkat."
		}
		for i := range in.Devices {
			d := &in.Devices[i]
			var m string
			if d.Name, m = workspace.Text(d.Name, 40, "Nama perangkatnya belum diisi.", "Nama perangkatnya paling panjang 40 huruf."); m != "" {
				fields["devices"] = m
			}
			if d.PrinterMM != nil && *d.PrinterMM != 58 && *d.PrinterMM != 80 {
				fields["devices"] = "Lebar kertasnya 58 atau 80."
			}
		}
		if err := problem.Input(fields); err != nil {
			return err
		}
		if err := workspace.Changed(w.SetOutletSettings(ctx, row)); err != nil {
			return err
		}
		old, err := w.ListDevices(ctx, tenant)
		if err != nil {
			return err
		}
		keep := []uuid.UUID{}
		for _, d := range in.Devices {
			var mm *int16
			if d.PrinterMM != nil {
				v := int16(*d.PrinterMM)
				mm = &v
			}
			if d.ID != nil && !slices.Contains(keep, *d.ID) && slices.ContainsFunc(old, func(x dbgen.ListDevicesRow) bool { return x.OutletID == id && x.ID == *d.ID }) {
				keep = append(keep, *d.ID)
				if _, err := w.UpdateDevice(ctx, dbgen.UpdateDeviceParams{TenantID: tenant, OutletID: id, ID: *d.ID, Name: d.Name, PrinterMm: mm}); err != nil {
					return err
				}
				continue
			}
			fresh := uuid.New()
			keep = append(keep, fresh)
			if err := w.InsertDevice(ctx, dbgen.InsertDeviceParams{TenantID: tenant, BusinessID: business, OutletID: id, ID: fresh, Name: d.Name, PrinterMm: mm}); err != nil {
				return err
			}
		}
		if err := w.RemoveDevicesExcept(ctx, dbgen.RemoveDevicesExceptParams{TenantID: tenant, BusinessID: business, OutletID: id, Keep: keep}); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "outlet.settings", Object: id, Business: &business, Outlet: &id,
			Before: map[string]any{"timezone": o.Timezone, "hours": workspace.ClockText(o.OpensAt) + "-" + workspace.ClockText(o.ClosesAt)},
			After:  map[string]any{"timezone": in.Zone, "hours": workspace.ClockText(row.OpensAt) + "-" + workspace.ClockText(row.ClosesAt), "devices": len(in.Devices)}})
	})
}

func otherOpen(rows []dbgen.ListOutletsRow, business, id uuid.UUID) bool {
	return slices.ContainsFunc(rows, func(r dbgen.ListOutletsRow) bool { return r.BusinessID == business && r.ID != id && r.RestingAt == nil })
}

// RestOutlet boleh dipakai mengistirahatkan cabang walau masa paket habis, supaya pemilik bisa pindah ke paket yang lebih kecil.
// Ditahan selama kasirnya masih buka atau masih ada kerjaan yang belum beres.
func (s Service) RestOutlet(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, rest bool, version int32) error {
	return s.change(ctx, c, tenant, business, rest, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		rows, o, err := findOutlet(ctx, w, business, id)
		if err != nil {
			return err
		}
		if (o.RestingAt != nil) == rest {
			return nil
		}
		if rest {
			if !otherOpen(rows, business, id) {
				return problem.Rule("STILL_USED", "Ini satu-satunya cabang yang buka.")
			}
			n, err := w.CountOutletStaff(ctx, dbgen.CountOutletStaffParams{TenantID: tenant, BusinessID: business, OutletID: id})
			if err != nil {
				return err
			}
			if n > 0 {
				return problem.Rule("STILL_USED", "Masih ada karyawan di cabang ini. Pindahin atau nonaktifin dulu, ya.")
			}
			if err := quiet(ctx, w, business, id, false); err != nil {
				return err
			}
		} else if err := outletRoom(ctx, w); err != nil {
			return err
		}
		if err := workspace.Changed(w.Queries.RestOutlet(ctx, dbgen.RestOutletParams{Resting: rest, TenantID: tenant, BusinessID: business, ID: id, ExpectedVersion: version})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "outlet.rest", Object: id, Business: &business, Outlet: &id, Before: map[string]any{"resting": !rest}, After: map[string]any{"resting": rest}})
	})
}

// RemoveOutlet memindahkan cabang ke Sampah. Fase 3 menambah penahan: cabang yang sudah punya catatan uang atau stok.
func (s Service) RemoveOutlet(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, version int32) error {
	return s.change(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		rows, o, err := findOutlet(ctx, w, business, id)
		if err != nil {
			return err
		}
		if !slices.ContainsFunc(rows, func(r dbgen.ListOutletsRow) bool { return r.BusinessID == business && r.ID != id }) {
			return problem.Rule("STILL_USED", "Ini cabang satu-satunya, jadi nggak bisa dihapus.")
		}
		if !otherOpen(rows, business, id) {
			return problem.Rule("STILL_USED", "Ini satu-satunya cabang yang buka. Buka cabang lain dulu, ya.")
		}
		n, err := w.CountOutletStaff(ctx, dbgen.CountOutletStaffParams{TenantID: tenant, BusinessID: business, OutletID: id, IncludeInactive: true})
		if err != nil {
			return err
		}
		if n > 0 {
			return problem.Rule("STILL_USED", "Masih ada karyawan di cabang ini. Pindahin dulu, ya.")
		}
		if err := quiet(ctx, w, business, id, true); err != nil {
			return err
		}
		if err := workspace.Changed(w.ArchiveOutlet(ctx, dbgen.ArchiveOutletParams{TenantID: tenant, BusinessID: business, ID: id, DeletedBy: &c.User, ExpectedVersion: version})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "outlet.delete", Object: id, Business: &business, Outlet: &id, Before: map[string]any{"name": o.Name}})
	})
}
