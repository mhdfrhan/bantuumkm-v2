// Package sales mengurus nota: hitung keranjang, jual, keranjang yang disimpan, persetujuan harga, uang kembali, dan tautan nota.
//
// Harga, diskon, dan modal selalu dihitung di sini dari daftar barang. Angka dari layar cuma dipakai untuk mencocokkan.
package sales

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/workspace"
)

type Service struct {
	DB  *db.DB
	Box *secret.Box
	// Kitchen kosong berarti nota tidak pernah jadi tiket dapur.
	Kitchen Kitchen
}

// Kitchen diberi tahu waktu nota jadi dan waktu isinya dikembalikan semua. Keduanya jalan di transaksi notanya.
type Kitchen interface {
	Sold(ctx context.Context, p *workspace.Place, sale uuid.UUID, b *Bill, details *map[string]string, way *catalog.Flow) error
	Refunded(ctx context.Context, p *workspace.Place, sale uuid.UUID, reason string) error
}

var (
	priceForbidden = problem.New(403, "FORBIDDEN", "Peranmu belum boleh ganti harga. Minta izin ke pemilik, ya.")
	// Pesannya sengaja tidak menyebut modal, supaya modalnya tidak tertebak.
	approvalNeeded = problem.RuleField("APPROVAL_NEEDED", "Harga ini perlu persetujuan. Tulis alasannya, nanti atasanmu yang cek.", "reason", "Tulis alasannya.")
)

func badLine(message string) error { return problem.Field("lines", message) }

// bill adalah keranjang yang sudah dihitung.
type bill struct {
	set      product.Set
	lines    []billLine
	discount *contract.Discount
	gross    money.Rupiah
	total    money.Rupiah
	// points adalah poin yang dipakai. total sudah dikurangi ini.
	points money.Rupiah
	// charges adalah layanan, ongkir, pajak, dan pembulatan. total di atas cuma barangnya.
	charges  money.Charges
	customer *dbgen.FindCustomerGroupRow
	// group adalah harga siapa yang dipakai: aplikasi pesan antar atau kelompok pelanggannya.
	group *uuid.UUID
	// settled berarti barangnya telanjur keluar dan uangnya telanjur diterima, jadi tanggal kedaluwarsa dan beli minimal tidak lagi menahan.
	settled bool
}

type billLine struct {
	dbgen.InsertSaleLinesParams
	gross  money.Rupiah
	priced money.Line
	out    bool // stoknya sudah keluar, cuma dipakai baris kerjaan
}

func (l billLine) bargained() bool { return l.ListPrice != nil }

// cut adalah potongan dari harga normal, termasuk karena ditawar. Poin tidak ikut, dan hasilnya tidak pernah minus.
func (l billLine) cut() money.Rupiah { return max(l.gross-l.Total-l.Points, 0) }

// discount membuang diskon nol dan menolak jenis yang tidak dikenal.
func discount(d *contract.Discount) (*contract.Discount, *money.Discount, error) {
	if d == nil || d.Value == "" {
		return nil, nil, nil
	}
	if !d.Kind.Valid() {
		return nil, nil, problem.Field("discount", "Pilih diskonnya persen atau rupiah.")
	}
	if strings.Trim(d.Value, "0.") == "" {
		return nil, nil, nil
	}
	return d, &money.Discount{Percent: d.Kind == contract.DiscountKindPercent, Value: d.Value}, nil
}

func split(d *contract.Discount) (kind, value *string) {
	if d == nil {
		return nil, nil
	}
	k := string(d.Kind)
	return &k, &d.Value
}

func tooBig(message string) error {
	return problem.RuleField("DISCOUNT_TOO_BIG", message, "discount", "Kelewat besar.")
}

func compose(ctx context.Context, p *workspace.Place, in contract.Cart) (*bill, error) {
	return composeOn(ctx, p, in, p.Today(), false)
}

func composeOn(ctx context.Context, p *workspace.Place, in contract.Cart, day money.Day, settled bool) (*bill, error) {
	return composeWith(ctx, p, in, product.Terms{Today: day}, settled)
}

