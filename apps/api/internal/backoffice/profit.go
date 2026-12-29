package backoffice

import (
	"cmp"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

// Sum adalah satu hitungan untung. Yang modalnya belum diisi tidak pernah dianggap untung penuh: omsetnya dipisah di Unknown.
type Sum struct {
	Sales   money.Rupiah `json:"omset"`
	Unknown money.Rupiah `json:"tanpa_modal"`
	Cost    money.Rupiah `json:"modal"`
	Profit  money.Rupiah `json:"untung"`
	Percent *float64     `json:"persen"`
}

func (s *Sum) add(amount money.Rupiah, cost *money.Rupiah) {
	s.Sales += amount
	if cost == nil {
		s.Unknown += amount
		return
	}
	s.Cost += *cost
}

func (s *Sum) close() {
	known := s.Sales - s.Unknown
	s.Profit = known - s.Cost
	s.Percent = percent(s.Profit, known)
}

// percent dihitung dari bilangan bulat, satu angka di belakang koma.
func percent(part, whole money.Rupiah) *float64 {
	if whole <= 0 {
		return nil
	}
	n := part * 2000 / whole
	if n < 0 {
		n--
	} else {
		n++
	}
	p := float64(n/2) / 10
	return &p
}

type SourceMoney struct {
	Key  string `json:"jenis"`
	Sold int    `json:"terjual"`
	Sum
}

// MonthProfit: Net adalah untung sesudah dikurangi biaya QRIS yang kita tanggung dan pengeluaran bulan itu.
type MonthProfit struct {
	Month string `json:"bulan"`
	Sum
	Fee   money.Rupiah `json:"biaya"`
	Spent money.Rupiah `json:"pengeluaran"`
	Net   money.Rupiah `json:"bersih"`
}

// PriceGain adalah untung per satu kali jual, dari harga jual yang berlaku sekarang.
type PriceGain struct {
	Name    string        `json:"nama"`
	Times   int           `json:"kali"`
	Price   money.Rupiah  `json:"jual"`
	Cost    *money.Rupiah `json:"modal"`
	Profit  *money.Rupiah `json:"untung"`
	Percent *float64      `json:"persen"`
}

type Good struct {
	Source string        `json:"sumber"`
	Kind   string        `json:"jenis"`
	ID     string        `json:"id"`
	Name   string        `json:"nama"`
	Unit   string        `json:"per"`
	Tenant *uuid.UUID    `json:"usaha_id"`
	OnSale bool          `json:"dijual"`
	Cost   *money.Rupiah `json:"modal"`
	// Computed: modalnya jumlah isi setnya, jadi tidak diisi sendiri.
	Computed bool `json:"dihitung"`
	// Guess: modalnya masih perkiraan bawaan, belum diisi tim. Safe harga paling murah supaya tidak rugi.
	Guess  bool          `json:"perkiraan"`
	Safe   *money.Rupiah `json:"aman"`
	Since  *time.Time    `json:"sejak"`
	By     string        `json:"oleh"`
	Note   string        `json:"catatan"`
	Prices []PriceGain   `json:"harga"`
	Sold   int           `json:"terjual"`
	Total  Sum           `json:"hasil"`
}

type Fees struct {
	Total money.Rupiah `json:"total"`
	// Ours adalah bagian Total yang ditanggung BantuUMKM, dan Estimate bagian Ours yang angkanya dari tarif, bukan dari penyedianya.
	Ours     money.Rupiah `json:"ditanggung"`
	Estimate money.Rupiah `json:"perkiraan"`
	Count    int          `json:"transaksi"`
	// Per dipisah tiap penyedia bayar, supaya bisa dicocokkan dengan laporan mereka masing-masing.
	Per []FeesOf `json:"per"`
}

// FeesOf: Got ditambah Total adalah yang dibayar pelanggan, dan Got yang masuk ke BantuUMKM.
type FeesOf struct {
	Name  string       `json:"nama"`
	Got   money.Rupiah `json:"masuk"`
	Total money.Rupiah `json:"total"`
	Count int          `json:"transaksi"`
}

func (f *Fees) add(name string, got, fee money.Rupiah) {
	f.Total += fee
	f.Count++
	i := slices.IndexFunc(f.Per, func(x FeesOf) bool { return x.Name == name })
	if i < 0 {
		i, f.Per = len(f.Per), append(f.Per, FeesOf{Name: name})
	}
	f.Per[i].Got += got
	f.Per[i].Total += fee
	f.Per[i].Count++
}

type Profit struct {
	Months   int           `json:"lama"`
	Total    Sum           `json:"total"`
	Net      money.Rupiah  `json:"bersih"`
	Guess    money.Rupiah  `json:"modal_perkiraan"`
	Spent    SpentOn       `json:"pengeluaran"`
	Sources  []SourceMoney `json:"sumber"`
	History  []MonthProfit `json:"bulan"`
	Shipping money.Rupiah  `json:"ongkir"`
	Fees     Fees          `json:"biaya"`
	Goods    []Good        `json:"barang"`
}

type SpentOn struct {
	Total money.Rupiah `json:"total"`
	Kinds []KindSpent  `json:"kelompok"`
}
type KindSpent struct {
	Kind   string       `json:"jenis"`
	Amount money.Rupiah `json:"jumlah"`
}

// sources selalu lengkap dan urut, termasuk yang belum menghasilkan.
var sources = []string{"paket", "khusus", "bulan", "kredit", "sekali", "jasa", "perangkat", "lain"}

/* Modal bertanggal. */

type price struct {
	at     time.Time
	amount money.Rupiah
	row    dbgen.BackofficeCost
	guess  bool
}
type costBook map[[2]string][]price

func (d *Desk) costs() (costBook, error) {
	rows, err := d.ListCosts(d.ctx)
	if err != nil {
		return nil, err
	}
	book := costBook{}
	for _, r := range rows {
		k := [2]string{r.Kind, r.Item}
		if r.FromStart {
			book[k] = nil
		}
		book[k] = append(book[k], price{at: r.At, amount: r.Amount, row: r})
	}
	addons, err := d.addons()
	if err != nil {
		return nil, err
	}
	for _, a := range addons {
		k := [2]string{"tambahan", a.ID}
		if f, ok := floors[a.ID]; ok && len(book[k]) == 0 {
			book[k] = []price{{amount: f.guess(a.Pack), guess: true}}
		}
	}
	return book, nil
}

func (b costBook) guessed(kind, item string) bool {
	rows := b[[2]string{kind, item}]
	return len(rows) > 0 && rows[0].guess
}

// when mencari modal yang berlaku waktu dijual. Yang kejual sebelum modalnya dicatat memakai catatan pertama.
func (b costBook) when(kind, item string, at time.Time) *money.Rupiah {
	rows := b[[2]string{kind, item}]
	if len(rows) == 0 {
		return nil
	}
	amount := rows[0].amount
	for _, r := range rows {
		if !r.at.After(at) {
			amount = r.amount
		}
	}
	return &amount
}

func (b costBook) of(items map[string]int, times int, at time.Time) *money.Rupiah {
	var sum money.Rupiah
	for id, n := range items {
		c := b.when("perangkat", id, at)
		if c == nil {
			return nil
		}
		sum += *c * money.Rupiah(n*times)
	}
	return &sum
}

func times(c *money.Rupiah, n int) *money.Rupiah {
	if c == nil {
		return nil
	}
	x := *c * money.Rupiah(n)
	return &x
}

/* Satu tagihan dipecah jadi bagian-bagiannya, karena satu bayaran bisa berisi fitur, paket dasar, dan ongkir. */

type part struct {
	source, kind, item string
	units              int
	amount             money.Rupiah
	cost               *money.Rupiah
	guess              bool
}

type order struct {
	Order
	bundles []Bundle
}

func (d *Desk) parts(x Invoice, billings map[string]string, orders map[uuid.UUID]order, book costBook) (out []part, shipping money.Rupiah) {
	at, rest := x.earned, x.Total
	switch g := x.Gets; g.Kind {
	case "paket":
		months := max(x.months, 1)
		out = append(out, part{source: "paket", kind: "paket", item: g.Plan, units: months, amount: rest, cost: times(book.when("paket", g.Plan, at), months)})
	case "khusus":
		out = append(out, part{source: "khusus", kind: "khusus", item: g.Offer.String(), units: 1, amount: rest, cost: book.when("khusus", g.Offer.String(), at)})
	case "tambahan":
		if x.base != nil {
			amount := min(x.base.amount, rest)
			rest -= amount
			kind := "paket"
			if x.base.offer {
				kind = "khusus"
			}
			out = append(out, part{source: kind, kind: kind, item: x.base.item, units: x.base.months, amount: amount, cost: times(book.when(kind, x.base.item, at), x.base.months)})
		}
		// Bagian utamanya selalu di depan, karena uang balik sebagian diambil dari situ dulu.
		out = slices.Insert(out, 0, part{cmp.Or(billings[g.Addon], "bulan"), "tambahan", g.Addon, x.units, rest, times(book.when("tambahan", g.Addon, at), x.units), book.guessed("tambahan", g.Addon)})
	case "perangkat":
		o, ok := orders[*g.Order]
		if !ok {
			return []part{{source: "perangkat", kind: "perangkat", units: 1, amount: rest}}, 0
		}
		shipping = min(o.Shipping, rest)
		rest -= shipping
		for _, l := range o.Lines {
			amount := min(l.Price*money.Rupiah(l.Qty), rest)
			rest -= amount
			kind, item := o.which(l)
			out = append(out, part{source: "perangkat", kind: kind, item: item, units: l.Qty, amount: amount, cost: book.of(l.Items, l.Qty, at)})
		}
		if o.Cost != nil {
			// Modal aslinya satu angka buat semua barang, jadi dibagi menurut harganya. Sisa pembulatan masuk ke yang terakhir.
			var all, spent money.Rupiah
			for _, p := range out {
				all += p.amount
			}
			for i := range out {
				share := *o.Cost - spent
				if i < len(out)-1 && all > 0 {
					share = money.Rupiah(int64(*o.Cost)/int64(all)*int64(out[i].amount) + int64(*o.Cost)%int64(all)*int64(out[i].amount)/int64(all))
				}
				spent += share
				out[i].cost = &share
			}
		}
	default:
		out = append(out, part{source: "lain", kind: "lain", item: x.ID, units: 1, amount: rest, cost: book.when("lain", x.ID, at)})
	}
	return out, shipping
}

func (o order) which(l OrderLine) (kind, item string) {
	if i := slices.IndexFunc(o.bundles, func(b Bundle) bool { return b.Name == l.Name }); i >= 0 {
		return "set", o.bundles[i].ID
	}
	for id, n := range l.Items {
		if len(l.Items) == 1 && n == 1 {
			return "perangkat", id
		}
	}
	return "set", ""
}

// goods adalah semua yang bisa dijual sekarang, lengkap dengan modal dan untung per satu kali jual.
func (d *Desk) goods(book costBook) ([]Good, map[string]string, []Bundle, error) {
	plans, err1 := d.plans()
	offers, err2 := d.offers()
	addons, err3 := d.addons()
	if err := errors.Join(err1, err2, err3); err != nil {
		return nil, nil, nil, err
	}
	out, billings := []Good{}, map[string]string{}
	put := func(g Good, prices ...PriceGain) {
		if rows := book[[2]string{g.Kind, g.ID}]; len(rows) > 0 {
			last := rows[len(rows)-1]
			g.Cost, g.Guess = &last.amount, last.guess
			if !last.guess {
				g.Since, g.By, g.Note = &last.at, last.row.MemberName, last.row.Note
			}
		}
		if f, ok := floors[g.ID]; ok && g.Kind == "tambahan" && g.Cost != nil {
			least := f.safe(*g.Cost)
			g.Safe = &least
		}
		g.Prices = []PriceGain{}
		for _, p := range prices {
			p.Times = max(p.Times, 1)
			if p.Cost = times(g.Cost, p.Times); p.Cost != nil {
				gain := p.Price - *p.Cost
				p.Profit, p.Percent = &gain, percent(gain, p.Price)
			}
			g.Prices = append(g.Prices, p)
		}
		out = append(out, g)
	}
	for _, p := range plans {
		put(Good{Source: "paket", Kind: "paket", ID: p.ID, Name: "Paket " + p.Name, Unit: "sebulan", OnSale: p.OnSale}, PriceGain{Name: "1 bulan", Price: p.Prices.One}, PriceGain{Name: "6 bulan", Times: 6, Price: p.Prices.Six}, PriceGain{Name: "12 bulan", Times: 12, Price: p.Prices.Twelve})
	}
	for _, o := range offers {
		if o.Rent > 0 {
			put(Good{Source: "khusus", Kind: "khusus", ID: o.ID.String(), Name: o.Name, Unit: "sebulan", Tenant: &o.Tenant, OnSale: o.Status == "siap" || o.Status == "jalan"}, PriceGain{Name: "Sewa sebulan", Price: o.Rent})
		}
	}
	for _, a := range addons {
		billings[a.ID] = a.Billing
		unit := map[string]string{"bulan": "sebulan", "sekali": "sekali jual", "kredit": a.Unit, "jasa": a.Unit}[a.Billing]
		if a.Billing == "bulan" && a.Scope == "cabang" {
			unit = "sebulan tiap cabang"
		}
		put(Good{Source: a.Billing, Kind: "tambahan", ID: a.ID, Name: a.Name, Unit: unit, OnSale: a.OnSale}, PriceGain{Name: unit, Price: a.Price})
	}
	for _, v := range settings.Items[Device](d.set, "perangkat") {
		prices := []PriceGain{}
		if v.Price != nil {
			prices = append(prices, PriceGain{Name: "satu", Price: *v.Price})
		}
		put(Good{Source: "perangkat", Kind: "perangkat", ID: v.ID, Name: v.Name, Unit: "satu", OnSale: v.OnSale && v.Price != nil}, prices...)
	}
	devices, bundles := settings.Items[Device](d.set, "perangkat"), settings.Items[Bundle](d.set, "set")
	for _, b := range bundles {
		g := Good{Source: "perangkat", Kind: "set", ID: b.ID, Name: b.Name, Unit: "satu set", OnSale: b.OnSale, Computed: true, Cost: book.of(b.Items, 1, d.now)}
		prices := []PriceGain{}
		if p := bundlePrice(devices, b); p != nil {
			prices = append(prices, PriceGain{Name: "satu set", Price: *p})
		}
		put(g, prices...)
	}
	return out, billings, bundles, nil
}

func (d *Desk) profit(months int) (any, error) {
	if !slices.Contains([]int{1, 3, 6, 12}, months) {
		return nil, wrong("lama", "Pilih 1, 3, 6, atau 12 bulan.")
	}
	book, err1 := d.costs()
	invoices, err2 := d.invoices(nil)
	list, err3 := d.orders(nil)
	first := d.now.In(jakarta)
	first = time.Date(first.Year(), first.Month(), 1, 0, 0, 0, 0, jakarta)
	costs, err4 := d.PayCosts(d.ctx, first.AddDate(0, 1-months, 0))
	spent, err5 := d.spendings()
	if err := errors.Join(err1, err2, err3, err4, err5); err != nil {
		return nil, err
	}
	goods, billings, bundles, err := d.goods(book)
	if err != nil {
		return nil, err
	}
	orders := map[uuid.UUID]order{}
	for _, o := range list {
		orders[o.ID] = order{o, bundles}
	}
	out := Profit{Months: months, Goods: goods}
	for _, k := range sources {
		out.Sources = append(out.Sources, SourceMoney{Key: k})
	}
	for n := 1 - months; n <= 0; n++ {
		out.History = append(out.History, MonthProfit{Month: first.AddDate(0, n, 0).Format("2006-01")})
	}
	// record menulis satu bagian ke bulan, sumber, dan barangnya. Yang di luar rentang dilewati.
	record := func(at time.Time, p part) {
		i := slices.IndexFunc(out.History, func(m MonthProfit) bool { return m.Month == at.In(jakarta).Format("2006-01") })
		if i < 0 {
			return
		}
		out.Total.add(p.amount, p.cost)
		out.History[i].add(p.amount, p.cost)
		s := &out.Sources[slices.Index(sources, p.source)]
		s.add(p.amount, p.cost)
		s.Sold += p.units
		if p.guess && p.cost != nil {
			out.Guess += *p.cost
		}
		if g := slices.IndexFunc(out.Goods, func(g Good) bool { return g.Kind == p.kind && g.ID == p.item }); g >= 0 {
			out.Goods[g].Total.add(p.amount, p.cost)
			out.Goods[g].Sold += p.units
		}
	}
	inside := func(at time.Time) bool { return !at.Before(first.AddDate(0, 1-months, 0)) }

	sold := map[string][]part{}
	shipped := map[string]money.Rupiah{}
	slices.Reverse(invoices) // dari yang paling lama, jadi uang balik selalu sesudah tagihannya
	for _, x := range invoices {
		if x.Paid == nil || x.Against != nil || x.Deposit || x.earned.IsZero() {
			continue
		}
		parts, shipping := d.parts(x, billings, orders, book)
		if x.Gets.Kind == "lain" && inside(x.earned) {
			name := x.Number
			if len(x.Lines) > 0 {
				name = x.Lines[0].Name
			}
			g := Good{Source: "lain", Kind: "lain", ID: x.ID, Name: name, Unit: "sekali", Tenant: &x.Tenant, OnSale: true, Prices: []PriceGain{}, Cost: parts[0].cost}
			if rows := book[[2]string{"lain", x.ID}]; len(rows) > 0 {
				last := rows[len(rows)-1]
				g.Since, g.By, g.Note = &last.at, last.row.MemberName, last.row.Note
			}
			one := PriceGain{Name: "sekali", Times: 1, Price: x.Total, Cost: g.Cost}
			if g.Cost != nil {
				gain := x.Total - *g.Cost
				one.Profit, one.Percent = &gain, percent(gain, x.Total)
			}
			g.Prices = append(g.Prices, one)
			out.Goods = append(out.Goods, g)
		}
		for _, p := range parts {
			record(x.earned, p)
		}
		sold[x.ID], shipped[x.ID] = parts, shipping
		if inside(x.earned) {
			out.Shipping += shipping
			if x.Provider != nil && x.Provider.Fee > 0 {
				out.Fees.add(x.Provider.Name, x.Total, x.Provider.Fee)
			}
		}
	}
	for _, x := range invoices {
		if x.Against == nil || x.Income == 0 {
			continue
		}
		left, parts := -x.Income, sold[*x.Against]
		for i := range parts {
			p := &parts[i]
			take := min(left, p.amount)
			if take == 0 && p.amount > 0 {
				continue
			}
			left -= take
			p.amount -= take
			back := part{source: p.source, kind: p.kind, item: p.item, amount: -take, guess: p.guess}
			if p.cost != nil {
				back.cost = new(money.Rupiah)
				// Modalnya cuma balik kalau barangnya balik ke stok. Modal bulanan dan jasa sudah terlanjur keluar.
				if p.source == "perangkat" && p.amount == 0 && d.returnedGoods(orders, invoices, *x.Against) {
					back.cost, p.cost = times(p.cost, -1), new(money.Rupiah)
				}
			}
			record(x.Paid.At, back)
		}
		if left > 0 && inside(x.Paid.At) {
			out.Shipping -= min(left, shipped[*x.Against])
		}
	}
	// Barang pengganti garansi keluar dari stok tanpa ada uang masuk.
	for _, o := range orders {
		for _, k := range o.Claims {
			if k.Status == "diganti" {
				record(k.At, part{source: "perangkat", kind: "perangkat", item: k.Device, cost: orZero(book.when("perangkat", k.Device, k.At))})
			}
		}
	}

	for _, x := range costs {
		i := slices.IndexFunc(out.History, func(m MonthProfit) bool { return m.Month == x.ReceivedAt.In(jakarta).Format("2006-01") })
		if i < 0 {
			continue
		}
		out.Fees.add(gatewayNames[x.Provider], x.Amount-x.Cost, x.Cost)
		out.Fees.Ours += x.Cost
		if !x.CostExact {
			out.Fees.Estimate += x.Cost
		}
		out.History[i].Fee += x.Cost
	}

	for _, k := range spendingKinds {
		out.Spent.Kinds = append(out.Spent.Kinds, KindSpent{Kind: k})
	}
	for _, x := range spent {
		for _, month := range x.months(money.Day(d.today())) {
			i := slices.IndexFunc(out.History, func(m MonthProfit) bool { return m.Month == month })
			if i < 0 {
				continue
			}
			out.History[i].Spent += x.Amount
			out.Spent.Total += x.Amount
			out.Spent.Kinds[slices.Index(spendingKinds, x.Kind)].Amount += x.Amount
		}
	}

	out.Total.close()
	out.Net = out.Total.Profit - out.Fees.Ours - out.Spent.Total
	for i := range out.Sources {
		out.Sources[i].close()
	}
	for i := range out.History {
		out.History[i].close()
		out.History[i].Net = out.History[i].Profit - out.History[i].Fee - out.History[i].Spent
	}
	for i := range out.Goods {
		out.Goods[i].Total.close()
	}
	return out, nil
}

func orZero(c *money.Rupiah) *money.Rupiah { return cmp.Or(c, new(money.Rupiah)) }

func (d *Desk) returnedGoods(orders map[uuid.UUID]order, invoices []Invoice, invoice string) bool {
	i := slices.IndexFunc(invoices, func(x Invoice) bool { return x.ID == invoice })
	if i < 0 || invoices[i].Gets.Order == nil {
		return false
	}
	o := orders[*invoices[i].Gets.Order]
	return o.Status == "batal" && (o.Supplier == "" || o.sent())
}

type costInput struct {
	Kind   string        `json:"jenis"`
	ID     string        `json:"id"`
	Amount *money.Rupiah `json:"modal"`
	Note   string        `json:"catatan"`
	// All dipakai membetulkan salah ketik: penjualan yang lama ikut dihitung ulang.
	All bool `json:"dari_awal"`
}

func (d *Desk) setCost(in costInput) (any, error) {
	switch {
	case in.Amount == nil:
		return nil, wrong("modal", "Isi modalnya. Kalau nggak ada modalnya, isi 0.")
	case *in.Amount < 0 || *in.Amount > 100_000_000:
		return nil, wrong("modal", "Isi antara 0 dan Rp100.000.000.")
	}
	book, err := d.costs()
	if err != nil {
		return nil, err
	}
	name := ""
	if in.Kind == "lain" {
		id, err := uuid.Parse(in.ID)
		if err != nil {
			return nil, noThing
		}
		x, err := d.invoice(id)
		if err != nil {
			return nil, err
		}
		if x.Gets.Kind != "lain" || x.Against != nil {
			return nil, noThing
		}
		name = "tagihan " + x.Number
	} else {
		goods, _, _, err := d.goods(book)
		if err != nil {
			return nil, err
		}
		i := slices.IndexFunc(goods, func(g Good) bool { return g.Kind == in.Kind && g.ID == in.ID && !g.Computed })
		if i < 0 {
			return nil, noThing
		}
		name = goods[i].Name
	}
	var was *money.Rupiah
	if rows := book[[2]string{in.Kind, in.ID}]; len(rows) > 0 && !rows[0].guess {
		was = &rows[len(rows)-1].amount
	}
	if err = d.InsertCost(d.ctx, dbgen.InsertCostParams{Kind: in.Kind, Item: in.ID, Amount: *in.Amount, Note: cut(in.Note, 200), FromStart: in.All, MemberID: d.me.ID, MemberName: d.me.Name}); err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "tagihan", action: "ubah", item: in.ID, text: "Modal " + name + " jadi " + in.Amount.Text(), reason: in.Note, before: map[string]any{"modal": was}, after: map[string]any{"modal": in.Amount, "dari_awal": in.All}})
	return nil, err
}

