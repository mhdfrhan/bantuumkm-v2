package billing

import (
	"cmp"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
)

const (
	quoteFor   = 15 * time.Minute
	invoiceFor = 24 * time.Hour
)

// Line adalah satu baris rincian yang dilihat pemilik sebelum membayar.
type Line struct {
	Title  string       `json:"title"`
	Note   string       `json:"note"`
	Amount money.Rupiah `json:"amount"`
}

// Request adalah yang dipilih pemilik. Harga, tanggal, dan jatah tidak pernah diambil dari sini.
type Request struct {
	Kind    string      `json:"kind"`
	Plan    string      `json:"plan,omitempty"`
	Months  int         `json:"months,omitempty"`
	Now     bool        `json:"now,omitempty"`
	Addon   string      `json:"addon,omitempty"`
	Outlets []uuid.UUID `json:"outlets,omitempty"`
	Count   int         `json:"count,omitempty"`
	Remind  bool        `json:"remind,omitempty"`
	Grant   *uuid.UUID  `json:"grant,omitempty"`
	Ticket  *uuid.UUID  `json:"ticket,omitempty"`
	Order   *uuid.UUID  `json:"order,omitempty"`
}

// saved adalah isi tagihannya: yang dipilih, ditambah harga yang disepakati waktu tagihannya dibuat.
// Waktu uangnya masuk, yang dipasang selalu angka ini, bukan harga hari itu.
type saved struct {
	Request
	Version    string       `json:"version,omitempty"`     // versi paket yang dibayar
	Base       int          `json:"base_months,omitempty"` // bulan paket dasar yang ikut dibeli
	BasePrice  money.Rupiah `json:"base_price,omitempty"`
	BaseTicket *uuid.UUID   `json:"base_ticket,omitempty"`
	Price      money.Rupiah `json:"price"`
	Credit     money.Rupiah `json:"credit,omitempty"`
	Pack       int32        `json:"pack,omitempty"` // isi tiap satuan waktu tagihannya dibuat
}

// span adalah satu masa paket yang akan ditulis.
type span struct {
	version         string
	start, from     time.Time
	end             time.Time
	price           money.Rupiah
	anchor          int
	offer           *uuid.UUID
	outlets, staffs *int32
	replace         []uuid.UUID
}

// target adalah satu hak fitur tambahan yang akan ditulis atau diperpanjang.
type target struct {
	old              *dbgen.ListGrantsRow
	business, outlet *uuid.UUID
	bought           time.Time
	start            time.Time
	end              *time.Time
	anchor, quantity int
	many             bool
}

type offer struct {
	saved   saved
	lines   []Line
	total   money.Rupiah
	start   time.Time
	until   *time.Time
	direct  bool // jalan sekarang juga
	next    *time.Time
	basis   *uuid.UUID
	span    *span
	addon   *dbgen.ListAddonVersionsRow
	targets []target
	credits int
	// deposit berarti uangnya dititip dulu. Yang dibeli baru dipasang nanti.
	deposit bool
}

// state adalah semua yang perlu diketahui untuk menghitung harga, dibaca dari satu transaksi.
type state struct {
	now              time.Time
	tenant           uuid.UUID
	zone             *time.Location
	cur              plan.Current
	business         uuid.UUID
	template         catalog.Template
	outletIDs        []uuid.UUID
	outlets, staff   int64
	addons           []dbgen.ListAddonVersionsRow
	grants           []dbgen.ListGrantsRow
	offers           func(uuid.UUID) (dbgen.CustomOffer, error)
	hardware         func(uuid.UUID) (dbgen.HardwareOrder, error)
	hardwareLineNote func(dbgen.HardwareOrder) string
}

var (
	notReady = problem.Rule("NOT_ALLOWED", "Modulnya belum siap, jadi belum perlu dibayar.")
	noThing  = problem.Field("kind", "Yang mau dibayar nggak dikenal.")
)

func planField(m string) error { return problem.Field("plan", m) }

func (s *state) tail() plan.Period { return s.cur.Periods[len(s.cur.Periods)-1] }

func (s *state) day(t time.Time) int { return t.In(s.zone).Day() }

func (s *state) date(t time.Time) string {
	t = t.In(s.zone)
	return fmt.Sprintf("%d %s %d", t.Day(), [...]string{"Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"}[t.Month()-1], t.Year())
}

