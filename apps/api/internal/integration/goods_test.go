//go:build integration

package integration

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func (s shop) edit(p contract.Product, change m) *httptest.ResponseRecorder {
	s.t.Helper()
	in := m{"kind": p.Kind, "name": p.Name, "base_unit": p.BaseUnit, "price": p.Units[0].Price.String()}
	for k, v := range change {
		in[k] = v
	}
	return s.do("PUT", "/products/"+p.Id.String(), m{"product": in, "expected_version": p.Version})
}

func TestProducts(t *testing.T) {
	s := newSecuredShop(t, "kelontong", 1).open("0")
	p := s.add("Sabun", "pcs", "5000", "10", m{"barcode": "899001", "other_units": []m{{"name": "dus", "factor": "12", "price": "55000"}}, "cost": "4000"})
	want(t, "nama kembar", s.do("POST", "/products", m{"product": m{"kind": "goods", "name": " sabun ", "base_unit": "pcs", "price": "1000"}}), 400, "INVALID_INPUT")
	want(t, "kode batang kembar", s.do("POST", "/products", m{"product": m{"kind": "goods", "name": "Sampo", "base_unit": "pcs", "price": "1000", "barcode": "899001"}}), 400, "INVALID_INPUT")
	want(t, "harga minus", s.edit(p, m{"price": "-5"}), 400, "INVALID_INPUT")
	dus := p.Units[1].Id
	n := read[contract.Product](t, s.edit(p, m{"price": "5500", "barcode": "899001", "other_units": []m{{"name": "Dus", "factor": "12", "price": "60000"}}}))
	is(t, "satuannya tetap yang sama", n.Units[1].Id, dus)
	is(t, "modalnya tidak hilang", n.Cost, "4000")
	want(t, "layar lama menimpa yang baru", s.edit(p, m{"price": "1"}), 409, "VERSION_CONFLICT")

	// Bahan, resep, dan modal yang dihitung sendiri.
	s.do("PUT", "~/modules/resep", m{"enabled": true})
	flour := s.add("Tepung", "g", "20", "10000", m{"kind": "ingredient", "cost": "12"})
	cake := s.add("Kue", "pcs", "10000", "", m{"ingredients": []m{{"product_id": flour.Id, "quantity": "100"}},
		"recipe": m{"yield": "1", "waste": "10", "items": []m{{"kind": "labor", "name": "Upah", "quantity": "1", "unit": "", "cost": "500"}}}})
	is(t, "modal dari resep", cake.Cost, "1820") // 100 g x 12, ditambah susut 10%, ditambah upah 500
	w := s.edit(flour, m{"kind": "ingredient", "ingredients": []m{{"product_id": flour.Id, "quantity": "1"}}})
	want(t, "bahan yang muter", w, 400, "INVALID_INPUT")
	for _, w := range []*httptest.ResponseRecorder{
		s.do("POST", "/products", m{"product": m{"kind": "goods", "name": "Pecahan", "base_unit": "pcs", "price": "1000.5"}}),
		s.do("POST", "/products", m{"product": m{"kind": "goods", "name": "Kegedean", "base_unit": "pcs", "price": "9999999999999999"}}),
		s.do("POST", "/products", m{"product": m{"kind": "goods", "name": "Aneh", "base_unit": "pcs", "price": "1000"}, "tenant_id": s.tenant}),
		s.do("POST", "/products", m{"product": m{"kind": "goods", "name": strings.Repeat("x", 200), "base_unit": "pcs", "price": "1000"}}),
	} {
		if w.Code != 400 && w.Code != 422 {
			t.Error("isian aneh diterima:", w.Code, w.Body)
		}
	}

	// Impor: yang benar masuk, yang salah disebut.
	items := []m{}
	for i := range 498 {
		items = append(items, m{"product": m{"kind": "goods", "name": fmt.Sprintf("Barang %d", i), "base_unit": "pcs", "price": "1000"}, "stock": "5"})
	}
	items = append(items, m{"product": m{"kind": "goods", "name": "SABUN", "base_unit": "pcs", "price": "1000"}}, m{"product": m{"kind": "goods", "name": "=HYPERLINK(1)", "base_unit": "pcs", "price": "gratis"}})
	c := s.client
	c.key = uuid.NewString()
	for range 2 {
		r := read[contract.ImportResult](t, s.as(c, "POST", "/products/import", m{"items": items}))
		is(t, "yang masuk dan yang ditolak", []int{r.Added, len(r.Rejected)}, []int{498, 2})
	}
	want(t, "lebih dari 500", s.do("POST", "/products/import", m{"items": append(items, items[0])}), 422, "TOO_MANY")
	if w := s.do("POST", "/products/import", m{"items": []m{{"product": m{"kind": "goods", "name": strings.Repeat("x", 2<<20), "base_unit": "pcs", "price": "1"}}}}); w.Code != 400 {
		t.Error("berkas raksasa:", w.Code)
	}
	first := read[contract.ProductPage](t, s.do("GET", "/products", nil))
	if first.Next == nil {
		t.Fatal("halaman pertama memuat semuanya")
	}
	total := len(first.Items)
	for next := first.Next; next != nil; {
		page := read[contract.ProductPage](t, s.do("GET", "/products?cursor="+*next, nil))
		total, next = total+len(page.Items), page.Next
	}
	is(t, "semua halaman", total, 501)
	want(t, "penanda halaman ngawur", s.do("GET", "/products?cursor=abc", nil), 400, "INVALID_INPUT")

	// Sampah: yang masih dipakai ditolak, nama yang sudah dipakai lagi tidak menimpa.
	want(t, "hapus bahan yang masih dipakai", s.do("DELETE", "/products/"+flour.Id.String(), nil), 422, "STILL_USED")
	sale := s.sold(sell(cart(line(n, 0, "2", nil)), "cash", "11000", nil)).Sale
	if w := s.do("DELETE", "/products/"+p.Id.String(), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "jual barang di Sampah", s.do("POST", "/sales", sell(cart(line(n, 0, "1", nil)), "cash", "5500", nil)), 400, "INVALID_INPUT")
	s.add("Sabun", "pcs", "7000", "", nil)
	trash := "~/trash/product/" + p.Id.String()
	want(t, "pulihkan waktu namanya sudah dipakai", s.do("POST", trash+"/restore", nil), 422, "ALREADY_THERE")
	if w := s.edit(s.products()["Barang 0"], m{"name": "Barang nol"}); w.Code != 200 {
		t.Error(w.Code, w.Body)
	}
	is(t, "isi Sampah", len(read[contract.TrashList](t, s.do("GET", "~/trash", nil)).Items), 1)
	want(t, "hapus permanen yang masih ada stoknya", s.do("DELETE", trash, nil), 422, "STILL_USED")
	if w := s.edit(s.products()["Sabun"], m{"name": "Sabun baru"}); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	for _, w := range []*httptest.ResponseRecorder{
		s.do("POST", trash+"/restore", nil), s.do("PUT", "/products/"+p.Id.String()+"/stock", m{"quantity": "0", "expected_quantity": "8", "reason": "Dibagikan"}),
		s.do("DELETE", "/products/"+p.Id.String(), nil), s.do("DELETE", trash, nil),
	} {
		if w.Code >= 300 {
			t.Error("pulihkan, habiskan, lalu hapus permanen:", w.Code, w.Body)
		}
	}
	want(t, "pulihkan yang sudah dihapus permanen", s.do("POST", trash+"/restore", nil), 404, "NOT_FOUND")
	old := read[contract.SalePage](t, s.do("GET", "/sales", nil)).Items[0]
	is(t, "nama di nota lama tetap ada", old.Lines[0].Name, "Sabun")
	read[contract.Sale](t, s.do("POST", "/sales/"+sale.Id.String()+"/returns", m{"sellable": true, "reason": "Batal"}))
	is(t, "laci sesudah retur barang yang sudah dibuang", s.drawer(), "0")
	s.balanced()
}

