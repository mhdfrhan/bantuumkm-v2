//go:build integration

package integration

import (
	"context"
	"fmt"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/orders"
	"bantuumkm/api/internal/platform/db"
)

/* Langganan bulanan (J8, R6), barang bawaan (G5, P4), dan bahan titipan (P3) */

func (s shop) worker() func(time.Time) {
	s.t.Helper()
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=6")
	if err != nil {
		s.t.Fatal(err)
	}
	s.t.Cleanup(d.Close)
	w := orders.Service{DB: d, Box: box, Rooms: industry.NewSet(4, all.Modules)}
	return func(at time.Time) {
		if err := w.BillMonths(context.Background(), s.tenant, at); err != nil {
			s.t.Error(err)
		}
	}
}

func (s shop) plans(module string) []contract.Subscription {
	s.t.Helper()
	return read[contract.SubscriptionList](s.t, s.do("GET", "/subscriptions?module="+module, nil)).Items
}

func (s shop) board(module, state string) []contract.Order {
	s.t.Helper()
	return read[contract.OrderPage](s.t, s.do("GET", "/orders?module="+module+"&state="+state, nil)).Items
}

func noonOf(day any) time.Time {
	t, _ := time.Parse(time.DateOnly, fmt.Sprint(day))
	return t.Add(5 * time.Hour)
}

func TestMonthlyBills(t *testing.T) {
	s := newShop(t, "course", 1).open("100000").flows("J7", "J8")
	sweep := s.worker()
	who := s.customer("Bu Tini", nil)
	body := m{"module": "jadwal", "title": "Les piano", "customer_id": who.Id, "price": "250000", "bill_day": 31}
	key := s.client
	key.key = uuid.NewString()
	x := read[contract.Subscription](t, s.as(key, "POST", "/subscriptions", body))
	is(t, "bulan pertama langsung ditagih", row(x.Flow, x.Status, x.Bills, x.Unpaid), "J8 active 1 250000")
	o := s.board("jadwal", "open")[0]
	is(t, "tagihannya", row(o.Total, o.Paid, *o.SubscriptionId == x.Id, *o.Customer), "250000 0 true Bu Tini")
	s.refuse("nggak punya tahap", o, "move", m{"to": "Pilih layanan"}, 422, "ALREADY_DONE")
	s.refuse("nggak bisa diubah", o, "", m{"title": "X", "customer": "Bu Tini", "total": "1"}, 422, "ALREADY_DONE")
	want(t, "tagihan nggak bisa dibuang", s.do("DELETE", fmt.Sprintf("/orders/%s?expected_version=%d", o.Id, o.Version), nil), 422, "HAS_HISTORY")

	// Sebelum tanggalnya tidak ada yang dibuat. Pada tanggalnya cuma satu, walau dua server memeriksa bersamaan.
	sweep(noonOf(x.NextOn).AddDate(0, 0, -1))
	is(t, "belum waktunya", s.plans("jadwal")[0].Bills, 1)
	var wg sync.WaitGroup
	for range 4 {
		wg.Go(func() { sweep(noonOf(x.NextOn)) })
	}
	wg.Wait()
	y := s.plans("jadwal")[0]
	is(t, "satu bulan satu tagihan", row(y.Bills, y.Unpaid), "2 500000")

	// Harga baru cuma buat tagihan berikutnya.
	edit := func(p contract.Subscription, more m) m {
		return with(m{"version": p.Version, "title": p.Title, "price": fmt.Sprint(p.Price), "bill_day": p.BillDay, "status": p.Status}, more)
	}
	put := func(c client, p contract.Subscription, more m) *httptest.ResponseRecorder {
		return s.as(c, "PUT", "/subscriptions/"+p.Id.String(), edit(p, more))
	}
	y = read[contract.Subscription](t, put(s.client, y, m{"price": "300000"}))
	is(t, "yang lama tetap", y.Unpaid, "500000")
	for range 12 {
		next := noonOf(y.NextOn)
		is(t, "jatuh di hari terakhir bulannya", next.AddDate(0, 0, 1).Day(), 1)
		sweep(next)
		y = s.plans("jadwal")[0]
	}
	is(t, "setahun kemudian", row(y.Bills, y.Unpaid), row(14, 500000+12*300000))
	is(t, "bulan yang kembar", scalar[int](t, `SELECT count(*) - count(DISTINCT billed_month) FROM orders WHERE tenant_id = $1`, s.tenant), 0)

	// Dibayar lewat Terima bayaran biasa.
	s.next(&o, "payments", pay("250000"))
	is(t, "laci", s.drawer(), 350000)

	// Selama dijeda tidak ada tagihan, dan yang terlewat tidak ditagih belakangan.
	y = read[contract.Subscription](t, put(s.client, y, m{"status": "paused"}))
	sweep(noonOf(y.NextOn))
	is(t, "lagi dijeda", s.plans("jadwal")[0].Bills, 14)
	force(t, `UPDATE bill_plans SET next_month = date_trunc('month', now() - interval '5 months')::date WHERE tenant_id = $1`, s.tenant)
	y = read[contract.Subscription](t, put(s.client, s.plans("jadwal")[0], m{"status": "active"}))
	is(t, "dilanjutkan dari sekarang", noonOf(y.NextOn).Before(time.Now().Add(-24*time.Hour)), false)
	sweep(time.Now())
	is(t, "yang terlewat nggak ditagih", s.plans("jadwal")[0].Bills, 14)

	// Yang keliru bisa dibatalkan, dan bulannya tidak ditagih lagi.
	last := s.board("jadwal", "open")[0]
	s.next(&last, "cancel", m{"reason": "Salah tagih", "used": false})
	is(t, "sesudah dibatalkan", row(s.plans("jadwal")[0].Bills, last.Cancelled != nil), "13 true")

	for name, w := range map[string]*httptest.ResponseRecorder{
		"pelanggannya dihapus": s.do("DELETE", "~/customers/"+who.Id.String(), nil), "caranya dilepas": s.setFlows(s.client, nil, s.business().Version, "J7"),
	} {
		want(t, name, w, 422, "STILL_USED")
	}
	want(t, "dicatat sebagai janji biasa", s.do("POST", "/orders", m{"module": "jadwal", "flow": "J8", "customer": "X", "title": "X", "total": "1"}), 400, "INVALID_INPUT")
	y = s.plans("jadwal")[0]
	y = read[contract.Subscription](t, put(s.client, y, m{"status": "ended"}))
	owed := y.Unpaid
	sweep(noonOf(y.NextOn).AddDate(1, 0, 0))
	is(t, "berhenti, tagihan lama tetap ada", row(s.plans("jadwal")[0].Bills, s.plans("jadwal")[0].Unpaid), row(13, owed))
	want(t, "yang berhenti dihidupkan", put(s.client, y, m{"status": "active"}), 422, "ALREADY_DONE")
	s.settled()
}

