// Package purchasing mengurus belanja ke pemasok: pesan, terima, bayar, balikin, dan batalin.
package purchasing

import (
	"context"
	"errors"
	"slices"
	"strconv"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/cash"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

type Service struct{ DB *db.DB }

const (
	pageSize   = 100
	needAmount = "Isi jumlahnya pakai angka."
)

// order adalah satu belanja lengkap dengan hitungannya.
type order struct {
	dbgen.ListPurchasesRow
	lines    []dbgen.LoadPurchaseLinesRow
	payments []dbgen.LoadPurchasePaymentsRow
	returns  []dbgen.LoadPurchaseReturnsRow
	// total adalah nilai pesanannya, arrived yang sudah datang, back yang dikembalikan, paid yang sudah dibayar.
	total, arrived, back, paid money.Rupiah
}

// owed minus berarti uang kita masih di pemasok.
func (o *order) owed() money.Rupiah {
	if o.Status == "cancelled" {
		return 0
	}
	return o.arrived - o.back - o.paid
}

func load(ctx context.Context, p *workspace.Place, rows []dbgen.ListPurchasesRow) ([]*order, error) {
	out, by, ids := make([]*order, len(rows)), map[uuid.UUID]*order{}, make([]uuid.UUID, len(rows))
	if len(rows) == 0 {
		return out, nil
	}
	for i, r := range rows {
		out[i] = &order{ListPurchasesRow: r}
		by[r.ID], ids[i] = out[i], r.ID
	}
	lines, err := p.LoadPurchaseLines(ctx, dbgen.LoadPurchaseLinesParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, l := range lines {
		// Baris yang seluruhnya batal datang tidak ikut lagi.
		if l.Quantity == 0 {
			continue
		}
		o := by[l.PurchaseID]
		n, err := money.Part(l.Total, l.Quantity, l.Received)
		if err != nil {
			return nil, err
		}
		o.lines, o.total, o.arrived = append(o.lines, l), o.total+l.Total, o.arrived+n
	}
	payments, err := p.LoadPurchasePayments(ctx, dbgen.LoadPurchasePaymentsParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, x := range payments {
		o := by[x.PurchaseID]
		o.payments, o.paid = append(o.payments, x), o.paid+x.Amount
	}
	returns, err := p.LoadPurchaseReturns(ctx, dbgen.LoadPurchaseReturnsParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, x := range returns {
		o := by[x.PurchaseID]
		o.returns, o.back = append(o.returns, x), o.back+x.Value
	}
	return out, nil
}

func summarize(lines []dbgen.LoadPurchaseLinesRow, n func(dbgen.LoadPurchaseLinesRow) money.Qty) string {
	var s []string
	for _, l := range lines {
		if q := n(l); q > 0 {
			s = append(s, l.Name+" "+q.Text()+" "+l.Unit)
		}
	}
	return workspace.Cut(strings.Join(s, ", "), 2000)
}

func (o *order) view() contract.Purchase {
	x := contract.Purchase{Id: o.ID, At: o.UpdatedAt, SupplierId: o.SupplierID, Supplier: o.Supplier, Status: contract.PurchaseStatus(o.Status), DueOn: o.DueOn, Total: o.total,
		Summary: summarize(o.lines, func(l dbgen.LoadPurchaseLinesRow) money.Qty { return l.Quantity }),
		Lines:   []contract.PurchaseLine{}, Payments: []contract.PurchasePayment{}, Returns: []contract.PurchaseReturn{}}
	for _, l := range o.lines {
		x.Lines = append(x.Lines, contract.PurchaseLine{ProductId: l.ProductID, Name: l.Name, Unit: l.Unit, Quantity: l.Quantity, Total: l.Total, Received: l.Received, Returned: l.Returned})
	}
	for _, y := range o.payments {
		x.Payments = append(x.Payments, contract.PurchasePayment{At: y.CreatedAt, Amount: y.Amount, Method: contract.PurchasePaymentMethod(y.Method), Actor: y.Actor})
	}
	for _, y := range o.returns {
		x.Returns = append(x.Returns, contract.PurchaseReturn{At: y.CreatedAt, Reason: y.Reason, Value: y.Value, Summary: y.Summary})
	}
	return x
}

func find(ctx context.Context, p *workspace.Place, id uuid.UUID) (*order, error) {
	first, _ := workspace.ParsePage(nil)
	rows, err := p.ListPurchases(ctx, dbgen.ListPurchasesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: &p.Outlet.ID, ID: &id, Before: first.Before, BeforeID: first.ID, Size: 1})
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, access.ErrNotFound
	}
	all, err := load(ctx, p, rows)
	if err != nil {
		return nil, err
	}
	return all[0], nil
}

func (s Service) List(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string) (out contract.PurchasePage, err error) {
	out.Items = []contract.Purchase{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.PurchasesRead), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListPurchases(ctx, dbgen.ListPurchasesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: &p.Outlet.ID, Before: page.Before, BeforeID: page.ID, Size: pageSize})
		if err != nil {
			return err
		}
		all, err := load(ctx, p, rows)
		for _, o := range all {
			out.Items = append(out.Items, o.view())
			out.Next = workspace.Next(len(rows) == pageSize, o.UpdatedAt, o.ID)
		}
		return err
	})
	return out, err
}

