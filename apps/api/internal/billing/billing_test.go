package billing

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
)

func zone(t *testing.T, name string) *time.Location {
	t.Helper()
	z, err := time.LoadLocation(name)
	if err != nil {
		t.Fatal(err)
	}
	return z
}

// V12: 31 Januari ke akhir Februari lalu balik ke 31 Maret, juga di tahun kabisat dan di zona yang tanggalnya beda dari UTC.
func TestMonthAnchor(t *testing.T) {
	z := zone(t, "Asia/Jayapura")
	day := func(s string) time.Time {
		v, err := time.ParseInLocation("2006-01-02 15:04", s+" 01:30", z)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	for _, c := range []struct {
		from   string
		months int
		anchor int
		want   string
	}{
		{"2027-01-31", 1, 31, "2027-02-28"}, {"2027-02-28", 1, 31, "2027-03-31"}, {"2027-03-31", 1, 31, "2027-04-30"}, {"2028-01-31", 1, 31, "2028-02-29"},
		{"2027-08-31", 6, 31, "2028-02-29"}, {"2027-12-15", 1, 15, "2028-01-15"}, {"2026-12-25", 12, 25, "2027-12-25"}, {"2027-02-28", 12, 28, "2028-02-28"},
	} {
		got := addMonths(day(c.from), c.months, c.anchor, z).In(z)
		if got.Format("2006-01-02 15:04") != c.want+" 01:30" {
			t.Errorf("%s + %d: %s, harusnya %s", c.from, c.months, got, c.want)
		}
	}
}

func TestLeftover(t *testing.T) {
	a := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	b := a.AddDate(0, 0, 30)
	for _, c := range []struct {
		price money.Rupiah
		at    time.Time
		want  money.Rupiah
	}{{69000, a, 69000}, {69000, a.Add(-time.Hour), 69000}, {69000, a.AddDate(0, 0, 15), 34500}, {69000, b, 0}, {69000, b.Add(time.Hour), 0}, {100, a.AddDate(0, 0, 1), 96}, {999999999999999, a.AddDate(0, 0, 15), 499999999999999}} {
		if got := leftover(c.price, a, b, c.at); got != c.want {
			t.Errorf("%d di %s: %d", c.price, c.at, got)
		}
	}
}

func addon(sku, billing, scope, needs string, price money.Rupiah, pack int32) dbgen.ListAddonVersionsRow {
	var quota *string
	if sku == "staff5" {
		q := "staff"
		quota = &q
	}
	return dbgen.ListAddonVersionsRow{Quota: quota, Most: 10, Sku: sku, Name: sku, Billing: billing, Price: price, Scope: scope, Unit: "usaha", Pack: pack, Needs: needs, Status: "public", OnSale: true}
}

// room membuat keadaan rekaan: paket yang dicoba, dan katalog dengan harga asli.
func room(t *testing.T, key, template string) *state {
	t.Helper()
	now := time.Date(2026, 12, 25, 3, 0, 0, 0, time.UTC)
	plans := []plan.Plan{}
	for i, x := range []struct {
		key        string
		out, staff int32
		p          [3]money.Rupiah
	}{{"mulai", 1, 3, [3]money.Rupiah{69000, 369000, 649000}}, {"tumbuh", 3, 15, [3]money.Rupiah{159000, 859000, 1499000}}, {"maju", 8, 40, [3]money.Rupiah{299000, 1599000, 2799000}}} {
		plans = append(plans, plan.Plan{ID: x.key + "-1", Key: x.key, Name: strings.ToUpper(x.key[:1]) + x.key[1:], Rank: int32(i), OutletLimit: x.out, StaffLimit: x.staff, Prices: map[int]money.Rupiah{1: x.p[0], 6: x.p[1], 12: x.p[2]}, OnSale: true})
	}
	plans = append(plans, plan.Plan{ID: "khusus-1", Key: "khusus", Name: "Khusus", Rank: 3})
	tpl, ok := catalog.FindTemplate(template)
	if !ok {
		t.Fatal(template)
	}
	s := &state{now: now, zone: zone(t, "Asia/Jakarta"), business: uuid.New(), template: tpl, outletIDs: []uuid.UUID{uuid.New(), uuid.New(), uuid.New()}, outlets: 1, staff: 1, addons: []dbgen.ListAddonVersionsRow{
		addon("brand_receipt", "once", "business", "receipt", 49000, 1), addon("pay_auto", "month", "business", "online", 39000, 1), addon("kds", "month", "outlet", "kitchen", 25000, 1), addon("delivery", "month", "business", "online", 29000, 1),
		addon("ai_dispatch", "credit", "business", "delivery", 25000, 100), addon("wa_auto", "month", "business", "online", 25000, 1), addon("wa_credits", "credit", "business", "wa_auto", 35000, 100), addon("staff5", "month", "tenant", "staff", 19000, 5)}}
	var trial plan.Plan
	for _, p := range plans {
		if p.Key == key {
			trial = p
		}
	}
	s.cur = plan.Assemble([]plan.Period{{ID: uuid.New(), Kind: "trial", StartAt: now.AddDate(0, 0, -4), EndAt: now.AddDate(0, 0, 10), Plan: key, Name: trial.Name, Rank: trial.Rank, OutletLimit: trial.OutletLimit, StaffLimit: trial.StaffLimit}}, nil, plans, now)
	return s
}

// settle memasang penawarannya di keadaan rekaan, sama seperti waktu uangnya masuk.
func (s *state) settle(t *testing.T, r Request) money.Rupiah {
	t.Helper()
	o, err := s.offer(r.clean(), nil)
	if err != nil {
		t.Fatal(r, fieldsOf(err))
	}
	again, err := s.offer(o.saved.Request, &o.saved)
	if err != nil || again.total != o.total {
		t.Fatal("harga waktu dipasang beda:", o.total, again.total, err)
	}
	plans := s.cur.Plans()
	periods := s.cur.Periods
	if n := o.span; n != nil {
		for _, p := range plans {
			if p.ID != n.version {
				continue
			}
			a := int16(n.anchor)
			row := plan.Period{ID: uuid.New(), Kind: "paid", StartAt: n.start, EndAt: n.end, PaidFrom: &n.from, Price: &n.price, AnchorDay: &a, Plan: p.Key, Name: p.Name, Rank: p.Rank, OutletLimit: p.OutletLimit, StaffLimit: p.StaffLimit}
			if n.start.After(s.now) {
				periods = append(periods, row)
			} else {
				periods = []plan.Period{row}
			}
		}
	}
	for _, x := range o.targets {
		if x.end != nil {
			s.grants = append(s.grants, dbgen.ListGrantsRow{ID: uuid.New(), Sku: o.addon.Sku, OutletID: x.outlet, Many: x.many, BoughtAt: x.bought, AnchorDay: int16(x.anchor), Periods: 1, EndAt: *x.end})
		} else {
			s.grants = append(s.grants, dbgen.ListGrantsRow{ID: uuid.New(), Sku: o.addon.Sku, Many: x.many, Periods: 1, EndAt: time.Unix(0, 0)})
		}
	}
	s.cur = plan.Assemble(periods, nil, plans, s.now)
	return o.total
}

func fieldsOf(err error) string {
	p := new(problem.Problem)
	if errors.As(err, &p) {
		b, _ := json.Marshal(p.Fields)
		return p.Code + string(b)
	}
	return err.Error()
}

// Contoh tagihan di docs/blueprint-v2/bisnis/02-harga.md harus keluar persis sama.
func TestExampleBills(t *testing.T) {
	buy := func(sku string, outlets ...uuid.UUID) Request {
		return Request{Kind: "addon", Addon: sku, Count: 1, Outlets: outlets}
	}
	s := room(t, "mulai", "kelontong")
	if got := s.settle(t, buy("brand_receipt")); got != 118000 {
		t.Error("nota premium di masa coba:", got)
	}
	if o, err := s.offer(Request{Kind: "plan", Plan: "mulai", Months: 1}, nil); err != nil || o.total != 69000 {
		t.Error("bulan berikutnya:", o.total, err)
	}
	s = room(t, "tumbuh", "kafe")
	if got := s.settle(t, buy("pay_auto")) + s.settle(t, buy("kds", s.outletIDs[0], s.outletIDs[1])); got != 248000 {
		t.Error("kafe tiga cabang:", got)
	}
	s = room(t, "mulai", "laundry")
	if got := s.settle(t, buy("delivery")) + s.settle(t, buy("pay_auto")) + s.settle(t, buy("ai_dispatch")); got != 162000 {
		t.Error("laundry:", got)
	}
	s = room(t, "mulai", "kelontong")
	if got := s.settle(t, Request{Kind: "plan", Plan: "mulai", Months: 12}) + s.settle(t, buy("wa_auto")) + s.settle(t, buy("wa_credits")); got != 709000 {
		t.Error("tahunan:", got)
	}
}

func TestOffers(t *testing.T) {
	s := room(t, "mulai", "kelontong")
	refused := func(what string, r Request, part string) {
		t.Helper()
		if _, err := s.offer(r, nil); err == nil || !strings.Contains(fieldsOf(err), part) {
			t.Error(what, err)
		}
	}
	refused("paket ngawur", Request{Kind: "plan", Plan: "gratis", Months: 1}, "plan")
	refused("khusus dibeli sendiri", Request{Kind: "plan", Plan: "khusus", Months: 1}, "plan")
	refused("lama ngawur", Request{Kind: "plan", Plan: "mulai", Months: 2}, "months")
	refused("jumlah minus", Request{Kind: "addon", Addon: "staff5", Count: -1}, "count")
	refused("jumlah kebanyakan", Request{Kind: "addon", Addon: "staff5", Count: 11}, "count")
	refused("bukan buat toko", Request{Kind: "addon", Addon: "kds", Count: 1, Outlets: s.outletIDs[:1]}, "addon")
	refused("syarat belum dibeli", Request{Kind: "addon", Addon: "wa_credits", Count: 1}, "wa_auto dulu")
	refused("jenis ngawur", Request{Kind: "gratis"}, "kind")
	s.outlets = 2
	refused("cabang kebanyakan", Request{Kind: "plan", Plan: "mulai", Months: 1}, "2")
	s.outlets = 1
	// Yang belum dibuka tidak bisa dibeli.
	s.addons[0].Status = "draft"
	refused("belum dibuka", Request{Kind: "addon", Addon: "brand_receipt", Count: 1}, "NOT_FOR_SALE")
	s.addons[0].Status = "public"

	// Masa coba tidak hangus.
	o, err := s.offer(Request{Kind: "plan", Plan: "mulai", Months: 1}, nil)
	if err != nil || !o.direct || !o.span.start.Equal(s.now) || !o.span.from.Equal(s.tail().EndAt) || !o.span.end.Equal(time.Date(2027, 2, 4, 3, 0, 0, 0, time.UTC)) {
		t.Error("masa coba:", o.span, err)
	}
	s.settle(t, Request{Kind: "plan", Plan: "mulai", Months: 1})
	end := s.tail().EndAt
	// Perpanjang menyambung, naik paket memotong sisanya, dan turun paket menunggu.
	if o, _ = s.offer(Request{Kind: "plan", Plan: "mulai", Months: 1}, nil); !o.span.start.Equal(end) || o.direct {
		t.Error("perpanjang:", o.span)
	}
	s.now = s.now.AddDate(0, 0, 25) // 15 hari sesudah masa cobanya lewat, dari 31 hari yang dibayar
	s.cur = plan.Assemble(s.cur.Periods, nil, s.cur.Plans(), s.now)
	if o, err = s.offer(Request{Kind: "plan", Plan: "tumbuh", Months: 1, Now: true}, nil); err != nil || o.total != 159000-35612 || o.lines[1].Amount != -35612 || len(o.span.replace) != 1 {
		t.Error("naik paket:", o.total, o.lines, err)
	}
	// Yang tinggal dua hari: fitur sebulan ikut membawa paket dasarnya.
	s.now = end.AddDate(0, 0, -2)
	s.cur = plan.Assemble(s.cur.Periods, nil, s.cur.Plans(), s.now)
	if o, err = s.offer(Request{Kind: "addon", Addon: "pay_auto", Count: 1}, nil); err != nil || o.total != 39000+69000 || !o.span.start.Equal(end) || o.span.end.Before(*o.until) {
		t.Error("paket dasar ikut:", o.total, o.span, err)
	}
	// Telat bayar di masa tenggang tidak memberi hari gratis, yang sudah lewat mulai dari nol.
	for days, from := range map[int]time.Time{1: end, 10: end.AddDate(0, 0, 10)} {
		s.now = end.AddDate(0, 0, days)
		s.cur = plan.Assemble(s.cur.Periods, nil, s.cur.Plans(), s.now)
		if o, err = s.offer(Request{Kind: "plan", Plan: "mulai", Months: 1}, nil); err != nil || !o.span.start.Equal(from) || o.total != 69000 {
			t.Errorf("telat %d hari: %+v %v", days, o.span, err)
		}
	}
}

func TestCustomOffer(t *testing.T) {
	s := room(t, "mulai", "kelontong")
	id := uuid.New()
	k := dbgen.CustomOffer{TicketID: id, Name: "Modul panen", Rent: 250000, OutletLimit: 2, StaffLimit: 5, Status: "building"}
	s.offers = func(x uuid.UUID) (dbgen.CustomOffer, error) {
		if x != id {
			return k, pgx.ErrNoRows
		}
		return k, nil
	}
	r := Request{Kind: "custom", Ticket: &id}
	if _, err := s.offer(r, nil); err == nil {
		t.Error("belum siap tapi ditagih")
	}
	k.Status = "ready"
	o, err := s.offer(r, nil)
	if err != nil || o.total != 250000 || o.span.version != "khusus-1" || *o.span.outlets != 2 {
		t.Error(o.total, o.span, err)
	}
	s.staff = 6
	if _, err := s.offer(r, nil); err == nil {
		t.Error("karyawannya tidak muat tapi ditagih")
	}
	// Sisa paket yang lebih besar dari sewanya tidak hangus: khususnya menunggu.
	s.staff = 1
	s.settle(t, Request{Kind: "plan", Plan: "mulai", Months: 12})
	if o, err = s.offer(r, nil); err != nil || o.total != 250000 || o.direct || !o.span.start.Equal(s.tail().EndAt) {
		t.Error("menunggu:", o.total, o.span, err)
	}
}

func TestSignature(t *testing.T) {
	const key = "kunci-uji"
	n := Notice{OrderID: "BU-1", StatusCode: "200", GrossAmount: "69000.00", Status: "settlement", Method: "qris", Currency: "IDR"}
	body := func(n Notice, key string) []byte {
		n.Signature = Sign(n, key)
		b, _ := json.Marshal(n)
		return b
	}
	e, err := readNotice(body(n, key), []string{"kunci-lama", key})
	if err != nil || e.Status != "paid" || e.Amount != 69000 || !e.Rupiah {
		t.Fatal(e, err)
	}
	unsigned, _ := json.Marshal(n)
	for name, b := range map[string][]byte{"kunci lain": body(n, "salah"), "tanpa tanda tangan": unsigned, "bukan json": []byte("x"), "kosong": []byte("{}")} {
		if _, err := readNotice(b, []string{key}); !errors.Is(err, ErrBadSignature) {
			t.Error(name, err)
		}
	}
	if _, err := readNotice(body(n, ""), []string{""}); err == nil {
		t.Error("kunci kosong diterima")
	}
	// Status ikut tidak masuk tanda tangan Midtrans, jadi kode statusnya yang menahan pemalsuan.
	n.StatusCode = "201"
	if e, _ = readNotice(body(n, key), []string{"kunci-lama", key}); e.Status == "paid" {
		t.Error("kode 201 dianggap lunas")
	}
	n.StatusCode, n.Fraud = "200", "challenge"
	if e, _ = readNotice(body(n, key), []string{"kunci-lama", key}); e.Status != "review" {
		t.Error("yang dicurigai:", e.Status)
	}
	for status, want := range map[string]string{"pending": "", "authorize": "", "baru_nanti": "", "deny": "failed", "expire": "expired", "cancel": "cancelled", "refund": "refunded", "partial_refund": "disputed", "chargeback": "disputed"} {
		n.Status = status
		if e, _ = readNotice(body(n, key), []string{"kunci-lama", key}); e.Status != want {
			t.Error(status, e.Status)
		}
	}
	for _, amount := range []string{"69000.50", "-1", "1e9", "abc"} {
		n.Status, n.Fraud, n.GrossAmount = "settlement", "", amount
		if e, err = readNotice(body(n, key), []string{"kunci-lama", key}); err != nil || e.Amount > 0 {
			t.Error(amount, e.Amount, err)
		}
	}
}
