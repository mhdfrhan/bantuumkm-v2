//go:build integration

package integration

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"regexp"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/live"
	"bantuumkm/api/internal/storefront"
)

const storePayKey = "kunci-bayar-toko-khusus-uji-32-huruf"

func storeConfig() config.Config {
	return config.Config{AllowedOrigins: map[string]bool{origin: true}, SiteOrigins: map[string]bool{siteOrigin: true}, Box: box, Payments: []config.Payment{{Name: "fake", Keys: []string{payKey}}},
		StoreDomain: "toko.test", Site: siteOrigin, PublicAPI: "https://api.test", StoreCourier: "fake", StorePay: "fake", StorePayKey: storePayKey}
}

// storeDoor adalah server yang kurir dan bayar tiruannya dinyalakan, dengan banyak koneksi.
var storeDoor = sync.OnceValue(func() http.Handler {
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=8")
	if err != nil {
		panic(err)
	}
	return api.NewHandler(storeConfig(), d, industry.NewSet(d.MaxConns(), all.Modules), nil)
})

type mall struct {
	shop
	slug string
	door http.Handler
}

// buyer selalu orang baru dari alamat baru, tanpa akun.
func (x mall) buyer(method, path string, body any) *httptest.ResponseRecorder {
	x.t.Helper()
	raw := ""
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			x.t.Fatal(err)
		}
		raw = string(b)
	}
	return client{ip: newIP(), on: x.door}.do(method, "/v1/shops/"+x.slug+path, raw)
}

func (x mall) store() contract.Store {
	x.t.Helper()
	return read[contract.Store](x.t, x.do("GET", "/store", nil))
}

func (x mall) save(change func(*contract.StoreContent)) *httptest.ResponseRecorder {
	x.t.Helper()
	now := x.store()
	change(&now.Draft)
	return x.do("PUT", "/store", m{"version": now.Version, "draft": now.Draft})
}

func (x mall) show(p contract.Product, extra m) *httptest.ResponseRecorder {
	x.t.Helper()
	body := m{"shown": true, "featured": false, "story": "", "images": []string{}, "links": []m{}}
	for k, v := range extra {
		body[k] = v
	}
	return x.do("PUT", "/store/products/"+p.Id.String(), body)
}

// live menyetujui toko lewat database, seperti yang dilakukan server admin.
func (x mall) approve() {
	force(x.t, `UPDATE stores SET live = next, next = NULL, sent_at = NULL, published_at = now(), version = version + 1 WHERE tenant_id = $1 AND next IS NOT NULL`, x.tenant)
}

func newMall(t *testing.T, products ...contract.Product) mall {
	t.Helper()
	return newMallOf(newShop(t, "kelontong", 1).open("0").turnOn("toko_online"))
}

func newMallOf(s shop) mall {
	t := s.t
	t.Helper()
	x := mall{shop: s, slug: "toko-" + strings.ToLower(uuid.NewString()[:8]), door: storeDoor()}
	x.client.on = x.door
	passed(t, x.save(func(c *contract.StoreContent) {
		c.Title = "Warung Uji"
		c.Receive = contract.StoreReceive{Pickup: true, Courier: true, Parcel: true, Areas: []contract.StoreArea{{Name: "Dalam kota", Fee: "10000"}}}
	}))
	passed(t, x.do("POST", "/store/address", m{"slug": x.slug}))
	return x
}

func (x mall) launch() mall {
	x.t.Helper()
	passed(x.t, x.do("POST", "/store/publish", m{"version": x.store().Version}))
	x.approve()
	return x
}

func (x mall) own() mall {
	x.t.Helper()
	want := m{"kind": "addon", "addon": "storefront", "count": 1}
	force(x.t, `UPDATE addon_versions SET status = 'draft' WHERE sku = 'storefront' AND is_current`)
	closed := x.do("POST", "~/billing/quotes", want).Code
	force(x.t, `UPDATE addon_versions SET status = 'public' WHERE sku = 'storefront' AND is_current`)
	is(x.t, "ditutup tim", closed, 422)
	x.buy(want)
	return x
}

func want1(p contract.Product, n int) m {
	return m{"product_id": p.Id, "unit_id": p.Units[0].Id, "quantity": n, "note": ""}
}

var secretKey = strings.Repeat("k", 40)

func storeOrder(total string, extra m, lines ...m) m {
	out := m{"id": uuid.New(), "key": secretKey, "name": "Rahasia Pembeli", "phone": newPhone(), "address": "Jalan Kenanga Nomor 12", "note": "", "receive": "pickup", "area": "", "pay": "whatsapp", "lines": lines, "total": total}
	for k, v := range extra {
		out[k] = v
	}
	return out
}

func (x mall) order(body m) contract.ShopOrderState {
	x.t.Helper()
	return read[contract.ShopOrderState](x.t, x.buyer("POST", "/orders", body))
}

func (x mall) accept(id uuid.UUID, body m) *httptest.ResponseRecorder {
	x.t.Helper()
	return x.do("POST", "/store/orders/"+id.String()+"/accept", body)
}

// Menyusun, alamat, dan terbit: isinya diperiksa server, dan tidak ada yang tampil sebelum disetujui.
var anyID = regexp.MustCompile(`[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}`)

// noIDs membuang nomor acak, yang kadang kebetulan memuat angka yang dicari.
func noIDs(s string) string { return anyID.ReplaceAllString(s, "") }

