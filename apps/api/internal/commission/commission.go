package commission

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/cash"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

type Service struct{ DB *db.DB }

const mostRules = 100

var changed = problem.Rule("COMMISSION_CHANGED", "Komisinya barusan berubah. Cek lagi angkanya, ya.")

/* Aturan */

// Rules bisa dilihat siapa pun yang melihat komisi orang, supaya bisa menjelaskan angkanya.
func (s Service) Rules(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out contract.CommissionRuleList, err error) {
	out.Items = []contract.CommissionRule{}
	err = workspace.OpenShared(ctx, s.DB, c, tenant, business, workspace.Read(access.CommissionsRead), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListCommissionRules(ctx, dbgen.ListCommissionRulesParams{TenantID: tenant, BusinessID: business})
		for _, r := range rows {
			x := contract.CommissionRule{Id: r.ID, Source: contract.CommissionRuleSource(r.Source), StaffId: r.MemberID, Staff: r.Member, ProductId: r.ProductID, Product: r.Product, OutletId: r.OutletID, Amount: r.Amount}
			if r.PercentBp != nil {
				n := int(*r.PercentBp)
				x.PercentBp = &n
			}
			out.Items = append(out.Items, x)
		}
		return err
	})
	return out, err
}

type key struct {
	source          string
	member, product uuid.UUID
	bp              int32
	amount          money.Rupiah
}

func orNil(id *uuid.UUID) uuid.UUID {
	if id == nil {
		return uuid.Nil
	}
	return *id
}

// SetRules mengganti seluruh daftarnya. Yang isinya sama tidak disentuh, yang hilang ditutup, dan yang baru cuma berlaku sesudah ini.
func (s Service) SetRules(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in contract.CommissionRulesRequest) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		if len(in.Rules) > mostRules {
			return problem.Field("rules", fmt.Sprintf("Paling banyak %d aturan.", mostRules))
		}
		f, seen := workspace.Form{}, map[key]bool{}
		var want []key
		var members, products []uuid.UUID
		for i, r := range in.Rules {
			at := "rules." + strconv.Itoa(i)
			k := key{source: string(r.Source), member: orNil(r.StaffId), product: orNil(r.ProductId)}
			if !r.Source.Valid() {
				f.Wrong(at, "Pilih komisinya dari mana.")
			}
			switch {
			case (r.PercentBp == nil) == (r.Amount == nil):
				f.Wrong(at, "Isi persennya atau rupiahnya, salah satu.")
			case r.PercentBp != nil:
				if *r.PercentBp < 1 || *r.PercentBp > 10_000 {
					f.Wrong(at, "Isi antara 0,01% dan 100%.")
				} else {
					k.bp = int32(*r.PercentBp)
				}
			default:
				if n, err := money.ParseRupiah(*r.Amount); err != nil || n < 1 || n > 10_000_000 {
					f.Wrong(at, "Isi antara Rp1 dan Rp10.000.000.")
				} else {
					k.amount = n
				}
			}
			same := key{source: k.source, member: k.member, product: k.product}
			if seen[same] {
				f.Wrong(at, "Aturan buat orang dan barang ini udah ada.")
			}
			seen[same] = true
			want = append(want, k)
			if k.member != uuid.Nil && !slices.Contains(members, k.member) {
				members = append(members, k.member)
			}
			if k.product != uuid.Nil && !slices.Contains(products, k.product) {
				products = append(products, k.product)
			}
		}
		if err := f.Err(); err != nil {
			return err
		}
		old, err := w.ListCommissionRules(ctx, dbgen.ListCommissionRulesParams{TenantID: tenant, BusinessID: business})
		if err != nil {
			return err
		}
		var drop []uuid.UUID
		for _, r := range old {
			k := key{source: r.Source, member: orNil(r.MemberID), product: orNil(r.ProductID)}
			if r.PercentBp != nil {
				k.bp = *r.PercentBp
			} else {
				k.amount = *r.Amount
			}
			if i := slices.Index(want, k); i >= 0 {
				want = slices.Delete(want, i, i+1)
			} else {
				drop = append(drop, r.ID)
			}
		}
		if len(want) > 0 {
			if !slices.Contains(b.Active, workspace.Commission) || slices.Contains(b.Settling, workspace.Commission) {
				return problem.Rule("FEATURE_OFF", "Komisi belum dinyalain di menu Fitur.")
			}
			// Orang dan barangnya harus dari usaha ini. Yang dicek seluruh isinya, jadi nomor milik usaha lain tidak pernah lolos.
			staff, err := w.ListStaff(ctx, dbgen.ListStaffParams{TenantID: tenant, BusinessID: business})
			if err != nil {
				return err
			}
			for _, id := range members {
				if !slices.ContainsFunc(staff, func(x dbgen.ListStaffRow) bool { return x.ID == id }) {
					return problem.Field("rules", "Karyawannya udah nggak ada.")
				}
			}
			n, err := w.CountSoldProducts(ctx, dbgen.CountSoldProductsParams{TenantID: tenant, BusinessID: business, Ids: products})
			if err != nil {
				return err
			}
			if int(n) != len(products) {
				return problem.Field("rules", "Barangnya udah nggak ada atau nggak dijual.")
			}
		}
		if err := workspace.Changed(w.BumpBusiness(ctx, dbgen.BumpBusinessParams{TenantID: tenant, ID: business, ExpectedVersion: in.ExpectedVersion})); err != nil {
			return err
		}
		now := time.Now()
		if len(drop) > 0 {
			if n, err := w.EndCommissionRules(ctx, dbgen.EndCommissionRulesParams{TenantID: tenant, BusinessID: business, Ids: drop, At: now}); err != nil {
				return err
			} else if n != int64(len(drop)) {
				return problem.Conflict
			}
		}
		for _, k := range want {
			r := dbgen.InsertCommissionRuleParams{TenantID: tenant, BusinessID: business, ID: uuid.New(), Source: k.source, CreatedBy: w.Actor.MembershipID, StartedAt: now}
			if k.member != uuid.Nil {
				r.MemberID = &k.member
			}
			if k.product != uuid.Nil {
				r.ProductID = &k.product
			}
			if k.bp > 0 {
				r.PercentBp = &k.bp
			} else {
				r.Amount = &k.amount
			}
			if err := w.InsertCommissionRule(ctx, r); err != nil {
				return err
			}
		}
		return w.Audit(ctx, workspace.Change{Action: "commission.rules", Object: business, Business: &business, Before: map[string]any{"count": len(old)}, After: map[string]any{"count": len(in.Rules), "ended": len(drop), "added": len(want)}})
	})
}

