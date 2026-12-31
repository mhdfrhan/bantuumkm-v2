//go:build integration

package integration

import (
	"context"
	"strings"
	"testing"
	"time"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
)

func (s shop) home(c client, query string) contract.Overview {
	s.t.Helper()
	return read[contract.Overview](s.t, s.as(c, "GET", "~/overview?"+query, nil))
}

func (s shop) customer(name string, more m) contract.Customer {
	s.t.Helper()
	return read[contract.Customer](s.t, s.do("POST", "~/customers", with(m{"name": name}, more)))
}

func count(n *int) int {
	if n == nil {
		return -1
	}
	return *n
}

// DP sudah jadi uang masuk, tapi baru jadi penjualan waktu cuciannya diserahkan.
func TestOrderMoneyReachesTheReport(t *testing.T) {
	s := newShop(t, "laundry_item", 5).open("0")
	other := s.branch(1).open("0")
	coat := s.add("Jas", "pcs", "25000", "", m{"kind": "service", "cost": "4000"})
	free := s.add("Selimut", "pcs", "10000", "", m{"kind": "service"})
	sari := s.customer("Bu Sari", nil)
	washer := s.hire(t, "Wati", s.role(t, "manager"), s.out)
	worker := scalar[string](t, `SELECT id::text FROM memberships WHERE tenant_id = $1 AND display_name = 'Wati'`, s.tenant)
	is(t, "papan kosong", count(s.home(s.client, "period=day").OpenOrders), 0)

	o := s.order(m{"module": "pekerjaan", "customer": "Bu Sari", "customer_id": sari.Id, "title": "", "lines": []m{line(coat, 0, "3", nil), line(free, 0, "1", nil)},
		"discount": m{"kind": "amount", "value": "5000"}, "paid": "50000", "method": "cash", "assignee_id": worker})
	x := s.report(s.client, "period=day")
	is(t, "baru DP", row(x.Sales, x.CashIn, rp(x.Cost), len(x.People)), "0 50000 0 0")
	h := s.home(s.client, "period=day")
	is(t, "beranda waktu masih jalan", row(h.Income.Amount, *h.SalesToday, count(h.OpenOrders), rp(h.Debt)), "50000 1 1 30000")
	is(t, "sisa tagihan pelanggan", read[contract.CustomerHistory](t, s.do("GET", "~/customers/"+sari.Id.String()+"/history", nil)).Customer.OrderDebt, 30000)
	want(t, "hapus pelanggan yang belum lunas", s.do("DELETE", "~/customers/"+sari.Id.String(), nil), 422, "STILL_USED")

	s.move(&o, "Hitung tarif", "Konfirmasi", "Kerjakan", "Periksa", "Siap diambil")
	s.next(&o, "payments", pay("30000"))
	is(t, "lunas belum tentu terjual", s.report(s.client, "period=day").Sales, 0)
	s.next(&o, "pickups", m{"quantities": []string{"3", "1"}})
	x = s.report(s.client, "period=day")
	is(t, "terjual sekali", row(x.Sales, x.CashIn, rp(x.Cost), x.Discount), "80000 80000 12000 5000")
	is(t, "modal yang belum diisi", x.MissingCost, 1)
	is(t, "yang mengerjakan", row(x.People[0].Name, x.People[0].Notes, x.People[0].Sales, x.People[0].Discount), "Wati 1 80000 5000")
	is(t, "terlaris", x.Top[0].Name, "Jas")
	is(t, "jumlah cabang", x.Outlets[0].Sales+x.Outlets[1].Sales, x.Sales)
	is(t, "nota cabang", *x.Outlets[0].Notes, 1)
	is(t, "sisa", *x.Outlets[0].Left, x.Sales-x.WithoutCost-12000)
	want(t, "hapus yang sudah terjual", s.do("DELETE", "/orders/"+o.Id.String()+"?expected_version="+row(o.Version), nil), 422, "HAS_HISTORY")

	y := read[contract.CustomerHistory](t, s.do("GET", "~/customers/"+sari.Id.String()+"/history", nil))
	is(t, "riwayat pelanggan", row(y.Visits, y.Total, len(y.Orders), y.Orders[0].Number, y.Customer.OrderDebt), row(1, 80000, 1, o.Number, 0))

	// Yang batal dihitung sebesar uang yang ditahan. Yang dibalikin semua tidak dihitung.
	for _, fee := range []string{"5000", "0"} {
		z := s.order(m{"module": "pekerjaan", "customer": "Pak Joko", "title": "", "lines": []m{line(coat, 0, "1", nil)}, "paid": "25000", "method": "cash"})
		s.next(&z, "cancel", m{"reason": "Nggak jadi", "used": false, "fee": fee, "refund_method": "cash"})
	}
	x = s.report(s.client, "period=day")
	is(t, "sesudah batal", row(x.Sales, x.CashIn, rp(x.Cost), s.drawer()), "85000 85000 12000 85000")

	// Yang lewat waktunya muncul di Beranda, tapi cuma dari cabang dan papan yang boleh dilihat.
	late := s.order(m{"module": "pekerjaan", "customer": "Dewi", "title": "Gorden", "total": "30000", "ends_at": time.Now().Add(-time.Hour)})
	s.order(m{"module": "pekerjaan", "customer": "Dewi", "title": "Baru lewat", "total": "30000", "ends_at": time.Now().Add(-time.Minute)})
	h = s.home(washer.client, "period=day")
	is(t, "yang telat", row(len(h.Late), h.Late[0].Title, *h.Late[0].Customer, count(h.OpenOrders)), "1 Gorden Dewi 2")
	clerk := s.hire(t, "Rina", s.role(t, "cashier"), other.out)
	h = s.home(clerk.client, "period=day")
	is(t, "kasir cabang lain", row(len(h.Late), max(count(h.OpenOrders), 0)), "0 0")
	want(t, "hapus sebelum terjual masih boleh", s.do("DELETE", "/orders/"+late.Id.String()+"?expected_version="+row(late.Version), nil), 204, "")
	s.settled()
}