func TestMonthlyBillAttacks(t *testing.T) {
	s := newShop(t, "webdev", 1).open("0").flows("R1", "R6")
	sweep := s.worker()
	other := newShop(t, "webdev", 1).flows("R6")
	who, stranger := s.customer("Pak Budi", nil), other.customer("Orang lain", nil)
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	ok204(t, "pajak", s.charge(s.client, m{"tax_rate": 1100}))
	body := func(more m) m {
		return with(m{"module": "proyek", "title": "Perawatan web", "customer_id": who.Id, "price": "100000", "bill_day": 5}, more)
	}
	for name, x := range map[string]m{"harga nol": {"price": "0"}, "harga minus": {"price": "-5"}, "tanggal 32": {"bill_day": 32}, "tanggal 0": {"bill_day": 0}, "pelanggan usaha lain": {"customer_id": stranger.Id}, "petugas karangan": {"assignee_id": uuid.New()}, "cara lain": {"flow": "R1"}, "judul kosong": {"title": " "}} {
		want(t, name, s.do("POST", "/subscriptions", body(x)), 400, "INVALID_INPUT")
	}
	want(t, "status dari layar", s.do("POST", "/subscriptions", body(m{"next_month": "2020-01-01"})), 400, "INVALID_INPUT")
	want(t, "kasir", s.as(k.client, "POST", "/subscriptions", body(nil)), 403, "FORBIDDEN")
	want(t, "kasir melihat", s.as(k.client, "GET", "/subscriptions?module=proyek", nil), 403, "FORBIDDEN")
	want(t, "usaha lain", s.as(other.client, "POST", "/subscriptions", body(nil)), 404, "NOT_FOUND")
	x := read[contract.Subscription](t, s.do("POST", "/subscriptions", body(nil)))
	is(t, "pajaknya ikut", x.Unpaid, "111000")
	put := m{"version": x.Version, "title": "X", "price": "1", "bill_day": 1, "status": "active"}
	want(t, "usaha lain mengubah", s.as(other.client, "PUT", "/subscriptions/"+x.Id.String(), put), 404, "NOT_FOUND")
	want(t, "lewat alamat sendiri", other.do("PUT", "/subscriptions/"+x.Id.String(), put), 404, "NOT_FOUND")
	want(t, "versi lama", s.do("PUT", "/subscriptions/"+x.Id.String(), with(put, m{"version": 9})), 409, "VERSION_CONFLICT")
	if err := s.asApp(`UPDATE orders SET billed_month = '2020-01-01' WHERE subscription_id = $1`, x.Id); err == nil {
		t.Error("bulan tagihannya bisa diganti aplikasi")
	}
	// Masa paket habis berarti tidak ada tagihan baru, dan tersusul waktu paketnya hidup lagi.
	s.later(t, 400)
	sweep(noonOf(x.NextOn))
	is(t, "paketnya habis", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1`, s.tenant), 1)
}

func (s shop) carried(id uuid.UUID, version int32, more m, lines ...string) *httptest.ResponseRecorder {
	s.t.Helper()
	all := []m{}
	for _, l := range lines {
		n := strings.Fields(l)
		all = append(all, m{"sold": n[0], "returned": n[1], "lost": n[2]})
	}
	return s.do("POST", "/carries/"+id.String()+"/checks", with(m{"version": version, "lines": all, "method": "cash", "received": "1000000", "reason": ""}, more))
}

// Sales membawa barang keliling: laku, balik, dan hilang harus pas dengan yang dibawa.
func TestCarriedBySales(t *testing.T) {
	s := newShop(t, "distributor", 1).open("100000").flows("G4", "G5")
	a, b := s.add("Kopi", "pcs", "10000", "50", m{"cost": "7000"}), s.add("Teh", "pcs", "5000", "20", m{"cost": "3000"})
	sales := s.hire(t, "Rudi", s.role(t, "cashier"), s.out)
	body := m{"flow": "G5", "member_id": sales.id, "note": "Rute pasar", "lines": []m{{"product_id": a.Id, "quantity": "20"}, {"product_id": b.Id, "quantity": "10"}}}
	c := s.client
	c.key = uuid.NewString()
	k := read[contract.Carry](t, s.as(c, "POST", "/carries", body))
	again := read[contract.Carry](t, s.as(c, "POST", "/carries", body))
	is(t, "dikirim ulang nggak dobel", row(k.Id == again.Id, s.stock("Kopi"), s.stock("Teh"), k.Holder), "true 30 10 Rudi")
	is(t, "belum ada penjualan", row(scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1`, s.tenant), s.drawer()), "0 100000")

	// Harga di daftar naik sesudah dibawa. Yang ditagih tetap harga waktu dibawa.
	passed(t, s.edit(a, m{"price": "15000"}))
	for name, l := range map[string][]string{"kurang": {"10 5 0", "5 5 0"}, "lebih": {"20 1 0", "5 5 0"}} {
		want(t, name, s.carried(k.Id, k.Version, nil, l...), 400, "INVALID_INPUT")
	}
	want(t, "hilang tanpa alasan", s.carried(k.Id, k.Version, nil, "15 3 2", "5 5 0"), 400, "INVALID_INPUT")
	want(t, "yang disebut beda", s.carried(k.Id, k.Version, m{"billed": "1", "reason": "Jatuh"}, "15 3 2", "5 5 0"), 422, "PRICE_CHANGED")
	is(t, "yang gagal nggak mengubah apa pun", row(s.stock("Kopi"), s.stock("Teh"), s.drawer()), "30 10 100000")
	r := read[contract.CarryResult](t, s.carried(k.Id, k.Version, m{"billed": "175000", "reason": "Jatuh"}, "15 3 2", "5 5 0"))
	is(t, "notanya", row(r.Sale.Total, r.Change, r.Carry.EndedAt != nil, r.Carry.Lines[0].Lost), "175000 825000 true 2")
	is(t, "stok dan laci", row(s.stock("Kopi"), s.stock("Teh"), s.drawer()), "33 15 275000")
	is(t, "modal yang hilang", scalar[int](t, `SELECT sum(value)::int FROM stock_losses WHERE tenant_id = $1`, s.tenant), 14000)
	want(t, "dihitung dua kali", s.carried(k.Id, r.Carry.Version, nil, "0 0 0", "0 0 0"), 422, "ALREADY_DONE")
	// Pembelinya mengembalikan satu: uang dan barangnya balik seperti nota biasa.
	back := read[contract.Sale](t, s.do("POST", "/sales/"+r.Sale.Id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": "1"}}, "sellable": true, "reason": "Salah beli"}))
	is(t, "retur", row(back.Total, s.stock("Kopi"), s.drawer()), "-10000 34 265000")
	s.balanced()
}

// Warung boleh dicek berkali-kali. Sisanya tetap di sana.
func TestConsignment(t *testing.T) {
	s := newShop(t, "bread", 1).open("0").flows("P1", "P4")
	p := s.add("Roti sobek", "pcs", "12000", "40", m{"cost": "6000"})
	shopkeeper := s.customer("Warung Bu Siti", nil)
	in := m{"flow": "P4", "customer_id": shopkeeper.Id, "note": "", "lines": []m{{"product_id": p.Id, "quantity": "20", "price": "10000"}}}
	k := read[contract.Carry](t, s.do("POST", "/carries", in))
	is(t, "dititip", row(k.Lines[0].Price, s.stock("Roti sobek")), "10000 20")
	one := read[contract.CarryResult](t, s.carried(k.Id, k.Version, nil, "8 0 0"))
	is(t, "cek pertama", row(one.Sale.Total, one.Carry.EndedAt == nil, one.Carry.Lines[0].Sold, s.stock("Roti sobek"), s.drawer()), "80000 true 8 20 80000")
	want(t, "layar yang ketinggalan", s.carried(k.Id, k.Version, nil, "8 0 0"), 409, "VERSION_CONFLICT")
	want(t, "lebih dari sisanya", s.carried(k.Id, one.Carry.Version, nil, "13 0 0"), 400, "INVALID_INPUT")
	for name, w := range map[string]*httptest.ResponseRecorder{
		"warungnya dihapus": s.do("DELETE", "~/customers/"+shopkeeper.Id.String(), nil), "barangnya dihapus": s.do("DELETE", "/products/"+p.Id.String(), nil), "caranya dilepas": s.setFlows(s.client, nil, s.business().Version, "P1"),
	} {
		want(t, name, w, 422, "STILL_USED")
	}
	// Dua orang mengecek bersamaan: cuma satu yang tercatat.
	won := 0
	for _, w := range together(4, func(int) *httptest.ResponseRecorder {
		return s.carried(k.Id, one.Carry.Version, m{"method": "credit", "received": ""}, "7 3 0")
	}) {
		if w.Code == 200 {
			won++
		} else {
			want(t, "yang kalah cepat", w, 409, "VERSION_CONFLICT")
		}
	}
	is(t, "yang tercatat", won, 1)
	is(t, "bon warungnya", scalar[int](t, `SELECT sum(debt)::int FROM sales WHERE tenant_id = $1 AND customer_id = $2`, s.tenant, shopkeeper.Id), 70000)
	last := read[contract.CarryList](t, s.do("GET", "/carries", nil)).Items[0]
	is(t, "sisanya tetap di warung", row(last.EndedAt == nil, len(last.Checks), s.stock("Roti sobek")), "true 2 23")
	end := read[contract.CarryResult](t, s.carried(k.Id, last.Version, nil, "0 2 0"))
	is(t, "diambil semua", row(end.Sale == nil, end.Carry.EndedAt != nil, s.stock("Roti sobek")), "true true 25")
	s.balanced()
}

func TestCarryAttacks(t *testing.T) {
	s := newShop(t, "distributor", 1).open("0").flows("G4", "G5")
	other := newShop(t, "distributor", 1).open("0").flows("G5")
	p, theirs := s.add("Kopi", "pcs", "10000", "5", m{"cost": "9000"}), other.add("Kopi", "pcs", "10000", "5", nil)
	boss := s.hire(t, "Wati", s.role(t, "manager"), s.out)
	body := func(more m) m {
		return with(m{"flow": "G5", "member_id": boss.id, "note": "", "lines": []m{{"product_id": p.Id, "quantity": "5"}}}, more)
	}
	for name, x := range map[string]m{"barang usaha lain": {"lines": []m{{"product_id": theirs.Id, "quantity": "1"}}}, "jumlah minus": {"lines": []m{{"product_id": p.Id, "quantity": "-1"}}}, "jumlah nol": {"lines": []m{{"product_id": p.Id, "quantity": "0"}}},
		"barang kembar": {"lines": []m{{"product_id": p.Id, "quantity": "1"}, {"product_id": p.Id, "quantity": "1"}}}, "orang karangan": {"member_id": uuid.New()}, "tanpa orang": {"member_id": nil}, "cara lain": {"flow": "G4"}, "tanpa barang": {"lines": []m{}}} {
		want(t, name, s.do("POST", "/carries", body(x)), 400, "INVALID_INPUT")
	}
	want(t, "stoknya kurang", s.do("POST", "/carries", body(m{"lines": []m{{"product_id": p.Id, "quantity": "6"}}})), 422, "OUT_OF_STOCK")
	cheap := s.as(boss.client, "POST", "/carries", body(m{"lines": []m{{"product_id": p.Id, "quantity": "1", "price": "100"}}}))
	if cheap.Code != 403 && cheap.Code != 422 {
		t.Error("manajer mengunci harga di bawah modal:", cheap.Code, cheap.Body)
	}
	want(t, "usaha lain", s.as(other.client, "POST", "/carries", body(nil)), 404, "NOT_FOUND")
	k := read[contract.Carry](t, s.do("POST", "/carries", body(nil)))
	want(t, "usaha lain menghitung", other.carried(k.Id, k.Version, nil, "5 0 0"), 404, "NOT_FOUND")
	want(t, "jumlah minus waktu balik", s.carried(k.Id, k.Version, nil, "-1 6 0"), 400, "INVALID_INPUT")
	want(t, "barisnya kurang", s.carried(k.Id, k.Version, nil), 400, "INVALID_INPUT")
	want(t, "bon tanpa pembeli", s.carried(k.Id, k.Version, m{"method": "credit"}, "5 0 0"), 400, "INVALID_INPUT")
	want(t, "uangnya kurang", s.carried(k.Id, k.Version, m{"received": "10"}, "5 0 0"), 422, "NOT_ENOUGH")
	is(t, "tidak ada yang berubah", row(s.stock("Kopi"), s.drawer(), scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1`, s.tenant)), "0 0 0")
	if err := s.asApp(`UPDATE carry_lines SET price = 1 WHERE carry_id = $1`, k.Id); err == nil {
		t.Error("harga yang dikunci bisa diganti aplikasi")
	}
}

// Bahan pelanggan tidak pernah masuk stok, dan pesanannya tidak bisa selesai sebelum sisanya jelas.
func TestCustomerMaterials(t *testing.T) {
	s := newShop(t, "garment", 1).open("0").flows("P2", "P3")
	stuff := func(more m) m { return with(m{"name": "Kain katun", "unit": "meter", "received": "20"}, more) }
	body := m{"module": "pesanan", "flow": "P3", "customer": "Bu Rina", "title": "Jahit 10 kemeja", "total": "500000", "ends_at": slot(7, 10, 0)}
	want(t, "tanpa bahan", s.do("POST", "/orders", body), 400, "INVALID_INPUT")
	for name, x := range map[string]m{"minus": {"received": "-1"}, "nol": {"received": "0"}, "tanpa nama": {"name": ""}, "nggak pas": {"used": "10", "left": "5"}} {
		want(t, name, s.do("POST", "/orders", with(body, m{"materials": []m{stuff(x)}})), 400, "INVALID_INPUT")
	}
	o := s.order(with(body, m{"materials": []m{stuff(nil)}}))
	is(t, "tercatat", (*o.Materials)[0].Received, "20")
	s.move(&o, "Dikemas")
	s.next(&o, "payments", pay("500000"))
	s.refuse("sisanya belum dihitung", o, "move", m{"to": "Selesai"}, 422, "MATERIALS_LEFT")
	s.refuse("lebih dari yang diterima", o, "materials", m{"materials": []m{stuff(m{"used": "18", "left": "3"})}}, 400, "INVALID_INPUT")
	s.next(&o, "materials", m{"materials": []m{stuff(m{"used": "17.5", "left": "2", "damaged": "0.5"})}})
	s.next(&o, "move", m{"to": "Selesai"})
	s.refuse("sesudah selesai", o, "materials", m{"materials": []m{stuff(nil)}}, 422, "ALREADY_DONE")
	is(t, "nggak pernah jadi stok", row(scalar[int](t, `SELECT count(*) FROM stock_movements WHERE tenant_id = $1`, s.tenant), scalar[int](t, `SELECT count(*) FROM products WHERE tenant_id = $1`, s.tenant)), "0 0")
	other := newShop(t, "garment", 1).flows("P3")
	want(t, "usaha lain", s.act(other.client, o, "materials", m{"materials": []m{stuff(nil)}}), 404, "NOT_FOUND")
	plain := s.order(m{"module": "pesanan", "flow": "P2", "customer": "Bu Rina", "title": "Kaos", "total": "1000", "ends_at": slot(7, 10, 0)})
	s.refuse("cara lain nggak punya bahan titipan", plain, "materials", m{"materials": []m{stuff(nil)}}, 403, "FORBIDDEN")
	s.settled()
}