func TestStoreSetup(t *testing.T) {
	x := newMall(t)
	is(t, "keadaannya", []any{x.store().Status, x.store().Addon}, []any{"draft", false})
	for name, change := range map[string]func(*contract.StoreContent){
		"judul bank":   func(c *contract.StoreContent) { c.Title = "Bank BCA Resmi" },
		"judul angka":  func(c *contract.StoreContent) { c.Title = "Sh0pee Murah" },
		"judul kosong": func(c *contract.StoreContent) { c.Title = " " },
		"warna ngawur": func(c *contract.StoreContent) { c.Theme.Primary = "red;}" },
		"huruf ngawur": func(c *contract.StoreContent) { c.Theme.Font = "url(x)" },
		"aksen ngawur": func(c *contract.StoreContent) { c.Theme.Accent = "#fff;}" },
		"nada ngawur":  func(c *contract.StoreContent) { c.Blocks[0].Tone = "url(x)" },
		"modul ngawur": func(c *contract.StoreContent) { c.Blocks[0].Kind = "script" },
		"modul dobel":  func(c *contract.StoreContent) { c.Blocks = append(c.Blocks, c.Blocks[0]) },
		"tautan palsu": func(c *contract.StoreContent) {
			c.Links = []contract.StoreLink{{Kind: "shopee", Value: "https://shopee.co.id.jahat.com/toko"}}
		},
		"tautan skrip": func(c *contract.StoreContent) {
			c.Links = []contract.StoreLink{{Kind: "instagram", Value: "javascript:alert(1)"}}
		},
		"tautan bersandi": func(c *contract.StoreContent) {
			c.Links = []contract.StoreLink{{Kind: "tokopedia", Value: "https://tokopedia.com@jahat.com/a"}}
		},
		"ongkir minus":     func(c *contract.StoreContent) { c.Receive.Areas[0].Fee = "-5000" },
		"tujuan tombol":    func(c *contract.StoreContent) { c.Blocks[0].Button, c.Blocks[0].ButtonTo = "Klik", "https://jahat.com" },
		"antar tanpa area": func(c *contract.StoreContent) { c.Receive.Areas = nil },
	} {
		if w := x.save(change); w.Code != 400 {
			t.Errorf("%s: %d %s", name, w.Code, w.Body)
		}
	}
	want(t, "versi basi", x.do("PUT", "/store", m{"version": 0, "draft": x.store().Draft}), 409, "VERSION_CONFLICT")
	passed(t, x.save(func(c *contract.StoreContent) {
		c.Logo = new(uuid.UUID)
		c.Links = []contract.StoreLink{{Kind: "shopee", Value: "shopee.co.id/warunguji"}, {Kind: "whatsapp", Value: "0812 3456 7890"}}
	}))
	d := x.store().Draft
	is(t, "foto orang dibuang", d.Logo == nil, true)
	is(t, "tautannya dirapikan", []any{d.Links[0].Value, d.Links[1].Value}, []any{"https://shopee.co.id/warunguji", "+6281234567890"})
	for _, slug := range []string{"admin", "api", "bca-resmi", "a", "Toko Ku", "xn--abc", "-abc"} {
		want(t, "alamat "+slug, x.do("POST", "/store/address", m{"slug": slug}), 400, "INVALID_INPUT")
	}
	rival := newMall(t)
	want(t, "alamat orang", rival.do("POST", "/store/address", m{"slug": x.slug}), 400, "INVALID_INPUT")

	publish := func() *httptest.ResponseRecorder {
		return x.do("POST", "/store/publish", m{"version": x.store().Version})
	}
	want(t, "tanpa barang", publish(), 422, "NO_PRODUCTS")
	tea := x.add("Teh", "pcs", "5000", "10", m{"cost": "4321"})
	x.add("Rahasia", "pcs", "9999", "10", nil)
	passed(t, x.show(tea, nil))
	theirs := rival.add("Kopi", "pcs", "5000", "10", nil)
	want(t, "barang usaha lain", x.show(theirs, nil), 404, "NOT_FOUND")
	passed(t, publish())
	is(t, "nunggu dicek", x.store().Status, "waiting")
	want(t, "belum disetujui", x.buyer("GET", "", nil), 404, "SHOP_NOT_FOUND")

	// Server pelanggan sendiri pun tidak bisa meloloskan tokonya.
	for name, sql := range map[string]string{
		"terbit sendiri": `UPDATE stores SET live = draft, published_at = now()`,
		"buka blokir":    `UPDATE stores SET blocked_at = now()`,
	} {
		tx, err := runtime.Begin(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		if _, err = tx.Exec(t.Context(), `SELECT set_config('app.tenant_id', $1, true)`, x.tenant.String()); err != nil {
			t.Fatal(err)
		}
		if _, err = tx.Exec(t.Context(), sql); err == nil {
			t.Error(name, "lolos")
		}
		tx.Rollback(t.Context())
	}

	a := newOffice(t).main()
	type row struct {
		ID      uuid.UUID
		Status  string
		Versi   int32
		Laporan []struct{ Kontak *string }
	}
	find := func() row {
		for _, r := range got[[]row](a, "daftarToko") {
			if r.ID == x.business().Id {
				return r
			}
		}
		t.Fatal("tokonya tidak ada di admin")
		return row{}
	}
	// Tim melihat barang yang dipajang, seperti pembeli. Modal, stok, dan barang yang disembunyikan tidak ikut.
	goods := a.call("barangToko", x.business().Id)
	is(t, "barang di admin", []any{goods.OK, strings.Contains(string(goods.Data), "Teh"), strings.Contains(string(goods.Data), "5000")}, []any{true, true, true})
	for _, s := range []string{"Rahasia", "4321", "cost", "stock"} {
		if strings.Contains(noIDs(string(goods.Data)), s) {
			t.Errorf("barang di admin membocorkan %q", s)
		}
	}
	r := find()
	decide := func(what string, v int32, why string) reply {
		return a.call("putuskanToko", r.ID, m{"putusan": what, "alasan": why, "versi": v})
	}
	is(t, "versi basi di admin", decide("setuju", r.Versi-1, "").Galat.Kode, "sudah_berubah")
	is(t, "tolak tanpa alasan", decide("tolak", r.Versi, "").Galat.Kode, "isian_salah")
	is(t, "disetujui", decide("setuju", r.Versi, "").OK, true)
	w := x.buyer("GET", "", nil)
	page := read[contract.ShopPage](t, w)
	is(t, "yang tampil", []any{page.Content.Title, len(page.Items), page.Items[0].Name, page.Items[0].Units[0].Price, page.Orders, page.Chat}, []any{"Warung Uji", 1, "Teh", "5000", false, false})
	for _, s := range []string{"4321", "Rahasia", "stock", "cost", x.tenant.String(), x.phone} {
		if strings.Contains(noIDs(w.Body.String()), s) || strings.Contains(w.Body.String(), x.tenant.String()) {
			t.Errorf("halaman membocorkan %q", s)
		}
	}
	want(t, "pesan tanpa fitur tambahan", x.buyer("POST", "/orders", storeOrder("5000", nil, want1(tea, 1))), 422, "SHOP_CLOSED")
	want(t, "chat tanpa fitur tambahan", x.buyer("POST", "/chats", m{"id": uuid.New(), "key": secretKey, "name": "A", "message_id": uuid.New(), "text": "Halo"}), 422, "CHAT_CLOSED")

	// Ganti isi langsung tampil, ganti judul dicek lagi.
	passed(t, x.save(func(c *contract.StoreContent) { c.Tagline = "Buka tiap hari" }))
	passed(t, publish())
	is(t, "langsung tampil", []any{x.store().Status, read[contract.ShopPage](t, x.buyer("GET", "", nil)).Content.Tagline}, []any{"live", "Buka tiap hari"})
	passed(t, x.save(func(c *contract.StoreContent) { c.Title = "Warung Baru" }))
	passed(t, publish())
	is(t, "judul dicek lagi", []any{x.store().Status, read[contract.ShopPage](t, x.buyer("GET", "", nil)).Content.Title}, []any{"waiting", "Warung Uji"})
	want(t, "alamat baru diganti", x.do("POST", "/store/address", m{"slug": x.slug + "-2"}), 400, "INVALID_INPUT")
	force(t, `UPDATE identity.store_addresses SET taken_at = now() - interval '31 days' WHERE tenant_id = $1`, x.tenant)
	old := x.slug
	passed(t, x.do("POST", "/store/address", m{"slug": x.slug + "-2"}))
	want(t, "alamat lama menunjuk yang baru", x.buyer("GET", "", nil), 404, "SHOP_MOVED")
	want(t, "alamat lama tetap milik sendiri", rival.do("POST", "/store/address", m{"slug": old}), 400, "INVALID_INPUT")
	x.slug += "-2"

	ok204(t, "lapor", x.buyer("POST", "/reports", m{"reason": "fraud", "note": "Barangnya nggak dikirim"}))
	for _, bad := range []string{"12", "a@", "a@b.id\nBcc: c@d.id", "https://contoh.id"} {
		want(t, "kontak ngawur "+bad, x.buyer("POST", "/reports", m{"reason": "fraud", "note": "", "contact": bad}), 400, "INVALID_INPUT")
	}
	ok204(t, "lapor pakai email", x.buyer("POST", "/reports", m{"reason": "fake", "note": "", "contact": " Pelapor@Contoh.id "}))
	ok204(t, "lapor pakai nomor", x.buyer("POST", "/reports", m{"reason": "other", "note": "", "contact": "0812-3456-7890"}))
	contacts := func() []string {
		out := []string{}
		for _, l := range find().Laporan {
			if l.Kontak == nil {
				out = append(out, "-")
			} else {
				out = append(out, *l.Kontak)
			}
		}
		return out
	}
	is(t, "kontaknya sampai ke tim", contacts(), []string{"+6281234567890", "pelapor@contoh.id", "-"})
	r = find()
	is(t, "ditutup tim", decide("tutup", r.Versi, "Laporan penipuan lagi dicek").OK, true)
	// Menutup toko membereskan yang tanpa kontak saja. Yang minta dikabari menunggu dibalas, lalu kontaknya dibuang.
	is(t, "yang minta dikabari masih nunggu", contacts(), []string{"+6281234567890", "pelapor@contoh.id"})
	is(t, "sudah dibalas", a.call("cekLaporanToko", r.ID).OK, true)
	is(t, "laporannya beres", len(contacts()), 0)
	force(t, `DO $$ BEGIN IF EXISTS (SELECT 1 FROM store_reports WHERE sealed_contact IS NOT NULL AND done_at IS NOT NULL) THEN RAISE EXCEPTION 'kontak pelapor tertinggal'; END IF; END $$`)
	time.Sleep(10 * time.Millisecond)
	want(t, "yang ditutup", x.buyer("GET", "", nil), 404, "SHOP_NOT_FOUND")
	want(t, "terbit waktu ditutup", publish(), 422, "STORE_BLOCKED")
	is(t, "alasannya sampai", x.store().Note, "Laporan penipuan lagi dicek")
}

func TestStoreImages(t *testing.T) {
	x := newMall(t)
	tea := x.add("Teh", "pcs", "5000", "10", nil)
	add := func(large, small string) *httptest.ResponseRecorder {
		return x.do("POST", "/store/images", m{"large": large, "small": small})
	}
	want(t, "bukan foto", add("PHNjcmlwdD4=", "PHNjcmlwdD4="), 400, "INVALID_INPUT")
	want(t, "kekecilan", add(drawing(50), drawing(50)), 400, "INVALID_INPUT")
	want(t, "kebesaran", add(strings.Repeat("A", 1_300_000), drawing(100)), 400, "INVALID_INPUT")
	used := read[contract.StoreImage](t, add(drawing(300), drawing(150)))
	spare := read[contract.StoreImage](t, add(drawing(300), drawing(150)))
	passed(t, x.show(tea, m{"images": []uuid.UUID{used.Id}}))
	x.launch()
	w := x.buyer("GET", "/images/"+used.Id.String()+"?size=large", nil)
	is(t, "fotonya", []any{w.Code, w.Header().Get("Content-Type"), strings.Contains(w.Header().Get("Cache-Control"), "public")}, []any{200, "image/jpeg", true})
	want(t, "foto yang belum dipakai", x.buyer("GET", "/images/"+spare.Id.String(), nil), 404, "NOT_FOUND")
	rival := newMall(t)
	passed(t, rival.show(rival.add("Kopi", "pcs", "5000", "10", nil), m{"images": []uuid.UUID{used.Id}}))
	rival.launch()
	want(t, "foto toko lain", rival.buyer("GET", "/images/"+used.Id.String(), nil), 404, "NOT_FOUND")
	want(t, "hapus yang dipakai", x.do("DELETE", "/store/images/"+used.Id.String(), nil), 422, "STILL_USED")
	ok204(t, "hapus yang nganggur", x.do("DELETE", "/store/images/"+spare.Id.String(), nil))
}

func TestStoreOrders(t *testing.T) {
	x := newMall(t)
	tea := x.add("Teh", "pcs", "5000", "10", nil)
	hidden := x.add("Gudang", "pcs", "1000", "10", nil)
	passed(t, x.show(tea, nil))
	x.launch().own()
	send := func(body m) *httptest.ResponseRecorder { return x.buyer("POST", "/orders", body) }
	q := read[contract.ShopQuote](t, x.buyer("POST", "/quote", m{"lines": []m{want1(tea, 2)}, "receive": "courier", "area": "Dalam kota"}))
	is(t, "hitungannya", []any{q.Goods, *q.Shipping, q.Total}, []any{"10000", "10000", "20000"})
	for name, c := range map[string]struct {
		body   m
		status int
		code   string
	}{
		"harga sendiri":      {storeOrder("1", nil, want1(tea, 1)), 422, "TOTAL_CHANGED"},
		"barang tersembunyi": {storeOrder("1000", nil, want1(hidden, 1)), 422, "OUT_OF_STOCK"},
		"lebih dari stok":    {storeOrder("55000", nil, want1(tea, 11)), 422, "OUT_OF_STOCK"},
		"dipecah dua baris":  {storeOrder("60000", nil, want1(tea, 6), want1(tea, 6)), 422, "OUT_OF_STOCK"},
		"jumlah nol":         {storeOrder("0", nil, want1(tea, 0)), 400, "INVALID_INPUT"},
		"jumlah minus":       {storeOrder("0", nil, want1(tea, -1)), 400, "INVALID_INPUT"},
		"tanpa barang":       {storeOrder("0", nil), 400, "INVALID_INPUT"},
		"kunci pendek":       {storeOrder("5000", m{"key": "abc"}, want1(tea, 1)), 400, "INVALID_INPUT"},
		"nomor ngawur":       {storeOrder("5000", m{"phone": "abc"}, want1(tea, 1)), 400, "INVALID_INPUT"},
		"area ngawur":        {storeOrder("5000", m{"receive": "courier", "area": "Bulan"}, want1(tea, 1)), 400, "INVALID_INPUT"},
		"ongkir nol":         {storeOrder("5000", m{"receive": "courier", "area": "Dalam kota"}, want1(tea, 1)), 422, "TOTAL_CHANGED"},
	} {
		want(t, name, send(c.body), c.status, c.code)
	}
	is(t, "tidak ada yang nyangkut", scalar[int](t, `SELECT count(*) FROM store_requests WHERE tenant_id = $1`, x.tenant), 0)

	body := storeOrder("15000", m{"receive": "courier", "area": "Dalam kota"}, want1(tea, 1))
	o := x.order(body)
	is(t, "kiriman ulang", x.order(body).Number, o.Number)
	is(t, "cuma satu", scalar[int](t, `SELECT count(*) FROM store_requests WHERE tenant_id = $1`, x.tenant), 1)
	is(t, "stoknya belum ditahan", x.stock("Teh"), "10")
	key := m{"id": o.Id, "key": secretKey}
	bad := m{"id": o.Id, "key": strings.Repeat("x", 40)}
	is(t, "dibuka pembelinya", read[contract.ShopOrderState](t, x.buyer("POST", "/orders/status", key)).Status, "pending")
	want(t, "kunci salah", x.buyer("POST", "/orders/status", bad), 404, "NOT_FOUND")
	want(t, "batal kunci salah", x.buyer("POST", "/orders/cancel", bad), 404, "NOT_FOUND")
	want(t, "nomor sama kunci beda", send(with(body, m{"key": strings.Repeat("x", 40)})), 404, "NOT_FOUND")
	rival := newMall(t)
	passed(t, rival.show(rival.add("Kopi", "pcs", "5000", "10", nil), nil))
	rival.launch().own()
	want(t, "lewat toko lain", rival.buyer("POST", "/orders/status", key), 404, "NOT_FOUND")
	want(t, "dijawab usaha lain", rival.accept(o.Id, m{"total": "15000"}), 404, "NOT_FOUND")
	is(t, "datanya terkunci", scalar[int](t, `SELECT count(*) FROM store_requests WHERE tenant_id = $1 AND position('Kenanga'::bytea in sealed_buyer) > 0`, x.tenant), 0)

	list := read[contract.StoreOrders](t, x.do("GET", "/store/orders", nil))
	is(t, "di layar staf", []any{len(list.Items), *list.Items[0].Name, *list.Items[0].CurrentTotal}, []any{1, "Rahasia Pembeli", "15000"})
	want(t, "total beda", x.accept(o.Id, m{"total": "1"}), 422, "TOTAL_CHANGED")
	is(t, "yang gagal tidak menahan stok", x.stock("Teh"), "10")
	yes := 0
	for _, w := range together(4, func(int) *httptest.ResponseRecorder { return x.accept(o.Id, m{"total": "15000"}) }) {
		if w.Code == 200 {
			yes++
		} else {
			want(t, "diterima dua kali", w, 422, "ALREADY_DONE")
		}
	}
	is(t, "yang berhasil", yes, 1)
	is(t, "stoknya ditahan", x.stock("Teh"), "9")
	is(t, "kerjaannya satu", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1`, x.tenant), 1)
	want(t, "batal sesudah diterima", x.buyer("POST", "/orders/cancel", key), 422, "ALREADY_DONE")
	board := x.board("pesanan", "open")[0]
	is(t, "nomor pembelinya ikut di Kirim status", *read[contract.ReceiptLink](t, x.do("POST", "/orders/"+board.Id.String()+"/link", nil)).Phone != "", true)
	reader := x.hire(t, "Bagian pesanan", x.role(t, "cashier"), x.outlets[0]).client
	force(t, `UPDATE role_modules SET level = 'view' WHERE tenant_id = $1 AND role_id = $2 AND module_key = 'toko_online'`, x.tenant, x.role(t, "cashier"))
	if w := x.as(reader, "POST", "/orders/"+board.Id.String()+"/link", nil); w.Code != 200 || strings.Contains(w.Body.String(), "phone") {
		t.Error("yang nggak ngurus toko online nggak boleh dapat nomornya:", w.Body)
	}
	passed(t, x.do("PUT", "/store/orders/"+o.Id.String()+"/tracking", m{"shipped_with": "JNE", "tracking": "R-1"}))
	is(t, "resinya sampai", *read[contract.ShopOrderState](t, x.buyer("POST", "/orders/status", key)).Tracking, "R-1")
	want(t, "fitur dimatikan", x.do("PUT", "~/modules/toko_online", m{"enabled": false}), 422, "STILL_USED")

	// Harga naik sesudah dipesan: pembeli tidak bisa ditagih lebih, dan yang harganya tetap ada di TestStoreKeepsAgreedPrice.
	late := x.order(storeOrder("5000", nil, want1(tea, 1)))
	force(t, `UPDATE product_units SET price = 7000 WHERE tenant_id = $1 AND product_id = $2`, x.tenant, tea.Id)
	want(t, "harga naik", x.accept(late.Id, m{"total": "7000"}), 422, "TOTAL_CHANGED")
	force(t, `UPDATE product_units SET price = 5000 WHERE tenant_id = $1 AND product_id = $2`, x.tenant, tea.Id)
	force(t, `UPDATE store_requests SET created_at = now() - interval '25 hours' WHERE id = $1`, late.Id)
	want(t, "lewat sehari", x.accept(late.Id, m{"total": "5000"}), 422, "TOO_LATE")

	phone := newPhone()
	for range 3 {
		x.order(storeOrder("5000", m{"phone": phone}, want1(tea, 1)))
	}
	want(t, "satu nomor kebanyakan", send(storeOrder("5000", m{"phone": phone}, want1(tea, 1))), 422, "TOO_MANY")
	no := x.order(storeOrder("5000", nil, want1(tea, 1)))
	passed(t, x.do("POST", "/store/orders/"+no.Id.String()+"/reject", m{"reason": "Lagi tutup"}))
	s := read[contract.ShopOrderState](t, x.buyer("POST", "/orders/status", m{"id": no.Id, "key": secretKey}))
	is(t, "alasannya sampai", []any{s.Status, *s.Reason}, []any{"rejected", "Lagi tutup"})
	is(t, "stok sesudah semuanya", x.stock("Teh"), "9")
	x.balanced()

	x.do("POST", "/store/open", m{"open": false})
	want(t, "toko ditutup", send(storeOrder("5000", nil, want1(tea, 1))), 422, "SHOP_CLOSED")

	n := newNews(t, x.shop)
	force(t, `UPDATE store_requests SET created_at = now() - interval '31 days' WHERE tenant_id = $1`, x.tenant)
	n.sweep(noon())
	is(t, "yang selesai dilupakan", scalar[int](t, `SELECT count(*) FROM store_requests WHERE tenant_id = $1 AND sealed_buyer IS NOT NULL`, x.tenant), 1)
}

// payStore mengirim kabar bayar seperti penyedia: tanpa sesi dan tanpa Origin.
func payStore(door http.Handler, ref, amount, key string) *httptest.ResponseRecorder {
	body, _ := json.Marshal(m{"ref": ref, "amount": amount, "status": "paid"})
	r := httptest.NewRequest("POST", "/v1/shop-payments/fake", strings.NewReader(string(body)))
	r.RemoteAddr = newIP() + ":1000"
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-Fake-Signature", storefront.FakePayer{Key: key}.Sign(body))
	w := httptest.NewRecorder()
	door.ServeHTTP(w, r)
	return w
}

func TestStorePayments(t *testing.T) {
	x := newMall(t)
	tea := x.add("Teh", "pcs", "5000", "20", nil)
	passed(t, x.show(tea, nil))
	x.launch().own()
	online := func() (contract.ShopOrderState, string) {
		o := x.order(storeOrder("5000", m{"pay": "online"}, want1(tea, 1)))
		if o.Payment == nil || o.Payment.Qr == nil {
			t.Fatal("tidak ada QR", o)
		}
		return o, strings.Split(*o.Payment.Qr, "|")[1]
	}
	state := func(o contract.ShopOrderState) contract.ShopOrderState {
		return read[contract.ShopOrderState](t, x.buyer("POST", "/orders/status", m{"id": o.Id, "key": secretKey}))
	}
	o, ref := online()
	want(t, "belum bayar", x.accept(o.Id, m{"total": "5000"}), 422, "NOT_PAID")
	want(t, "tanda tangan palsu", payStore(x.door, ref, "5000", strings.Repeat("z", 40)), 403, "BAD_SIGNATURE")
	is(t, "masih belum", state(o).Paid, false)
	for _, w := range together(4, func(int) *httptest.ResponseRecorder { return payStore(x.door, ref, "5000", storePayKey) }) {
		is(t, "kabar diulang", w.Code, 204)
	}
	is(t, "lunas", state(o).Paid, true)
	is(t, "satu kabar ke pemilik", scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND kind = 'toko_pesan'`, x.tenant), 1)
	want(t, "batal sesudah bayar", x.buyer("POST", "/orders/cancel", m{"id": o.Id, "key": secretKey}), 422, "ALREADY_PAID")
	passed(t, x.accept(o.Id, m{"total": "5000"}))
	is(t, "uangnya tercatat sekali", scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1 AND kind = 'order_payment' AND total = 5000`, x.tenant), 1)
	is(t, "tidak masuk laci", x.drawer(), "0")

	less, ref := online()
	is(t, "jumlah beda", payStore(x.door, ref, "1", storePayKey).Code, 204)
	is(t, "ditandai buat dicek", []any{state(less).Paid, state(less).Payment.Status}, []any{false, "check"})
	want(t, "kurang bayar diterima", x.accept(less.Id, m{"total": "5000"}), 422, "NOT_PAID")

	gone, ref := online()
	passed(t, x.buyer("POST", "/orders/cancel", m{"id": gone.Id, "key": secretKey}))
	is(t, "bayar sesudah batal", payStore(x.door, ref, "5000", storePayKey).Code, 204)
	is(t, "tetap kelihatan", state(gone).Payment.Status, "check")

	// Penyedianya belum ada: pilihannya tidak tampil dan tidak bisa dipaksa.
	plain := x
	plain.door = siteDoor(t)
	page := read[contract.ShopPage](t, plain.buyer("GET", "", nil))
	is(t, "tersembunyi", []any{page.Orders, page.PayOnline, page.CourierRates}, []any{true, false, false})
	want(t, "dipaksa", plain.buyer("POST", "/orders", storeOrder("5000", m{"pay": "online"}, want1(tea, 1))), 422, "PAYMENT_CLOSED")
	is(t, "kabar tanpa penyedia", payStore(plain.door, ref, "5000", storePayKey).Code, 404)
	x.balanced()
}

func TestStoreCourier(t *testing.T) {
	x := newMall(t)
	tea := x.add("Teh", "pcs", "5000", "20", nil)
	passed(t, x.show(tea, m{"weight": 600}))
	x.launch()
	link := m{"key": "kunci-kurir-sangat-rahasia", "contact": "Warung", "phone": "081299990000", "address": "Jalan Mawar 1", "postal_code": "50111"}
	want(t, "sambung tanpa fitur tambahan", x.do("PUT", "/store/courier", link), 403, "ADDON_REQUIRED")
	x.own()
	w := x.do("PUT", "/store/courier", link)
	st := read[contract.Store](t, w)
	if strings.Contains(w.Body.String(), "sangat-rahasia") {
		t.Error("kunci kurirnya dikirim balik")
	}
	is(t, "kuncinya terkunci", scalar[int](t, `SELECT count(*) FROM store_couriers WHERE tenant_id = $1 AND position('rahasia'::bytea in sealed_key) > 0`, x.tenant), 0)
	quote := m{"lines": []m{want1(tea, 2)}, "receive": "parcel", "area": "", "postal_code": "10110"}
	q := read[contract.ShopQuote](t, x.buyer("POST", "/quote", quote))
	is(t, "tarifnya", []any{len(*q.Rates), (*q.Rates)[0].Fee, q.Shipping == nil}, []any{2, "18000", true})
	pick := m{"company": "tiruan", "service": "reguler"}
	want(t, "kurir karangan", x.buyer("POST", "/quote", with(quote, m{"courier": m{"company": "x", "service": "gratis"}})), 400, "INVALID_INPUT")
	parcel := m{"receive": "parcel", "postal_code": "10110", "courier": pick}
	want(t, "ongkir dikarang", x.buyer("POST", "/orders", storeOrder("10000", parcel, want1(tea, 2))), 422, "TOTAL_CHANGED")
	o := x.order(storeOrder("28000", parcel, want1(tea, 2)))
	ship := func() *httptest.ResponseRecorder {
		return x.do("POST", "/store/orders/"+o.Id.String()+"/shipment", m{"weight_grams": 1200})
	}
	want(t, "kirim sebelum diterima", ship(), 422, "NOT_ACCEPTED")
	passed(t, x.accept(o.Id, m{"total": "28000"}))
	yes := 0
	for _, w := range together(4, func(int) *httptest.ResponseRecorder { return ship() }) {
		if w.Code == 200 {
			yes++
		} else {
			want(t, "kurir dobel", w, 422, "ALREADY_DONE")
		}
	}
	is(t, "kurirnya dipesan sekali", []any{yes, scalar[int](t, `SELECT count(*) FROM store_shipments WHERE tenant_id = $1`, x.tenant)}, []any{1, 1})
	ref := scalar[string](t, `SELECT reference FROM store_shipments WHERE tenant_id = $1`, x.tenant)
	hook := func(path string) int {
		r := httptest.NewRequest("POST", path, strings.NewReader(`{"order_id":"`+ref+`","status":"delivered"}`))
		r.RemoteAddr = newIP() + ":1000"
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		x.door.ServeHTTP(w, r)
		return w.Code
	}
	path := strings.TrimPrefix(*st.CourierHook, "https://api.test")
	is(t, "alamat kabar dikarang", hook(path[:len(path)-1]+"x"), 404)
	status := func() string {
		return scalar[string](t, `SELECT status FROM store_shipments WHERE tenant_id = $1`, x.tenant)
	}
	is(t, "belum berubah", status(), "booked")
	is(t, "kabar asli", hook(path), 204)
	is(t, "sampai", status(), "done")
	ok204(t, "dilepas", x.do("DELETE", "/store/courier", nil))
}

func TestStoreChat(t *testing.T) {
	x := newMall(t)
	passed(t, x.show(x.add("Teh", "pcs", "5000", "20", nil), nil))
	x.launch().own()
	id := uuid.New()
	say := func(chat uuid.UUID, key, text string) *httptest.ResponseRecorder {
		return x.buyer("POST", "/chats", m{"id": chat, "key": key, "name": "Sari", "message_id": uuid.New(), "text": text})
	}
	passed(t, say(id, secretKey, "Masih ada kak"))
	passed(t, say(id, secretKey, "Halo"))
	want(t, "nebeng obrolan orang", say(id, strings.Repeat("x", 40), "Aku siapa"), 404, "NOT_FOUND")
	want(t, "baca obrolan orang", x.buyer("POST", "/chats/read", m{"id": id, "key": strings.Repeat("x", 40)}), 404, "NOT_FOUND")
	is(t, "isinya terkunci", scalar[int](t, `SELECT count(*) FROM store_messages WHERE tenant_id = $1 AND position('Masih'::bytea in sealed_text) > 0`, x.tenant), 0)
	told := func() int {
		return scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND kind = 'toko_chat'`, x.tenant)
	}
	is(t, "satu rentetan satu kabar", told(), 1)
	list := read[contract.StoreChats](t, x.do("GET", "/store/chats", nil))
	is(t, "belum dibaca", []any{list.Items[0].Unread, list.Items[0].Last, x.store().UnreadChats}, []any{2, "Halo", 1})
	path := "/store/chats/" + id.String()
	ok204(t, "dibaca", x.do("POST", path+"/read", nil))
	is(t, "tandanya hilang", x.store().UnreadChats, 0)
	passed(t, say(id, secretKey, "Kak"))
	is(t, "rentetan baru dikabari lagi", told(), 2)
	reply := m{"id": uuid.New(), "text": "Masih, kak"}
	passed(t, x.do("POST", path+"/messages", reply))
	passed(t, x.do("POST", path+"/messages", reply))
	chat := read[contract.ShopChat](t, x.buyer("POST", "/chats/read", m{"id": id, "key": secretKey}))
	is(t, "yang dilihat pembeli", []any{len(chat.Messages), chat.Messages[3].From, chat.Messages[3].Text}, []any{4, "shop", "Masih, kak"})
	said := []string{"Masih ada kak", "Halo", "Kak", "Masih, kak"}
	for i := range 50 {
		said = append(said, fmt.Sprint("Jawaban ", i))
		passed(t, x.do("POST", path+"/messages", m{"id": uuid.New(), "text": said[len(said)-1]}))
		// Diberi jarak, supaya tidak dianggap bertubi-tubi.
		force(t, `UPDATE store_messages SET created_at = created_at - interval '10 seconds' WHERE tenant_id = $1`, x.tenant)
	}
	texts := func(c contract.StoreChatMessages) (out []string) {
		for _, v := range c.Items {
			out = append(out, v.Text)
		}
		return out
	}
	page := read[contract.StoreChatMessages](t, x.do("GET", path+"/messages", nil))
	is(t, "yang terbaru paling bawah", texts(page), said[4:])
	page = read[contract.StoreChatMessages](t, x.do("GET", path+"/messages?cursor="+*page.Next, nil))
	is(t, "yang sebelumnya nyambung di atasnya", texts(page), said[:4])
	is(t, "habis", page.Next == nil, true)
	rival := newMall(t)
	want(t, "dibaca usaha lain", rival.do("GET", path+"/messages", nil), 404, "NOT_FOUND")

	ok204(t, "blokir", x.do("POST", path+"/block", m{"blocked": true}))
	want(t, "yang diblokir", say(id, secretKey, "Halo"), 422, "CHAT_CLOSED")
	ok204(t, "buka blokir", x.do("POST", path+"/block", m{"blocked": false}))
	last := 0
	for range 14 {
		w := client{ip: newIP(), on: x.door, rush: true}.do("POST", "/v1/shops/"+x.slug+"/chats", encode(m{"id": id, "key": secretKey, "name": "Sari", "message_id": uuid.New(), "text": "spam"}))
		last = w.Code
	}
	is(t, "kebanyakan dalam semenit", last, 429)

	n := newNews(t, x.shop)
	force(t, `UPDATE store_chats SET last_at = now() - interval '91 days' WHERE tenant_id = $1`, x.tenant)
	n.sweep(noon())
	is(t, "chat lama dihapus", scalar[int](t, `SELECT count(*) FROM store_messages WHERE tenant_id = $1`, x.tenant), 0)
}

