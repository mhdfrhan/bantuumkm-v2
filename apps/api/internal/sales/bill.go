package sales

import (
	"context"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/workspace"
)

// Bill adalah keranjang yang sudah dihitung. Kerjaan memakainya supaya harga, diskon, dan batas potongannya satu hitungan dengan nota kasir.
type Bill struct{ b *bill }

// ApprovalNeeded dan PriceForbidden dikenali kerjaan lewat errors.Is.
var (
	ApprovalNeeded = approvalNeeded
	PriceForbidden = priceForbidden
)

func Price(ctx context.Context, p *workspace.Place, in contract.Cart, terms product.Terms) (*Bill, error) {
	b, err := composeWith(ctx, p, in, terms, false)
	if err != nil {
		return nil, err
	}
	return &Bill{b}, nil
}

// Stored menghitung lagi baris yang sudah disimpan memakai harga waktu disepakati, bukan harga di daftar barang sekarang.
func Stored(rows []dbgen.LoadOrderLinesRow, d *contract.Discount) (*Bill, error) {
	b := &bill{lines: make([]billLine, len(rows))}
	for i, r := range rows {
		l := billLine{out: r.StockOut, InsertSaleLinesParams: dbgen.InsertSaleLinesParams{Position: r.Position, ProductID: r.ProductID, Name: r.Name, Quantity: r.Quantity, Unit: r.Unit, Factor: r.Factor, Price: r.Price, ListPrice: r.ListPrice, PriceKind: r.PriceKind,
			DiscountKind: r.DiscountKind, DiscountValue: r.DiscountValue, NoteDiscount: r.NoteDiscount, Amount: r.Amount, BilledQuantity: r.BilledQuantity, Total: r.Total, Cost: r.Cost, Labor: r.Labor, RecipeVersion: r.RecipeVersion, Reason: r.Reason, Note: r.Note}}
		if err := l.reprice(); err != nil {
			return nil, err
		}
		b.lines[i] = l
	}
	return &Bill{b}, b.recount(d)
}

func joined(kind, value *string) *contract.Discount {
	if kind == nil || value == nil {
		return nil
	}
	return &contract.Discount{Kind: contract.DiscountKind(*kind), Value: *value}
}

// reprice menyusun lagi bahan hitungan satu baris dari kolom yang disimpan.
func (l *billLine) reprice() (err error) {
	l.priced = money.Line{Price: l.Price, Qty: l.Quantity, Amount: l.Amount}
	if l.BilledQuantity != nil {
		l.priced.Qty = *l.BilledQuantity
	}
	if _, l.priced.Discount, err = discount(joined(l.DiscountKind, l.DiscountValue)); err != nil {
		return err
	}
	list := l.Price
	if l.ListPrice != nil {
		list = *l.ListPrice
	}
	if l.gross, err = list.Times(l.priced.Qty); l.Amount != nil && l.ListPrice == nil {
		l.gross, err = *l.Amount, nil
	}
	return err
}

// Join menambah baris di belakang tanpa mengubah harga yang sudah ada.
func (x *Bill) Join(more *Bill) error {
	n := len(x.b.lines)
	for i, l := range more.b.lines {
		l.Position = int16(n + i)
		x.b.lines = append(x.b.lines, l)
	}
	return x.b.recount(x.b.discount)
}

func (x *Bill) SetDiscount(d *contract.Discount) error { return x.b.recount(d) }

// SetReceived menagih sebanyak yang benar-benar diterima. Harga satuan dan diskonnya tetap.
func (x *Bill) SetReceived(n []money.Qty) error {
	for i := range x.b.lines {
		l := &x.b.lines[i]
		if n[i] == l.Quantity {
			continue
		}
		if l.Amount != nil {
			v, err := part(*l.Amount, l.Quantity, n[i])
			if err != nil {
				return err
			}
			l.Amount = &v
		}
		if d := l.priced.Discount; d != nil && !d.Percent {
			cut, err := d.Of(money.Max)
			if err == nil {
				cut, err = part(cut, l.Quantity, n[i])
			}
			if err != nil {
				return err
			}
			v := cut.String()
			if l.DiscountValue = &v; cut == 0 {
				l.DiscountKind, l.DiscountValue = nil, nil
			}
		}
		billed := l.BilledQuantity
		l.BilledQuantity = nil
		if n[i] == 0 {
			l.BilledQuantity = new(money.Qty)
		} else {
			if l.PriceKind == "gift" && billed != nil {
				// Yang gratis ikut berkurang sebanding, jadi yang sampai sedikit tidak ditagih penuh.
				v, err := money.MulDiv(int64(*billed), int64(n[i]), int64(l.Quantity))
				if err != nil {
					return err
				}
				pay := money.Qty(v)
				l.BilledQuantity = &pay
			}
			l.Quantity = n[i]
		}
		if err := l.reprice(); err != nil {
			return err
		}
	}
	d := x.b.discount
	if d != nil && d.Kind != contract.DiscountKindPercent {
		// Diskon rupiah untuk seluruh pesanan tetap, asal tidak lebih dari yang jadi diterima.
		if err := x.b.recount(nil); err != nil {
			return err
		}
		if v, err := money.ParseRupiah(d.Value); err != nil || v > x.b.total {
			d = &contract.Discount{Kind: d.Kind, Value: x.b.total.String()}
		}
	}
	return x.b.recount(d)
}

func part(v money.Rupiah, all, n money.Qty) (money.Rupiah, error) {
	if n == 0 {
		return 0, nil
	}
	return money.Refund(v, all, 0, n)
}