// change menjalankan satu perubahan belanja sekali saja, lalu membaca ulang hasilnya.
func (s Service) change(ctx context.Context, c workspace.Caller, at workspace.At, operation string, id, key uuid.UUID, in any, fn func(context.Context, *workspace.Place, *order) error) (out contract.Purchase, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.PurchasesWrite), func(ctx context.Context, p *workspace.Place) error {
		if _, err := workspace.Once(ctx, p, operation, key, []any{id, in}, func() (uuid.UUID, error) {
			o, err := find(ctx, p, id)
			if err != nil {
				return id, err
			}
			return id, fn(ctx, p, o)
		}); err != nil {
			return err
		}
		o, err := find(ctx, p, id)
		if err == nil {
			out = o.view()
		}
		return err
	})
	return out, err
}

func (s Service) Add(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.AddPurchaseRequest) (out contract.Purchase, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.PurchasesWrite), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "purchase.add", key, in, func() (uuid.UUID, error) { return add(ctx, p, in) })
		if err != nil {
			return err
		}
		o, err := find(ctx, p, id)
		if err == nil {
			out = o.view()
		}
		return err
	})
	return out, err
}

func add(ctx context.Context, p *workspace.Place, in contract.AddPurchaseRequest) (id uuid.UUID, err error) {
	f := workspace.Form{}
	name, due := f.Text("supplier", in.Supplier, 80, "Belanja di mana?"), f.Day("due_on", in.DueOn, "Pilih tanggalnya.")
	const message = "Lengkapi barang, jumlah, dan harganya."
	if len(in.Lines) == 0 || len(in.Lines) > 200 {
		f.Wrong("lines", message)
	}
	ids := make([]uuid.UUID, len(in.Lines))
	for i, l := range in.Lines {
		ids[i] = l.ProductId
	}
	set, err := product.Load(ctx, p, ids)
	if err != nil {
		return id, err
	}
	id = uuid.New()
	lines := make([]dbgen.InsertPurchaseLinesParams, 0, len(in.Lines))
	var total money.Rupiah
	for i, l := range in.Lines {
		x := set[l.ProductId]
		n, price := f.Qty("lines", l.Quantity, message), f.Price("lines", l.Total, message)
		if x == nil || !x.Live() || x.Row.Kind == "service" || len(x.Contents) > 0 {
			f.Wrong("lines", message)
			continue
		}
		total += price
		lines = append(lines, dbgen.InsertPurchaseLinesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, PurchaseID: id, Position: int16(i), ProductID: x.ID, Name: x.Name, Unit: x.Unit, Ordered: n, OrderedTotal: price})
	}
	if err := f.Err(); err != nil {
		return id, err
	}
	// Dikunci sampai selesai, supaya dua cabang yang belanja di toko baru yang sama tidak mencatatnya dua kali.
	if err := p.LockShared(ctx); err != nil {
		return id, err
	}
	supplier, err := p.FindSupplierByName(ctx, dbgen.FindSupplierByNameParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Name: name})
	if errors.Is(err, pgx.ErrNoRows) {
		supplier = uuid.New()
		err = p.InsertSupplier(ctx, dbgen.InsertSupplierParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: supplier, Name: name})
	}
	if err != nil {
		return id, err
	}
	if err := p.InsertPurchase(ctx, dbgen.InsertPurchaseParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, SupplierID: supplier, DueOn: due, CreatedBy: p.Me()}); err != nil {
		return id, err
	}
	if err := workspace.Run(p.InsertPurchaseLines(ctx, lines).Exec); err != nil {
		return id, err
	}
	return id, p.Log(ctx, "purchase.add", id, nil, map[string]any{"supplier": name, "total": total, "lines": len(lines)})
}

