//go:build integration

package integration

import (
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"bantuumkm/api/internal/contract"
)

// J6: lunas di awal, tiap datang jatahnya berkurang sekali, dan yang sudah terjual tetap dilayani walau fiturnya berhenti.
func TestVisitPackage(t *testing.T) {
	s := newShop(t, "salon", 2).open("100000").turnOn("ruangan")
	refusedAddon := func(what string, w *httptest.ResponseRecorder) {
		t.Helper()
		want(t, what, w, 403, "ADDON_REQUIRED")
	}
	refusedAddon("dipilih tanpa fitur tambahannya", s.setFlows(s.client, nil, s.business().Version, "J2", "J6"))
	refusedAddon("dipilih buat satu cabang", s.setFlows(s.client, &s.out, s.outlet(t, s.out).Version, "J6"))
	addon := s.buy(m{"kind": "addon", "addon": "service_plan", "count": 1})
	s.flows("J2", "J6")

	zone := time.FixedZone("WIB", 7*3600)
	day := func(n int) string { return time.Now().In(zone).AddDate(0, 0, n).Format(time.DateOnly) }
	p := s.add("Paket creambath 3x", "paket", "30000", "0", m{"kind": "service"})
	body := func(quota, until string) m {
		return m{"module": "jadwal", "flow": "J6", "customer": "Bu Rina", "title": "", "lines": []m{line(p, 0, "1", nil)}, "details": m{"khas.jatah": quota, "khas.sampai": until, "ruangan": "Kamar 1"}}
	}
	for _, x := range [][2]string{{"", day(30)}, {"0", day(30)}, {"-3", day(30)}, {"1000", day(30)}, {"3", ""}, {"3", day(-1)}, {"3", "besok"}} {
		want(t, "paket ngawur "+x[0]+" "+x[1], s.do("POST", "/orders", body(x[0], x[1])), 400, "INVALID_INPUT")
	}
	o := s.order(body("3", day(30)))
	is(t, "tahap", o.Stages, "[Pilih layanan Konfirmasi Hadir Selesai]")
	is(t, "janji pertama boleh kosong", o.StartsAt == nil, true)
	visit := func(c client, o contract.Order, n int, undo bool) *httptest.ResponseRecorder {
		return s.act(c, o, "attendance", m{"day": day(n), "undo": undo})
	}
	want(t, "dipakai sebelum lunas", visit(s.client, o, 0, false), 422, "NOT_PAID")
	is(t, "jatah tetap utuh", scalar[int](t, `SELECT count(*) FROM industry_booking.attendance WHERE tenant_id = $1`, s.tenant), 0)
	s.next(&o, "payments", pay("30000"))
	is(t, "uang paket belum jadi hasil jualan", s.report(s.client, "period=day").Sales, "0")

	// Janji berikutnya mengunci ruangannya seperti janji biasa, dan harganya tidak ikut berubah.
	edit := func(more m) m {
		x := with(body("3", day(30)), more)
		delete(x, "module")
		delete(x, "flow")
		return x
	}
	at := m{"starts_at": slot(1, 10, 0), "ends_at": slot(1, 11, 0)}
	s.next(&o, "", edit(at))
	is(t, "harga sesudah pasang jam", o.Total, "30000")
	want(t, "ruangan yang sudah dijanjikan", s.do("POST", "/orders", with(m{"module": "jadwal", "flow": "J2", "customer": "Bu Tini", "title": "Creambath", "total": "1", "details": m{"ruangan": "kamar 1"}}, at)), 400, "INVALID_INPUT")

	// Kasir boleh mencatat kedatangan, tapi tidak boleh menambah jatah yang sudah dibayar.
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	want(t, "kasir menambah jatah", s.act(k.client, o, "", edit(with(at, m{"details": m{"khas.jatah": "9", "khas.sampai": day(30), "ruangan": "Kamar 1"}}))), 400, "INVALID_INPUT")
	want(t, "kasir memperpanjang", s.act(k.client, o, "", edit(with(at, m{"details": m{"khas.jatah": "3", "khas.sampai": day(90), "ruangan": "Kamar 1"}}))), 400, "INVALID_INPUT")

	// Fiturnya berhenti: paket baru ditolak, yang lama tetap jalan. Sepuluh tekanan bersamaan cuma memotong satu.
	s.news(addon, "refund")
	refusedAddon("jual paket baru", s.do("POST", "/orders", body("3", day(30))))
	c := k.client
	c.on = busy()
	got := make([]*httptest.ResponseRecorder, 10)
	var wg sync.WaitGroup
	for i := range got {
		wg.Go(func() { got[i] = visit(c, o, 0, false) })
	}
	wg.Wait()
	ok := 0
	for _, w := range got {
		if w.Code == 200 {
			ok++
			o = read[contract.Order](t, w)
		}
	}
	is(t, "yang berhasil", ok, 1)
	is(t, "kepakai", len(*o.Attended), 1)
	is(t, "jamnya bebas lagi", o.StartsAt == nil, true)
	s.order(with(m{"module": "jadwal", "flow": "J2", "customer": "Bu Tini", "title": "Creambath", "total": "1", "details": m{"ruangan": "Kamar 1"}}, at))
	want(t, "dua kali di hari yang sama", visit(s.client, o, 0, false), 422, "ALREADY_ATTENDED")
	want(t, "dicatat buat besok", visit(s.client, o, 1, false), 400, "INVALID_INPUT")
	s.refuse("ditutup selagi jatahnya masih ada", o, "move", m{"to": "Selesai"}, 422, "IN_PROGRESS")
	s.refuse("jatah di bawah yang sudah dipakai", o, "", edit(m{"details": m{"khas.jatah": "0", "khas.sampai": day(30)}}), 400, "INVALID_INPUT")
	s.next(&o, "attendance", m{"day": day(-1), "undo": false})
	s.next(&o, "attendance", m{"day": day(-1), "undo": true})
	s.next(&o, "attendance", m{"day": day(-1), "undo": false})
	s.next(&o, "attendance", m{"day": day(-2), "undo": false})
	is(t, "habis", o.Stage, "Selesai")
	want(t, "lebih dari jatah", visit(s.client, o, -3, false), 422, "QUOTA_USED")
	is(t, "hasil jualan sesudah habis", s.report(s.client, "period=day").Sales, "30000")
	s.next(&o, "attendance", m{"day": day(-2), "undo": true})
	is(t, "salah catat dibuka lagi", o.Stage, "Hadir")
	s.next(&o, "attendance", m{"day": day(-2), "undo": false})
	is(t, "hasil jualan tidak dobel", s.report(s.client, "period=day").Sales, "30000")
	is(t, "laci", s.drawer(), "130000")

	// Yang lewat masa berlakunya tidak bisa dipakai, tapi bisa ditutup.
	s.buy(m{"kind": "addon", "addon": "service_plan", "count": 1})
	old := s.order(with(body("3", day(1)), m{"paid": "30000", "method": "cash"}))
	s.next(&old, "attendance", m{"day": day(0), "undo": false})
	if _, err := admin.Exec(t.Context(), `UPDATE orders SET details = jsonb_set(details::jsonb, '{khas.sampai}', to_jsonb($2::text)) WHERE id = $1`, old.Id, day(-1)); err != nil {
		t.Fatal(err)
	}
	s.next(&old, "attendance", m{"day": day(0), "undo": true})
	want(t, "dipakai sesudah lewat masanya", visit(s.client, old, 0, false), 422, "EXPIRED")
	s.move(&old, "Selesai")
	is(t, "jualan paket yang hangus", s.report(s.client, "period=day").Sales, "60000")
	s.settled()

	// Orang dari usaha lain tidak bisa menyentuhnya.
	x := newShop(t, "salon", 2)
	want(t, "usaha lain", x.as(x.client, "GET", "/orders/"+o.Id.String(), nil), 404, "NOT_FOUND")
}