// after menentukan mulai dan tanggal jangkar kalau dibayar tanpa potongan.
// Masa coba tidak hangus. Yang masih tenggang disambung dari tanggal habisnya, karena tiga hari itu sudah dipakai. Yang sudah lewat mulai hari ini.
func (s *state) after() (start, from time.Time, anchor int) {
	t := s.tail()
	switch s.cur.Status {
	case plan.Trial:
		return s.now, t.EndAt, s.day(t.EndAt)
	case plan.ReadOnly:
		return s.now, s.now, s.day(s.now)
	}
	return t.EndAt, t.EndAt, int(*t.AnchorDay)
}

// today dipakai waktu naik paket hari ini. Kalau masa cobanya masih jalan, hari gratisnya tetap tidak dihitung.
func (s *state) today() (start, from time.Time, anchor int) {
	if p := s.cur.Periods[0]; p.PaidFrom != nil && p.PaidFrom.After(s.now) {
		return s.now, *p.PaidFrom, int(*p.AnchorDay)
	}
	return s.now, s.now, s.day(s.now)
}

// left menjumlahkan nilai semua masa berbayar yang belum kepakai.
func (s *state) left() (sum money.Rupiah, ids []uuid.UUID) {
	for _, p := range s.cur.Periods {
		if p.Kind == "paid" && p.EndAt.After(s.now) {
			sum += leftover(*p.Price, *p.PaidFrom, p.EndAt, s.now)
			ids = append(ids, p.ID)
		}
	}
	return sum, ids
}

// fits memastikan cabang dan karyawan yang dipakai sekarang muat. Yang tidak muat ditolak sebelum bayar, dan tidak ada yang dihapus.
func (s *state) fits(name string, outlets, staff int32) error {
	if s.cur.Own != nil {
		outlets, staff = max(outlets, s.cur.Own.Outlets), max(staff, s.cur.Own.Staff)
	}
	more := s.cur.Extra()
	outlets, staff = outlets+more.Outlets, staff+more.Staff
	if s.outlets > int64(outlets) {
		return planField(fmt.Sprintf("Paket %s buat %d cabang, kamu punya %d. Istirahatin dulu yang nggak dipakai di menu Cabang.", name, outlets, s.outlets))
	}
	if s.staff > int64(staff) {
		return planField(fmt.Sprintf("Paket %s buat %d karyawan, kamu punya %d. Nonaktifin dulu yang udah nggak kerja.", name, staff, s.staff))
	}
	return nil
}

func (s *state) creditLine(credit money.Rupiah) Line {
	return Line{"Sisa paket " + s.cur.Name, "Berlaku sampai " + s.date(s.tail().EndAt) + ", jadi potongan", -credit}
}

func (o *offer) sum() {
	o.total = 0
	for _, l := range o.lines {
		o.total += l.Amount
	}
}

// planOffer menghitung beli, perpanjang, naik, dan turun paket. was diisi waktu memasang tagihan yang sudah lunas.
func (s *state) planOffer(r Request, was *saved) (o offer, err error) {
	plans := s.cur.Plans()
	i := slices.IndexFunc(plans, func(p plan.Plan) bool { return p.Key == r.Plan && len(p.Prices) > 0 })
	if i < 0 || (was == nil && !plans[i].OnSale && r.Plan != s.cur.Key) {
		return o, planField("Paketnya nggak ada.")
	}
	p := plans[i]
	price, ok := p.Prices[r.Months]
	if !ok {
		return o, problem.Field("months", "Pilih 1, 6, atau 12 bulan.")
	}
	version := p.ID
	if was != nil {
		price, version = was.Price, was.Version
	} else if err = s.fits(p.Name, p.OutletLimit, p.StaffLimit); err != nil {
		return o, err
	}
	next, _ := s.cur.Next()
	clash := next != nil && next.Plan != r.Plan
	up := r.Now && s.cur.Status == plan.Active && p.Rank > s.cur.Rank
	if was != nil {
		up = was.Credit > 0
	}
	if clash {
		if up {
			return o, planField(fmt.Sprintf("Paket %s udah dibayar buat masa berikutnya. Hubungi kami lewat menu Bantuan, ya.", next.Name))
		}
		return o, planField(fmt.Sprintf("Paket %s udah dibayar buat masa berikutnya. Gantinya nanti setelah itu jalan, ya.", next.Name))
	}
	o.saved = saved{Request: r, Version: version, Price: price}
	o.lines = []Line{{fmt.Sprintf("Paket %s, %d bulan", p.Name, r.Months), fmt.Sprintf("%d cabang, %d karyawan", p.OutletLimit, p.StaffLimit), price}}
	start, from, anchor := s.after()
	n := span{version: version, price: price}
	if up {
		credit, ids := s.left()
		if was != nil {
			credit = was.Credit
		}
		if credit >= price {
			return o, problem.Field("months", "Sisa paketmu lebih besar dari harganya. Pilih yang lebih lama biar nggak rugi.")
		}
		start, from, anchor = s.today()
		n.replace = ids
		if credit > 0 {
			o.lines, o.saved.Credit = append(o.lines, s.creditLine(credit)), credit
			o.basis = &s.cur.Periods[len(s.cur.Periods)-1].ID
		}
	}
	n.start, n.from, n.anchor = start, from, anchor
	n.end = addMonths(from, r.Months, anchor, s.zone)
	o.span, o.start, o.until, o.direct = &n, from, &n.end, !start.After(s.now)
	o.sum()
	return o, nil
}

