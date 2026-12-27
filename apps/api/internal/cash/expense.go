package cash

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

func expenses(ctx context.Context, p *workspace.Place, page workspace.Page, id *uuid.UUID) (out contract.ExpensePage, err error) {
	out.Items = []contract.Expense{}
	rows, err := p.ListExpenses(ctx, dbgen.ListExpensesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Before: page.Before, BeforeID: page.ID, Size: pageSize})
	for _, r := range rows {
		out.Items = append(out.Items, contract.Expense{Id: r.ID, At: r.CreatedAt, Description: r.Description, Category: r.Category, Amount: r.Amount, Method: contract.ExpenseMethod(r.Method), Actor: r.Actor, RecurringId: r.RecurringID, OrderId: r.OrderID, CancelReason: r.CancelReason})
		out.Next = workspace.Next(len(rows) == pageSize, r.CreatedAt, r.ID)
	}
	return out, err
}

func oneExpense(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.Expense, error) {
	first, _ := workspace.ParsePage(nil)
	page, err := expenses(ctx, p, first, &id)
	if err != nil {
		return contract.Expense{}, err
	}
	if len(page.Items) == 0 {
		return contract.Expense{}, access.ErrNotFound
	}
	return page.Items[0], nil
}

func (s Service) Expenses(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string) (out contract.ExpensePage, err error) {
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.ExpensesRead), func(ctx context.Context, p *workspace.Place) error {
		out, err = expenses(ctx, p, page, nil)
		return err
	})
	return out, err
}

func (s Service) AddExpense(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.AddExpenseRequest) (out contract.Expense, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.ExpensesCreate), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "expense.add", key, in, func() (id uuid.UUID, err error) {
			f := workspace.Form{}
			what, group, n, method := f.Text("description", in.Description, 100, "Uangnya buat apa?"), f.Text("category", in.Category, 40, ""), f.Price("amount", in.Amount, needAmount), f.Method("method", string(in.Method))
			if err := f.Err(); err != nil {
				return id, err
			}
			if in.RecurringId != nil {
				if err := advance(ctx, p, *in.RecurringId); err != nil {
					return id, err
				}
			}
			if in.OrderId != nil {
				if _, err := p.FindOrderRef(ctx, dbgen.FindOrderRefParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: *in.OrderId}); errors.Is(err, pgx.ErrNoRows) {
					return id, problem.Field("order_id", "Kerjaannya udah nggak ada.")
				} else if err != nil {
					return id, err
				}
			}
			return Spend(ctx, p, dbgen.InsertExpenseParams{Description: what, Category: group, Amount: n, Method: method, RecurringID: in.RecurringId, OrderID: in.OrderId})
		})
		if err != nil {
			return err
		}
		out, err = oneExpense(ctx, p, id)
		return err
	})
	return out, err
}

// Spend mencatat satu pengeluaran dan mengurangi lacinya. Izinnya diperiksa yang memanggil.
func Spend(ctx context.Context, p *workspace.Place, x dbgen.InsertExpenseParams) (uuid.UUID, error) {
	x.TenantID, x.BusinessID, x.OutletID, x.ID, x.ActorID = p.Tenant, p.Business.ID, p.Outlet.ID, uuid.New(), p.Me()
	if err := p.InsertExpense(ctx, x); err != nil {
		return x.ID, err
	}
	if x.Method == "cash" {
		// Waktu kasirnya tutup, uangnya bukan dari laci, jadi laci tidak ikut berkurang.
		d, err := Find(ctx, p)
		if err != nil {
			return x.ID, err
		}
		if d != nil {
			if err := d.Move(ctx, p, "expense", -x.Amount, x.ID, ""); err != nil {
				return x.ID, err
			}
		}
	}
	if err := p.Log(ctx, "expense.add", x.ID, nil, map[string]any{"description": x.Description, "amount": x.Amount, "method": x.Method}); err != nil {
		return x.ID, err
	}
	big, err := p.FindBigExpense(ctx, dbgen.FindBigExpenseParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
	if err != nil || x.Amount < big {
		return x.ID, err
	}
	return x.ID, notify.Tell(ctx, p, notify.Event{Kind: notify.BigExpense, Key: x.ID.String(), Title: "Pengeluaran " + x.Amount.Text() + " dicatat", Summary: "Buat " + x.Description + ", dicatat " + p.Actor.Name, Module: "pengeluaran",
		Details: []notify.Detail{{Label: "Buat apa", Value: x.Description}, {Label: "Jumlah", Value: x.Amount.Text()}, {Label: "Dicatat oleh", Value: p.Actor.Name}}})
}

// unslip membatalkan slip gajinya, jadi bulan itu bisa dibayar lagi. Komisinya dibalikin unpay.
func unslip(ctx context.Context, p *workspace.Place, expense uuid.UUID) error {
	n, err := p.VoidPayslip(ctx, dbgen.VoidPayslipParams{TenantID: p.Tenant, ExpenseID: expense})
	if err != nil || n == 0 {
		return err
	}
	if !p.IsOwner() {
		return problem.Rule("OWNER_ONLY", "Ini bayaran gaji, jadi cuma pemilik yang bisa batalin.")
	}
	return p.Log(ctx, "payslip.void", expense, nil, nil)
}

// unpay mengembalikan komisi yang pembayarannya dibatalkan jadi belum dibayar. Pengeluaran biasa tidak kena apa-apa.
func unpay(ctx context.Context, p *workspace.Place, expense uuid.UUID) error {
	x, err := p.FindCommissionPayment(ctx, dbgen.FindCommissionPaymentParams{TenantID: p.Tenant, ExpenseID: expense})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	if !p.IsOwner() {
		return problem.Rule("OWNER_ONLY", "Ini bayaran komisi, jadi cuma pemilik yang bisa batalin.")
	}
	n := int64(x.Amount)
	if err := p.AddCommission(ctx, dbgen.AddCommissionParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, MemberID: x.MemberID, Amount: n}); err != nil {
		return err
	}
	return p.InsertCommissionEntry(ctx, dbgen.InsertCommissionEntryParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, MemberID: x.MemberID, PaymentID: &x.ID, Kind: "void", Amount: n})
}