/* Melihat */

// List berisi semua orang di cabang ini, atau cuma diri sendiri kalau perannya cuma boleh melihat miliknya.
func (s Service) List(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.CommissionList, err error) {
	out = contract.CommissionList{People: []contract.CommissionPerson{}, Unassigned: []contract.CommissionJobHead{}}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.CommissionsOwn), func(ctx context.Context, p *workspace.Place) error {
		all := p.Can(access.CommissionsRead)
		out.Stopped = !p.Runs(workspace.Commission)
		in := dbgen.ListCommissionsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID}
		if !all {
			me := p.Me()
			in.Staff = &me
		}
		rows, err := p.ListCommissions(ctx, in)
		if err != nil {
			return err
		}
		for _, r := range rows {
			x := contract.CommissionPerson{Id: r.ID, Name: r.DisplayName, Balance: money.Rupiah(r.Balance), Working: r.Working, PaidAt: r.PaidAt, Mine: r.ID == p.Me()}
			if r.CheckedAt != nil {
				x.Check = &contract.CommissionCheck{At: *r.CheckedAt, By: *r.Checker, Current: *r.CheckedBalance == r.Balance}
			}
			out.People = append(out.People, x)
		}
		if !p.Can(access.CommissionsWrite) {
			return nil
		}
		jobs, err := p.ListNobodyWork(ctx, dbgen.ListNobodyWorkParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		for _, j := range jobs {
			out.Unassigned = append(out.Unassigned, contract.CommissionJobHead{Id: j.ID, Number: j.Number, Title: j.Title, Total: j.Total, ClosedAt: *j.ClosedAt})
		}
		return err
	})
	return out, err
}

func (s Service) Entries(ctx context.Context, c workspace.Caller, at workspace.At, staff uuid.UUID) (out contract.CommissionEntryList, err error) {
	out.Items = []contract.CommissionEntry{}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.CommissionsOwn), func(ctx context.Context, p *workspace.Place) error {
		// Punya orang lain dijawab tidak ada, bukan dilarang, jadi nomornya tidak bisa ditebak-tebak.
		if staff != p.Me() && !p.Can(access.CommissionsRead) {
			return access.ErrNotFound
		}
		if _, err := person(ctx, p, staff); err != nil {
			return err
		}
		rows, err := p.ListCommissionEntries(ctx, dbgen.ListCommissionEntriesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, MemberID: staff})
		for _, r := range rows {
			x := contract.CommissionEntry{Id: strconv.FormatInt(r.ID, 10), At: r.CreatedAt, Kind: contract.CommissionEntryKind(r.Kind), Amount: money.Rupiah(r.Amount)}
			if r.SourceID != nil {
				x.Number, x.Title = &r.Number, &r.Title
				if r.IsWork {
					x.OrderId = r.SourceID
				}
			}
			if r.Method != nil {
				m := contract.CommissionEntryMethod(*r.Method)
				x.Method = &m
			}
			out.Items = append(out.Items, x)
		}
		return err
	})
	return out, err
}