// customOffer menghitung sewa Paket Khusus, selalu per bulan. Harga dan jatahnya dari tawaran tim yang sudah disetujui.
func (s *state) customOffer(r Request, was *saved) (o offer, err error) {
	if r.Ticket == nil {
		return o, noThing
	}
	k, err := s.offers(*r.Ticket)
	if err != nil {
		return o, err
	}
	deposit := k.Status == "awaiting" && k.Prepaid
	if !deposit && k.Status != "ready" && k.Status != "running" {
		return o, notReady
	}
	if deposit && was == nil && k.ExpiresAt != nil && !k.ExpiresAt.After(s.now) {
		return o, problem.Rule("NOT_ALLOWED", "Tawarannya udah lewat waktunya. Minta tim kami kirim lagi, ya.")
	}
	rent, version := k.Rent, ""
	for _, p := range s.cur.Plans() {
		if p.Key == plan.Custom {
			version = p.ID
		}
	}
	if was != nil {
		rent, version = was.Price, was.Version
	} else if more := s.cur.Extra(); s.outlets > int64(k.OutletLimit+more.Outlets) || s.staff > int64(k.StaffLimit+more.Staff) {
		return o, planField(fmt.Sprintf("Sepakatnya buat %d cabang dan %d karyawan, sekarang kamu punya %d cabang dan %d karyawan. Kabarin kami di obrolan ini, ya.", k.OutletLimit+more.Outlets, k.StaffLimit+more.Staff, s.outlets, s.staff))
	}
	if deposit {
		// Sisa paket lamanya dihitung waktu modulnya mulai jalan, bukan sekarang.
		o.saved = saved{Request: r, Version: version, Price: rent}
		o.lines = []Line{{"Paket Khusus, bulan pertama", k.Name + ". Dihitung mulai modulnya jalan", rent}}
		o.start, o.deposit = s.now, true
		o.sum()
		return o, nil
	}
	if next, _ := s.cur.Next(); next != nil {
		return o, planField(fmt.Sprintf("Paket %s udah dibayar buat masa berikutnya. Kabarin kami di obrolan ini, ya.", next.Name))
	}
	o.saved = saved{Request: r, Version: version, Price: rent}
	o.lines = []Line{{"Paket Khusus, 1 bulan", k.Name, rent}}
	n := span{version: version, price: rent, offer: r.Ticket, outlets: &k.OutletLimit, staffs: &k.StaffLimit}
	n.start, n.from, n.anchor = s.after()
	if s.cur.Status == plan.Active && s.cur.Key != plan.Custom {
		credit, ids := s.left()
		if was != nil {
			credit = was.Credit
		}
		// Kalau sisa paket lamanya lebih besar dari sewanya, khususnya menunggu paket lama habis.
		if later := credit >= rent; !later && (was == nil || was.Credit > 0) {
			n.start, n.from, n.anchor = s.today()
			n.replace = ids
			if credit > 0 {
				o.lines, o.saved.Credit = append(o.lines, s.creditLine(credit)), credit
				o.basis = &s.cur.Periods[len(s.cur.Periods)-1].ID
			}
		}
	}
	n.end = addMonths(n.from, 1, n.anchor, s.zone)
	o.span, o.start, o.until, o.direct = &n, n.from, &n.end, !n.start.After(s.now)
	o.sum()
	return o, nil
}