func TestStock(t *testing.T) {
	s := newSecuredShop(t, "kelontong", 1).open("0")
	s.do("PUT", "~/modules/kedaluwarsa", m{"enabled": true})
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	p := s.add("Susu", "kotak", "6000", "10", m{"cost": "5000"})
	path := "/products/" + p.Id.String()
	want(t, "kasir ubah stok", s.as(k.client, "PUT", path+"/stock", m{"quantity": "99", "expected_quantity": "10", "reason": "iseng"}), 403, "FORBIDDEN")
	want(t, "stoknya keburu berubah", s.do("PUT", path+"/stock", m{"quantity": "12", "expected_quantity": "9", "reason": "Hitung"}), 409, "STOCK_MOVED")
	read[contract.Product](t, s.do("PUT", path+"/stock", m{"quantity": "12", "expected_quantity": "10", "reason": "Ketemu di gudang"}))
	want(t, "rusak lebih dari stok", s.do("POST", path+"/damage", m{"quantity": "13", "reason": "Penyok"}), 400, "INVALID_INPUT")
	read[contract.Product](t, s.do("POST", path+"/damage", m{"quantity": "2", "reason": "Penyok"}))
	x := read[contract.Product](t, s.do("PUT", path+"/batches", m{"expected_quantity": "10", "reason": "Cek tanggal", "batches": []m{
		{"code": "B", "expires_on": "2099-02-01", "quantity": "5"}, {"code": "A", "expires_on": "2099-01-01", "quantity": "3"}, {"code": "L", "expires_on": "2020-01-01", "quantity": "2"}}}))
	is(t, "stok sesudah atur tanggal", x.Stock, "10")
	s.sold(sell(cart(line(p, 0, "4", nil)), "cash", "24000", nil))
	left := map[string]string{}
	for _, b := range s.products()["Susu"].Batches {
		left[b.Code] = b.Quantity.String()
	}
	is(t, "yang paling dekat tanggalnya keluar duluan, yang basi tidak ikut terjual", left, map[string]string{"B": "4", "L": "2"})
	want(t, "tinggal yang basi", s.do("POST", "/sales", sell(cart(line(p, 0, "5", nil)), "cash", "30000", nil)), 422, "EXPIRED")
	r := read[contract.CountResult](t, s.do("POST", "/stock-counts", m{"items": []m{{"product_id": p.Id, "quantity": "5"}}}))
	is(t, "yang berubah", r.Changed, 1)
	moves := read[contract.MovementPage](t, s.do("GET", "/stock-movements?product_id="+p.Id.String(), nil)).Items
	is(t, "saldo terakhir di riwayat", moves[0].Balance, "5")
	is(t, "modal yang hilang", scalar[string](t, `SELECT sum(value)::text FROM stock_losses WHERE tenant_id = $1`, s.tenant), "15000") // dua yang rusak dan satu yang kurang waktu dihitung
	for _, w := range []*httptest.ResponseRecorder{s.as(k.client, "GET", "/stock-movements", nil), s.as(k.client, "GET", "/products", nil)} {
		if strings.Contains(w.Body.String(), `"value"`) || strings.Contains(w.Body.String(), `"cost"`) {
			t.Error("modal terlihat kasir:", w.Body)
		}
	}
	s.balanced()
}