// composeWith menghitung dengan promo dan tanggal kedaluwarsa di hari barangnya dijual.
func composeWith(ctx context.Context, p *workspace.Place, in contract.Cart, terms product.Terms, settled bool) (*bill, error) {
	b := &bill{settled: settled}
	if len(in.Lines) == 0 {
		return nil, badLine("Keranjangnya masih kosong.")
	}
	if len(in.Lines) > 200 {
		return nil, badLine("Satu nota paling banyak 200 baris.")
	}
	terms.Tiered = p.On("harga_bertingkat")
	if in.CustomerId != nil {
		c, err := p.FindCustomerGroup(ctx, dbgen.FindCustomerGroupParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: *in.CustomerId})
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, problem.Field("customer_id", "Pelanggannya udah nggak ada.")
		}
		if err != nil {
			return nil, err
		}
		b.customer, terms.Group, b.group = &c, c.PriceGroupID, c.PriceGroupID
	}
	if in.ChannelId != nil {
		groups, err := p.ListPriceGroups(ctx, p.Tenant)
		if err != nil {
			return nil, err
		}
		for _, g := range groups {
			if g.ID == *in.ChannelId && g.IsChannel && g.BusinessID == p.Business.ID {
				terms.Channel, b.group = &g.ID, &g.ID
			}
		}
		if terms.Channel == nil {
			return nil, problem.Field("channel_id", "Harga aplikasinya udah nggak ada. Pilih lagi, ya.")
		}
	}
	ids := make([]uuid.UUID, len(in.Lines))
	for i, l := range in.Lines {
		ids[i] = l.ProductId
	}
	var err error
	if b.set, err = product.Load(ctx, p, ids); err != nil {
		return nil, err
	}
	b.lines = make([]billLine, len(in.Lines))
	for i, l := range in.Lines {
		if b.lines[i], b.lines[i].priced, err = b.line(p, l, terms); err != nil {
			return nil, err
		}
		b.lines[i].Position = int16(i)
	}
	return b, b.recount(in.Discount)
}

// recount membagi diskon nota ke semua barisnya. Dipanggil ulang tiap baris atau diskonnya berubah.
func (b *bill) recount(d *contract.Discount) (err error) {
	priced := make([]money.Line, len(b.lines))
	for i, l := range b.lines {
		priced[i] = l.priced
	}
	if _, err := money.NewNote(priced, nil); err != nil {
		return noteError(err, "Diskonnya nggak boleh lebih dari harganya.")
	}
	var whole *money.Discount
	if b.discount, whole, err = discount(d); err != nil {
		return err
	}
	note, err := money.NewNote(priced, whole)
	if err != nil {
		return noteError(err, "Diskonnya nggak boleh lebih dari totalnya.")
	}
	b.gross = 0
	for i, n := range note.Lines {
		b.lines[i].Total, b.lines[i].NoteDiscount = n.Total, n.NoteDiscount
		if b.gross += b.lines[i].gross; b.gross > money.Max {
			return money.ErrTooLarge
		}
	}
	b.total = note.Total
	return nil
}

func noteError(err error, message string) error {
	if errors.Is(err, money.ErrDiscount) {
		return tooBig(message)
	}
	return err
}