func (s *state) addonName(sku string) string {
	for _, a := range s.addons {
		if a.Sku == sku {
			return a.Name
		}
	}
	return sku
}

// sells menjawab kosong kalau fitur ini boleh dibeli usaha ini. Rilis, peserta uji, paket, dan jenis usahanya diatur dari admin.
func (s *state) sells(a dbgen.ListAddonVersionsRow) string {
	switch {
	case !a.OnSale || (a.Status != "public" && (a.Status != "test" || !slices.Contains(a.Participants, s.tenant))):
		return "Fitur ini belum dibuka. Nanti kami kabarin kalau udah bisa dibeli."
	case len(a.Plans) > 0 && s.cur.Key != plan.Custom && !slices.Contains(a.Plans, s.cur.Key):
		return "Fitur ini belum ada buat paketmu yang sekarang."
	case len(a.Templates) > 0 && !slices.Contains(a.Templates, s.template.Key):
		return "Fitur ini nggak ada buat jenis usahamu."
	}
	return ""
}

// having menghitung berapa satuan fitur ini yang masih jalan.
func (s *state) having(sku string) (n int) {
	for _, g := range s.grants {
		if g.Sku == sku && s.running(g) {
			n++
		}
	}
	return n
}

func (s *state) running(g dbgen.ListGrantsRow) bool { return g.Periods > 0 && g.EndAt.After(s.now) }

// perUnit adalah cara bayarnya dalam satu kalimat pendek.
func perUnit(a dbgen.ListAddonVersionsRow) string {
	switch a.Billing {
	case "credit":
		return "buat " + a.Unit
	case "service":
		if a.Unit == "sesi" {
			return "sekali sesi"
		}
		return "buat " + strings.Replace(a.Unit, "1000", "1.000", 1)
	}
	t := "sekali bayar"
	if a.Billing == "month" {
		t = "per bulan"
	}
	if a.Scope == "outlet" {
		t += ", tiap cabang"
	}
	return t
}

