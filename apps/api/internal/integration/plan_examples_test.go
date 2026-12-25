//go:build integration

package integration

import (
	"strconv"
	"strings"
	"sync"
	"testing"

	"bantuumkm/api/internal/contract"
)

/* Contoh di docs/blueprint-v2/usaha yang belum tercakup di orders_test.go */

// Ukuran besar memakai resep besar, dan yang tanpa gula tidak memotong gula.
func TestDrinkOptions(t *testing.T) {
	s := newShop(t, "kafe", 2).open("0").turnOn("resep")
	bean := s.add("Kopi bubuk", "g", "300", "1000", m{"kind": "ingredient", "cost": "200"})
	sugar := s.add("Gula aren", "g", "50", "1000", m{"kind": "ingredient", "cost": "30"})
	cup := func(name, price, coffee string) contract.Product {
		return s.add(name, "gelas", price, "", m{"ingredients": []m{{"product_id": bean.Id, "quantity": coffee}, {"product_id": sugar.Id, "quantity": "10"}}})
	}
	small, big := cup("Kopi, Kecil", "15000", "18"), cup("Kopi, Besar", "20000", "27")
	left := func(name, coffee, sweet string) {
		t.Helper()
		is(t, name, []string{s.stock("Kopi bubuk"), s.stock("Gula aren")}, []string{coffee, sweet})
	}
	x := s.sold(sell(cart(line(small, 0, "1", nil), line(big, 0, "1", m{"note": "Tanpa gula, es dikit"})), "cash", "35000", nil)).Sale
	is(t, "harga tiap ukuran", x.Total, "35000")
	left("lewat kasir", "955", "990")
	o := read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(small, 0, "2", m{"note": "tanpa GULA"}), line(small, 0, "1", m{"note": "Gula dikit"}))}))
	s.move(&o, "Siapkan")
	left("lewat dapur", "901", "980")
	s.next(&o, "cancel", m{"reason": "Salah pesan", "used": false})
	left("dibatalkan sebelum dipakai", "955", "990")
	read[contract.Sale](t, s.do("POST", "/sales/"+x.Id.String()+"/returns", m{"reason": "Salah", "sellable": true}))
	left("dikembalikan utuh", "1000", "1000")
	s.settled()
}

// Meja Rp120.000 dibayar Rp70.000 dan Rp50.000, baru boleh ditutup setelah dua-duanya masuk.
func TestSplitTable(t *testing.T) {
	s := newShop(t, "restoran", 1).open("0")
	p := s.add("Paket makan", "porsi", "40000", "", m{"kind": "service"})
	o := read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "3", nil)), "details": m{"meja": "2"}}))
	s.move(&o, "Siapkan", "Siap disajikan", "Serahkan")
	s.next(&o, "payments", pay("70000"))
	s.refuse("baru dibayar satu orang", o, "move", m{"to": "Tutup pesanan"}, 422, "NOT_PAID")
	s.next(&o, "payments", m{"amount": "50000", "method": "qris"})
	s.move(&o, "Tutup pesanan")
	is(t, "laci", s.drawer(), "70000")
	s.settled()
}

// Satu toko membayar dua faktur. Tiap bayaran jelas masuk ke faktur yang mana, dan tidak ada yang terbayar dua kali.
func TestTwoInvoices(t *testing.T) {
	s := newShop(t, "distributor", 1).open("0").turnOn("bayar_nanti")
	p := s.add("Sabun", "dus", "100000", "50", m{"cost": "80000"})
	toko := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Toko Maju", "phone": "", "note": "", "credit_limit": "5000000"}))
	bill := func(n string) contract.Order {
		o := s.order(m{"module": "pesanan", "customer": "Toko Maju", "customer_id": toko.Id, "title": "", "lines": []m{line(p, 0, n, nil)}})
		s.move(&o, "Periksa batas kredit", "Alokasikan stok", "Kirim", "Terima", "Tagih")
		return o
	}
	a, b := bill("6"), bill("4")
	var ok int
	var mu sync.Mutex
	var wg sync.WaitGroup
	for range 4 {
		wg.Go(func() {
			c := s.client
			c.on = busy()
			w := s.act(c, a, "payments", pay("600000"))
			mu.Lock()
			defer mu.Unlock()
			if w.Code == 200 {
				ok++
			}
		})
	}
	wg.Wait()
	is(t, "faktur pertama dibayar sekali", ok, 1)
	is(t, "laci", s.drawer(), "600000")
	a, b = read[contract.Order](t, s.do("GET", "/orders/"+a.Id.String(), nil)), read[contract.Order](t, s.do("GET", "/orders/"+b.Id.String(), nil))
	is(t, "faktur kedua tidak ikut terbayar", b.Paid, "0")
	s.move(&a, "Lunas")
	s.refuse("faktur kedua belum dibayar", b, "move", m{"to": "Lunas"}, 422, "NOT_PAID")
	s.next(&b, "payments", pay("150000"))
	h := read[contract.CustomerHistory](t, s.do("GET", "~/customers/"+toko.Id.String()+"/history", nil))
	is(t, "sisa tokonya", h.Customer.OrderDebt, "250000")
	s.settled()
}

