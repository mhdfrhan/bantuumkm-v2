package orders

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

/* Langganan yang ditagih tiap bulan. Tagihannya kerjaan biasa di tahap terakhir, dan uangnya selalu diterima orang lewat Pay. */

var monthNames = [...]string{"Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"}

func monthOf(d money.Day) money.Day { return d[:8] + "01" }

func monthText(d money.Day) string {
	t, err := time.Parse(time.DateOnly, string(d))
	if err != nil {
		return string(d)
	}
	return monthNames[t.Month()-1] + t.Format(" 2006")
}

func plans(ctx context.Context, p *workspace.Place, module string, id *uuid.UUID) (out contract.SubscriptionList, err error) {
	rows, err := p.ListBillPlans(ctx, dbgen.ListBillPlansParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Module: module, ID: id})
	out.Items = make([]contract.Subscription, len(rows))
	for i, r := range rows {
		out.Items[i] = contract.Subscription{Id: r.ID, Flow: r.Flow, Title: r.Title, CustomerId: r.CustomerID, Customer: r.Customer, AssigneeId: r.AssigneeID, Assignee: r.Assignee, Price: r.Price, BillDay: int(r.BillDay),
			Status: contract.SubscriptionStatus(r.Status), NextOn: r.NextOn, Bills: r.Bills, Unpaid: r.Unpaid, Version: r.Version}
	}
	return out, err
}

func onePlan(ctx context.Context, p *workspace.Place, module string, id uuid.UUID) (contract.Subscription, error) {
	all, err := plans(ctx, p, module, &id)
	if err != nil {
		return contract.Subscription{}, err
	}
	if len(all.Items) == 0 {
		return contract.Subscription{}, access.ErrNotFound
	}
	return all.Items[0], nil
}

func (s Service) Plans(ctx context.Context, c workspace.Caller, at workspace.At, module string) (out contract.SubscriptionList, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OrdersRead), func(ctx context.Context, p *workspace.Place) error {
		if p.Level(module) < access.Edit {
			return problem.Forbidden
		}
		out, err = plans(ctx, p, module, nil)
		return err
	})
	return out, err
}

// monthlyFlow adalah cara tagih bulanan yang dipakai cabang ini di satu papan.
func monthlyFlow(p *workspace.Place, module string, key *string) (*catalog.Flow, error) {
	for _, f := range p.Flows() {
		if f.Monthly && f.Board == module && (workspace.Str(key) == "" || *key == f.Key) {
			return &f, p.Sells(f)
		}
	}
	return nil, workspace.NotOurFlow
}

func billDay(f workspace.Form, n int) int16 {
	if n < 1 || n > 31 {
		f.Wrong("bill_day", "Pilih tanggal 1 sampai 31.")
		return 1
	}
	return int16(n)
}

// AddPlan memulai langganan, dan bulan ini langsung jadi tagihan pertamanya.
func (s Service) AddPlan(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.SubscriptionInput) (out contract.Subscription, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "order.subscribe", key, in, func() (id uuid.UUID, err error) {
			if p.Level(in.Module) < access.Edit {
				return id, problem.Forbidden
			}
			way, err := monthlyFlow(p, in.Module, in.Flow)
			if err != nil {
				return id, err
			}
			w, err := s.blank(p, in.Module)
			if err != nil {
				return id, err
			}
			f := workspace.Form{}
			title, price, day := f.Text("title", in.Title, 120, "Isi dulu langganannya apa."), f.Price("price", in.Price, "Isi harganya pakai angka."), billDay(f, in.BillDay)
			// Dikunci supaya pelanggannya tidak dihapus di saat yang sama.
			if _, err := p.LockCustomer(ctx, dbgen.LockCustomerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: in.CustomerId}); errors.Is(err, pgx.ErrNoRows) {
				f.Wrong("customer_id", "Pilih dari daftar pelanggan.")
			} else if err != nil {
				return id, err
			}
			if err := w.assign(ctx, f, in.AssigneeId, nil); err != nil {
				return id, err
			}
			if err := f.Err(); err != nil {
				return id, err
			}
			id = uuid.New()
			month := monthOf(p.Today())
			if err := p.InsertBillPlan(ctx, dbgen.InsertBillPlanParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, Module: in.Module, Flow: way.Key, Title: title, CustomerID: in.CustomerId, AssigneeID: in.AssigneeId,
				Price: price, BillDay: day, NextMonth: month, CreatedBy: p.Me()}); err != nil {
				return id, err
			}
			r, err := p.LockBillPlan(ctx, dbgen.LockBillPlanParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
			if err != nil {
				return id, err
			}
			if err := s.bill(ctx, p, r); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "subscription.add", id, nil, map[string]any{"price": price, "bill_day": day})
		})
		if err != nil {
			return err
		}
		out, err = onePlan(ctx, p, in.Module, id)
		return err
	})
	return out, err
}