func TestPurchases(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("500000")
	p := s.add("Beras", "kg", "16000", "10", m{"cost": "12000"})
	add := m{"supplier": "Pak Joko", "lines": []m{{"product_id": p.Id, "quantity": "30", "total": "420000"}}}
	c := s.client
	c.key = uuid.NewString()
	b := read[contract.Purchase](t, s.as(c, "POST", "/purchases", add))
	is(t, "belanja tidak dobel", read[contract.Purchase](t, s.as(c, "POST", "/purchases", add)).Id, b.Id)
	is(t, "stok belum masuk", s.stock("Beras"), "10")
	path := "/purchases/" + b.Id.String()
	want(t, "datang lebih dari pesanan", s.do("POST", path+"/receive", m{"received": []string{"31"}}), 400, "INVALID_INPUT")
	b = read[contract.Purchase](t, s.do("POST", path+"/receive", m{"received": []string{"10"}}))
	is(t, "statusnya", b.Status, "partial")
	is(t, "stok", s.stock("Beras"), "20")
	is(t, "modal rata-rata", s.products()["Beras"].Cost, "13000") // (10 x 12.000 + 10 x 14.000) / 20
	want(t, "bayar lebih dari tagihannya", s.do("POST", path+"/pay", m{"amount": "420001", "method": "cash"}), 400, "INVALID_INPUT")
	read[contract.Purchase](t, s.do("POST", path+"/pay", m{"amount": "400000", "method": "cash"}))
	is(t, "laci", s.drawer(), "100000")
	want(t, "matikan fitur waktu belanjaan belum beres", s.do("PUT", "~/modules/pembelian", m{"enabled": false}), 422, "NOT_OFFERED")
	sup := read[contract.SupplierList](t, s.do("GET", "~/suppliers", nil)).Items[0]
	want(t, "hapus pemasok yang belum beres", s.do("DELETE", "~/suppliers/"+sup.Id.String(), nil), 422, "STILL_USED")
	b = read[contract.Purchase](t, s.do("POST", path+"/return", m{"quantities": []string{"5"}, "reason": "Berkutu"}))
	is(t, "stok sesudah retur ke pemasok", s.stock("Beras"), "15")
	is(t, "nilai retur", b.Returns[0].Value, "70000")
	want(t, "uang balik lebih dari haknya", s.do("POST", path+"/refund", m{"amount": "50001", "method": "cash"}), 400, "INVALID_INPUT")
	read[contract.Purchase](t, s.do("POST", path+"/refund", m{"amount": "50000", "method": "cash"}))
	is(t, "laci sesudah uangnya balik", s.drawer(), "150000")
	read[contract.Purchase](t, s.do("POST", path+"/receive", m{}))
	is(t, "stok sesudah sisanya datang", s.stock("Beras"), "35")
	is(t, "utang ke pemasok", read[contract.SupplierList](t, s.do("GET", "~/suppliers", nil)).Items[0].Owed, "0")

	// Pesanan yang dibatalkan sebelum datang tidak menyentuh stok.
	add["lines"] = []m{{"product_id": p.Id, "quantity": "5", "total": "70000"}}
	n := read[contract.Purchase](t, s.do("POST", "/purchases", add))
	x := read[contract.Purchase](t, s.do("POST", "/purchases/"+n.Id.String()+"/cancel", m{}))
	is(t, "status batal", x.Status, "cancelled")
	want(t, "terima yang sudah batal", s.do("POST", "/purchases/"+n.Id.String()+"/receive", m{}), 422, "ALREADY_DONE")
	is(t, "stok", s.stock("Beras"), "35")
	s.balanced()
}