// Tiga hari sewa: penjualannya ikut waktu yang sudah berjalan. Harga beli kameranya tidak ikut terpotong.
func TestRentIsEarnedOverTime(t *testing.T) {
	s := newShop(t, "camera", 1).open("0")
	cam := s.add("Kamera", "hari", "150000", "2", m{"cost": "9000000"})
	o := s.order(m{"module": "sewa", "customer": "Raka", "title": "", "lines": []m{line(cam, 0, "1", nil)}, "total": "300000", "starts_at": time.Now().Add(-time.Minute), "ends_at": time.Now().Add(48 * time.Hour), "paid": "300000", "method": "cash"})
	s.move(&o, "Reservasi")
	s.next(&o, "handover", m{"ticks": []string{}})
	x := s.report(s.client, "period=day")
	is(t, "baru diserahkan", row(x.Sales < 1000, x.CashIn, rp(x.Cost), x.MissingCost), "true 300000 0 0")

	// Dimundurkan supaya sudah berjalan tiga hari dari empat hari.
	if _, err := admin.Exec(context.Background(), `UPDATE orders SET earned_from = now() - interval '3 days', earned_until = now() + interval '1 day' WHERE tenant_id = $1`, s.tenant); err != nil {
		t.Fatal(err)
	}
	near := func(name string, got, about money.Rupiah) {
		t.Helper()
		if got < about-100 || got > about+100 {
			t.Errorf("%s: %s, harusnya sekitar %s", name, got, about)
		}
	}
	near("tiga per empat", s.report(s.client, "period=week").Sales, 225000)
	if day := s.report(s.client, "period=day").Sales; day <= 0 || day > 75100 {
		t.Errorf("hari ini paling banyak satu hari sewa: %s", day)
	}
	// Balik lebih cepat, jadi sisanya langsung jadi haknya.
	s.next(&o, "return", m{"ticks": []string{}, "care": false, "lost": false})
	is(t, "tutup", o.Stage, "Tutup")
	x = s.report(s.client, "period=week")
	is(t, "seluruhnya", row(x.Sales, x.CashIn, rp(x.Cost)), "300000 300000 0")
	s.settled()
}

