// Package payroll membayar gaji. Angkanya selalu dihitung di sini, layar cuma mencocokkan.
package payroll

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/cash"
	"bantuumkm/api/internal/commission"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const (
	feature = "gaji"
	most    = 1_000_000_000
	back    = 12
)

type Service struct{ DB *db.DB }

func locked(p *workspace.Place) error {
	if x := p.Plan.Locked(feature, p.Business.Template); x != nil {
		return plan.NeedsPlan(x)
	}
	return nil
}

// monthOf menerima bulan ini sampai 12 bulan ke belakang, menurut tanggal di cabangnya.
func monthOf(p *workspace.Place, s string) (time.Time, error) {
	t, err := time.Parse("2006-01", s)
	if err != nil {
		return t, problem.Field("month", "Pilih bulannya.")
	}
	today := time.Now().In(p.Zone())
	if n := (today.Year()-t.Year())*12 + int(today.Month()) - int(t.Month()); n < 0 || n > back {
		return t, problem.Field("month", "Cuma bisa bulan ini sampai setahun ke belakang.")
	}
	return t, nil
}

func people(ctx context.Context, p *workspace.Place, month time.Time, id *uuid.UUID) ([]dbgen.ListPayrollRow, error) {
	return p.ListPayroll(ctx, dbgen.ListPayrollParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, Month: money.DayOf(month), Member: id})
}

func person(ctx context.Context, p *workspace.Place, month time.Time, id uuid.UUID) (dbgen.ListPayrollRow, error) {
	rows, err := people(ctx, p, month, &id)
	if err != nil {
		return dbgen.ListPayrollRow{}, err
	}
	if len(rows) == 0 {
		return dbgen.ListPayrollRow{}, access.ErrNotFound
	}
	return rows[0], nil
}

func slips(ctx context.Context, p *workspace.Place, member *uuid.UUID, month *time.Time) ([]contract.Payslip, error) {
	in := dbgen.ListPayslipsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Member: member}
	if month != nil {
		day := money.DayOf(*month)
		in.Month = &day
	}
	rows, err := p.ListPayslips(ctx, in)
	if err != nil {
		return nil, err
	}
	out, ids, by := make([]contract.Payslip, len(rows)), make([]uuid.UUID, len(rows)), map[uuid.UUID]int{}
	for i, r := range rows {
		ids[i], by[r.ID] = r.ID, i
		out[i] = contract.Payslip{Id: r.ID, StaffId: r.MemberID, Name: r.DisplayName, Outlet: r.Outlet, Month: string(r.Month)[:7], Kind: contract.PayslipKind(r.Kind), Rate: r.Rate, Days: wide(r.Days), RecordedDays: wide(r.RecordedDays),
			Base: r.Base, Commission: r.Commission, Total: r.Total, Method: contract.PayslipMethod(r.Method), PaidAt: r.CreatedAt, Void: r.VoidedAt != nil, Lines: []contract.PayslipLine{}}
	}
	lines, err := p.ListPayslipLines(ctx, dbgen.ListPayslipLinesParams{TenantID: p.Tenant, Ids: ids})
	for _, l := range lines {
		x := &out[by[l.PayslipID]]
		x.Lines = append(x.Lines, contract.PayslipLine{Label: l.Label, Amount: money.Rupiah(l.Amount)})
	}
	return out, err
}

func wide(n *int16) *int32 {
	if n == nil {
		return nil
	}
	x := int32(*n)
	return &x
}

func (s Service) open(ctx context.Context, c workspace.Caller, at workspace.At, need workspace.Need, fn func(context.Context, *workspace.Place) error) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, need, func(ctx context.Context, p *workspace.Place) error {
		if !p.IsOwner() {
			return problem.Forbidden
		}
		return fn(ctx, p)
	})
}