// addonOffer menghitung fitur tambahan, dan bulan paket dasarnya kalau paketnya habis duluan. Tidak ada masa yang ditagih tapi tidak bisa dipakai.
func (s *state) addonOffer(r Request, was *saved) (o offer, err error) {
	i := slices.IndexFunc(s.addons, func(a dbgen.ListAddonVersionsRow) bool { return a.Sku == r.Addon })
	if i < 0 {
		return o, problem.Field("addon", "Fitur ini nggak ada buat jenis usahamu.")
	}
	a := s.addons[i]
	var renew *dbgen.ListGrantsRow
	for i := range s.grants {
		if r.Grant != nil && s.grants[i].ID == *r.Grant && s.grants[i].Sku == a.Sku {
			renew = &s.grants[i]
		}
	}
	if r.Grant != nil && (renew == nil || a.Billing != "month") {
		return o, problem.Field("addon", "Yang mau diperpanjang nggak ketemu.")
	}
	if was == nil {
		// Yang masih jalan boleh diperpanjang, walau sudah tidak dijual ke pembeli baru.
		if m := s.sells(a); m != "" && !(a.Billing == "month" && slices.ContainsFunc(s.grants, func(g dbgen.ListGrantsRow) bool {
			return g.Sku == a.Sku && s.running(g) && (renew == nil && !g.Many || renew != nil && renew.ID == g.ID) && (g.OutletID == nil || len(r.Outlets) == 1 && r.Outlets[0] == *g.OutletID || renew != nil)
		})) {
			return o, problem.Rule("NOT_FOR_SALE", m)
		}
		if catalog.IsAbility(a.Needs) && !s.template.Able(a.Needs) {
			return o, problem.Field("addon", "Fitur ini nggak ada buat jenis usahamu.")
		}
		if !catalog.IsAbility(a.Needs) && !slices.ContainsFunc(s.grants, func(g dbgen.ListGrantsRow) bool { return g.Sku == a.Needs && s.running(g) }) {
			return o, problem.Field("addon", "Perlu "+s.addonName(a.Needs)+" dulu, dan masih aktif.")
		}
		if r.Count < 1 || r.Count > int(a.Most) {
			return o, problem.Field("count", fmt.Sprintf("Isi 1 sampai %d.", a.Most))
		}
		if have := s.having(a.Sku); a.Quota != nil && (renew == nil || !s.running(*renew)) && have+r.Count > int(a.Most) {
			return o, problem.Field("count", fmt.Sprintf("Paling banyak %d, dan kamu udah punya %d. Kalau butuh lebih, naik paket atau kabarin kami.", a.Most, have))
		}
	}
	price, pack := a.Price, a.Pack
	if was != nil {
		price, pack = was.Price, cmp.Or(was.Pack, a.Pack)
	}
	find := func(outlet *uuid.UUID) *dbgen.ListGrantsRow {
		for i := range s.grants {
			g := &s.grants[i]
			if g.Sku == a.Sku && !g.Many && (g.OutletID == nil) == (outlet == nil) && (outlet == nil || *g.OutletID == *outlet) {
				return g
			}
		}
		return nil
	}
	var business *uuid.UUID
	if a.Scope != "tenant" {
		business = &s.business
	}
	switch {
	case renew != nil:
		o.targets = []target{{old: renew, business: renew.BusinessID, outlet: renew.OutletID, quantity: 1, many: renew.Many}}
	case a.Scope == "outlet":
		seen := map[uuid.UUID]bool{}
		for _, id := range r.Outlets {
			if seen[id] || !slices.Contains(s.outletIDs, id) {
				return o, problem.Field("outlets", "Pilih dulu cabangnya.")
			}
			seen[id] = true
			o.targets = append(o.targets, target{old: find(&id), business: business, outlet: &id, quantity: 1})
		}
		if len(o.targets) == 0 {
			return o, problem.Field("outlets", "Pilih dulu cabangnya.")
		}
	case a.Quota != nil:
		for range r.Count {
			o.targets = append(o.targets, target{business: business, quantity: 1, many: true})
		}
	case a.Billing == "service":
		o.targets = []target{{business: business, quantity: r.Count, many: true}}
	case a.Billing == "credit":
		o.credits = int(pack) * r.Count
	default:
		o.targets = []target{{old: find(nil), business: business, quantity: 1}}
	}
	need := s.now
	for i := range o.targets {
		t := &o.targets[i]
		if t.old != nil && t.old.Held && was == nil {
			return o, problem.Rule("NOT_ALLOWED", a.Name+" lagi ditahan tim kami. Tanya lewat menu Bantuan, ya.")
		}
		t.start, t.bought, t.anchor = s.now, s.now, s.day(s.now)
		if a.Billing != "month" {
			if t.old != nil && t.old.Periods > 0 {
				return o, problem.Field(map[bool]string{true: "outlets", false: "addon"}[a.Scope == "outlet"], "Udah punya, nggak perlu beli lagi.")
			}
			continue
		}
		// Yang masih jalan disambung dari tanggal habisnya, jadi sisa harinya tidak hangus.
		if t.old != nil && s.running(*t.old) {
			t.start, t.bought, t.anchor = t.old.EndAt, t.old.BoughtAt, int(t.old.AnchorDay)
		}
		end := addMonths(t.start, 1, t.anchor, s.zone)
		t.end = &end
		if end.After(need) {
			need = end
		}
		if o.until == nil || end.Before(*o.until) {
			o.until = &end
		}
	}
	count := len(o.targets)
	if a.Billing == "credit" || a.Billing == "service" {
		count = r.Count
	}
	note := price.Text() + " " + perUnit(a)
	if count > 1 {
		note = fmt.Sprintf("%d x %s", count, note)
	}
	o.addon, o.start, o.direct = &a, s.now, true
	o.saved = saved{Request: r, Price: price, Pack: pack}
	o.lines = []Line{{a.Name, note, price * money.Rupiah(count)}}
	if r.Remind {
		o.next = o.until
	}
	if err = s.base(&o, need, was); err != nil {
		return o, err
	}
	o.sum()
	return o, nil
}