func (b *bill) line(p *workspace.Place, in contract.CartLine, terms product.Terms) (l billLine, m money.Line, err error) {
	x, u, ok := b.set.Unit(in.ProductId, in.UnitId)
	if !ok || !x.Live() {
		return l, m, badLine("Ada barang yang udah berubah. Hapus dari keranjang, terus pilih lagi.")
	}
	n, err := money.ParseQty(in.Quantity)
	if in.Amount == nil && (err != nil || n == 0) {
		return l, m, badLine("Ada barang yang jumlahnya belum benar.")
	}
	if p.On("kedaluwarsa") && !b.settled {
		today := terms.Today
		if x.Tracked && x.Quantity > 0 && x.Sellable(today) == 0 || !x.Tracked && x.Row.ExpiresOn != nil && *x.Row.ExpiresOn < today {
			return l, m, problem.Rule("EXPIRED", x.Name+" udah lewat tanggalnya, jangan dijual ya.")
		}
	}
	f := workspace.Form{}
	if in.Amount != nil {
		n = 0
		v := f.Price("lines", *in.Amount, "Isi uangnya pakai angka.")
		m.Amount = &v
	}
	list, kind := x.Price(u, n, terms)
	price := list
	if in.Price != nil {
		price = f.Price("lines", *in.Price, "Isi harganya pakai angka.")
	}
	// Harga yang ditawar tidak digabung dengan promo gratis.
	pay, gift := x.Gift(u, n, terms)
	if gift = gift && in.Amount == nil && (x.Row.MinQuantity == nil || n >= *x.Row.MinQuantity) && (in.Price == nil || price == u.Price); gift {
		list, kind, price = u.Price, "gift", u.Price
	}
	l.Reason, l.Note = f.Maybe("lines", in.Reason, 160), f.Maybe("lines", in.Note, 80)
	if err = f.Err(); err != nil {
		return l, m, err
	}
	if price != list {
		if l.Reason == nil {
			return l, m, problem.RuleField("REASON_NEEDED", "Tulis dulu kenapa harga "+x.Name+" beda.", "reason", "Tulis alasannya.")
		}
		l.ListPrice = &list
	}
	if m.Amount != nil {
		// Pembeli minta senilai uang tertentu. Uangnya pas, jumlahnya mengikuti.
		q, err := money.MulDiv(int64(*m.Amount), 1000, int64(price))
		if err != nil {
			return l, m, err
		}
		if n = money.Qty(q); n == 0 {
			return l, m, badLine("Uangnya kurang buat beli " + x.Name + ".")
		}
	} else if min := x.Row.MinQuantity; min != nil && !b.settled && !terms.Agreed && u.Factor == 1000 && n < *min {
		l.BilledQuantity = min
	} else if gift {
		l.BilledQuantity = &pay
	}
	m.Price, m.Qty = price, n
	if l.BilledQuantity != nil {
		m.Qty = *l.BilledQuantity
	}
	var d *contract.Discount
	if d, m.Discount, err = discount(in.Discount); err != nil {
		return l, m, err
	}
	if l.gross, err = list.Times(m.Qty); err != nil {
		return l, m, err
	}
	if m.Amount != nil && l.ListPrice == nil {
		l.gross = *m.Amount
	}
	l.TenantID, l.BusinessID, l.OutletID, l.ProductID, l.Name, l.Quantity, l.Unit, l.Factor = p.Tenant, p.Business.ID, p.Outlet.ID, x.ID, x.Name, n, u.Name, u.Factor
	l.Price, l.PriceKind, l.Amount, l.RecipeVersion = price, kind, m.Amount, x.Row.RecipeVersion
	l.DiscountKind, l.DiscountValue = split(d)
	if c, ok := b.set.Cost(x); ok && c > 0 {
		if c, err = c.Scale(u.Factor); err != nil {
			return l, m, err
		}
		l.Cost = &c
	}
	if c := x.Labor(); c > 0 {
		if c, err = c.Scale(u.Factor); err != nil {
			return l, m, err
		}
		l.Labor = &c
	}
	return l, m, nil
}

// charge menghitung tambahannya. tunai berarti seluruhnya dibayar tunai, jadi boleh dibulatkan.
func (b *bill) charge(p *workspace.Place, goods, delivery money.Rupiah, cash bool) (c money.Charges, due money.Rupiah, err error) {
	r := p.Business.Charges()
	if c, err = r.Apply(goods, delivery); err != nil {
		return nil, 0, err
	}
	c = c.Solid()
	if due = goods + c.Sum(""); cash {
		n := r.Rounded(due)
		c, due = c.Round(n), due+n
	}
	return c, due, nil
}

// discountBp adalah potongan terbesar di satu baris, per seratus persen dan dibulatkan ke atas, supaya batas 10% tidak bocor.
func (b *bill) discountBp() (bp int) {
	for _, l := range b.lines {
		if l.gross > 0 {
			n, _ := money.CeilDiv(int64(l.cut()), 10_000, int64(l.gross))
			bp = max(bp, int(n))
		}
	}
	return bp
}

