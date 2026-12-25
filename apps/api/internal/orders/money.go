package orders

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

var waiting = problem.Rule("WAITING_APPROVAL", "Diskonnya masih nunggu disetujui, jadi belum bisa dibayar.")

// receive menerima uang untuk satu kerjaan. Semua uang masuk lewat sini, supaya laci dan catatannya tidak pernah beda.
func (w *work) receive(ctx context.Context, n money.Rupiah, method string) error {
	o := &w.o
	if !w.p.Can(access.CashOperate) {
		return problem.Forbidden
	}
	if w.pending() {
		return waiting
	}
	if o.Paid+n > o.Total {
		return problem.Field("amount", "Lebih dari sisa tagihannya.")
	}
	what := "Uang muka "
	if o.Paid+n == o.Total {
		what = "Bayar "
	}
	if _, err := sales.Record(ctx, w.p, "A", dbgen.InsertSaleParams{Kind: "order_payment", Summary: workspace.Cut(what+o.Title, 2000), Total: n, CustomerID: o.CustomerID, OrderID: &o.ID}, method); err != nil {
		return err
	}
	o.Paid += n
	return nil
}

func (w *work) refund(ctx context.Context, n money.Rupiah, method, reason string) error {
	o := &w.o
	if !w.p.Can(access.CashOperate) {
		return problem.Forbidden
	}
	if n <= 0 || n > o.Paid {
		return errors.New("uang yang dibalikin tidak cocok")
	}
	if _, err := sales.Record(ctx, w.p, "R", dbgen.InsertSaleParams{Kind: "order_refund", Summary: workspace.Cut("Uang balik "+o.Title, 2000), Total: -n, CustomerID: o.CustomerID, OrderID: &o.ID, Note: &reason}, method); err != nil {
		return err
	}
	o.Paid -= n
	return nil
}

// deposit mencatat jaminan masuk dan keluar. Jaminan bukan penjualan, yang jadi penjualan cuma dendanya.
func (w *work) deposit(ctx context.Context, e industry.Effect) error {
	o := &w.o
	if e.Deposit == 0 && e.Penalty == 0 {
		return nil
	}
	if !w.p.Can(access.CashOperate) {
		field := "deposit"
		if e.Deposit < 0 {
			field = "method"
		}
		return problem.Field(field, noCash)
	}
	if e.Method == "" {
		return problem.Field("method", "Pilih dulu uangnya lewat apa.")
	}
	// Dendanya dicatat duluan, supaya uang di laci cuma perlu cukup untuk selisihnya.
	if e.Penalty > 0 {
		if _, err := sales.Record(ctx, w.p, "A", dbgen.InsertSaleParams{Kind: "sale", Summary: "Denda sewa " + o.Number, Total: e.Penalty, CustomerID: o.CustomerID, OrderID: &o.ID, Note: &e.Reason}, e.Method); err != nil {
			return err
		}
	}
	if e.Deposit == 0 {
		return nil
	}
	what := "Jaminan sewa "
	if e.Deposit < 0 {
		what = "Jaminan balik "
	}
	_, err := sales.Record(ctx, w.p, "J", dbgen.InsertSaleParams{Kind: "deposit", Summary: what + o.Number, Total: e.Deposit, CustomerID: o.CustomerID, OrderID: &o.ID}, e.Method)
	return err
}

// credit menahan pesanan yang membuat tagihan pelanggannya lewat batas. Pelanggannya dikunci, jadi dua cabang tidak sama-sama lolos.
func (w *work) credit(ctx context.Context) error {
	p, o := w.p, w.o
	if o.CustomerID == nil {
		return nil
	}
	c, err := p.LockCustomer(ctx, dbgen.LockCustomerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: *o.CustomerID})
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && c.CreditLimit == nil) {
		return nil
	}
	if err != nil {
		return err
	}
	till, err := p.SumDebt(ctx, dbgen.SumDebtParams{TenantID: p.Tenant, CustomerID: *o.CustomerID})
	if err != nil {
		return err
	}
	rest, err := p.SumOrderDebt(ctx, dbgen.SumOrderDebtParams{TenantID: p.Tenant, CustomerID: *o.CustomerID, SkipID: &o.ID})
	if err != nil {
		return err
	}
	if till+rest+o.Total-o.Paid > *c.CreditLimit {
		return problem.Rule("CREDIT_LIMIT", "Tagihan "+c.Name+" bakal lewat batasnya.")
	}
	return nil
}