func (o *order) open() bool { return o.Status == "ordered" || o.Status == "partial" }

// amounts membaca satu angka untuk tiap baris belanja. Minimal satu yang terisi, dan tidak boleh lewat batasnya.
func (o *order) amounts(in []string, limit func(dbgen.LoadPurchaseLinesRow) money.Qty) ([]money.Qty, bool) {
	out, some := make([]money.Qty, len(o.lines)), false
	if len(in) != len(o.lines) {
		return nil, false
	}
	for i, l := range o.lines {
		n, err := money.ParseQty(in[i])
		if err != nil || n > limit(l) {
			return nil, false
		}
		out[i], some = n, some || n > 0
	}
	return out, some
}

func ids(o *order) []uuid.UUID {
	out := make([]uuid.UUID, len(o.lines))
	for i, l := range o.lines {
		out[i] = l.ProductID
	}
	return out
}

func save(ctx context.Context, p *workspace.Place, l dbgen.LoadPurchaseLinesRow) error {
	return p.SetPurchaseLine(ctx, dbgen.SetPurchaseLineParams{TenantID: p.Tenant, PurchaseID: l.PurchaseID, Position: l.Position, Quantity: l.Quantity, Total: l.Total, Received: l.Received, Returned: l.Returned})
}

func status(ctx context.Context, p *workspace.Place, o *order, to string) error {
	return p.SetPurchaseStatus(ctx, dbgen.SetPurchaseStatusParams{TenantID: p.Tenant, ID: o.ID, Status: to})
}

func (s Service) Receive(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.ReceivePurchaseRequest) (contract.Purchase, error) {
	return s.change(ctx, c, at, "purchase.receive", id, key, in, func(ctx context.Context, p *workspace.Place, o *order) error {
		if !o.open() {
			return problem.Rule("ALREADY_DONE", "Belanjaan ini udah beres.")
		}
		left := func(l dbgen.LoadPurchaseLinesRow) money.Qty { return l.Quantity - l.Received }
		var got []money.Qty
		if in.Received == nil {
			for _, l := range o.lines {
				got = append(got, left(l))
			}
		} else {
			var ok bool
			if got, ok = o.amounts(*in.Received, left); !ok {
				return problem.Field("received", "Isi yang datang, nggak boleh lebih dari pesanannya.")
			}
		}
		set, err := product.Load(ctx, p, ids(o))
		if err != nil {
			return err
		}
		f, dates := workspace.Form{}, make([]*stock.Batch, len(o.lines))
		if in.Batches != nil {
			if len(*in.Batches) != len(o.lines) {
				return problem.Field("batches", "Belanjaannya udah berubah. Muat ulang dulu.")
			}
			for i, b := range *in.Batches {
				key := "batches." + strconv.Itoa(i)
				day, code := f.Day(key, b.ExpiresOn, "Pilih tanggalnya."), f.Text(key, b.Code, 40, "")
				if got[i] == 0 {
					continue
				}
				if p.On("kedaluwarsa") && day != nil && *day < p.Today() {
					f.Wrong(key, o.lines[i].Name+" udah lewat tanggalnya. Jangan diterima, ya.")
				}
				if day != nil || code != "" || len(set[o.lines[i].ProductID].Batches) > 0 {
					dates[i] = &stock.Batch{Code: code, ExpiresOn: day, Quantity: got[i]}
				}
			}
		}
		if err := f.Err(); err != nil {
			return err
		}
		event, done := stock.Event{ID: uuid.New(), Kind: "receive", Reason: "Belanja dari " + o.Supplier}, true
		for i, l := range o.lines {
			x := set[l.ProductID]
			if got[i] > 0 && !x.Live() {
				return problem.Rule("RESTORE_FIRST", l.Name+" ada di Sampah. Pulihin dulu, ya.")
			}
			before, err := money.Part(l.Total, l.Quantity, l.Received)
			if err != nil {
				return err
			}
			l.Received += got[i]
			after, err := money.Part(l.Total, l.Quantity, l.Received)
			if err != nil {
				return err
			}
			done = done && l.Received == l.Quantity
			if got[i] == 0 {
				continue
			}
			if err := save(ctx, p, l); err != nil {
				return err
			}
			var use []stock.Batch
			if dates[i] != nil {
				use = []stock.Batch{*dates[i]}
			}
			if err := product.Receive(ctx, p, event, i, x, got[i], after-before, use); err != nil {
				return err
			}
		}
		next := "partial"
		if done {
			next = "received"
		}
		if err := status(ctx, p, o, next); err != nil {
			return err
		}
		return p.Log(ctx, "purchase.receive", o.ID, map[string]any{"status": o.Status}, map[string]any{"status": next, "supplier": o.Supplier})
	})
}