func (s Service) List(ctx context.Context, c workspace.Caller, at workspace.At, month string) (out contract.Payroll, err error) {
	out = contract.Payroll{Month: month, People: []contract.PayrollPerson{}}
	err = s.open(ctx, c, at, workspace.Read(access.StaffRead), func(ctx context.Context, p *workspace.Place) error {
		day, err := monthOf(p, month)
		if err != nil {
			return err
		}
		lock := locked(p)
		if out.Payslips, err = slips(ctx, p, nil, &day); err != nil {
			return err
		}
		// Yang belum pernah punya slip tetap diarahkan ke paketnya.
		if out.Stopped = lock != nil; out.Stopped {
			had, err := slips(ctx, p, nil, nil)
			if err != nil {
				return err
			}
			if len(had) == 0 {
				return lock
			}
		}
		rows, err := people(ctx, p, day, nil)
		for _, r := range rows {
			x := contract.PayrollPerson{Id: r.ID, Name: r.DisplayName, Working: r.Working, Amount: r.Amount, Pending: r.Pending, Commission: money.Rupiah(r.Commission)}
			if r.Kind != nil {
				k := contract.PayrollPersonKind(*r.Kind)
				x.Kind = &k
			}
			if p.Runs("absensi") {
				x.Days = &r.Days
			}
			out.People = append(out.People, x)
		}
		return err
	})
	return out, err
}

func (s Service) SetSalary(ctx context.Context, c workspace.Caller, at workspace.At, staff uuid.UUID, in contract.SalaryRequest) error {
	f := workspace.Form{}
	n := f.Price("amount", in.Amount, "Isi gajinya.")
	if n > most {
		f.Wrong("amount", "Paling banyak Rp1.000.000.000.")
	}
	if in.Kind != "monthly" && in.Kind != "daily" {
		f.Wrong("kind", "Pilih bulanan atau harian.")
	}
	if err := f.Err(); err != nil {
		return err
	}
	return s.open(ctx, c, at, workspace.Write(access.StaffManage), func(ctx context.Context, p *workspace.Place) error {
		if err := locked(p); err != nil {
			return err
		}
		now := time.Now().In(p.Zone())
		who, err := person(ctx, p, time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC), staff)
		if err != nil {
			return err
		}
		if err := p.SaveSalary(ctx, dbgen.SaveSalaryParams{TenantID: p.Tenant, BusinessID: p.Business.ID, MemberID: staff, Kind: string(in.Kind), Amount: n}); err != nil {
			return err
		}
		var old any
		if who.Kind != nil {
			old = map[string]any{"kind": *who.Kind, "amount": *who.Amount}
		}
		return p.Log(ctx, "salary.set", staff, old, map[string]any{"name": who.DisplayName, "kind": in.Kind, "amount": n})
	})
}

// Mine cuma mengembalikan slip yang masuk sendiri, siapa pun dia. Tetap bisa dibaca sesudah turun paket.
func (s Service) Mine(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out contract.PayslipList, err error) {
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		p := &workspace.Place{Space: w, Business: b}
		me := p.Me()
		out.Items, err = slips(ctx, p, &me, nil)
		return err
	})
	return out, err
}

func (s Service) Pay(ctx context.Context, c workspace.Caller, at workspace.At, staff, key uuid.UUID, in contract.PayPayslipRequest) (out contract.Payslip, err error) {
	err = s.open(ctx, c, at, workspace.Write(access.StaffManage), func(ctx context.Context, p *workspace.Place) error {
		if err := locked(p); err != nil {
			return err
		}
		id, err := workspace.Once(ctx, p, "payslip.pay", key, []any{staff, in}, func() (uuid.UUID, error) { return pay(ctx, p, staff, in) })
		if err != nil {
			return err
		}
		all, err := slips(ctx, p, &staff, nil)
		for _, x := range all {
			if x.Id == id {
				out = x
			}
		}
		return err
	})
	return out, err
}