// person memastikan orangnya memang ada hubungannya dengan cabang ini.
func person(ctx context.Context, p *workspace.Place, id uuid.UUID) (dbgen.ListCommissionsRow, error) {
	rows, err := p.ListCommissions(ctx, dbgen.ListCommissionsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Staff: &id})
	if err == nil && len(rows) == 0 {
		err = access.ErrNotFound
	}
	if err != nil {
		return dbgen.ListCommissionsRow{}, err
	}
	return rows[0], nil
}

/* Membagi, memeriksa, dan membayar */

func (s Service) job(ctx context.Context, p *workspace.Place, id uuid.UUID) (out contract.CommissionJob, x *dbgen.LockCommissionSourceRow, err error) {
	if x, err = lock(ctx, p, id); err != nil {
		return out, nil, err
	}
	if x == nil || x.OrderID == nil || x.OutletID != p.Outlet.ID {
		return out, nil, access.ErrNotFound
	}
	o, err := p.CommissionOfOrder(ctx, dbgen.CommissionOfOrderParams{TenantID: p.Tenant, ID: id})
	if err != nil {
		return out, nil, err
	}
	people, err := owed(ctx, p, id, x)
	if err != nil {
		return out, nil, err
	}
	out = contract.CommissionJob{Id: id, Number: o.Number, Title: o.Title, Total: o.Total, Version: x.Version, People: []contract.CommissionJobPerson{}}
	for _, k := range people {
		out.People = append(out.People, contract.CommissionJobPerson{StaffId: k.member, Name: k.name, Percent: k.percent, Amount: money.Rupiah(k.amount)})
	}
	return out, x, nil
}

func (s Service) Job(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) (out contract.CommissionJob, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.CommissionsRead), func(ctx context.Context, p *workspace.Place) (err error) {
		out, _, err = s.job(ctx, p, id)
		return err
	})
	return out, err
}

// Split membagi satu kerjaan ke beberapa orang. Atasan tidak bisa menyentuh kerjaan yang ada dirinya, supaya tidak ada yang mengatur komisinya sendiri.
func (s Service) Split(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.CommissionSplitRequest) (out contract.CommissionJob, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CommissionsWrite), func(ctx context.Context, p *workspace.Place) error {
		old, x, err := s.job(ctx, p, id)
		if err != nil {
			return err
		}
		if x.Version != in.ExpectedVersion {
			return problem.Conflict
		}
		sum, seen := 0, map[uuid.UUID]bool{}
		mine := slices.ContainsFunc(old.People, func(k contract.CommissionJobPerson) bool { return k.StaffId == p.Me() })
		for _, k := range in.People {
			if k.Percent < 1 || k.Percent > 100 {
				return problem.Field("people", "Bagian tiap orang antara 1 dan 100 persen.")
			}
			if seen[k.StaffId] {
				return problem.Field("people", "Orangnya ada yang dobel.")
			}
			if !slices.ContainsFunc(old.People, func(o contract.CommissionJobPerson) bool { return o.StaffId == k.StaffId }) {
				_, err := p.FindAssignee(ctx, dbgen.FindAssigneeParams{TenantID: p.Tenant, ID: k.StaffId, BusinessID: p.Business.ID, OutletID: p.Outlet.ID})
				if errors.Is(err, pgx.ErrNoRows) {
					return problem.Field("people", "Karyawannya udah nggak ada di cabang ini.")
				}
				if err != nil {
					return err
				}
			}
			seen[k.StaffId] = true
			mine = mine || k.StaffId == p.Me()
			sum += k.Percent
		}
		if sum != 100 {
			return problem.Field("people", "Jumlah semua bagiannya harus 100 persen.")
		}
		if mine && !p.IsOwner() {
			return problem.Rule("OWN_COMMISSION", "Ada bagianmu di kerjaan ini, jadi cuma pemilik yang bisa ngaturnya.")
		}
		if err := p.ClearCommissionShares(ctx, dbgen.ClearCommissionSharesParams{TenantID: p.Tenant, SourceID: id}); err != nil {
			return err
		}
		names := map[string]int{}
		for _, k := range in.People {
			if err := p.InsertCommissionShare(ctx, dbgen.InsertCommissionShareParams{TenantID: p.Tenant, SourceID: id, MemberID: k.StaffId, Percent: int16(k.Percent)}); err != nil {
				return err
			}
			names[k.StaffId.String()] = k.Percent
		}
		if err := p.SetCommissionSource(ctx, dbgen.SetCommissionSourceParams{TenantID: p.Tenant, ID: id, MemberID: x.MemberID, Split: true}); err != nil {
			return err
		}
		if err := Sync(ctx, p, id); err != nil {
			return err
		}
		if err := p.Log(ctx, "commission.split", id, nil, map[string]any{"number": old.Number, "people": names}); err != nil {
			return err
		}
		out, _, err = s.job(ctx, p, id)
		return err
	})
	return out, err
}