// Tiap chat bunyi di HP penjual, menggantikan yang lama, dan berhenti kalau dibiarkan menumpuk.
func TestStoreChatRingsEachTime(t *testing.T) {
	x := newMall(t)
	passed(t, x.show(x.add("Teh", "pcs", "5000", "20", nil), nil))
	x.launch().own()
	n := newNews(t, x.shop)
	n.register(n.client, "token-toko")
	id := uuid.New()
	say := func() {
		passed(t, x.buyer("POST", "/chats", m{"id": id, "key": secretKey, "name": "Sari", "message_id": uuid.New(), "text": "Masih ada kak"}))
		n.deliver()
		force(t, `UPDATE store_messages SET created_at = created_at - interval '2 minutes' WHERE tenant_id = $1`, x.tenant)
	}
	rang := func() int { return n.push.count("token-toko") }
	say()
	say()
	say()
	is(t, "tiga chat tiga bunyi", rang(), 3)
	got := n.push.got["token-toko"]
	is(t, "yang lama diganti", row(got[1].ID == got[0].ID, got[2].ID == got[0].ID), row(true, true))
	is(t, "loncengnya satu baris", row(len(n.inbox(n.client).Items), n.inbox(n.client).Unread), row(1, 1))
	place := read[contract.NotificationPlace](t, n.client.do("GET", "/v1/me/notifications/"+got[0].ID.String(), ""))
	is(t, "yang ditekan menunjuk chatnya", row(place.SubjectId != nil && *place.SubjectId == id), row(true))
	want(t, "orang lain menekan nomor yang sama", signup(t, "kelontong", 1).client.do("GET", "/v1/me/notifications/"+got[0].ID.String(), ""), 404, "NOT_FOUND")
	for _, p := range got {
		if s := p.Title + p.Body; strings.Contains(s, "Sari") || strings.Contains(s, "Masih") {
			t.Error("nama atau isi chat ikut ke Google:", s)
		}
	}
	read[contract.UnreadCount](t, n.do("POST", "~/notifications/read", m{"ids": []uuid.UUID{got[0].ID}}))
	say()
	is(t, "lonceng kebaca, chatnya belum", row(rang(), n.inbox(n.client).Unread), row(4, 1))
	for range 18 {
		say()
	}
	is(t, "sampai puluhan tetap bunyi", rang(), 22)
	ok204(t, "dibaca", x.do("POST", "/store/chats/"+id.String()+"/read", nil))
	say()
	is(t, "sesudah dibaca bunyi lagi", rang(), 23)
	is(t, "rentetan baru, nomor baru", n.push.got["token-toko"][22].ID == got[0].ID, false)

	// Angka di menunya: toko dihitung dari yang menunggu, menu lain dari kabar yang belum dibaca.
	menus := func(c client) string {
		v := read[contract.UnreadCount](t, n.as(c, "GET", "~/notifications/unread", nil))
		return fmt.Sprint(v.Menus, v.StoreOrders, v.StoreChats)
	}
	clerk, stocker := x.hire(t, "Dewi", x.role(t, "cashier"), x.outlets[0]), x.hire(t, "Tono", x.role(t, "inventory"), x.outlets[0])
	is(t, "satu chat menunggu", menus(n.client), "[{1 toko_online}] 0 1")
	read[contract.UnreadCount](t, n.do("POST", "~/notifications/read", m{"menu": "toko_online"}))
	is(t, "loncengnya dibuka, chatnya tetap menunggu", row(n.inbox(n.client).Unread, menus(n.client)), row(0, "[{1 toko_online}] 0 1"))
	is(t, "kasir yang ngurus toko ikut lihat", menus(clerk.client), "[{1 toko_online}] 0 1")
	is(t, "yang nggak ngurus toko", menus(stocker.client), "[] 0 0")
	ok204(t, "dibuka", x.do("POST", "/store/chats/"+id.String()+"/read", nil))
	is(t, "sudah dibaca, angkanya hilang", menus(n.client), "[] 0 0")
	say()

	// Yang lama belum dibaca diingatkan sekali, bukan tengah malam, dan tidak kalau sudah dibalas.
	remind := func(at time.Time, waited string) int {
		force(t, `UPDATE store_chats SET last_at = $2::timestamptz - $3::interval WHERE tenant_id = $1`, x.tenant, at, waited)
		was := rang()
		n.sweep(at)
		n.deliver()
		return rang() - was
	}
	is(t, "baru setengah jam", remind(noon(), "30 minutes"), 0)
	is(t, "tengah malam", remind(dayAt(23), "2 hours"), 0)
	is(t, "sudah sejam lebih", remind(noon(), "61 minutes"), 1)
	is(t, "cukup sekali", remind(noon(), "3 hours"), 0)
	say()
	ok204(t, "dibaca lagi", x.do("POST", "/store/chats/"+id.String()+"/read", nil))
	is(t, "dibaca tapi belum dibalas", remind(noon(), "2 hours"), 1)
	say()
	passed(t, x.do("POST", "/store/chats/"+id.String()+"/messages", m{"id": uuid.New(), "text": "Masih, kak"}))
	is(t, "yang sudah dibalas", remind(noon(), "2 hours"), 0)
}