// handlesMoney menjaga supaya yang mengurus barang belum tentu boleh memegang uangnya.
func handlesMoney(p *workspace.Place) error {
	if !p.Can(access.ExpensesCreate) || p.OwnOnly("pengeluaran") {
		return problem.Forbidden
	}
	return nil
}

// pay mencatat uang ke pemasok (plus) atau dari pemasok (minus).
func pay(ctx context.Context, p *workspace.Place, o *order, amount money.Rupiah, method string) error {
	id, kind := uuid.New(), "supplier"
	if amount < 0 {
		kind = "supplier_refund"
	}
	if err := p.InsertPurchasePayment(ctx, dbgen.InsertPurchasePaymentParams{TenantID: p.Tenant, PurchaseID: o.ID, ID: id, Amount: amount, Method: method, ActorID: p.Me()}); err != nil {
		return err
	}
	if err := cash.MoveIfCash(ctx, p, method, kind, -amount, id); err != nil {
		return err
	}
	return p.Log(ctx, "purchase.pay", o.ID, nil, map[string]any{"supplier": o.Supplier, "amount": amount, "method": method})
}

func (s Service) Pay(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.PayRequest) (contract.Purchase, error) {
	return s.change(ctx, c, at, "purchase.pay", id, key, in, func(ctx context.Context, p *workspace.Place, o *order) error {
		if err := handlesMoney(p); err != nil {
			return err
		}
		if o.Status == "cancelled" {
			return problem.Rule("ALREADY_DONE", "Belanjaan ini udah beres.")
		}
		f := workspace.Form{}
		n, method := f.Price("amount", in.Amount, needAmount), f.Method("method", string(in.Method))
		if n > o.total-o.back-o.paid {
			f.Wrong("amount", "Lebih dari sisa tagihannya.")
		}
		if err := f.Err(); err != nil {
			return err
		}
		return pay(ctx, p, o, n, method)
	})
}

func (s Service) Refund(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.PayRequest) (contract.Purchase, error) {
	return s.change(ctx, c, at, "purchase.refund", id, key, in, func(ctx context.Context, p *workspace.Place, o *order) error {
		if err := handlesMoney(p); err != nil {
			return err
		}
		f := workspace.Form{}
		n, method := f.Price("amount", in.Amount, needAmount), f.Method("method", string(in.Method))
		if n > o.paid-(o.total-o.back) {
			f.Wrong("amount", "Lebih dari uangmu yang masih di pemasok.")
		}
		if err := f.Err(); err != nil {
			return err
		}
		return pay(ctx, p, o, -n, method)
	})
}

