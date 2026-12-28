//go:build integration

package integration

import (
	"context"
	"net/http/httptest"
	"sync"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func (s shop) points(id uuid.UUID) int64 {
	s.t.Helper()
	n := read[contract.CustomerHistory](s.t, s.do("GET", "~/customers/"+id.String()+"/history", nil)).Customer.Points
	// Saldo dan jumlah catatannya tidak boleh pernah beda.
	is(s.t, "saldo poin yang beda dari catatannya", scalar[int](s.t, `SELECT count(*) FROM point_accounts a WHERE a.tenant_id = $1 AND a.balance <> (SELECT coalesce(sum(points), 0) FROM point_entries e WHERE e.tenant_id = a.tenant_id AND e.customer_id = a.customer_id)`, s.tenant), 0)
	return n
}

// rules memakai kelipatan Rp1.000, jadi each 100 berarti sepersepuluh belanja.
func (s shop) rules(c client, each, least, months int) *httptest.ResponseRecorder {
	s.t.Helper()
	return s.pointRule(c, "1000", each, 1, least, months)
}

func (s shop) pointRule(c client, spend string, each, worth, least, months int) *httptest.ResponseRecorder {
	s.t.Helper()
	return s.as(c, "PUT", "~/points", m{"spend": spend, "each": each, "worth": worth, "min": least, "months": months, "expected_version": s.business().Version})
}

func ok204(t *testing.T, name string, w *httptest.ResponseRecorder) {
	t.Helper()
	if w.Code != 204 {
		t.Fatal(name, w.Code, w.Body)
	}
}

// Poin didapat dari yang benar-benar dibayar, dan retur mengembalikan keduanya persis.
func TestPointsEarnUseReturn(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Beras", "kg", "33333", "100", m{"cost": "30000"})
	tini := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini"}))
	who := func(n string) m { return m{"lines": []m{line(p, 0, n, nil)}, "customer_id": tini.Id} }
	s.sold(sell(who("1"), "cash", "33333", nil))
	is(t, "fiturnya mati, tidak dapat poin", s.points(tini.Id), 0)
	ok204(t, "nyalakan", s.do("PUT", "~/modules/poin", m{"enabled": true}))
	ok204(t, "aturan", s.rules(s.client, 100, 1000, 12))

	a := s.sold(sell(who("3"), "cash", "99999", nil)).Sale
	is(t, "dapat 100 tiap seribu, sisanya tidak dihitung", s.points(tini.Id), 9900)
	is(t, "tertulis di notanya", *a.PointsEarned, 9900)
	s.sold(sell(cart(line(p, 0, "1", nil)), "cash", "33333", nil))
	is(t, "tanpa nama, tidak ada poinnya", s.points(tini.Id), 9900)

	// Poin boleh menembus modal dan batas diskon, karena itu hak pembeli.
	b := s.sold(sell(who("2"), "cash", "56766", m{"points": "9900", "billed": "56766"})).Sale
	is(t, "totalnya sudah dipotong", b.Total, "56766")
	is(t, "poinnya tertulis terpisah", *b.Points, "9900")
	is(t, "potongan bukan diskon", b.Discount == nil, true)
	is(t, "sisa 0 ditambah dari yang dibayar", s.points(tini.Id), 5600)
	code := read[contract.ReceiptLink](t, s.do("PUT", "/sales/"+b.Id.String()+"/link", nil)).Code
	open := read[contract.PublicReceipt](t, s.client.do("POST", "/v1/receipts", `{"code":"`+code+`"}`))
	is(t, "nota pembeli", []any{open.Total, *open.Points, open.Discount == nil, open.Other == nil, open.Lines[0].Value}, []any{"56766", "9900", true, true, "66666"})

	back := func(id uuid.UUID, n string) contract.Sale {
		return read[contract.Sale](t, s.do("POST", "/sales/"+id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": n}}, "sellable": true, "reason": "Salah beli"}))
	}
	x, y := back(b.Id, "1"), back(b.Id, "1")
	is(t, "uang yang balik persis yang dibayar", x.Total+y.Total, "-56766")
	is(t, "poin yang balik persis yang dipakai", *x.Points+*y.Points, "9900")
	is(t, "saldo sebelum nota itu", s.points(tini.Id), 9900)

	c := s.sold(sell(who("1"), "cash", "23433", m{"points": "9900"})).Sale
	is(t, "dapat dari yang dibayar", *c.PointsEarned, 2300)
	back(a.Id, "3")
	is(t, "poinnya telanjur dipakai, jadi minus dan nanti dipotong", s.points(tini.Id), 2300-9900)
	want(t, "pakai waktu minus", s.do("POST", "/sales", sell(who("1"), "cash", "33333", m{"points": "1000"})), 422, "NOT_ENOUGH_POINTS")
	s.balanced()

	entries := read[contract.PointEntryList](t, s.do("GET", "~/customers/"+tini.Id.String()+"/points", nil)).Items
	is(t, "riwayat terbaru", []any{entries[0].Kind, entries[0].Points}, []any{"take", -9900})
}

// Yang bayar nanti baru dapat poin waktu notanya lunas, pakai aturan waktu notanya dibuat.
func TestPointsAfterDebt(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Minyak", "liter", "20000", "50", nil)
	for _, k := range []string{"poin", "bayar_nanti"} {
		ok204(t, k, s.do("PUT", "~/modules/"+k, m{"enabled": true}))
	}
	id := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini"})).Id
	who := m{"lines": []m{line(p, 0, "2", nil)}, "customer_id": id}
	sale := s.sold(sell(who, "credit", "", nil)).Sale
	is(t, "belum bayar", s.points(id), 0)
	ok204(t, "aturan baru", s.rules(s.client, 100, 1, 0))
	pay := func(n string) {
		read[contract.Customer](t, s.do("POST", "/customers/"+id.String()+"/payments", m{"amount": n, "method": "cash"}))
	}
	pay("15000")
	is(t, "baru sebagian", s.points(id), 0)
	pay("25000")
	is(t, "lunas, pakai aturan lama 1 persen", s.points(id), 400)
	s.do("POST", "/sales/"+sale.Id.String()+"/returns", m{"sellable": true, "reason": "Batal"})
	is(t, "dikembalikan semua", s.points(id), 0)

	// Retur yang menghapus sisa utang ikut melunasi notanya.
	sale = s.sold(sell(who, "credit", "", m{"payments": []m{{"method": "credit", "amount": "20000"}, {"method": "cash", "amount": "20000"}}, "received": "20000"})).Sale
	s.do("POST", "/sales/"+sale.Id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": "1"}}, "sellable": true, "reason": "Kebanyakan"})
	is(t, "10 persen dari yang jadi dibayar", s.points(id), 2000)
	// Bayar penuh pakai poin.
	kopi := s.add("Kopi", "pcs", "2000", "5", nil)
	free := s.sold(sell(m{"lines": []m{line(kopi, 0, "1", nil)}, "customer_id": id}, "cash", "0", m{"points": "2000"})).Sale
	is(t, "total nol", []any{free.Total, len(free.Payments), s.points(id)}, []any{"0", 0, 0})
	s.do("POST", "/sales/"+free.Id.String()+"/returns", m{"sellable": true, "reason": "Batal"})
	is(t, "poinnya balik", s.points(id), 2000)
	is(t, "laci tidak ikut keluar uang", s.drawer(), "20000")
	s.balanced()
}

func TestPointsAttacks(t *testing.T) {
	s := newShop(t, "kelontong", 2).open("0")
	p := s.add("Gula", "kg", "10000", "500", nil)
	id := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini"})).Id
	who := func(n string) m { return m{"lines": []m{line(p, 0, n, nil)}, "customer_id": id} }
	ok204(t, "nyalakan", s.do("PUT", "~/modules/poin", m{"enabled": true}))
	ok204(t, "aturan", s.rules(s.client, 100, 1000, 12))
	s.sold(sell(who("50"), "cash", "500000", nil))
	is(t, "modalnya", s.points(id), 50000)

	try := func(name string, body m, code int, kind string) {
		t.Helper()
		want(t, name, s.do("POST", "/sales", body), code, kind)
	}
	try("lebih dari saldo", sell(who("20"), "cash", "200000", m{"points": "50001"}), 422, "NOT_ENOUGH_POINTS")
	try("lebih dari total", sell(who("1"), "cash", "0", m{"points": "10001"}), 400, "INVALID_INPUT")
	try("minus", sell(who("1"), "cash", "99999", m{"points": "-5000"}), 400, "INVALID_INPUT")
	try("pecahan", sell(who("1"), "cash", "99999", m{"points": "1000.5"}), 400, "INVALID_INPUT")
	try("di bawah batas", sell(who("1"), "cash", "99999", m{"points": "999"}), 400, "INVALID_INPUT")
	try("tanpa nama", sell(cart(line(p, 0, "1", nil)), "cash", "99999", m{"points": "1000"}), 400, "INVALID_INPUT")
	try("yang ditagih belum dipotong poin", sell(who("1"), "cash", "99999", m{"points": "1000", "billed": "10000"}), 422, "PRICE_CHANGED")
	is(t, "tidak ada yang berubah", s.points(id), 50000)

	// Pelanggan usaha lain, dan orang luar.
	other := newShop(t, "kelontong", 1).open("0")
	ok204(t, "usaha lain", other.do("PUT", "~/modules/poin", m{"enabled": true}))
	q := other.add("Gula", "kg", "10000", "5", nil)
	want(t, "poin pelanggan usaha lain", other.do("POST", "/sales", sell(m{"lines": []m{line(q, 0, "1", nil)}, "customer_id": id}, "cash", "10000", m{"points": "1000"})), 400, "INVALID_INPUT")
	want(t, "intip riwayat poin orang", other.do("GET", "~/customers/"+id.String()+"/points", nil), 404, "NOT_FOUND")
	want(t, "orang luar mengubah aturan", s.rules(other.client, 100, 1, 0), 404, "NOT_FOUND")
	cashier := s.hire(t, "Doni", s.role(t, "cashier"), s.out)
	want(t, "kasir mengubah aturan", s.rules(cashier.client, 100, 1, 0), 403, "FORBIDDEN")
	for name, w := range map[string]*httptest.ResponseRecorder{
		"kelipatan kekecilan": s.pointRule(s.client, "999", 1, 1, 1, 0), "kelipatan minus": s.pointRule(s.client, "-1000", 1, 1, 1, 0), "kelipatan pecahan": s.pointRule(s.client, "1000.5", 1, 1, 1, 0),
		"nol poin": s.pointRule(s.client, "1000", 0, 1, 1, 0), "nilai nol": s.pointRule(s.client, "1000", 1, 0, 1, 0), "nilai kebesaran": s.pointRule(s.client, "10000000", 1, 10001, 1, 0),
		"lebih dari separuh belanja": s.pointRule(s.client, "1000", 501, 1, 1, 0), "separuh lewat nilainya": s.pointRule(s.client, "10000", 10, 501, 1, 0),
		"batas nol": s.rules(s.client, 10, 0, 0), "kelamaan": s.rules(s.client, 10, 1, 61)} {
		want(t, "aturan "+name, w, 400, "INVALID_INPUT")
	}
	want(t, "kasir mengintip total poin", s.as(cashier.client, "GET", "~/points", nil), 403, "FORBIDDEN")

	// Kasir yang tidak boleh kasih diskon tetap bisa melayani poin, tapi poin tidak bisa jadi jalan diskon.
	want(t, "diskon besar dititip bareng poin", s.as(cashier.client, "POST", "/sales", sell(m{"lines": []m{line(p, 0, "2", nil)}, "customer_id": id, "discount": m{"kind": "percent", "value": "90"}}, "cash", "2000", m{"points": "1000"})), 422, "APPROVAL_NEEDED")
	read[contract.SaleResult](t, s.as(cashier.client, "POST", "/sales", sell(who("1"), "cash", "0", m{"points": "10000"})))
	is(t, "kasir melayani poin", s.points(id), 40000)

	// Dua cabang memakai poin yang sama di detik yang sama.
	two := s
	two.out = s.outlets[1]
	two = two.open("0")
	p2 := two.add("Gula", "kg", "10000", "500", nil)
	var wg sync.WaitGroup
	var mu sync.Mutex
	paid := 0
	for i := range 6 {
		wg.Go(func() {
			at, it := s, p
			if i%2 == 1 {
				at, it = two, p2
			}
			c := s.client
			c.on = busy()
			w := at.as(c, "POST", "/sales", sell(m{"lines": []m{line(it, 0, "4", nil)}, "customer_id": id}, "cash", "0", m{"points": "40000"}))
			mu.Lock()
			defer mu.Unlock()
			if w.Code == 201 {
				paid++
			}
		})
	}
	wg.Wait()
	is(t, "poinnya cuma terpakai sekali", []any{paid, s.points(id)}, []any{1, 0})

	// Tombol yang ditekan dua kali dengan kunci yang sama.
	s.sold(sell(who("10"), "cash", "100000", nil))
	key, body := uuid.NewString(), sell(who("1"), "cash", "5000", m{"points": "5000"})
	for range 3 {
		c := s.client
		c.key = key
		w := s.as(c, "POST", "/sales", body)
		if w.Code != 201 {
			t.Fatal(w.Code, w.Body)
		}
	}
	is(t, "tiga kali tekan, satu nota", s.points(id), 10000-5000+500)
	s.balanced()
	two.balanced()
}

func TestPointsExpire(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Gula", "kg", "10000", "500", nil)
	id := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini"})).Id
	who := func(n string) m { return m{"lines": []m{line(p, 0, n, nil)}, "customer_id": id} }
	ok204(t, "nyalakan", s.do("PUT", "~/modules/poin", m{"enabled": true}))
	ok204(t, "aturan", s.rules(s.client, 100, 1000, 12))
	old := s.sold(sell(who("10"), "cash", "100000", nil)).Sale
	until := scalar[string](t, `SELECT expires_at::text FROM point_accounts WHERE customer_id = $1`, id)
	ok204(t, "dipendekkan", s.rules(s.client, 100, 1000, 1))
	s.sold(sell(who("1"), "cash", "10000", nil))
	is(t, "yang sudah dijanjikan tidak memendek", scalar[string](t, `SELECT expires_at::text FROM point_accounts WHERE customer_id = $1`, id), until)
	// Mematikan fitur tidak menghanguskan poin orang.
	ok204(t, "matikan", s.do("PUT", "~/modules/poin", m{"enabled": false}))
	x := s.sold(sell(who("1"), "cash", "9000", m{"points": "1000"})).Sale
	is(t, "poin lama tetap laku, yang baru tidak didapat", []any{s.points(id), x.PointsEarned == nil}, []any{10000, true})
	ok204(t, "nyalakan lagi", s.do("PUT", "~/modules/poin", m{"enabled": true}))

	if _, err := admin.Exec(context.Background(), `UPDATE point_accounts SET expires_at = now() - interval '1 minute' WHERE customer_id = $1`, id); err != nil {
		t.Fatal(err)
	}
	page := read[contract.CustomerPage](t, s.do("GET", "~/customers", nil))
	is(t, "yang hangus dibaca nol", page.Items[0].Points, 0)
	want(t, "pakai yang hangus", s.do("POST", "/sales", sell(who("1"), "cash", "9000", m{"points": "1000"})), 422, "NOT_ENOUGH_POINTS")
	s.do("POST", "/sales/"+old.Id.String()+"/returns", m{"sellable": true, "reason": "Batal"})
	is(t, "retur sesudah hangus tidak membuat minus", s.points(id), 0)
	s.sold(sell(who("2"), "cash", "20000", nil))
	is(t, "mulai lagi dari nol", s.points(id), 2000)
	is(t, "belanja lagi, ada tanggal hangusnya lagi", scalar[bool](t, `SELECT expires_at > now() + interval '20 days' FROM point_accounts WHERE customer_id = $1`, id), true)
	s.balanced()
}

// Nilai poin bebas diatur pemilik, tapi yang sudah dijanjikan ke pembeli tidak pernah menyusut.
func TestPointsAnyRule(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Gula", "kg", "25000", "500", nil)
	id := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini"})).Id
	who := func(n string) m { return m{"lines": []m{line(p, 0, n, nil)}, "customer_id": id} }
	ok204(t, "nyalakan", s.do("PUT", "~/modules/poin", m{"enabled": true}))
	is(t, "aturan awal", s.business().Points, contract.PointRules{Spend: 10000, Each: 100, Worth: 1, Min: 1000, Months: 12})
	// Tiap Rp20.000 dapat 10 poin, satu poin Rp300, dipakai paling sedikit 5.
	ok204(t, "aturan", s.pointRule(s.client, "20000", 10, 300, 5, 0))
	s.sold(sell(who("4"), "cash", "100000", nil))
	is(t, "lima kelipatan", s.points(id), 50)
	is(t, "yang dipegang pelanggan", read[contract.PointsHeld](t, s.do("GET", "~/points", nil)), contract.PointsHeld{Points: 50, Worth: 15000})

	b := s.sold(sell(who("3"), "cash", "69900", m{"points": "17", "billed": "69900"})).Sale
	is(t, "17 poin memotong Rp5.100", []any{b.Total, *b.Points, *b.PointsEarned, s.points(id)}, []any{"69900", "5100", 30, 50 - 17 + 30})
	try := func(name string, points string) {
		t.Helper()
		want(t, name, s.do("POST", "/sales", sell(who("1"), "cash", "25000", m{"points": points})), 400, "INVALID_INPUT")
	}
	try("nilainya lewat total", "84")
	try("angka raksasa", "99999999999999999")
	try("angka raksasa kedua", "2000000000000")

	want(t, "nilai diturunkan waktu ada yang punya", s.pointRule(s.client, "20000", 10, 299, 5, 0), 400, "INVALID_INPUT")
	ok204(t, "nilai dinaikkan", s.pointRule(s.client, "20000", 10, 400, 5, 0))
	// Returnya memakai nilai waktu notanya dibuat, sedikit demi sedikit sampai pas.
	var back int64
	for range 3 {
		x := read[contract.Sale](t, s.do("POST", "/sales/"+b.Id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": "1"}}, "sellable": true, "reason": "Salah beli"}))
		back += int64(x.Total)
	}
	is(t, "uangnya balik persis", back, -69900)
	is(t, "poinnya balik persis", s.points(id), 50)
	is(t, "yang balik lewat catatan", scalar[int](t, `SELECT sum(points)::integer FROM point_entries WHERE customer_id = $1 AND kind = 'back'`, id), 17)

	s.sold(sell(who("1"), "cash", "5000", m{"points": "50"}))
	is(t, "habis dipakai", s.points(id), 0)
	ok204(t, "tidak ada yang punya, boleh turun", s.pointRule(s.client, "20000", 10, 100, 5, 0))
	s.balanced()
}

// Kerjaan baru dapat poin sesudah beres dan lunas. Uang yang balik menarik poinnya, dan pelunasannya tidak dihitung dua kali.
func TestPointsFromWork(t *testing.T) {
	s, _ := newFlowShop(t, "laundry", "K1")
	job := func(total string) contract.Order {
		return s.order(m{"module": "pekerjaan", "customer": "Bu Sari", "title": "Cuci", "total": total})
	}
	sari, wati := s.customer("Bu Sari", nil), s.customer("Bu Wati", nil)
	old := job("50000")
	s.turnOn("poin")
	ok204(t, "aturan", s.rules(s.client, 100, 1000, 12))
	s.next(&old, "payments", pay("50000"))
	finish := func(o *contract.Order) { t.Helper(); s.move(o, "Siap diambil", "Serahkan") }
	finish(&old)
	is(t, "yang dicatat sebelum poinnya nyala", s.points(sari.Id), int64(0))

	o := job("30500")
	s.next(&o, "payments", pay("10000"))
	is(t, "baru uang muka", s.points(sari.Id), int64(0))
	s.next(&o, "payments", pay("20500"))
	is(t, "lunas tapi belum beres", s.points(sari.Id), int64(0))
	ok204(t, "aturan baru tidak mengubah yang sudah dicatat", s.rules(s.client, 10, 1000, 12))
	finish(&o)
	is(t, "beres dan lunas", s.points(sari.Id), int64(3000))
	is(t, "pelanggan lain", s.points(wati.Id), int64(0))
	if n := scalar[int](t, `SELECT count(*) FROM point_entries WHERE tenant_id = $1 AND order_id = $2`, s.tenant, o.Id); n != 1 {
		t.Error("catatan poinnya dobel:", n)
	}

	// Yang dibatalkan dan uangnya balik kehilangan poinnya.
	x := job("20000")
	s.next(&x, "payments", pay("20000"))
	s.next(&x, "cancel", m{"reason": "Batal", "used": false, "refund_method": "cash"})
	is(t, "batal sebelum beres", s.points(sari.Id), int64(3000))
	other := newShop(t, "laundry", 1)
	if err := other.asApp(`INSERT INTO point_entries (tenant_id, business_id, customer_id, order_id, kind, points) SELECT tenant_id, business_id, $2, id, 'earn', 1 FROM orders WHERE id = $1`, o.Id, sari.Id); err == nil {
		if n := scalar[int](t, `SELECT count(*) FROM point_entries WHERE order_id = $1`, o.Id); n != 1 {
			t.Error("usaha lain menambah poin")
		}
	}
	s.balanced()
}
