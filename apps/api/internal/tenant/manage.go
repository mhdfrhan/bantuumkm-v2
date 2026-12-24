package tenant

import (
	"context"
	"slices"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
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
	ExpectedVersion                                   int32
}

func (s Service) EditBusiness(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in BusinessInput) error {
	return s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		fields := map[string]string{}
		row := dbgen.UpdateBusinessParams{TenantID: tenant, ID: business, ExpectedVersion: in.ExpectedVersion}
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
// Fase 3 dan 5 menambah penahan: fitur yang masih punya pekerjaan terbuka tidak bisa dimatikan.
func (s Service) SetModule(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, module string, on bool) error {
	return s.change(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		if !b.Template.Offered(module) {
			return problem.Rule("NOT_OFFERED", "Fitur ini nggak ada buat jenis usahamu.")
		}
		if on {
			if p := w.Plan.Locked(module, b.Template); p != nil {
				return plan.NeedsPlan(p)
			}
		}
		if slices.Contains(b.Chosen, module) == on {
			return nil
		}
		if err := w.Queries.SetModule(ctx, dbgen.SetModuleParams{TenantID: tenant, BusinessID: business, ModuleKey: module, Enabled: on}); err != nil {
			return err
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

// Fase 5 menambah penahan: pekerjaan yang belum beres, dan riwayat yang memakai urutan kerja lama. Fase 6 mengisi Stopped.
func previewTemplate(w *workspace.Space, b workspace.Business, t catalog.Template, ok bool) TemplateChange {
	out := TemplateChange{Added: []string{}, Removed: []string{}, Stopped: []string{}}
	if !ok || t.Key == b.TemplateID {
		out.Blocked = "Pilih jenis usaha yang lain."
		return out
	}
	now, next := pages(b.Active), pages(w.Plan.Active(t, kept(b.Chosen, t)))
	out.Added, out.Removed = names(next, now), names(now, next)
	return out
}

func (s Service) PreviewTemplate(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, template string) (out TemplateChange, err error) {
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		t, ok, err := released(ctx, w.Queries, template)
		out = previewTemplate(w, b, t, ok)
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
		if p := previewTemplate(w, b, t, ok); p.Blocked != "" {
			return problem.Rule("NOT_ALLOWED", p.Blocked)
		}
		if err := workspace.Changed(w.Queries.ChangeTemplate(ctx, dbgen.ChangeTemplateParams{TenantID: tenant, ID: business, TemplateID: t.Key, ExpectedVersion: version})); err != nil {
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

// AddOutlet belum menyalin barang dari cabang lain. Itu menyusul bersama barang di Fase 3.
func (s Service) AddOutlet(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, name string) (id uuid.UUID, err error) {
	err = s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Operation: "outlet.add", Key: key}
		id, _, err = idempotency.Do(ctx, w.Queries, cmd, name, func() (uuid.UUID, error) {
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
			zone := timezones[0]
			if i := slices.IndexFunc(rows, func(r dbgen.ListOutletsRow) bool { return r.BusinessID == business }); i >= 0 {
				zone = rows[i].Timezone
			}
			id := uuid.New()
			if err := w.InsertOutlet(ctx, dbgen.InsertOutletParams{TenantID: tenant, BusinessID: business, ID: id, Name: clean, Timezone: zone}); err != nil {
				return id, err
			}
			return id, w.Audit(ctx, workspace.Change{Action: "outlet.add", Object: id, Business: &business, Outlet: &id, After: map[string]any{"name": clean}})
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
// Fase 3 dan 5 menambah penahan: kasir yang masih buka dan pekerjaan yang belum beres.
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
		if err := workspace.Changed(w.ArchiveOutlet(ctx, dbgen.ArchiveOutletParams{TenantID: tenant, BusinessID: business, ID: id, DeletedBy: &c.User, ExpectedVersion: version})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "outlet.delete", Object: id, Business: &business, Outlet: &id, Before: map[string]any{"name": o.Name}})
	})
}