// Hasil S, M, dan L sama dengan jumlah yang lolos.
func TestGarmentSizes(t *testing.T) {
	s := newShop(t, "garment", 2).open("0").turnOn("resep", "hasil_rusak")
	cloth := s.add("Kain", "m", "30000", "100", m{"kind": "ingredient", "cost": "25000"})
	made := 0
	for _, x := range []struct{ size, plan, bad, good string }{{"S", "10", "1", "9"}, {"M", "20", "0", "20"}, {"L", "15", "2", "13"}} {
		p := s.add("Kaos, "+x.size, "pcs", "80000", "0", m{"ingredients": []m{{"product_id": cloth.Id, "quantity": "1"}}})
		o := s.order(m{"module": "produksi", "customer": "", "title": "", "lines": []m{line(p, 0, x.plan, nil)}})
		s.move(&o, "Hitung bahan", "Keluarkan bahan", "Proses", "Periksa hasil")
		s.next(&o, "notes", detail("hasil_rusak", x.bad))
		s.move(&o, "Masukkan stok jadi")
		is(t, "hasil "+x.size, s.stock("Kaos, "+x.size), x.good)
		made++
	}
	is(t, "ukuran", made, 3)
	is(t, "kain yang kepakai", s.stock("Kain"), "55")
	is(t, "total lolos", scalar[string](t, `SELECT trunc(sum(quantity))::text FROM stock_movements m WHERE tenant_id = $1 AND quantity > 0 AND product_id <> $2`, s.tenant, cloth.Id), "42")
	s.settled()
}

// Resep yang direvisi dipakai batch berikutnya. Batch yang sudah selesai tidak dihitung ulang.
func TestRecipeRevision(t *testing.T) {
	s := newShop(t, "craft", 2).open("0").turnOn("resep")
	wood := s.add("Kayu", "potong", "10000", "100", m{"kind": "ingredient", "cost": "8000"})
	body := m{"ingredients": []m{{"product_id": wood.Id, "quantity": "2"}}, "recipe": m{"yield": "1", "waste": "0", "items": []m{}}}
	p := s.add("Rak", "pcs", "90000", "0", body)
	batch := func() contract.Order {
		o := s.order(m{"module": "produksi", "customer": "", "title": "", "lines": []m{line(p, 0, "5", nil)}})
		s.move(&o, "Hitung bahan", "Keluarkan bahan", "Proses", "Periksa hasil", "Masukkan stok jadi")
		return o
	}
	first := batch()
	is(t, "batch pertama", s.stock("Kayu"), "90")
	cost := func(o contract.Order) string {
		return scalar[string](t, `SELECT cost::text FROM industry_production.batches WHERE order_id = $1`, o.Id)
	}
	is(t, "biaya batch pertama", cost(first), "80000")
	read[contract.Product](t, s.do("PUT", "/products/"+p.Id.String(), m{"expected_version": s.products()["Rak"].Version, "product": m{"kind": "goods", "name": "Rak", "base_unit": "pcs", "price": "90000",
		"ingredients": []m{{"product_id": wood.Id, "quantity": "3"}}, "recipe": m{"yield": "1", "waste": "0", "items": []m{}}}}))
	second := batch()
	is(t, "batch kedua pakai resep baru", s.stock("Kayu"), "75")
	is(t, "biaya batch kedua", cost(second), "120000")
	is(t, "batch pertama tetap", cost(first), "80000")
	s.settled()
}