// CancelExpense tidak menghapus catatannya. Uangnya balik ke laci cuma kalau kasir yang mengeluarkannya masih buka.
func (s Service) CancelExpense(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.ReasonRequest) (out contract.Expense, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.ExpensesCreate), func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "expense.cancel", key, []any{id, in}, func() (uuid.UUID, error) {
			x, err := oneExpense(ctx, p, id)
			if err != nil {
				return id, err
			}
			f := workspace.Form{}
			reason := f.Text("reason", in.Reason, 200, "Tulis alasannya biar gampang dicek nanti.")
			if err := f.Err(); err != nil {
				return id, err
			}
			me := p.Me()
			n, err := p.CancelExpense(ctx, dbgen.CancelExpenseParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, CancelledBy: &me, CancelReason: &reason})
			if err != nil {
				return id, err
			}
			if n == 0 {
				return id, problem.Rule("ALREADY_DONE", "Udah dibatalin sebelumnya.")
			}
			if err := unslip(ctx, p, id); err != nil {
				return id, err
			}
			if err := unpay(ctx, p, id); err != nil {
				return id, err
			}
			if err := putBack(ctx, p, id); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "expense.cancel", id, map[string]any{"description": x.Description, "amount": x.Amount}, map[string]any{"reason": reason})
		})
		if err != nil {
			return err
		}
		out, err = oneExpense(ctx, p, id)
		return err
	})
	return out, err
}

func putBack(ctx context.Context, p *workspace.Place, expense uuid.UUID) error {
	d, err := Find(ctx, p)
	if err != nil || d == nil {
		return err
	}
	m, err := p.FindCashMovement(ctx, dbgen.FindCashMovementParams{TenantID: p.Tenant, Kind: "expense", SourceID: expense})
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && m.ShiftID != d.Shift.ID) {
		return nil
	}
	if err != nil {
		return err
	}
	return d.Move(ctx, p, "expense_cancel", -m.Amount, expense, "")
}

/* Biaya rutin */

func recurring(r dbgen.FindRecurringRow) contract.Recurring {
	return contract.Recurring{Id: r.ID, Description: r.Description, Category: r.Category, Amount: r.Amount, Every: contract.RecurringEvery(r.Every), NextOn: r.NextOn, Version: r.Version}
}

func findRecurring(ctx context.Context, p *workspace.Place, id uuid.UUID) (dbgen.FindRecurringRow, error) {
	return p.FindRecurring(ctx, dbgen.FindRecurringParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
}

func saveRecurring(ctx context.Context, p *workspace.Place, r dbgen.FindRecurringRow) error {
	return workspace.Changed(p.UpdateRecurring(ctx, dbgen.UpdateRecurringParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: r.ID, Description: r.Description, Category: r.Category, Amount: r.Amount, Every: r.Every, NextOn: r.NextOn, ExpectedVersion: r.Version}))
}

// advance memajukan tanggal berikutnya waktu biayanya sudah dibayar.
func advance(ctx context.Context, p *workspace.Place, id uuid.UUID) error {
	r, err := findRecurring(ctx, p, id)
	if err != nil {
		return err
	}
	r.NextOn = r.NextOn.Next(r.Every == "month")
	return saveRecurring(ctx, p, r)
}