func pay(ctx context.Context, p *workspace.Place, staff uuid.UUID, in contract.PayPayslipRequest) (id uuid.UUID, err error) {
	month, err := monthOf(p, in.Month)
	if err != nil {
		return id, err
	}
	// Barisnya dikunci duluan, jadi bulan yang sama tidak bisa dibayar dari dua cabang bersamaan.
	salary, err := p.LockSalary(ctx, dbgen.LockSalaryParams{TenantID: p.Tenant, BusinessID: p.Business.ID, MemberID: staff})
	if errors.Is(err, pgx.ErrNoRows) {
		return id, access.ErrNotFound
	}
	if err != nil {
		return id, err
	}
	who, err := person(ctx, p, month, staff)
	if err != nil {
		return id, err
	}
	had, err := slips(ctx, p, &staff, &month)
	if err != nil {
		return id, err
	}
	for _, x := range had {
		if !x.Void {
			return id, problem.Rule("ALREADY_DONE", "Gaji bulan ini udah dibayar.")
		}
	}
	f := workspace.Form{}
	slip := dbgen.InsertPayslipParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: uuid.New(), MemberID: staff, Month: money.DayOf(month), Kind: salary.Kind, Rate: salary.Amount, Base: salary.Amount, ActorID: p.Me()}
	if p.Runs("absensi") {
		n := int16(who.Days)
		slip.RecordedDays = &n
	}
	if salary.Kind == "daily" {
		last := month.AddDate(0, 1, -1).Day()
		switch {
		case in.Days != nil && *in.Days >= 0 && int(*in.Days) <= last:
			n := int16(*in.Days)
			slip.Days = &n
		case in.Days == nil && slip.RecordedDays != nil:
			slip.Days = slip.RecordedDays
		default:
			f.Wrong("days", "Isi hari masuknya, sesuai jumlah hari di bulan itu.")
			return id, f.Err()
		}
		slip.Base = salary.Amount * money.Rupiah(*slip.Days)
	}
	lines := make([]dbgen.InsertPayslipLineParams, 0, len(in.Lines))
	if len(in.Lines) > 10 {
		f.Wrong("lines", "Paling banyak 10 baris.")
	}
	for i, l := range in.Lines {
		label, n := f.Text("lines", l.Label, 60, "Isi nama dan jumlahnya."), f.Price("lines", l.Amount, "Isi nama dan jumlahnya.")
		if n > most {
			f.Wrong("lines", "Jumlahnya kebesaran.")
			break
		}
		amount := int64(n)
		if l.Cut {
			slip.Cut, amount = slip.Cut+n, -amount
		} else {
			slip.Extra += n
		}
		lines = append(lines, dbgen.InsertPayslipLineParams{TenantID: p.Tenant, PayslipID: slip.ID, Position: int16(i), Label: label, Amount: amount})
	}
	method := f.Method("method", string(in.Method))
	if err := f.Err(); err != nil {
		return id, err
	}
	balance, err := p.LockCommission(ctx, dbgen.LockCommissionParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, MemberID: staff})
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return id, err
	}
	// Yang minus tetap dipotong dari komisi berikutnya, bukan dari gajinya.
	slip.Commission = money.Rupiah(max(balance, 0))
	slip.Total = slip.Base + slip.Commission + slip.Extra - slip.Cut
	if slip.Total <= 0 {
		return id, problem.Field("lines", "Potongannya kebesaran, nggak ada yang bisa dibayar.")
	}
	if slip.Total.String() != in.Total {
		return id, problem.Rule("TOTAL_CHANGED", "Hitungannya barusan berubah. Cek lagi angkanya, ya.")
	}
	// Namanya sengaja nggak ditulis, karena pengeluaran bisa dibaca orang yang nggak boleh tahu gaji siapa.
	slip.ExpenseID, err = cash.Spend(ctx, p, dbgen.InsertExpenseParams{Description: "Gaji karyawan " + monthName(month), Category: "Gaji", Amount: slip.Total, Method: method})
	if err != nil {
		return id, err
	}
	if slip.Commission > 0 {
		if _, err := commission.Clear(ctx, p, staff, slip.ExpenseID, balance); err != nil {
			return id, err
		}
	}
	if err := p.InsertPayslip(ctx, slip); err != nil {
		return id, err
	}
	for _, l := range lines {
		if err := p.InsertPayslipLine(ctx, l); err != nil {
			return id, err
		}
	}
	return slip.ID, p.Log(ctx, "payslip.pay", slip.ID, nil, map[string]any{"name": who.DisplayName, "month": in.Month, "total": slip.Total, "method": method})
}

func monthName(t time.Time) string {
	return [...]string{"Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"}[t.Month()-1] + t.Format(" 2006")
}