// Chat sampai lewat sambungan yang terbuka, dan tiap pembeli cuma mendengar percakapannya sendiri.
func TestStoreChatIsLive(t *testing.T) {
	x := newMall(t)
	passed(t, x.show(x.add("Teh", "pcs", "5000", "20", nil), nil))
	x.launch().own()
	ctx, stop := context.WithCancel(context.Background())
	d, err := db.Open(ctx, appURL)
	if err != nil {
		t.Fatal(err)
	}
	hub, over := live.New(), make(chan struct{})
	go func() { hub.Run(ctx, d); close(over) }()
	srv := httptest.NewServer(api.NewHandler(storeConfig(), d, industry.NewSet(d.MaxConns(), all.Modules), hub))
	t.Cleanup(func() { hub.Close(); srv.Close(); stop(); <-over; d.Close() })
	st := station{srv.URL, hub, d}
	st.wait(t, func() bool {
		s, err := hub.Join(live.Place{}, "cek", func(string) bool { return false })
		if err == nil {
			s.Leave()
		}
		return err == nil
	})
	mine, other := uuid.New(), uuid.New()
	say := func(id uuid.UUID) {
		passed(t, x.buyer("POST", "/chats", m{"id": id, "key": secretKey, "name": "Sari", "message_id": uuid.New(), "text": "Halo"}))
	}
	say(mine)
	say(other)
	listen := func(path string, id uuid.UUID, key string) ear {
		r, _ := http.NewRequestWithContext(ctx, "POST", srv.URL+"/v1/shops/"+x.slug+path, strings.NewReader(encode(m{"id": id, "key": key})))
		r.Header.Set("Origin", siteOrigin)
		r.Header.Set("Content-Type", "application/json")
		res, err := http.DefaultClient.Do(r)
		if err != nil {
			t.Fatal(err)
		}
		e := ear{status: res.StatusCode, news: make(chan string, 100), close: func() { res.Body.Close() }}
		if res.StatusCode == 200 {
			go func() {
				defer close(e.news)
				for b := bufio.NewScanner(res.Body); b.Scan(); {
					if v, ok := strings.CutPrefix(b.Text(), "data: "); ok {
						e.news <- v
					}
				}
			}()
		}
		return e
	}
	hear := func(id uuid.UUID, key string) ear { return listen("/chats/changes", id, key) }
	is(t, "kunci salah", hear(mine, strings.Repeat("x", 40)).status, 404)
	a, b := hear(mine, secretKey), hear(other, secretKey)
	staff := st.listen(t, x.client, x.at("/changes"))
	is(t, "tersambung", []any{a.status, b.status, staff.status}, []any{200, 200, 200})
	passed(t, x.do("POST", "/store/chats/"+mine.String()+"/messages", m{"id": uuid.New(), "text": "Siap"}))
	a.hears(t, "pembelinya", "chat:"+mine.String())
	staff.hears(t, "stafnya", "chat:"+mine.String())
	b.quiet(t, "pembeli lain")
	hear(mine, secretKey)
	hear(mine, secretKey)
	is(t, "sambungan kebanyakan", hear(mine, secretKey).status, 429)

	// Halaman pesanan pembeli berubah begitu dijawab dan tiap tahapnya maju. Pesanan orang lain tidak terdengar.
	tea := x.add("Teh Tarik", "pcs", "5000", "20", nil)
	passed(t, x.show(tea, nil))
	first, second := x.order(storeOrder("5000", nil, want1(tea, 1))), x.order(storeOrder("5000", nil, want1(tea, 1)))
	is(t, "kunci pesanan salah", listen("/orders/changes", first.Id, strings.Repeat("x", 40)).status, 404)
	is(t, "pesanan dibuka lewat jalur chat", hear(first.Id, secretKey).status, 404)
	one, two := listen("/orders/changes", first.Id, secretKey), listen("/orders/changes", second.Id, secretKey)
	is(t, "pesanannya tersambung", []any{one.status, two.status}, []any{200, 200})
	taken := read[contract.StoreOrder](t, x.accept(first.Id, m{"total": string(first.Total.String())}))
	one.hears(t, "diterima", "pesan:"+first.Id.String())
	work := func() string {
		v := read[contract.UnreadCount](t, x.do("GET", "~/notifications/unread", nil))
		return fmt.Sprint(v.StoreOrders, v.StoreReady, v.Menus)
	}
	is(t, "satu nunggu dijawab ditambah satu chat, satu tinggal diproses", work(), "1 1 [{1 pesanan} {2 toko_online}]")
	passed(t, x.act(x.client, x.board("pesanan", "open")[0], "move", m{"to": (*read[contract.ShopOrderState](t, x.buyer("POST", "/orders/status", m{"id": first.Id, "key": secretKey})).Stages)[1]}))
	is(t, "yang mulai diproses hilang dari angka", work(), "1 0 [{2 toko_online}]")
	is(t, "tahapnya memang dari pesanan yang diterima", *taken.OrderId, x.board("pesanan", "open")[0].Id)
	one.hears(t, "tahapnya maju", "pesan:"+first.Id.String())
	two.quiet(t, "pesanan orang lain")
}