func (s Service) Recurring(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.RecurringList, err error) {
	out.Items = []contract.Recurring{}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.ExpensesRead), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListRecurring(ctx, dbgen.ListRecurringParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		for _, r := range rows {
			out.Items = append(out.Items, recurring(dbgen.FindRecurringRow(r)))
		}
		return err
	})
	return out, err
}

func checkRecurring(in contract.RecurringInput) (r dbgen.FindRecurringRow, err error) {
	f := workspace.Form{}
	r = dbgen.FindRecurringRow{Description: f.Text("description", in.Description, 100, "Uangnya buat apa?"), Category: f.Text("category", in.Category, 40, ""), Amount: f.Price("amount", in.Amount, needAmount), Every: string(in.Every)}
	if in.Every != "week" && in.Every != "month" {
		f.Wrong("every", "Pilih tiap minggu atau tiap bulan.")
	}
	if d := f.Day("next_on", &in.NextOn, "Pilih tanggalnya."); d != nil {
		r.NextOn = *d
	} else {
		f.Wrong("next_on", "Pilih tanggalnya.")
	}
	return r, f.Err()
}

func (s Service) AddRecurring(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.RecurringInput) (out contract.Recurring, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.ExpensesCreate), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "recurring.add", key, in, func() (uuid.UUID, error) {
			r, err := checkRecurring(in)
			if err != nil {
				return uuid.Nil, err
			}
			rows, err := p.ListRecurring(ctx, dbgen.ListRecurringParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
			if err != nil {
				return uuid.Nil, err
			}
			if len(rows) >= 200 {
				return uuid.Nil, problem.Rule("TOO_MANY", "Biaya rutinnya udah 200. Hapus dulu yang nggak dipakai.")
			}
			id := uuid.New()
			return id, p.InsertRecurring(ctx, dbgen.InsertRecurringParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, Description: r.Description, Category: r.Category, Amount: r.Amount, Every: r.Every, NextOn: r.NextOn})
		})
		if err != nil {
			return err
		}
		r, err := findRecurring(ctx, p, id)
		out = recurring(r)
		return err
	})
	return out, err
}

func (s Service) EditRecurring(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.RecurringInput) (out contract.Recurring, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.ExpensesCreate), func(ctx context.Context, p *workspace.Place) error {
		old, err := findRecurring(ctx, p, id)
		if err != nil {
			return err
		}
		r, err := checkRecurring(in)
		if err != nil {
			return err
		}
		if in.ExpectedVersion == nil {
			return problem.Conflict
		}
		r.ID, r.Version = id, *in.ExpectedVersion
		if err := saveRecurring(ctx, p, r); err != nil {
			return err
		}
		r.Version++
		out = recurring(r)
		if old.Amount == r.Amount {
			return nil
		}
		return p.Log(ctx, "recurring.edit", id, map[string]money.Rupiah{"amount": old.Amount}, map[string]money.Rupiah{"amount": r.Amount})
	})
	return out, err
}

func (s Service) DeleteRecurring(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.ExpensesCreate), func(ctx context.Context, p *workspace.Place) error {
		r, err := findRecurring(ctx, p, id)
		if err != nil {
			return err
		}
		if err := workspace.Changed(p.TrashRecurring(ctx, dbgen.TrashRecurringParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, DeletedBy: &p.User})); err != nil {
			return err
		}
		return p.Log(ctx, "recurring.delete", id, map[string]any{"description": r.Description}, nil)
	})
}

func (s Service) trash(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, purge bool, fn func(context.Context, *workspace.Place) error) error {
	t := workspace.Trashed{Tenant: tenant, Business: business, ID: id, Code: access.ExpensesCreate, Purge: purge}
	return workspace.OpenTrash(ctx, s.DB, c, t, func(ctx context.Context, w *workspace.Space) (uuid.UUID, error) {
		r, err := w.FindDeletedRecurring(ctx, dbgen.FindDeletedRecurringParams{TenantID: tenant, BusinessID: business, ID: id})
		return r.OutletID, err
	}, fn)
}

func (s Service) RestoreRecurring(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, false, func(ctx context.Context, p *workspace.Place) error {
		if err := workspace.Changed(p.Queries.RestoreRecurring(ctx, dbgen.RestoreRecurringParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "recurring.restore", id, nil, nil)
	})
}

func (s Service) PurgeRecurring(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, true, func(ctx context.Context, p *workspace.Place) error {
		if err := workspace.Changed(p.Queries.PurgeRecurring(ctx, dbgen.PurgeRecurringParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "recurring.purge", id, nil, nil)
	})
}