// ChangePlan mengubah langganan tanpa menyentuh tagihan yang sudah ada. Yang sudah berhenti tidak bisa dihidupkan lagi.
func (s Service) ChangePlan(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.UpdateSubscriptionRequest) (out contract.Subscription, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		r, err := p.LockBillPlan(ctx, dbgen.LockBillPlanParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
		if errors.Is(err, pgx.ErrNoRows) {
			return access.ErrNotFound
		}
		if err != nil {
			return err
		}
		if p.Level(r.Module) < access.Edit {
			return problem.Forbidden
		}
		if _, err := workspace.Once(ctx, p, "order.subscription", key, []any{id, in}, func() (uuid.UUID, error) {
			if r.Version != in.Version {
				return id, problem.Conflict
			}
			if r.Status == "ended" {
				return id, problem.Rule("ALREADY_DONE", "Langganan ini udah berhenti. Bikin yang baru aja, ya.")
			}
			w, err := s.blank(p, r.Module)
			if err != nil {
				return id, err
			}
			f := workspace.Form{}
			title, price, day := f.Text("title", in.Title, 120, "Isi dulu langganannya apa."), f.Price("price", in.Price, "Isi harganya pakai angka."), billDay(f, in.BillDay)
			if !in.Status.Valid() {
				f.Wrong("status", "Pilih jalan, jeda, atau berhenti.")
			}
			if err := w.assign(ctx, f, in.AssigneeId, r.AssigneeID); err != nil {
				return id, err
			}
			if err := f.Err(); err != nil {
				return id, err
			}
			next, status := r.NextMonth, string(in.Status)
			if status == "active" && r.Status == "paused" {
				// Bulan yang lewat waktu dijeda tidak ditagih belakangan.
				today := p.Today()
				if next, err = p.FindNextBill(ctx, dbgen.FindNextBillParams{TenantID: p.Tenant, SubscriptionID: id, Month: monthOf(today), BillDay: day, Today: today}); err != nil {
					return id, err
				}
			}
			if err := workspace.Changed(p.SaveBillPlan(ctx, dbgen.SaveBillPlanParams{TenantID: p.Tenant, ID: id, Title: title, AssigneeID: in.AssigneeId, Price: price, BillDay: day, Status: status, NextMonth: next, ExpectedVersion: in.Version})); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "subscription.edit", id, map[string]any{"price": r.Price, "bill_day": r.BillDay, "status": r.Status}, map[string]any{"price": price, "bill_day": day, "status": status})
		}); err != nil {
			return err
		}
		out, err = onePlan(ctx, p, r.Module, id)
		return err
	})
	return out, err
}

// bill membuat tagihan satu bulan, lalu memajukan bulan berikutnya. Dua-duanya satu catatan, jadi tidak pernah dobel atau terlewat.
func (s Service) bill(ctx context.Context, p *workspace.Place, r dbgen.LockBillPlanRow) error {
	w, err := s.blank(p, r.Module)
	if err != nil {
		return err
	}
	if w.bill, err = sales.Stored(nil, nil); err != nil {
		return err
	}
	c, err := p.FindCustomerName(ctx, dbgen.FindCustomerNameParams{TenantID: p.Tenant, ID: r.CustomerID})
	if err != nil {
		return err
	}
	now, month := time.Now(), r.NextMonth
	w.way = wayOf(&r.Flow)
	w.o = dbgen.ListOrdersRow{ID: uuid.New(), Module: r.Module, Flow: &r.Flow, Stage: w.last(), CreatedAt: now, Title: r.Title + ", " + monthText(month), CustomerID: &r.CustomerID, Customer: c, AssigneeID: r.AssigneeID, SubscriptionID: &r.ID, BilledMonth: &month}
	if w.o.Charges, err = starting(p, r.Module, nil); err != nil {
		return err
	}
	if err := w.settle(r.Price); err != nil {
		return err
	}
	if err := w.insert(ctx, dayPrefix(p)); err != nil {
		return err
	}
	w.o.EarnedFrom, w.o.EarnedUntil, w.o.ClosedAt = &now, &now, &now
	if err := w.save(ctx); err != nil {
		return err
	}
	return workspace.Changed(p.SaveBillPlan(ctx, dbgen.SaveBillPlanParams{TenantID: p.Tenant, ID: r.ID, Title: r.Title, AssigneeID: r.AssigneeID, Price: r.Price, BillDay: r.BillDay, Status: r.Status, NextMonth: month.Next(true), ExpectedVersion: r.Version}))
}

// BillMonths membuat tagihan yang tanggalnya sudah sampai di satu ruang usaha. Tiap langganan punya transaksinya sendiri, jadi satu yang gagal tidak menahan yang lain.
func (s Service) BillMonths(ctx context.Context, tenant uuid.UUID, now time.Time) error {
	var due []dbgen.ListDueBillPlansRow
	if err := workspace.Behind(ctx, s.DB, tenant, func(ctx context.Context, w *workspace.Space) (err error) {
		if w.NotEnded() == nil {
			due, err = w.ListDueBillPlans(ctx, dbgen.ListDueBillPlansParams{TenantID: tenant, At: now})
		}
		return err
	}); err != nil {
		return err
	}
	for _, d := range due {
		// Server yang sempat mati menyusul semua bulannya, satu per satu.
		for more := true; more && ctx.Err() == nil; {
			err := error(nil)
			more, err = s.billDue(ctx, tenant, d, now)
			if err != nil {
				slog.ErrorContext(ctx, "tagihan bulanan belum bisa dibuat", "tenant", tenant, "subscription", d.ID, "error", err)
				break
			}
		}
	}
	return ctx.Err()
}

func (s Service) billDue(ctx context.Context, tenant uuid.UUID, d dbgen.ListDueBillPlansRow, now time.Time) (more bool, err error) {
	err = workspace.Behind(ctx, s.DB, tenant, func(ctx context.Context, x *workspace.Space) error {
		if err := x.LockShared(ctx, tenant); err != nil {
			return err
		}
		if err := x.LockPlace(ctx, d.OutletID); err != nil {
			return err
		}
		r, err := x.LockBillPlan(ctx, dbgen.LockBillPlanParams{TenantID: tenant, OutletID: d.OutletID, ID: d.ID})
		if err != nil {
			return err
		}
		p, err := x.Alone(ctx, d.BusinessID, d.OutletID, r.CreatedBy)
		if err != nil {
			return err
		}
		if r.Status != "active" || r.NextOn > money.DayOf(now.In(p.Zone())) || p.Writable() != nil {
			return nil
		}
		more = true
		return s.bill(ctx, p, r)
	})
	return more, err
}
