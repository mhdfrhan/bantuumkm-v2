//go:build integration

package integration

import (
	"testing"

	"bantuumkm/api/internal/contract"
)

// Belanja per kilo lalu dijual per gram. Modalnya tidak boleh membulat di tengah jalan.
func TestUnitCostKeepsFractions(t *testing.T) {
	const spent = `SELECT coalesce(sum(round(cost * quantity)), -1)::bigint::text FROM sale_lines WHERE tenant_id = $1`
	for _, x := range []struct{ unit, n, total, cost string }{{"g", "1000", "12500", "12.5"}, {"g", "1000", "400", "0.4"}, {"g", "3000", "10000", "3.333"}, {"kg", "1", "12500", "12500"}} {
		s := newShop(t, "kelontong", 1).open("500000")
		p := s.add("Bubuk", x.unit, "15", "", nil)
		b := read[contract.Purchase](t, s.do("POST", "/purchases", m{"supplier": "Pak Joko", "lines": []m{{"product_id": p.Id, "quantity": x.n, "total": x.total}}}))
		read[contract.Purchase](t, s.do("POST", "/purchases/"+b.Id.String()+"/receive", m{}))
		p = s.products()["Bubuk"]
		if p.Cost == nil || p.Cost.String() != x.cost {
			t.Errorf("modal %s dari %s: %v", x.unit, x.total, p.Cost)
		}
		s.sold(sell(cart(line(p, 0, x.n, nil)), "cash", "100000", nil))
		want := x.total
		if x.cost == "3.333" {
			want = "9999" // sepertiga rupiah tidak bisa pas, selisihnya paling banyak satu rupiah per tiga kilo
		}
		if got := scalar[string](t, spent, s.tenant); got != want {
			t.Errorf("modal di nota %s dari %s: %s", x.unit, x.total, got)
		}
		s.balanced()
	}

	s := newShop(t, "kelontong", 1).open("0")
	gula := s.add("Gula", "g", "20", "1000", m{"cost": "12.5"})
	if gula.Cost == nil || gula.Cost.String() != "12.5" {
		t.Error("modal pecahan yang ditulis sendiri:", gula.Cost)
	}
	for _, bad := range []string{"12.3456", "-1", "12,5", "abc"} {
		want(t, "modal "+bad, s.edit(s.products()["Gula"], m{"cost": bad}), 400, "INVALID_INPUT")
	}
	k := s.add("Paket gula", "pcs", "5000", "", m{"kind": "bundle", "contents": []m{{"product_id": gula.Id, "quantity": "250"}}})
	if k.Cost == nil || k.Cost.String() != "3125" {
		t.Error("modal paket dari bahan pecahan:", k.Cost)
	}
}

// Isi paket diganti sesudah dijual. Yang balik tetap yang dulu keluar.
func TestRefundReturnsWhatLeft(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("500000")
	a, b, c := s.add("Sabun", "pcs", "5000", "10", nil), s.add("Sampo", "pcs", "8000", "10", nil), s.add("Sikat", "pcs", "3000", "10", nil)
	k := s.add("Paket mandi", "pcs", "16000", "", m{"kind": "bundle", "contents": []m{{"product_id": a.Id, "quantity": "2"}, {"product_id": b.Id, "quantity": "1"}}})
	three := s.sold(sell(cart(line(k, 0, "3", nil), line(a, 0, "1", nil)), "cash", "100000", nil))
	level := func(when, soap, shampoo, brush string) {
		t.Helper()
		if s.stock("Sabun") != soap || s.stock("Sampo") != shampoo || s.stock("Sikat") != brush {
			t.Errorf("%s: %s %s %s, harusnya %s %s %s", when, s.stock("Sabun"), s.stock("Sampo"), s.stock("Sikat"), soap, shampoo, brush)
		}
	}
	level("sesudah dijual", "3", "7", "10")
	if w := s.edit(s.products()["Paket mandi"], m{"contents": []m{{"product_id": c.Id, "quantity": "5"}}}); w.Code >= 300 {
		t.Fatal(w.Code, w.Body)
	}
	back := func(lines []m, sellable bool) {
		t.Helper()
		read[contract.Sale](t, s.do("POST", "/sales/"+three.Sale.Id.String()+"/returns", m{"lines": lines, "sellable": sellable, "reason": "Batal"}))
	}
	back([]m{{"line": 0, "quantity": "1"}}, true)
	level("satu paket balik", "5", "8", "10")
	back([]m{{"line": 0, "quantity": "1"}}, false)
	level("satu paket rusak", "5", "8", "10")
	back([]m{{"line": 0, "quantity": "1"}, {"line": 1, "quantity": "1"}}, true)
	level("sisanya balik", "8", "9", "10")
	s.balanced()

	// Nota dari sebelum catatan ini ada tetap memakai isi sekarang, dan tidak pernah lebih dari yang dulu keluar.
	old := s.sold(sell(cart(line(b, 0, "2", nil)), "cash", "16000", nil))
	if _, err := admin.Exec(t.Context(), `DELETE FROM sale_line_stock WHERE sale_id = $1`, old.Sale.Id); err != nil {
		t.Fatal(err)
	}
	read[contract.Sale](t, s.do("POST", "/sales/"+old.Sale.Id.String()+"/returns", m{"sellable": true, "reason": "Batal"}))
	level("nota lama", "8", "9", "10")

	other := newShop(t, "kelontong", 1)
	if n := scalar[int](t, `SELECT count(*) FROM sale_line_stock WHERE tenant_id = $1`, s.tenant); n == 0 {
		t.Error("catatannya tidak ada")
	}
	if err := other.asApp(`INSERT INTO sale_line_stock (tenant_id, sale_id, position, product_id, quantity) VALUES ($1, $2, 0, $3, 1)`, s.tenant, three.Sale.Id, c.Id); err == nil {
		t.Error("usaha lain bisa menulis catatan keluar")
	}
}