func (s Service) Return(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.ReturnPurchaseRequest) (contract.Purchase, error) {
	return s.change(ctx, c, at, "purchase.return", id, key, in, func(ctx context.Context, p *workspace.Place, o *order) error {
		if o.Status != "partial" && o.Status != "received" {
			return problem.Rule("ALREADY_DONE", "Yang ini nggak bisa dibalikin dari sini. Betulin lewat hitung stok.")
		}
		f := workspace.Form{}
		reason := f.Text("reason", in.Reason, 200, "Tulis kenapa dibalikin.")
		n, ok := o.amounts(in.Quantities, func(l dbgen.LoadPurchaseLinesRow) money.Qty { return l.Received - l.Returned })
		if !ok {
			f.Wrong("quantities", "Isi jumlah yang dibalikin, nggak boleh lebih dari yang datang.")
		}
		if err := f.Err(); err != nil {
			return err
		}
		set, err := product.Load(ctx, p, ids(o))
		if err != nil {
			return err
		}
		var needs []stock.Need
		var total money.Rupiah
		have := map[uuid.UUID]money.Qty{}
		for i, l := range o.lines {
			if n[i] == 0 {
				continue
			}
			x := set[l.ProductID]
			if j := slices.IndexFunc(needs, func(y stock.Need) bool { return y.Item.ID == x.ID }); j >= 0 {
				needs[j].Qty += n[i]
			} else {
				needs = append(needs, stock.Need{Item: &x.Item, Qty: n[i]})
				have[x.ID] = x.Quantity
			}
			before, err := money.Part(l.Total, l.Quantity, l.Returned)
			if err != nil {
				return err
			}
			l.Returned += n[i]
			after, err := money.Part(l.Total, l.Quantity, l.Returned)
			if err != nil {
				return err
			}
			if err := save(ctx, p, l); err != nil {
				return err
			}
			value := after - before
			total += value
			// Keluarnya memakai harga beli asalnya, jadi modal rata-rata yang tersisa ikut dibetulkan.
			if have[x.ID] > n[i] && value > 0 {
				cost, err := money.Average(x.Row.Cost, have[x.ID], -value, -n[i])
				if err != nil {
					return err
				}
				if cost > 0 {
					x.Row.Cost = cost
					if err := p.SetProductCost(ctx, dbgen.SetProductCostParams{TenantID: p.Tenant, ID: x.ID, Cost: cost, Track: true}); err != nil {
						return err
					}
				}
			}
			have[x.ID] -= n[i]
		}
		event := stock.Event{ID: uuid.New(), Kind: "supplier_return", Reason: "Dibalikin ke " + o.Supplier}
		if err := stock.Take(ctx, p, event, needs, true); err != nil {
			return err
		}
		i := -1
		summary := summarize(o.lines, func(dbgen.LoadPurchaseLinesRow) money.Qty { i++; return n[i] })
		if err := p.InsertPurchaseReturn(ctx, dbgen.InsertPurchaseReturnParams{TenantID: p.Tenant, PurchaseID: o.ID, ID: event.ID, Reason: reason, Value: total, Summary: summary, ActorID: p.Me()}); err != nil {
			return err
		}
		return p.Log(ctx, "purchase.return", o.ID, nil, map[string]any{"supplier": o.Supplier, "value": total, "reason": reason})
	})
}

func (s Service) Cancel(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.CancelPurchaseRequest) (contract.Purchase, error) {
	return s.change(ctx, c, at, "purchase.cancel", id, key, in, func(ctx context.Context, p *workspace.Place, o *order) error {
		if !o.open() {
			return problem.Rule("ALREADY_DONE", "Yang udah datang nggak bisa dibatalin. Balikin ke pemasoknya, ya.")
		}
		// Yang sudah dibayar melebihi barang yang datang harus balik sekarang juga, supaya uangnya tidak menggantung.
		if over := o.paid - (o.arrived - o.back); over > 0 {
			f := workspace.Form{}
			if in.RefundMethod == nil {
				f.Wrong("refund_method", "Udah ada yang dibayar. Uangnya balik lewat apa?")
			} else {
				f.Method("refund_method", string(*in.RefundMethod))
			}
			if err := f.Err(); err != nil {
				return err
			}
			if err := pay(ctx, p, o, -over, string(*in.RefundMethod)); err != nil {
				return err
			}
		}
		next := "cancelled"
		if o.Status == "partial" {
			next = "received"
			for _, l := range o.lines {
				var err error
				if l.Total, err = money.Part(l.Total, l.Quantity, l.Received); err != nil {
					return err
				}
				l.Quantity = l.Received
				if err = save(ctx, p, l); err != nil {
					return err
				}
			}
		}
		if err := status(ctx, p, o, next); err != nil {
			return err
		}
		return p.Log(ctx, "purchase.cancel", o.ID, map[string]any{"status": o.Status, "supplier": o.Supplier}, map[string]any{"status": next})
	})
}