// 10 liter paling banyak jadi 40 botol 250 ml.
func TestBottleLimit(t *testing.T) {
	s := newShop(t, "bottle", 2).open("0").turnOn("resep")
	juice := s.add("Sari jeruk", "liter", "20000", "10", m{"kind": "ingredient", "cost": "15000"})
	p := s.add("Jus 250 ml", "botol", "9000", "0", m{"ingredients": []m{{"product_id": juice.Id, "quantity": "0.25"}}})
	make := func(n string) contract.Order {
		o := s.order(m{"module": "produksi", "customer": "", "title": "", "lines": []m{line(p, 0, n, nil)}})
		s.move(&o, "Hitung bahan")
		return o
	}
	s.refuse("41 botol", make("41"), "move", m{"to": "Keluarkan bahan"}, 422, "OUT_OF_STOCK")
	is(t, "bahannya tetap", s.stock("Sari jeruk"), "10")
	o := make("40")
	s.move(&o, "Keluarkan bahan", "Proses", "Periksa hasil", "Masukkan stok jadi")
	is(t, "botol jadi", []string{s.stock("Jus 250 ml"), s.stock("Sari jeruk")}, []string{"40", "0"})
	s.settled()
}

// Satu voucher cuma untuk satu pesanan yang sudah dibayar, dan nomornya tidak ada di jejak kejadian.
func TestVoucherOnce(t *testing.T) {
	s := newShop(t, "voucher", 1).open("0").turnOn("referensi")
	p := s.add("Voucher gim", "kode", "50000", "", m{"kind": "service", "cost": "47000"})
	buy := func() contract.Order {
		o := s.order(m{"module": "pesanan", "customer": "Umum", "title": "", "lines": []m{line(p, 0, "1", nil)}, "paid": "50000", "method": "cash"})
		s.move(&o, "Verifikasi tujuan", "Konfirmasi pembayaran", "Proses", "Cek hasil")
		s.next(&o, "notes", detail("referensi", "VCR-RAHASIA-77"))
		return o
	}
	got := []contract.Order{buy(), buy(), buy()}
	codes := make([]int, len(got))
	var wg sync.WaitGroup
	for i, o := range got {
		wg.Go(func() {
			c := s.client
			c.on = busy()
			codes[i] = s.act(c, o, "move", m{"to": "Selesai"}).Code
		})
	}
	wg.Wait()
	done := 0
	for _, c := range codes {
		if c == 200 {
			done++
		} else if c >= 500 {
			t.Error("jawaban server", c)
		}
	}
	is(t, "pesanan yang dapat nomor itu", done, 1)
	is(t, "tidak ada di jejak", scalar[int](t, `SELECT count(*) FROM audit_events WHERE tenant_id = $1 AND changes::text LIKE '%RAHASIA%'`, s.tenant), 0)
}

// Yang dibuka pelanggan lewat tautan cuma nota. Catatan kerja, petugas, dan nomor perangkat tidak ikut.
func TestCustomerLinkHidesNotes(t *testing.T) {
	s := newShop(t, "consult", 1).open("0")
	who := s.hire(t, "Sri", s.role(t, "operator"), s.out)
	p := s.add("Sesi", "jam", "300000", "", m{"kind": "service"})
	o := s.order(m{"module": "proyek", "customer": "Bu Lia", "title": "Konsultasi pajak", "assignee_id": who.id, "lines": []m{line(p, 0, "1", m{"note": "Klien cemas soal utang"})}, "details": m{"khas.sesi": "Rahasia keluarga"}})
	link := read[contract.ReceiptLink](t, s.do("POST", "/orders/"+o.Id.String()+"/link", nil))
	guest := client{ip: newIP()}
	w := guest.do("POST", "/v1/receipts", `{"code":"`+link.Code+`"}`)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	for _, x := range []string{"cemas", "Rahasia", "Sri", "Bu Lia", o.Id.String(), s.tenant.String(), "cost"} {
		if strings.Contains(w.Body.String(), x) {
			t.Error("ikut kelihatan pelanggan:", x)
		}
	}
	want(t, "tautan ditebak", guest.do("POST", "/v1/receipts", `{"code":"`+strings.Repeat("A", len(link.Code))+`"}`), 404, "RECEIPT_NOT_FOUND")
}