// Pelayan mencatat dan menambah pesanan, tapi tidak menyentuh uang, harga, atau kasir.
func TestWaiterTakesOrders(t *testing.T) {
	s, p := newFlowShop(t, "restoran", "M3")
	k := s.hire(t, "Pelayan", s.role(t, "order_taker"), s.out)
	o := read[contract.Order](t, s.as(k.client, "POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil)), "details": m{"meja": "3"}}))
	more := read[contract.Order](t, s.act(k.client, o, "lines", m{"lines": []m{line(p, 0, "2", nil)}}))
	if len(more.Lines) != 2 || more.Total != p.Units[0].Price*3 {
		t.Error("tambahannya:", len(more.Lines), more.Total)
	}
	cheap := line(p, 0, "1", m{"price": "1", "reason": "teman"})
	want(t, "pelayan ganti harga", s.as(k.client, "POST", "/kitchen-orders", m{"cart": cart(cheap), "details": m{"meja": "4"}}), 403, "FORBIDDEN")
	want(t, "pelayan kasih diskon", s.as(k.client, "POST", "/kitchen-orders", m{"cart": m{"lines": []m{line(p, 0, "1", nil)}, "discount": m{"kind": "percent", "value": "50"}}, "details": m{"meja": "4"}}), 422, "APPROVAL_NEEDED")
	want(t, "pelayan terima uang", s.act(k.client, more, "payments", m{"amount": more.Total, "method": "cash"}), 403, "FORBIDDEN")
	want(t, "pelayan jual lewat kasir", s.as(k.client, "POST", "/sales", sell(cart(line(p, 0, "1", nil)), "cash", "100000", nil)), 403, "FORBIDDEN")
	want(t, "pelayan atur meja", s.as(k.client, "PUT", "/board/tables", m{"areas": []m{{"name": "Teras", "tables": []int{1, 2}}}}), 403, "FORBIDDEN")

	// Koki melihat tiket yang belum ada petugasnya dan boleh memasaknya, tapi tidak bisa membuat atau menambah pesanan.
	cook := s.hire(t, "Koki", s.role(t, "operator"), s.out)
	seen := read[contract.OrderPage](t, s.as(cook.client, "GET", "/orders?module=dapur&state=open", nil))
	if len(seen.Items) != 1 || seen.Items[0].Id != o.Id {
		t.Fatal("koki tidak melihat tiketnya:", len(seen.Items))
	}
	want(t, "koki bikin pesanan", s.as(cook.client, "POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil)), "details": m{"meja": "5"}}), 403, "FORBIDDEN")
	want(t, "koki nambah pesanan", s.act(cook.client, more, "lines", m{"lines": []m{line(p, 0, "1", nil)}}), 403, "FORBIDDEN")
	if w := s.act(cook.client, seen.Items[0], "move", m{"to": "Siapkan"}); w.Code != 200 {
		t.Error("koki mulai masak:", w.Code, w.Body)
	}

	other, q := newFlowShop(t, "restoran", "M3")
	want(t, "pelayan usaha lain", other.as(k.client, "POST", "/kitchen-orders", m{"cart": cart(line(q, 0, "1", nil))}), 404, "NOT_FOUND")
}