func TestTransfers(t *testing.T) {
	s := newSecuredShop(t, "kelontong", 2).open("0")
	b := shop{s.owner, t, s.outlets[1]}
	k := s.hire(t, "Rina", s.role(t, "inventory"), s.outlets[1])
	p := s.add("Gula", "kg", "15000", "20", m{"cost": "12000"})
	send := func(n string) *httptest.ResponseRecorder {
		return s.do("POST", "/transfers", m{"to_outlet_id": b.out, "note": "", "lines": []m{{"product_id": p.Id, "quantity": n}}})
	}
	want(t, "kirim lebih dari stok", send("21"), 422, "OUT_OF_STOCK")
	x := read[contract.Transfer](t, send("8"))
	is(t, "stok pengirim", s.stock("Gula"), "12")
	is(t, "stok penerima belum bertambah", b.stock("Gula"), "-")
	path := "/transfers/" + x.Id.String()
	want(t, "pengirim menerima sendiri", s.do("POST", path+"/receive", m{"received": []string{"8"}, "reason": ""}), 404, "NOT_FOUND")
	want(t, "penerima membatalkan", b.do("POST", path+"/cancel", nil), 404, "NOT_FOUND")
	want(t, "istirahatkan cabang yang masih ditunggu kirimannya", s.rest(t, b.out, true), 422, "STILL_USED")
	want(t, "kurang tanpa alasan", b.as(k.client, "POST", path+"/receive", m{"received": []string{"7"}, "reason": ""}), 400, "INVALID_INPUT")
	read[contract.Transfer](t, b.as(k.client, "POST", path+"/receive", m{"received": []string{"7"}, "reason": "Tumpah sekilo"}))
	is(t, "stok penerima", b.stock("Gula"), "7")
	is(t, "modal ikut pindah", b.products()["Gula"].Cost, "12000")
	is(t, "yang hilang di jalan tercatat", scalar[string](t, `SELECT sum(value)::text FROM stock_losses WHERE tenant_id = $1`, s.tenant), "12000")
	want(t, "terima dua kali", b.do("POST", path+"/receive", m{"received": []string{"8"}, "reason": ""}), 422, "ALREADY_DONE")
	y := read[contract.Transfer](t, send("2"))
	read[contract.Transfer](t, s.do("POST", "/transfers/"+y.Id.String()+"/cancel", nil))
	is(t, "stok sesudah batal kirim", s.stock("Gula"), "12")

	// Cabang yang masih punya stok atau catatan tidak bisa ditinggal begitu saja.
	want(t, "istirahatkan cabang yang masih ada stoknya", s.rest(t, b.out, true), 422, "STILL_USED")
	if w := s.do("PATCH", "~/staff/"+k.id.String(), json.RawMessage(updateBody(s.staff(t, k.id), s.out, true))); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "istirahatkan cabang yang masih ada stoknya", s.rest(t, b.out, true), 422, "STILL_USED")
	want(t, "hapus cabang yang punya catatan", s.do("DELETE", fmt.Sprintf("~/outlets/%s?expected_version=%d", b.out, s.outlet(t, b.out).Version), nil), 422, "HAS_HISTORY")
	s.balanced()

	// Cabang baru menyalin barang tanpa stok.
	want(t, "salin dari cabang usaha lain", s.do("POST", "~/outlets", m{"name": "Lain", "copy_from": newShop(t, "kelontong", 1).out}), 404, "NOT_FOUND")
	id := read[contract.Created](t, s.do("POST", "~/outlets", m{"name": "Pasar", "copy_from": s.out})).Id
	c := shop{s.owner, t, id}
	g := c.products()["Gula"]
	if g.Id == p.Id || g.Stock == nil || g.Stock.String() != "0" || g.Units[0].Id == p.Units[0].Id || g.Cost == nil {
		t.Errorf("salinan barang: %+v", g)
	}
}