// Fitur, jenis usaha, dan cabang tidak bisa ditutup selama masih ada kerjaan yang belum beres atau belum lunas.
func TestOpenOrdersHoldTheDoor(t *testing.T) {
	s := newShop(t, "grocery_wh", 2)
	s = s.branch(1).open("0").turnOn("bayar_nanti", "kasir")
	p := s.add("Minyak", "dus", "60000", "50", nil)
	shop := s.customer("Toko Maju", m{"credit_limit": "1000000"})
	who := func(n string) m {
		return m{"customer": "Toko Maju", "customer_id": shop.Id, "lines": []m{line(p, 0, n, nil)}}
	}
	o := s.order(with(who("10"), m{"module": "pesanan", "title": ""}))

	// Batas utangnya satu untuk nota kasir dan pesanan.
	till := func(n string) m {
		return sell(m{"lines": []m{line(p, 0, n, nil)}, "customer_id": shop.Id}, "credit", "", nil)
	}
	want(t, "utang kasir lewat batas", s.do("POST", "/sales", till("7")), 400, "INVALID_INPUT")
	s.sold(till("6"))
	is(t, "semua yang belum dibayar", rp(s.home(s.client, "period=day").Debt), 960000)

	change := func() string {
		w := s.do("POST", "~/template/preview", m{"template_id": "laundry"})
		x := read[contract.TemplateChange](t, w)
		if x.Blocked == nil {
			return ""
		}
		return *x.Blocked
	}
	if x := change(); !strings.Contains(x, "belum beres") {
		t.Error("ganti jenis usaha waktu ada yang jalan:", x)
	}
	s.move(&o, "Periksa batas kredit", "Alokasikan stok")
	s.next(&o, "shipments", m{"quantities": []string{"10"}})
	s.next(&o, "receipt", m{"quantities": []string{"10"}, "reason": ""})
	s.move(&o, "Tagih")
	s.next(&o, "payments", pay("600000"))
	s.move(&o, "Lunas")
	if x := change(); !strings.Contains(x, "Riwayat") {
		t.Error("ganti jenis usaha waktu punya riwayat:", x)
	}
	want(t, "ganti jenis usaha betulan", s.do("PUT", "~/template", m{"template_id": "laundry", "expected_version": 1}), 422, "NOT_ALLOWED")

	// Fitur pilihan yang punya papan, dan cabang yang mau istirahat.
	k := newShop(t, "online", 2).branch(1).open("0")
	tea := k.add("Teh", "pcs", "5000", "", nil)
	n := k.order(m{"module": "pesanan", "customer": "Bu Ani", "title": "", "lines": []m{line(tea, 0, "2", nil)}})
	off := func() int { return k.do("PUT", "~/modules/pesanan", m{"enabled": false}).Code }
	is(t, "matikan waktu ada yang jalan", off(), 422)
	read[contract.Shift](t, k.do("POST", "/shifts/close", m{"counted": "0"}))
	w := k.rest(t, k.out, true)
	want(t, "istirahatkan cabang yang masih punya kerjaan", w, 422, "STILL_USED")
	if !strings.Contains(w.Body.String(), "kerjaan") {
		t.Error("alasannya bukan karena kerjaan:", w.Body)
	}
	k.move(&n, "Dikemas", "Dikirim", "Diterima")
	k.refuse("selesai sebelum lunas", n, "move", m{"to": "Selesai"}, 422, "NOT_PAID")
	is(t, "matikan waktu belum lunas", off(), 422)
	k.next(&n, "payments", m{"amount": "10000", "method": "qris"})
	k.move(&n, "Selesai")
	is(t, "matikan sesudah beres", off(), 204)
	want(t, "hapus cabang yang punya riwayat kerjaan", k.do("DELETE", "~/outlets/"+k.out.String()+"?expected_version="+row(k.outlet(t, k.out).Version), nil), 422, "HAS_HISTORY")
	k.settled()
}
