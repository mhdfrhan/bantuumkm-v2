//go:build integration

package integration

import (
	"net/http/httptest"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

type customRow struct {
	ID, Status, Usaha_id string
	Lewat                bool
	Jadi                 []int
	Titipan              *string
	Bulan_jalan          int
}

type incomeRow struct{ Titipan string }

// wish membuat obrolan modul khusus dan mengisi tawarannya sampai siap dikirim.
func (s shop) wish(a *member) string {
	s.t.Helper()
	c := s.client
	c.key = uuid.NewString()
	k := read[contract.Ticket](s.t, s.as(c, "POST", "~/support/tickets", m{"category": "Modul khusus", "title": "Catat panen", "body": "Aku butuh catat panen tiap minggu."}))
	id := k.Id.String()
	got[any](a, "simpan", "khusus", id, m{"nama": "Modul panen", "isi": []string{"Catat panen", "Laporan panen"}, "sewa": "300000", "cabang": 3, "karyawan": 9}, m{"alasan": "uji"})
	return id
}

func (s shop) offer(id string) *contract.CustomOffer {
	s.t.Helper()
	for _, x := range read[contract.TicketList](s.t, s.do("GET", "~/support/tickets", nil)).Items {
		if x.Id.String() == id {
			return x.Offer
		}
	}
	return nil
}

func (a *member) finishOffer(id string) {
	a.t.Helper()
	got[any](a, "simpan", "khusus", id, m{"alur": "Petani setor, dicatat, dibayar", "tidak_termasuk": []string{"Alat timbang"}, "tanggal_jadi": inDays(20)}, m{"alasan": "uji"})
	got[any](a, "majukanKhusus", id, "ditawarkan")
}

// Paket Khusus: uangnya dititip sampai modulnya jalan, dan sisa paket lama tidak hangus.
func TestCustomPrepaid(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	a.fresh()
	s := newShop(t, "kelontong", 1)
	s.buy(wantPlan("tumbuh", 1))
	id := s.wish(a)
	a.no("isian_salah", "majukanKhusus", id, "ditawarkan")
	is(t, "draf nggak kelihatan", s.offer(id) == nil, true)
	a.finishOffer(id)
	k := s.offer(id)
	is(t, "yang dilihat pelanggan", []any{k.Status, k.Prepaid, k.MinMonths, len(k.Excludes), k.Expired}, []any{"offered", true, 6, 1, false})
	a.no("isian_salah", "simpan", "khusus", id, m{"sewa": "900000"}, m{"alasan": "uji"})

	path := "~/support/tickets/" + id
	answer := func(yes bool) *httptest.ResponseRecorder { return s.do("POST", path+"/offer-answer", m{"agree": yes}) }
	step := func(action, note string) *httptest.ResponseRecorder {
		return s.do("POST", path+"/offer-steps", m{"action": action, "note": note})
	}
	rent := m{"kind": "custom", "ticket_id": id}
	want(t, "bayar sebelum setuju", s.do("POST", "~/billing/quotes", rent), 422, "NOT_ALLOWED")

	// Yang sudah lewat waktunya tidak bisa disetujui, dan boleh diganti lalu dikirim lagi.
	force(t, `UPDATE custom_offers SET expires_at = now() - interval '1 minute' WHERE ticket_id = $1`, id)
	want(t, "tawaran lewat", answer(true), 422, "NOT_ALLOWED")
	got[any](a, "simpan", "khusus", id, m{"sewa": "310000"}, m{"alasan": "uji"})
	got[any](a, "majukanKhusus", id, "ditawarkan")
	is(t, "setuju", read[contract.Ticket](t, answer(true)).Offer.Status, "awaiting")
	want(t, "setuju dua kali", answer(true), 422, "NOT_ALLOWED")
	a.no("isian_salah", "simpan", "khusus", id, m{"isi": []string{"Catat panen"}}, m{"alasan": "uji"})
	for name, sql := range map[string]string{
		"mulai sebelum bayar": `UPDATE custom_offers SET status = 'building' WHERE ticket_id = $1`,
		"langsung jalan":      `UPDATE custom_offers SET status = 'running' WHERE ticket_id = $1`,
		"ganti harga":         `UPDATE custom_offers SET rent = 1000 WHERE ticket_id = $1`,
	} {
		if s.asApp(sql, id) == nil {
			t.Error("server pelanggan bisa", name)
		}
	}
	a.no("dilarang", "kerjakanKhusus", id, m{"jadi": []int{0}, "kabar": "", "tanggal_jadi": inDays(20)})
	force(t, `UPDATE custom_offers SET expires_at = now() - interval '1 minute' WHERE ticket_id = $1`, id)
	want(t, "bayar tawaran lewat", s.do("POST", "~/billing/quotes", rent), 422, "NOT_ALLOWED")
	force(t, `UPDATE custom_offers SET expires_at = now() + interval '1 day' WHERE ticket_id = $1`, id)

	// Dibayar: paket lamanya tetap jalan, dan uangnya belum jadi pemasukan.
	held := digitsOf(t, got[incomeRow](a, "pendapatan").Titipan)
	q := s.quote(rent)
	is(t, "bulan pertama", []any{q.Total, q.Deposit}, []any{"310000", true})
	before := s.billing()
	open := s.bill(rent)
	want(t, "batal selagi tagihannya kebuka", step("cancel", ""), 422, "NOT_ALLOWED")
	s.news(open, "settlement")
	is(t, "dibikin", string(s.offer(id).Status), "building")
	is(t, "paketnya belum pindah", s.billing().Plan.Key, before.Plan.Key)
	is(t, "tercatat titipan", digitsOf(t, got[incomeRow](a, "pendapatan").Titipan)-held, 310000)
	want(t, "batal sesudah bayar", step("cancel", ""), 422, "NOT_ALLOWED")
	want(t, "pas sebelum dicoba", step("fits", ""), 422, "NOT_ALLOWED")

	// Dibikin lalu dicoba.
	a.no("dilarang", "majukanKhusus", id, "dicoba")
	a.no("dilarang", "majukanKhusus", id, "siap")
	a.no("isian_salah", "kerjakanKhusus", id, m{"jadi": []int{0}, "kabar": "", "tanggal_jadi": inDays(25)})
	a.no("isian_salah", "kerjakanKhusus", id, m{"jadi": []int{2}, "kabar": "", "tanggal_jadi": inDays(20)})
	got[any](a, "kerjakanKhusus", id, m{"jadi": []int{0}, "kabar": "Catatnya udah jadi", "tanggal_jadi": inDays(25), "alasan": "Laporannya lebih rumit"})
	k = s.offer(id)
	is(t, "kemajuannya kelihatan", []any{k.Built, k.News, string(*k.DueOn)}, []any{[]int32{0}, "Catatnya udah jadi", inDays(25)})
	got[any](a, "kerjakanKhusus", id, m{"jadi": []int{0, 1, 1}, "kabar": "Catatnya udah jadi", "tanggal_jadi": inDays(25)})
	got[any](a, "majukanKhusus", id, "dicoba")
	want(t, "belum pas tanpa cerita", step("unfit", "x"), 400, "INVALID_INPUT")
	is(t, "belum pas", read[contract.Ticket](t, step("unfit", "Satuannya harus pakai kuintal")).Offer.Status, "building")
	got[any](a, "majukanKhusus", id, "dicoba")
	other := newShop(t, "kelontong", 1)
	want(t, "langkah orang lain", other.do("POST", path+"/offer-steps", m{"action": "fits"}), 404, "NOT_FOUND")

	// Udah pas: mulai hari ini, dan sisa paket lamanya jadi tambahan hari.
	is(t, "jalan", read[contract.Ticket](t, step("fits", "")).Offer.Status, "running")
	want(t, "pas dua kali", step("fits", ""), 422, "NOT_ALLOWED")
	b := s.billing()
	month := time.Now().AddDate(0, 1, 0)
	extra := int(b.Plan.EndAt.Sub(month).Hours() / 24)
	is(t, "paketnya", []any{b.Plan.Key, b.Plan.OutletLimit, b.Plan.StaffLimit}, []any{"khusus", 3, 9})
	// Sisa masa coba 14 hari, ditambah 159000 dari 310000 sebulan. Beda sehari karena panjang bulannya.
	if extra < 28 || extra > 32 {
		t.Error("sisanya jadi", extra, "hari")
	}
	is(t, "titipannya habis", digitsOf(t, got[incomeRow](a, "pendapatan").Titipan)-held, 0)
	is(t, "perpanjangan", s.quote(rent).Total, "310000")
	s.buy(rent)
	for _, x := range got[[]customRow](a, "semua", "khusus") {
		if x.ID == id {
			is(t, "dua bulan", x.Bulan_jalan, 2)
		}
	}
}

// Kami nggak sanggup, atau pelanggannya diam: dua-duanya beres sendiri.
func TestCustomEnds(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	a.fresh()
	alone(t, a)
	paid := func() (shop, string, contract.BillingPayment) {
		s := newShop(t, "kelontong", 1)
		id := s.wish(a)
		a.finishOffer(id)
		s.do("POST", "~/support/tickets/"+id+"/offer-answer", m{"agree": true})
		return s, id, s.buy(m{"kind": "custom", "ticket_id": id})
	}
	try := func(id string) {
		got[any](a, "kerjakanKhusus", id, m{"jadi": []int{0, 1}, "kabar": "", "tanggal_jadi": inDays(20)})
		got[any](a, "majukanKhusus", id, "dicoba")
	}

	s, id, p := paid()
	a.no("isian_salah", "majukanKhusus", id, "gagal")
	got[any](a, "majukanKhusus", id, "gagal", "Datanya nggak bisa disambungin")
	q := s.returns().Items[0]
	open := a.case_(q.Id.String())
	is(t, "langsung diajukan penuh", []any{q.PaymentId == p.Id, open.Usulan.Hasil, open.Usulan.Jumlah}, []any{true, "layak", "300000"})
	a.take(q.Id.String())
	a.decide(q.Id.String(), "setuju", "300000", "Kami nggak sanggup", false)
	is(t, "tawarannya tutup", string(s.offer(id).Status), "failed")
	is(t, "nggak ada paket yang kepasang", s.billing().Plan.Status, "trial")

	// Diam sampai masa cobanya lewat berarti pas. Yang lagi minta uang balik ditunggu.
	s, id, p = paid()
	try(id)
	turn := func(name, want string) {
		t.Helper()
		if err := o.svc.QuietOffers(t.Context()); err != nil {
			t.Fatal(err)
		}
		is(t, name, string(s.offer(id).Status), want)
	}
	turn("masih dicoba", "trying")
	force(t, `UPDATE custom_offers SET trial_until = now() - interval '1 minute' WHERE ticket_id = $1`, id)
	r := s.asked(p.Id, "changed")
	turn("lagi minta uang balik", "trying")
	want(t, "pas sambil minta uang balik", s.do("POST", "~/support/tickets/"+id+"/offer-steps", m{"action": "fits"}), 422, "NOT_ALLOWED")
	read[contract.MoneyReturns](t, s.do("POST", "~/billing/refunds/"+r.Id.String()+"/steps", m{"action": "cancel", "version": r.Version}))
	turn("dianggap pas", "running")
	turn("sekali aja", "running")
	is(t, "satu masa", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE offer_id = $1`, id), 1)
	// Masa coba yang belum habis tetap dihitung.
	is(t, "sisa coba ikut", s.billing().Plan.EndAt.After(time.Now().AddDate(0, 1, 10)), true)

	// Lewat tanggal jadi, pelanggan berhak minta balik penuh.
	s, id, p = paid()
	force(t, `UPDATE custom_offers SET due_on = current_date - 2 WHERE ticket_id = $1`, id)
	force(t, `UPDATE billing_invoices SET paid_at = paid_at - interval '30 days' WHERE id = $1`, p.Id)
	r = s.asked(p.Id, "undelivered")
	is(t, "telat berarti layak", a.case_(r.Id.String()).Usulan.Hasil, "layak")
	a.take(r.Id.String())
	a.decide(r.Id.String(), "setuju", "300000", "Kami telat", false)
	is(t, "ikut tutup", string(s.offer(id).Status), "failed")
}