// Harga grosir, promo, kelompok, dan aplikasi pesan antar dihitung server.
func TestPrices(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	s.do("PUT", "~/modules/harga_bertingkat", m{"enabled": true})
	b := s.overview(t).Businesses[0]
	if w := s.do("PUT", "~/pricing", m{"groups": []m{{"name": "Langganan", "is_channel": false}, {"name": "GoFood", "is_channel": true}}, "sales": m{"mode": "shop", "pct": 0}, "expected_version": b.Version}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	g := s.overview(t).Businesses[0].PriceGroups
	p := s.add("Kopi", "pcs", "10000", "100", m{"wholesale": []m{{"min": "10", "price": "8500"}}, "group_prices": []m{{"group_id": g[0].Id, "price": "9000"}, {"group_id": g[1].Id, "price": "12500"}}})
	tini := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini", "price_group_id": g[0].Id}))
	want(t, "pelanggan memakai harga aplikasi", s.do("POST", "~/customers", m{"name": "Pak Budi", "price_group_id": g[1].Id}), 400, "INVALID_INPUT")
	quote := func(n string, extra m) string {
		c := cart(line(p, 0, n, nil))
		for k, v := range extra {
			c[k] = v
		}
		return read[contract.Quote](t, s.do("POST", "/quotes", c)).Total.String()
	}
	is(t, "harga biasa", quote("1", nil), "10000")
	is(t, "langganan", quote("1", m{"customer_id": tini.Id}), "9000")
	is(t, "grosir lebih murah dari langganan", quote("10", m{"customer_id": tini.Id}), "85000")
	is(t, "aplikasi pesan antar selalu harganya sendiri", quote("10", m{"channel_id": g[1].Id}), "125000")
	want(t, "kelompok harga dipakai sebagai aplikasi", s.do("POST", "/quotes", m{"lines": []m{line(p, 0, "1", nil)}, "channel_id": g[0].Id}), 400, "INVALID_INPUT")
	s.balanced()
}

// Wadah titipan: jaminannya bukan penjualan sampai wadahnya benar-benar hilang.
// Contoh pemilik: mi goreng 3.500, beli 3 satunya 3.200, beli 5 satunya 3.000.
func TestPriceTiers(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	s.do("PUT", "~/modules/harga_bertingkat", m{"enabled": true})
	tiers := []m{{"min": "5", "price": "3000"}, {"min": "3", "price": "3200"}}
	p := s.add("Mi goreng", "bungkus", "3500", "100", m{"wholesale": tiers})
	is(t, "tingkatnya diurutkan", len(p.Wholesale) == 2 && p.Wholesale[0].Min.String() == "3" && p.Wholesale[1].Min.String() == "5", true)
	for n, total := range map[string]string{"1": "3500", "2": "7000", "3": "9600", "4": "12800", "5": "15000", "6": "18000"} {
		is(t, "beli "+n, read[contract.Quote](t, s.do("POST", "/quotes", cart(line(p, 0, n, nil)))).Total.String(), total)
	}
	s.sold(sell(cart(line(p, 0, "5", nil)), "cash", "15000", nil))
	is(t, "laci ikut harga tingkat", s.drawer().String(), "15000")
	for name, bad := range map[string][]m{
		"makin banyak makin mahal":     {{"min": "3", "price": "3200"}, {"min": "5", "price": "3300"}},
		"jumlahnya sama":               {{"min": "3", "price": "3200"}, {"min": "3", "price": "3000"}},
		"lebih mahal dari harga biasa": {{"min": "3", "price": "3600"}},
		"gratis":                       {{"min": "3", "price": "0"}},
		"enam tingkat":                 {{"min": "2", "price": "3400"}, {"min": "3", "price": "3300"}, {"min": "4", "price": "3200"}, {"min": "5", "price": "3100"}, {"min": "6", "price": "3000"}, {"min": "7", "price": "2900"}},
	} {
		if w := s.edit(p, m{"wholesale": bad}); w.Code != 400 {
			t.Fatalf("%s lolos: %d %s", name, w.Code, w.Body)
		}
	}
	s.do("PUT", "~/modules/harga_bertingkat", m{"enabled": false})
	is(t, "fiturnya mati, harga biasa", read[contract.Quote](t, s.do("POST", "/quotes", cart(line(p, 0, "5", nil)))).Total.String(), "17500")
	s.balanced()
}

func TestContainers(t *testing.T) {
	s := newShop(t, "depot", 1).open("0")
	is(t, "wadah bawaan", s.overview(t).Businesses[0].Containers[0].Name, "Galon")
	tini := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini"}))
	move := func(given, back, lost int, deposit string) *httptest.ResponseRecorder {
		return s.do("POST", "/container-moves", m{"customer_id": tini.Id, "name": "Galon", "given": given, "back": back, "lost": lost, "deposit": deposit, "method": "cash"})
	}
	want(t, "balikin yang tidak dibawa", move(0, 1, 0, "0"), 400, "INVALID_INPUT")
	want(t, "tukar pakai jaminan", move(2, 2, 0, "10000"), 400, "INVALID_INPUT")
	read[contract.Customer](t, move(3, 0, 0, "100000"))
	is(t, "laci", s.drawer(), "100000")
	read[contract.Customer](t, move(0, 1, 0, "0"))
	is(t, "sepertiga jaminan balik", s.drawer(), "66667")
	x := read[contract.Customer](t, move(0, 0, 2, "0"))
	is(t, "sisa wadah", len(x.Containers), 0)
	is(t, "uangnya tetap di laci", s.drawer(), "66667")
	is(t, "yang jadi penjualan cuma pengganti yang hilang", scalar[string](t, `SELECT sum(total)::text FROM sales WHERE tenant_id = $1 AND kind = 'sale'`, s.tenant), "66667")
	is(t, "titipan habis", scalar[string](t, `SELECT sum(total)::text FROM sales WHERE tenant_id = $1 AND kind = 'deposit'`, s.tenant), "0")
	is(t, "riwayat wadah", len(read[contract.ContainerMoveList](t, s.do("GET", "~/customers/"+tini.Id.String()+"/containers", nil)).Items), 3)
	s.balanced()
}

// Sampah untuk pelanggan, pemasok, biaya rutin, dan keranjang. Kasir cuma melihat yang memang boleh diubahnya, tanpa kode keamanan.
func TestShopTrash(t *testing.T) {
	s := newSecuredShop(t, "kelontong", 1).open("0")
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	p := s.add("Teh", "pcs", "3000", "5", nil)
	who := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini", "phone": "081233334444"}))
	sup := read[contract.Supplier](t, s.do("POST", "~/suppliers", m{"name": "Pak Joko", "note": ""}))
	cost := read[contract.Recurring](t, s.do("POST", "/recurring-costs", m{"description": "Sewa kios", "category": "Sewa", "amount": "500000", "every": "month", "next_on": "2099-01-31"}))
	held := read[contract.HeldCart](t, s.as(k.client, "POST", "/held-carts", m{"name": "", "cart": cart(line(p, 0, "1", nil))}))
	is(t, "nama keranjang", held.Name, "Keranjang 1")
	for _, path := range []string{"~/customers/" + who.Id.String(), "~/suppliers/" + sup.Id.String(), "/recurring-costs/" + cost.Id.String(), "/held-carts/" + held.Id.String()} {
		if w := s.do("DELETE", path, nil); w.Code != 204 {
			t.Error(path, w.Code, w.Body)
		}
	}
	is(t, "yang dilihat pemilik", len(read[contract.TrashList](t, s.do("GET", "~/trash", nil)).Items), 4)
	mine := read[contract.TrashList](t, s.as(k.client, "GET", "~/trash", nil)).Items
	kinds := []string{}
	for _, x := range mine {
		kinds = append(kinds, string(x.Kind))
	}
	is(t, "yang dilihat kasir", kinds, []string{"held", "customer"})
	is(t, "sampah toko saja", len(read[contract.TrashList](t, s.do("GET", "~/trash?section=shop", nil)).Items), 4)
	is(t, "sampah tim saja", len(read[contract.TrashList](t, s.do("GET", "~/trash?section=team", nil)).Items), 0)
	plain := newShop(t, "kelontong", 1)
	is(t, "sampah toko tanpa kode keamanan", len(read[contract.TrashList](t, plain.do("GET", "~/trash?section=shop", nil)).Items), 0)
	want(t, "sampah tim tetap minta kode", plain.do("GET", "~/trash?section=team", nil), 403, "MFA_REQUIRED")
	want(t, "semua sampah tetap minta kode", plain.do("GET", "~/trash", nil), 403, "MFA_REQUIRED")
	want(t, "bagian yang tidak ada", s.do("GET", "~/trash?section=semua", nil), 400, "INVALID_INPUT")
	want(t, "kasir membuka sampah tim", s.as(k.client, "GET", "~/trash?section=team", nil), 403, "FORBIDDEN")
	want(t, "kasir memulihkan pemasok", s.as(k.client, "POST", "~/trash/supplier/"+sup.Id.String()+"/restore", nil), 403, "FORBIDDEN")
	want(t, "kasir hapus permanen", s.as(k.client, "DELETE", "~/trash/customer/"+who.Id.String(), nil), 403, "FORBIDDEN")
	for kind, id := range map[string]uuid.UUID{"customer": who.Id, "supplier": sup.Id, "recurring": cost.Id, "held": held.Id} {
		path := "~/trash/" + kind + "/" + id.String()
		if w := s.do("POST", path+"/restore", nil); w.Code != 204 {
			t.Error("pulihkan", kind, w.Code, w.Body)
		}
	}
	list := read[contract.CustomerPage](t, s.do("GET", "~/customers", nil)).Items
	if len(list) != 1 || list[0].Phone == nil {
		t.Errorf("pelanggan yang dipulihkan: %+v", list)
	}
	s.do("DELETE", "~/customers/"+who.Id.String(), nil)
	if w := s.do("DELETE", "~/trash/customer/"+who.Id.String(), nil); w.Code != 204 {
		t.Error(w.Code, w.Body)
	}
	is(t, "kontaknya benar-benar hilang", scalar[bool](t, `SELECT sealed_contact IS NULL AND name <> 'Bu Tini' FROM customers WHERE id = $1`, who.Id), true)

	// Biaya rutin yang dibayar maju ke tanggal berikutnya, tidak dua kali untuk bulan yang sama.
	c := s.client
	c.key = uuid.NewString()
	for range 2 {
		read[contract.Expense](t, s.as(c, "POST", "/expenses", m{"description": "Sewa kios", "category": "Sewa", "amount": "500000", "method": "transfer", "recurring_id": cost.Id}))
	}
	is(t, "tanggal berikutnya", read[contract.RecurringList](t, s.do("GET", "/recurring-costs", nil)).Items[0].NextOn, "2099-02-28")
	is(t, "pengeluaran", len(read[contract.ExpensePage](t, s.do("GET", "/expenses", nil)).Items), 1)
}

// furnish mengisi cabang kedua dengan satu dari tiap hal, supaya percobaan dari orang lain memakai nomor yang memang ada.
func furnish(t *testing.T, o owner) []string {
	t.Helper()
	s := shop{o, t, o.outlets[1]}.open("0")
	p := s.add("Isi", "pcs", "1000", "9", nil)
	id := func(w *httptest.ResponseRecorder) string { return read[contract.Created](t, w).Id.String() }
	one := cart(line(p, 0, "1", nil))
	deal := m{"lines": one["lines"], "discount": m{"kind": "percent", "value": "0"}}
	sale := id(func() *httptest.ResponseRecorder {
		w := s.do("POST", "/sales", sell(one, "qris", "", nil))
		x := read[contract.SaleResult](t, w)
		w = httptest.NewRecorder()
		json.NewEncoder(w).Encode(m{"id": x.Sale.Id})
		return w
	}())
	held := id(s.do("POST", "/held-carts", m{"name": "", "cart": deal}))
	purchase := id(s.do("POST", "/purchases", m{"supplier": "Pak Isi", "lines": []m{{"product_id": p.Id, "quantity": "2", "total": "100"}}}))
	return []string{
		"{product}", p.Id.String(), "{unit}", p.Units[0].Id.String(), "{sale}", sale, "{held}", held, "{approval}", held, "{purchase}", purchase,
		"{supplier}", read[contract.SupplierList](t, s.do("GET", "~/suppliers", nil)).Items[0].Id.String(),
		"{customer}", id(s.do("POST", "~/customers", m{"name": "Bu Isi"})),
		"{expense}", id(s.do("POST", "/expenses", m{"description": "X", "category": "X", "amount": "1", "method": "qris"})),
		"{recurring}", id(s.do("POST", "/recurring-costs", m{"description": "X", "category": "X", "amount": "1", "every": "month", "next_on": "2099-01-01"})),
		"{transfer}", id(s.do("POST", "/transfers", m{"to_outlet_id": o.outlets[0], "note": "", "lines": []m{{"product_id": p.Id, "quantity": "1"}}})),
	}
}
