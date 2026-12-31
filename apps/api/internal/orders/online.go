package orders

import (
	"context"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

// Pesanan dari toko online. Harganya dihitung dan kerjaannya dibuat lewat jalan yang sama dengan pesanan yang dicatat staf.
const (
	OnlineBoard = catalog.OnlineBoard
)

var soldOut = problem.Rule("OUT_OF_STOCK", "Stoknya nggak cukup buat sebanyak itu. Kurangi dulu, ya.")

// OnlineLine adalah satu barang yang dipilih pembeli.
type OnlineLine struct {
	Product, Unit uuid.UUID
	Name          string
	Quantity      int
	Note          string
	// Price dan Total adalah harga yang dilihat pembeli waktu memesan.
	Price, Total money.Rupiah
}

var agreedReason = "Harga waktu dipesan"

// agree memasang harga yang dulu disepakati pembeli, jadi harga atau promo yang diganti sesudahnya tidak mengubah tagihannya.
func agree(cart contract.Cart, lines []OnlineLine) contract.Cart {
	for i, l := range lines {
		x, price := &cart.Lines[i], l.Price.String()
		x.Price, x.Reason = &price, &agreedReason
		if full, err := l.Price.Times(money.Qty(l.Quantity * 1000)); err == nil && full > l.Total {
			x.Discount = &contract.Discount{Kind: contract.DiscountKindAmount, Value: (full - l.Total).String()}
		}
	}
	return cart
}

func onlineCart(lines []OnlineLine) contract.Cart {
	out := contract.Cart{Lines: make([]contract.CartLine, len(lines))}
	for i, l := range lines {
		out.Lines[i] = contract.CartLine{ProductId: l.Product, UnitId: l.Unit, Quantity: money.Qty(l.Quantity * 1000).String()}
		if l.Note != "" {
			out.Lines[i].Note = &lines[i].Note
		}
	}
	return out
}

// Available menjawab satuan mana saja yang masih bisa dijual sekarang.
func Available(p *workspace.Place, set product.Set, x *product.Product, u dbgen.LoadUnitsRow) bool {
	return sellable(p, set, x, u)
}

// Quoted adalah hitungan yang dilihat pembeli. Extra adalah pajaknya, dan Total belum termasuk ongkir yang belum pasti.
type Quoted struct {
	Rows                []contract.ShopLine
	Goods, Extra, Total money.Rupiah
}

// QuoteOnline menghitung dari harga dan stok saat ini tanpa menyimpan apa pun.
func (s Service) QuoteOnline(ctx context.Context, p *workspace.Place, lines []OnlineLine, shipping money.Rupiah) (out Quoted, err error) {
	b, err := sales.Price(ctx, p, onlineCart(lines), product.Terms{Today: p.Today()})
	if err != nil {
		return out, err
	}
	if err := b.Check(p); err != nil {
		return out, err
	}
	parts := []product.Part{}
	for i, r := range b.Rows(uuid.Nil) {
		x, u, ok := b.Set().Unit(lines[i].Product, lines[i].Unit)
		if !ok || !sellable(p, b.Set(), x, u) {
			return out, problem.Rule("OUT_OF_STOCK", r.Name+" barusan habis. Pilih yang lain, ya.")
		}
		out.Rows = append(out.Rows, contract.ShopLine{ProductId: x.ID, UnitId: u.ID, Name: r.Name, Unit: r.Unit, Quantity: int32(lines[i].Quantity), Price: r.Price, Total: r.Total, Note: lines[i].Note})
		parts = append(parts, product.Part{ID: x.ID, Qty: u.Factor * money.Qty(lines[i].Quantity)})
	}
	needs, err := b.Set().Needs(parts, p.On("resep"))
	if err != nil {
		return out, err
	}
	if p.On("stok") && stock.Enough(p, needs) != nil {
		return out, soldOut
	}
	open := *p
	open.Business.DeliveryOn = true
	fee := shipping.String()
	c, err := starting(&open, OnlineBoard, &fee)
	if err != nil {
		return out, err
	}
	if c, err = c.Again(b.Total()); err != nil {
		return out, err
	}
	out.Goods, out.Total = b.Total(), b.Total()+c.Sum("")
	if out.Extra = out.Total - out.Goods - shipping; out.Total > money.Max {
		return out, money.ErrTooLarge
	}
	return out, nil
}

// counterFlow adalah cara pesanan toko dicatat kalau cabangnya tidak punya cara pesan yang bisa diambil atau diantar.
const counterFlow = "T3"

// onlineFlow memilih cara pesan pertama di cabang itu yang isiannya bisa dipenuhi pesanan toko. ok salah berarti tidak ada yang cocok.
// Selalu ada caranya, jadi pesanan toko selalu punya syarat harus lunas sebelum beres.
func onlineFlow(p *workspace.Place) (key *string, details map[string]string, ok bool) {
	known := []string{ship, appNumber}
	any, found := false, false
	plain, _ := catalog.FindFlow(counterFlow)
	for _, f := range p.Flows() {
		if f.Board != OnlineBoard || !f.OnBoard() || f.Class {
			continue
		}
		any = true
		fits := !f.WalkIn && !f.Entrusted && p.Sells(f) == nil
		for k := range f.Must {
			fits = fits && slices.Contains(known, k)
		}
		if fits && f.Pickup {
			return &f.Key, f.Must, true
		}
		found = found || fits
	}
	return &plain.Key, plain.Must, found || !any
}

// TakesOnline menjawab apakah pesanan toko bisa dicatat di cabang ini.
func TakesOnline(p *workspace.Place) bool {
	_, _, ok := onlineFlow(p)
	return ok && p.On(OnlineBoard) && p.Business.Template.SellsOnline()
}

// Online adalah pesanan toko yang diterima staf.
type Online struct {
	Number, Buyer, Address, Note string // Address kosong berarti diambil sendiri
	Lines                        []OnlineLine
	Shipping                     money.Rupiah
	ReadyBy                      time.Time
	// Paid adalah uang yang sudah masuk lewat penyedia bayar. Harus pas dengan totalnya.
	Paid money.Rupiah
}

// AcceptOnline membuat kerjaannya dan langsung menahan stoknya, jadi barang yang sudah dijanjikan tidak bisa terjual lagi di kasir.
// Yang memanggil sudah memegang kunci cabangnya, dan total yang kembali wajib dicocokkan dengan yang disetujui pembeli.
func (s Service) AcceptOnline(ctx context.Context, p *workspace.Place, in Online) (id uuid.UUID, number string, total money.Rupiah, err error) {
	if !TakesOnline(p) {
		return id, "", 0, problem.Rule("NOT_OFFERED", "Cara usaha di cabang ini belum bisa nerima pesanan toko. Tambah cara pesan dulu di Pengaturan.")
	}
	if err := s.stillSold(ctx, p, in.Lines); err != nil {
		return id, "", 0, err
	}
	flow, must, _ := onlineFlow(p)
	details := map[string]string{}
	if in.Address != "" {
		details[ship] = in.Address
	} else if must[ship] != "" {
		details[ship] = "Diambil sendiri"
	}
	if must[appNumber] != "" {
		details[appNumber] = in.Number
	}
	fee := in.Shipping.String()
	// Ongkirnya sudah disepakati di toko, jadi tidak ikut sakelar ongkir kasir. Berlaku cuma di transaksi ini.
	was := p.Business.DeliveryOn
	p.Business.DeliveryOn = true
	defer func() { p.Business.DeliveryOn = was }()
	cart := agree(onlineCart(in.Lines), in.Lines)
	id, err = s.add(ctx, p, contract.AddOrderRequest{Module: OnlineBoard, Flow: flow, Customer: in.Buyer, Title: workspace.Cut(strings.TrimSpace("Toko online "+in.Number+" "+in.Note), 120), EndsAt: &in.ReadyBy, Details: &details, Delivery: &fee, Lines: &cart.Lines}, true)
	if err != nil {
		return id, "", 0, err
	}
	w, err := s.load(ctx, p, id)
	if err != nil {
		return id, "", 0, err
	}
	if err := w.take(ctx); err != nil {
		return id, "", 0, err
	}
	if in.Paid > 0 {
		if in.Paid != w.o.Total {
			return id, "", 0, problem.Rule("TOTAL_CHANGED", "Totalnya sekarang beda dari yang udah dibayar pembeli. Tolak aja, terus balikin uangnya.")
		}
		// Uangnya sudah masuk ke akun usahanya sebelum staf menekan apa pun, jadi tidak perlu izin memegang uang.
		if _, err := sales.Record(ctx, p, "A", dbgen.InsertSaleParams{Kind: "order_payment", Summary: workspace.Cut("Bayar "+w.o.Title, 2000), Total: in.Paid, CustomerID: w.o.CustomerID, OrderID: &w.o.ID}, "qris"); err != nil {
			return id, "", 0, err
		}
		w.o.Paid += in.Paid
	}
	return id, w.o.Number, w.o.Total, w.save(ctx)
}

// stillSold menyebut barang yang sudah dihapus sesudah dipesan, supaya yang menerima tahu harus menolak.
func (s Service) stillSold(ctx context.Context, p *workspace.Place, lines []OnlineLine) error {
	ids := make([]uuid.UUID, len(lines))
	for i, l := range lines {
		ids[i] = l.Product
	}
	set, err := product.Load(ctx, p, ids)
	if err != nil {
		return err
	}
	for _, l := range lines {
		if x, _, ok := set.Unit(l.Product, l.Unit); !ok || !x.Live() {
			return problem.Rule("GOODS_GONE", l.Name+" udah nggak dijual, jadi pesanan ini nggak bisa diterima. Tolak aja, terus kabari pembelinya.")
		}
	}
	return nil
}

// OnlineStages adalah tahap yang dilihat pembeli, tanpa yang dilewati caranya.
func OnlineStages(template catalog.Template, flow *string, pickup bool) []string {
	return catalog.Path(template.Stages(OnlineBoard), wayOf(flow), pickup)
}