// check mengembalikan nil kalau orang ini boleh menjual dengan harga itu tanpa bertanya.
func (b *bill) check(p *workspace.Place) error {
	if p.IsOwner() {
		return nil
	}
	below := false
	for _, l := range b.lines {
		if l.bargained() && !p.Special(access.Price) {
			return priceForbidden
		}
		if l.Cost != nil && l.Total < l.gross {
			cost, err := l.Cost.Times(l.Quantity)
			if err != nil {
				return err
			}
			below = below || l.Total < cost
		}
	}
	if below || b.discountBp() > p.MaxDiscountPct()*100 {
		return approvalNeeded
	}
	return nil
}

func (b *bill) summary() string {
	s := make([]string, len(b.lines))
	for i, l := range b.lines {
		s[i] = l.Name + " " + l.Quantity.Text() + " " + l.Unit
	}
	return workspace.Cut(strings.Join(s, ", "), 2000)
}

// fingerprint mengikat persetujuan ke isi yang menentukan harga dan totalnya. Berubah sedikit saja, harus minta lagi.
func fingerprint(in contract.Cart, total money.Rupiah) ([]byte, error) {
	type part struct {
		Product, Unit           uuid.UUID
		Quantity, Price, Amount string
		Discount                *contract.Discount
	}
	parts := make([]part, len(in.Lines))
	for i, l := range in.Lines {
		d, _, err := discount(l.Discount)
		if err != nil {
			return nil, err
		}
		n, _ := money.ParseQty(l.Quantity)
		parts[i] = part{l.ProductId, l.UnitId, n.String(), workspace.Str(l.Price), workspace.Str(l.Amount), d}
	}
	d, _, err := discount(in.Discount)
	if err != nil {
		return nil, err
	}
	raw, err := json.Marshal([]any{parts, d, in.CustomerId, in.ChannelId, total})
	sum := sha256.Sum256(raw)
	return sum[:], err
}

// lineOut tidak pernah membawa modal, siapa pun yang melihat.
func lineOut(l dbgen.LoadSaleLinesRow) contract.SaleLine {
	x := contract.SaleLine{ProductId: l.ProductID, Name: l.Name, Quantity: l.Quantity, Unit: l.Unit, Factor: l.Factor, Price: l.Price, ListPrice: l.ListPrice, PriceKind: contract.SaleLinePriceKind(l.PriceKind),
		NoteDiscount: l.NoteDiscount, Amount: l.Amount, BilledQuantity: l.BilledQuantity, Total: l.Total, Returned: l.Returned, Reason: l.Reason, Note: l.Note}
	if l.Points > 0 {
		x.Points = &l.Points
	}
	if l.DiscountKind != nil {
		x.Discount = &contract.Discount{Kind: contract.DiscountKind(*l.DiscountKind), Value: *l.DiscountValue}
	}
	return x
}

func (s Service) Quote(ctx context.Context, c workspace.Caller, at workspace.At, in contract.Cart) (out contract.Quote, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		b, err := compose(ctx, p, in)
		if err != nil {
			return err
		}
		delivery, err := p.Delivery(in.Delivery, 0)
		if err != nil {
			return err
		}
		charges, due, err := b.charge(p, b.total, delivery, false)
		if err != nil {
			return err
		}
		out = contract.Quote{Gross: b.gross, Total: b.total, Charges: charges, Due: due, CashDue: due + p.Business.Charges().Rounded(due), DiscountBp: b.discountBp(), NeedsApproval: b.check(p) != nil}
		for _, l := range b.lines {
			out.Lines = append(out.Lines, lineOut(dbgen.LoadSaleLinesRow{Position: l.Position, ProductID: l.ProductID, Name: l.Name, Quantity: l.Quantity, Unit: l.Unit, Factor: l.Factor, Price: l.Price, ListPrice: l.ListPrice, PriceKind: l.PriceKind,
				DiscountKind: l.DiscountKind, DiscountValue: l.DiscountValue, NoteDiscount: l.NoteDiscount, Amount: l.Amount, BilledQuantity: l.BilledQuantity, Total: l.Total, Reason: l.Reason, Note: l.Note}))
		}
		return nil
	})
	return out, err
}