// Penjual menekan Terima tepat waktu pembelinya menekan Batal. Yang menang selalu satu, dan yang kalah tidak meninggalkan bekas.
func TestStoreAcceptRacesCancel(t *testing.T) {
	x := newMall(t)
	tea := x.add("Teh", "pcs", "5000", "100", nil)
	passed(t, x.show(tea, nil))
	x.launch().own()
	won := map[string]int{}
	for i := range 16 {
		o := x.order(storeOrder("5000", nil, want1(tea, 1)))
		force(t, `UPDATE store_requests SET created_at = created_at - interval '1 hour', phone_key = sha256($2::text::bytea) WHERE tenant_id = $1 AND id = $3`, x.tenant, fmt.Sprint(i), o.Id)
		out := together(2, func(n int) *httptest.ResponseRecorder {
			// Menerima lebih lama dari membatalkan, jadi batalnya ditekan di titik yang berbeda-beda selama penerimaannya jalan.
			if n == 1 {
				time.Sleep(time.Duration(i*5) * time.Millisecond)
			}
			if n == 0 {
				return x.accept(o.Id, m{"total": "5000"})
			}
			return x.buyer("POST", "/orders/cancel", m{"id": o.Id, "key": secretKey})
		})
		state := read[contract.ShopOrderState](t, x.buyer("POST", "/orders/status", m{"id": o.Id, "key": secretKey}))
		won[string(state.Status)]++
		if (out[0].Code == 200) == (out[1].Code == 200) || (out[0].Code == 200) != (state.Status == "accepted") {
			t.Fatal("dua-duanya jadi atau dua-duanya gagal:", out[0].Code, out[1].Code, out[0].Body, out[1].Body, state.Status)
		}
		if lost := out[map[bool]int{true: 1, false: 0}[out[0].Code == 200]]; lost.Code >= 500 || !strings.Contains(lost.Body.String(), "message") {
			t.Fatal("yang kalah harus dapat penjelasan:", lost.Code, lost.Body)
		}
	}
	is(t, "papan pesanan cuma berisi yang menang", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1`, x.tenant), won["accepted"])
	if won["accepted"] == 0 || won["cancelled"] == 0 {
		t.Error("ujinya belum adil, salah satu nggak pernah menang:", won)
	}
}

// Cuma situs kita dan alamat toko itu sendiri yang boleh membaca jawabannya dari browser.
func TestStoreOrigins(t *testing.T) {
	x := newMall(t)
	passed(t, x.show(x.add("Teh", "pcs", "5000", "20", nil), nil))
	x.launch()
	for from, ok := range map[string]bool{siteOrigin: true, "https://" + x.slug + ".toko.test": true, "https://lain.toko.test": false, "https://jahat.com": false, "https://" + x.slug + ".toko.test.jahat.com": false, "null": false} {
		w := knock(x.door, newIP(), from, "POST", "/v1/shops/"+x.slug+"/clicks", `{"way":"whatsapp"}`)
		is(t, from, []any{w.Code == 204, w.Header().Get("Access-Control-Allow-Origin") == from, w.Header().Get("Access-Control-Allow-Credentials")}, []any{ok, ok, ""})
	}
	w := knock(x.door, newIP(), "https://"+x.slug+".toko.test", "GET", "/v1/me", "")
	is(t, "alamat toko ke jalur lain", w.Header().Get("Access-Control-Allow-Origin"), "")
	// Toko satu tidak boleh menyentuh toko lain atau jalur masuk, walau di domain yang sama.
	for _, path := range []string{"/v1/auth/login", "/v1/shops/toko-lain/clicks", "/v1/contact"} {
		w := knock(x.door, newIP(), "https://"+x.slug+".toko.test", "POST", path, `{}`)
		is(t, "alamat toko ke "+path, []any{w.Code, w.Header().Get("Access-Control-Allow-Origin")}, []any{403, ""})
	}
	// Jalur yang naik satu tingkat tidak sampai ke toko mana pun.
	is(t, "naik tingkat", knock(x.door, newIP(), "https://"+x.slug+".toko.test", "POST", "/v1/shops/"+x.slug+"/../toko-lain/clicks", `{"way":"whatsapp"}`).Code, 404)
	want(t, "tombol ngawur", x.buyer("POST", "/clicks", m{"way": "jahat"}), 400, "INVALID_INPUT")
	is(t, "terhitung", scalar[int](t, `SELECT clicks FROM store_clicks WHERE tenant_id = $1`, x.tenant), 2)
}

// Usaha biasa bisa membeli toko online tanpa didaftarkan jadi peserta. Yang dihentikan tim tidak dibuka lagi oleh migrasinya.
func TestStorefrontIsOpen(t *testing.T) {
	ctx := context.Background()
	raw, err := os.ReadFile("../../migrations/00069_open_storefront.sql")
	if err != nil {
		t.Fatal(err)
	}
	up, down, _ := strings.Cut(strings.ReplaceAll(string(raw), "\r\n", "\n"), "-- +goose Down\n")
	tx, err := admin.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	run := func(sql string) {
		t.Helper()
		if _, err := tx.Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
	now := func() (out string) {
		t.Helper()
		if err := tx.QueryRow(ctx, `SELECT string_agg(status || ' ' || on_sale || ' ' || price || ' ' || cardinality(participants), ',') FROM addon_versions WHERE sku = 'storefront' AND is_current`).Scan(&out); err != nil {
			t.Fatal(err)
		}
		return out
	}
	is(t, "langsung dijual", now(), "public true 39000 0")
	run(down)
	is(t, "mundur", now(), "draft true 39000 0")
	run(`UPDATE addon_versions SET status = 'test', on_sale = false, participants = ARRAY[gen_random_uuid()] WHERE sku = 'storefront' AND is_current`)
	run(up)
	is(t, "dari uji coba", now(), "public true 39000 0")
	run(up)
	is(t, "diulang", now(), "public true 39000 0")
	run(`UPDATE addon_versions SET status = 'stopped', on_sale = false WHERE sku = 'storefront' AND is_current`)
	run(up)
	is(t, "yang dihentikan tetap henti", now(), "stopped false 39000 0")
}