// Pesanan ulang dari nomor aplikasi yang sama cuma jadi satu tiket, juga kalau dua kasir mencatatnya bersamaan.
func TestSameAppOrder(t *testing.T) {
	s := newShop(t, "cloud_kitchen", 1).open("0")
	rice := s.add("Ayam geprek", "porsi", "20000", "", nil)
	app := func(n string) m { return m{"cart": cart(line(rice, 0, "1", nil)), "details": m{"khas.pesanan_app": n}} }
	var made, refused int
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, n := range []string{"GF-123", "gf 123", "#GF-123", " GF-123 "} {
		wg.Go(func() {
			c := s.client
			c.on = busy()
			w := s.as(c, "POST", "/kitchen-orders", app(n))
			mu.Lock()
			defer mu.Unlock()
			if w.Code == 201 {
				made++
			} else {
				want(t, "nomor yang sama", w, 400, "INVALID_INPUT")
				refused++
			}
		})
	}
	wg.Wait()
	is(t, "tiket yang jadi", [2]int{made, refused}, [2]int{1, 3})
	paid := sell(cart(line(rice, 0, "1", nil)), "cash", "20000", nil)
	paid["details"] = m{"khas.pesanan_app": "GF-123"}
	want(t, "dibayar di kasir dengan nomor yang sama", s.do("POST", "/sales", paid), 400, "INVALID_INPUT")
	is(t, "uangnya tidak ikut masuk", s.drawer(), "0")
	paid["details"] = m{"khas.pesanan_app": "GF-124"}
	s.sold(paid)
	open := read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items
	is(t, "yang di dapur", len(open), 2)
	first := open[0]
	if first.Details["khas.pesanan_app"] != "GF-123" {
		first = open[1]
	}
	s.refuse("ganti ke nomor yang sudah ada", first, "notes", detail("khas.pesanan_app", "gf-124"), 400, "INVALID_INPUT")
	for range 2 {
		if w := s.do("POST", "/kitchen-orders", app(" - ")); w.Code != 201 {
			t.Fatal("tanda strip berarti tidak punya nomor:", w.Code, w.Body)
		}
	}
	s.next(&first, "cancel", m{"reason": "Dibatalin aplikasinya", "used": false})
	if w := s.do("POST", "/kitchen-orders", app("GF-123")); w.Code != 201 {
		t.Fatal("sesudah yang lama dibatalkan:", w.Code, w.Body)
	}
	s.settled()
}

// Toko online: nomor marketplace yang sama tidak boleh dikirim dua kali.
func TestSameMarketplaceOrder(t *testing.T) {
	s := newShop(t, "online", 1).open("0")
	p := s.add("Kaos", "pcs", "50000", "10", m{"cost": "30000"})
	body := func(n string) m {
		return m{"module": "pesanan", "customer": "Rina", "title": "", "lines": []m{line(p, 0, "1", nil)}, "details": m{"khas.pesanan_app": n}}
	}
	o := s.order(body("2412-ABC"))
	want(t, "dicatat lagi", s.do("POST", "/orders", body("2412-abc")), 400, "INVALID_INPUT")
	other := s.order(body("2412-ABD"))
	edit := body("2412-abc")
	s.refuse("diubah jadi kembar", other, "", m{"customer": "Rina", "title": other.Title, "lines": edit["lines"], "details": edit["details"]}, 400, "INVALID_INPUT")
	if w := s.do("DELETE", "/orders/"+o.Id.String()+"?expected_version="+strconv.Itoa(int(o.Version)), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	s.order(body("2412-ABC"))
	want(t, "dipulihkan padahal sudah dicatat lagi", s.do("POST", "~/trash/order/"+o.Id.String()+"/restore", nil), 400, "INVALID_INPUT")
	s.settled()
}