// reset mengembalikan harga toko tanpa diskon, dipakai waktu potongannya ditolak.
func (x *Bill) reset() error {
	for i := range x.b.lines {
		l := &x.b.lines[i]
		if l.ListPrice != nil && *l.ListPrice > l.Price {
			l.Price, l.ListPrice = *l.ListPrice, nil
			l.Amount = nil
		}
		l.DiscountKind, l.DiscountValue = nil, nil
		if err := l.reprice(); err != nil {
			return err
		}
	}
	return x.b.recount(nil)
}

func (x *Bill) Total() money.Rupiah             { return x.b.total }
func (x *Bill) Gross() money.Rupiah             { return x.b.gross }
func (x *Bill) Discount() (kind, value *string) { return split(x.b.discount) }
func (x *Bill) Bp() int                         { return x.b.discountBp() }
func (x *Bill) Check(p *workspace.Place) error  { return x.b.check(p) }
func (x *Bill) Summary() string                 { return x.b.summary() }
func (x *Bill) Group() *uuid.UUID               { return x.b.group }
func (x *Bill) Set() product.Set                { return x.b.set }

// Out menandai semua barisnya sudah keluar stoknya.
func (x *Bill) Out() {
	for i := range x.b.lines {
		x.b.lines[i].out = true
	}
}

// Taken menjawab apakah stok satu baris sudah keluar.
func (x *Bill) Taken(i int) bool { return x.b.lines[i].out }

func (x *Bill) row(p *workspace.Place, order uuid.UUID, l billLine) dbgen.InsertOrderLinesParams {
	return dbgen.InsertOrderLinesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, OrderID: order, Position: l.Position, ProductID: l.ProductID, Name: l.Name, Quantity: l.Quantity, Unit: l.Unit, Factor: l.Factor,
		Price: l.Price, ListPrice: l.ListPrice, PriceKind: l.PriceKind, DiscountKind: l.DiscountKind, DiscountValue: l.DiscountValue, NoteDiscount: l.NoteDiscount, Amount: l.Amount, BilledQuantity: l.BilledQuantity, Total: l.Total,
		Cost: l.Cost, Labor: l.Labor, RecipeVersion: l.RecipeVersion, Reason: l.Reason, Note: l.Note, StockOut: l.out}
}

// Insert menulis baris mulai dari urutan ke-from, Save memperbarui yang sudah ada.
func (x *Bill) Insert(ctx context.Context, p *workspace.Place, order uuid.UUID, from int) error {
	rows := []dbgen.InsertOrderLinesParams{}
	for _, l := range x.b.lines[from:] {
		rows = append(rows, x.row(p, order, l))
	}
	if len(rows) == 0 {
		return nil
	}
	return workspace.Run(p.InsertOrderLines(ctx, rows).Exec)
}

func (x *Bill) Save(ctx context.Context, p *workspace.Place, order uuid.UUID) error {
	rows := make([]dbgen.UpdateOrderLinesParams, len(x.b.lines))
	for i, l := range x.b.lines {
		rows[i] = dbgen.UpdateOrderLinesParams{TenantID: p.Tenant, OrderID: order, Position: l.Position, Quantity: l.Quantity, BilledQuantity: l.BilledQuantity, Price: l.Price, ListPrice: l.ListPrice,
			DiscountKind: l.DiscountKind, DiscountValue: l.DiscountValue, NoteDiscount: l.NoteDiscount, Total: l.Total, StockOut: l.out, Amount: l.Amount}
	}
	if len(rows) == 0 {
		return nil
	}
	return workspace.Run(p.UpdateOrderLines(ctx, rows).Exec)
}

// Rows adalah bentuk yang sama dengan yang dibaca dari database.
func (x *Bill) Rows(order uuid.UUID) []dbgen.LoadOrderLinesRow {
	out := make([]dbgen.LoadOrderLinesRow, len(x.b.lines))
	for i, l := range x.b.lines {
		out[i] = dbgen.LoadOrderLinesRow{OrderID: order, Position: l.Position, ProductID: l.ProductID, Name: l.Name, Quantity: l.Quantity, Unit: l.Unit, Factor: l.Factor, Price: l.Price, ListPrice: l.ListPrice, PriceKind: l.PriceKind,
			DiscountKind: l.DiscountKind, DiscountValue: l.DiscountValue, NoteDiscount: l.NoteDiscount, Amount: l.Amount, BilledQuantity: l.BilledQuantity, Total: l.Total, Cost: l.Cost, Labor: l.Labor, RecipeVersion: l.RecipeVersion,
			Reason: l.Reason, Note: l.Note, StockOut: l.out}
	}
	return out
}

// Cut adalah seluruh potongannya dalam rupiah.
func (x *Bill) Cut() (sum money.Rupiah) {
	for _, l := range x.b.lines {
		sum += l.cut()
	}
	return sum
}

// Normalize membuang diskon nol dan menolak yang bentuknya salah.
func Normalize(d *contract.Discount) (*contract.Discount, error) {
	d, _, err := discount(d)
	return d, err
}

// LineOut tidak pernah membawa modal, siapa pun yang melihat.
func LineOut(l dbgen.LoadOrderLinesRow) contract.SaleLine {
	return lineOut(dbgen.LoadSaleLinesRow{Position: l.Position, ProductID: l.ProductID, Name: l.Name, Quantity: l.Quantity, Unit: l.Unit, Factor: l.Factor, Price: l.Price, ListPrice: l.ListPrice, PriceKind: l.PriceKind,
		DiscountKind: l.DiscountKind, DiscountValue: l.DiscountValue, NoteDiscount: l.NoteDiscount, Amount: l.Amount, BilledQuantity: l.BilledQuantity, Total: l.Total, Reason: l.Reason, Note: l.Note})
}