/* Isi tagihan yang dibutuhkan buat menghitung untung, dibaca dari permintaan yang disimpan waktu tagihannya dibuat. */

type baseMonths struct {
	item   string
	offer  bool
	months int
	amount money.Rupiah
}

func (x *Invoice) detail(request []byte, lines []billing.Line) error {
	var s struct {
		Months     int          `json:"months"`
		Version    string       `json:"version"`
		Base       int          `json:"base_months"`
		BasePrice  money.Rupiah `json:"base_price"`
		BaseTicket *uuid.UUID   `json:"base_ticket"`
		Price      money.Rupiah `json:"price"`
	}
	if err := json.Unmarshal(request, &s); err != nil {
		return err
	}
	x.months, x.units = s.Months, 1
	if s.Price > 0 && len(lines) > 0 {
		x.units = max(int(lines[0].Amount/s.Price), 1)
	}
	if s.Base > 0 && x.Gets.Kind == "tambahan" {
		x.base = &baseMonths{plan.Custom, s.BaseTicket != nil, s.Base, s.BasePrice * money.Rupiah(s.Base)}
		if s.BaseTicket != nil {
			x.base.item = s.BaseTicket.String()
		} else if i := strings.LastIndex(s.Version, "-"); i > 0 {
			x.base.item = s.Version[:i]
		}
	}
	return nil
}