// base menambah bulan paket dasar kalau paketnya belum dibayar, atau habis sebelum fitur tambahannya.
func (s *state) base(o *offer, need time.Time, was *saved) error {
	t := s.tail()
	start, from, anchor := s.after()
	months := 0
	if was != nil {
		months = was.Base
	} else {
		if s.cur.Status != plan.Active {
			months = 1
		}
		for addMonths(from, months, anchor, s.zone).Before(need) {
			months++
		}
	}
	if months == 0 {
		return nil
	}
	n := span{start: start, from: from, anchor: anchor, end: addMonths(from, months, anchor, s.zone)}
	var price money.Rupiah
	switch {
	case was != nil:
		n.version, price, n.offer = was.Version, was.BasePrice, was.BaseTicket
	case t.OfferID != nil:
		k, err := s.offers(*t.OfferID)
		if err != nil {
			return err
		}
		price, n.offer = k.Rent, t.OfferID
	}
	for _, p := range s.cur.Plans() {
		if was == nil && p.Key == t.Plan {
			n.version = p.ID
			if t.OfferID == nil {
				price = p.Prices[1]
			}
		}
	}
	if n.offer != nil {
		n.outlets, n.staffs = &t.OutletLimit, &t.StaffLimit
	}
	if price <= 0 || n.version == "" {
		return planField("Paketmu belum bisa diperpanjang dari sini. Hubungi kami lewat menu Bantuan, ya.")
	}
	n.price = price * money.Rupiah(months)
	note := "Fitur tambahan butuh paket yang aktif. Sisa masa cobamu nggak hangus."
	if s.cur.Status != plan.Trial {
		note = "Paketmu habis duluan, jadi ikut diperpanjang."
	}
	o.lines = append(o.lines, Line{fmt.Sprintf("Paket %s, %d bulan", t.Name, months), note, n.price})
	o.span, o.saved.Base, o.saved.BasePrice, o.saved.Version, o.saved.BaseTicket = &n, months, price, n.version, n.offer
	return nil
}

func (s *state) hardwareOffer(r Request) (o offer, err error) {
	if r.Order == nil {
		return o, noThing
	}
	h, err := s.hardware(*r.Order)
	if err != nil {
		return o, err
	}
	if h.Status != "quoted" || h.Total == nil {
		return o, problem.Rule("NOT_ALLOWED", "Pesanan ini belum bisa dibayar.")
	}
	o.saved = saved{Request: r, Price: *h.Total}
	o.lines, o.start, o.direct = []Line{{"Alat kasir " + h.Number, s.hardwareLineNote(h), *h.Total}}, s.now, true
	o.sum()
	return o, nil
}

func (s *state) offer(r Request, was *saved) (o offer, err error) {
	switch r.Kind {
	case "plan":
		o, err = s.planOffer(r, was)
	case "custom":
		o, err = s.customOffer(r, was)
	case "addon":
		o, err = s.addonOffer(r, was)
	case "hardware":
		o, err = s.hardwareOffer(r)
	case "other":
		// Tagihan lain dari tim. Tidak ada yang dipasang, jadi cukup tercatat lunas.
		if was == nil {
			return o, noThing
		}
		o.saved, o.total, o.start = *was, was.Price, s.now
	default:
		err = noThing
	}
	return o, err
}

// clean membuang isian yang tidak ada urusannya, supaya dua permintaan yang sama selalu terbaca sama.
func (r Request) clean() Request {
	out := Request{Kind: r.Kind}
	switch r.Kind {
	case "plan":
		out.Plan, out.Months, out.Now = r.Plan, r.Months, r.Now
	case "custom":
		out.Ticket = r.Ticket
	case "hardware":
		out.Order = r.Order
	case "addon":
		out.Addon, out.Count, out.Remind, out.Grant = r.Addon, cmp.Or(r.Count, 1), r.Remind, r.Grant
		out.Outlets = slices.SortedFunc(slices.Values(r.Outlets), func(a, b uuid.UUID) int { return cmp.Compare(a.String(), b.String()) })
	}
	return out
}

// lane: yang sejalur tidak boleh ada dua tagihan yang menunggu, supaya tidak kebayar dua kali.
func (r Request) lane() string {
	switch r.Kind {
	case "custom":
		return "plan"
	case "hardware":
		return "hardware:" + r.Order.String()
	}
	return r.Kind
}