// settle mengunci saldonya dan memastikan angkanya masih sama dengan yang dilihat di layar.
func settle(ctx context.Context, p *workspace.Place, staff uuid.UUID, seen string) (dbgen.ListCommissionsRow, int64, error) {
	who, err := person(ctx, p, staff)
	if err != nil {
		return who, 0, err
	}
	n, err := p.LockCommission(ctx, dbgen.LockCommissionParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, MemberID: staff})
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return who, 0, err
	}
	if strconv.FormatInt(n, 10) != seen {
		return who, 0, changed
	}
	return who, n, nil
}

// Check menandai komisinya sudah diperiksa atasan. Cuma tanda buat pemilik, tidak mengubah uangnya.
func (s Service) Check(ctx context.Context, c workspace.Caller, at workspace.At, staff uuid.UUID, in contract.CommissionCheckRequest) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CommissionsWrite), func(ctx context.Context, p *workspace.Place) error {
		if staff == p.Me() {
			return problem.Rule("OWN_COMMISSION", "Komisimu sendiri harus dicek orang lain.")
		}
		who, n, err := settle(ctx, p, staff, in.Balance)
		if err != nil {
			return err
		}
		if n == 0 {
			return problem.Rule("NOTHING_DUE", "Belum ada komisi yang perlu dicek.")
		}
		me := p.Me()
		if err := p.CheckCommission(ctx, dbgen.CheckCommissionParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, MemberID: staff, CheckedBy: &me}); err != nil {
			return err
		}
		return p.Log(ctx, "commission.check", staff, nil, map[string]any{"name": who.DisplayName, "amount": n})
	})
}

// Clear mencatat komisinya sudah dibayar lewat satu pengeluaran. Saldonya harus sudah dikunci yang memanggil.
func Clear(ctx context.Context, p *workspace.Place, staff, expense uuid.UUID, n int64) (uuid.UUID, error) {
	id := uuid.New()
	if err := p.InsertCommissionPayment(ctx, dbgen.InsertCommissionPaymentParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, MemberID: staff, Amount: money.Rupiah(n), ExpenseID: expense, ActorID: p.Me()}); err != nil {
		return id, err
	}
	return id, add(ctx, p, dbgen.InsertCommissionEntryParams{OutletID: p.Outlet.ID, MemberID: staff, PaymentID: &id, Kind: "pay", Amount: -n})
}

// Pay melunasi seluruh komisi satu orang di cabang ini dan mencatatnya jadi pengeluaran. Cuma pemilik.
func (s Service) Pay(ctx context.Context, c workspace.Caller, at workspace.At, staff, key uuid.UUID, in contract.CommissionPayRequest) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CommissionsWrite), func(ctx context.Context, p *workspace.Place) error {
		if !p.IsOwner() {
			return problem.Forbidden
		}
		_, err := workspace.Once(ctx, p, "commission.pay", key, []any{staff, in}, func() (id uuid.UUID, err error) {
			f := workspace.Form{}
			method := f.Method("method", string(in.Method))
			if err := f.Err(); err != nil {
				return id, err
			}
			who, n, err := settle(ctx, p, staff, in.Balance)
			if err != nil {
				return id, err
			}
			if n <= 0 {
				return id, problem.Rule("NOTHING_DUE", "Nggak ada komisi yang perlu dibayar.")
			}
			expense, err := cash.Spend(ctx, p, dbgen.InsertExpenseParams{Description: workspace.Cut("Komisi "+who.DisplayName, 100), Category: "Gaji", Amount: money.Rupiah(n), Method: method})
			if err != nil {
				return id, err
			}
			if id, err = Clear(ctx, p, staff, expense, n); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "commission.pay", staff, nil, map[string]any{"name": who.DisplayName, "amount": n, "method": method})
		})
		return err
	})
}
