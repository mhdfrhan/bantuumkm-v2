//go:build integration

package integration

import (
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

// openStore menyiapkan toko online yang sudah tampil dan bisa dipesan, di jenis usaha dan cara jualan mana pun.
func openStore(t *testing.T, template string, flows ...string) (mall, contract.Product) {
	t.Helper()
	s := newShop(t, template, 1).open("0")
	if len(flows) > 0 {
		s = s.flows(flows...)
	}
	x := newMallOf(s.turnOn("toko_online"))
	tea := x.add("Teh", "pcs", "5000", "900", nil)
	passed(t, x.show(tea, nil))
	return x.launch().own(), tea
}

// Pesanan toko nggak pernah bisa selesai sebelum lunas, juga di usaha yang nggak memakai cara pesan sama sekali.
func TestStoreOrderNeverEndsUnpaid(t *testing.T) {
	for _, c := range []struct {
		template string
		flows    []string
		flow     string
	}{
		{"kelontong", nil, "T3"}, {"kelontong", []string{"T1"}, "T3"}, {"kelontong", []string{"T1", "T3"}, "T3"},
		{"kafe", []string{"M1"}, "T3"}, {"gerobak", []string{"M4"}, "T3"}, {"depot", []string{"M7", "M8"}, "T3"},
		{"bakery", []string{"M5"}, "M5"}, {"online", []string{"T4"}, "T3"}, {"bread", []string{"P1"}, "T3"},
	} {
		t.Run(c.template+fmt.Sprint(c.flows), func(t *testing.T) {
			x, tea := openStore(t, c.template, c.flows...)
			o := x.order(storeOrder("5000", nil, want1(tea, 1)))
			passed(t, x.accept(o.Id, m{"total": "5000"}))
			b := x.board("pesanan", "open")[0]
			is(t, "caranya", b.Flow != nil && *b.Flow == c.flow, true)
			is(t, "tahap yang diambil sendiri", b.Stages, "[Pesanan masuk Dikemas Siap diambil Selesai]")
			seen := read[contract.ShopOrderState](t, x.buyer("POST", "/orders/status", m{"id": o.Id, "key": secretKey}))
			is(t, "yang dilihat pembeli", *seen.Stages, "[Pesanan masuk Dikemas Siap diambil Selesai]")
			if c.flow == "M5" {
				x.next(&b, "payments", pay("1000"))
			}
			x.move(&b, "Dikemas", "Siap diambil")
			x.refuse("selesai sebelum lunas", b, "move", m{"to": "Selesai"}, 422, "NOT_PAID")
			left := "5000"
			if c.flow == "M5" {
				left = "4000"
			}
			x.next(&b, "payments", pay(left))
			x.move(&b, "Selesai")

			far := x.order(storeOrder("15000", m{"receive": "courier", "area": "Dalam kota"}, want1(tea, 1)))
			passed(t, x.accept(far.Id, m{"total": "15000"}))
			b = x.board("pesanan", "open")[0]
			is(t, "tahap yang diantar", b.Stages, "[Pesanan masuk Dikemas Dikirim Diterima Selesai]")
			x.settled()
		})
	}
}

// Pesanan yang dicatat staf tanpa cara apa pun juga harus lunas dulu.
func TestPlainOrderNeverEndsUnpaid(t *testing.T) {
	s := newShop(t, "online", 1).open("0")
	tea := s.add("Teh", "pcs", "5000", "9", nil)
	o := s.order(m{"module": "pesanan", "customer": "Bu Ani", "title": "", "lines": []m{line(tea, 0, "2", nil)}})
	is(t, "tahapnya", o.Stages, "[Pesanan masuk Dikemas Dikirim Diterima Selesai]")
	s.move(&o, "Dikemas", "Dikirim", "Diterima")
	s.refuse("selesai sebelum lunas", o, "move", m{"to": "Selesai"}, 422, "NOT_PAID")
	s.next(&o, "payments", pay("10000"))
	s.move(&o, "Selesai")
	s.settled()
}

// Harga yang diganti sesudah dipesan nggak bikin pesanannya macet. Pembelinya tetap bayar yang dia setujui.
func TestStoreKeepsAgreedPrice(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	price := func(n int) {
		force(t, `UPDATE product_units SET price = $3 WHERE tenant_id = $1 AND product_id = $2`, x.tenant, tea.Id, n)
	}
	promo := func(sql string) {
		force(t, `UPDATE products SET `+sql+` WHERE tenant_id = $1 AND id = $2`, x.tenant, tea.Id)
	}
	const none = `promo_price = NULL, promo_from = NULL, promo_until = NULL, gift_buy = NULL, gift_free = NULL, gift_from = NULL, gift_until = NULL`
	const cheap = `promo_price = 4000, promo_from = current_date - 1, promo_until = current_date + 2`
	const free = `gift_buy = 1, gift_free = 1, gift_from = current_date - 1, gift_until = current_date + 2`
	clerk := x.hire(t, "Kasir", x.role(t, "cashier"), x.outlets[0]).client
	force(t, `UPDATE role_modules SET level = 'edit' WHERE tenant_id = $1 AND role_id = $2 AND module_key IN ('toko_online', 'pesanan')`, x.tenant, x.role(t, "cashier"))
	for name, c := range map[string]struct {
		before, after func()
		total         string
	}{
		"harganya naik":              {func() {}, func() { price(7000) }, "10000"},
		"harganya turun":             {func() {}, func() { price(3000) }, "10000"},
		"promonya habis":             {func() { promo(cheap) }, func() { promo(none) }, "8000"},
		"promonya baru ada":          {func() {}, func() { promo(cheap) }, "10000"},
		"gratisnya habis":            {func() { promo(free) }, func() { promo(none) }, "5000"},
		"gratisnya baru ada":         {func() {}, func() { promo(free) }, "10000"},
		"beli minimal baru dipasang": {func() {}, func() { promo(`min_quantity = 5`) }, "10000"},
	} {
		t.Run(name, func(t *testing.T) {
			price(5000)
			promo(none + `, min_quantity = NULL`)
			c.before()
			o := x.order(storeOrder(c.total, nil, want1(tea, 2)))
			c.after()
			want(t, "total karangan", x.accept(o.Id, m{"total": "9999"}), 422, "TOTAL_CHANGED")
			// Yang menerima cuma kasir, tanpa izin ganti harga.
			got := read[contract.StoreOrder](t, x.as(clerk, "POST", "/store/orders/"+o.Id.String()+"/accept", m{"total": c.total}))
			is(t, "yang ditagih", got.Total.String(), c.total)
			b := read[contract.Order](t, x.do("GET", "/orders/"+got.OrderId.String(), nil))
			is(t, "totalnya di Pesanan", b.Total.String(), c.total)
			x.next(&b, "payments", pay(c.total))
			x.move(&b, "Dikemas", "Siap diambil", "Selesai")
			x.settled()
		})
	}

	// Barangnya dihapus sesudah dipesan: yang menerima diberi tahu harus ngapain.
	price(5000)
	promo(none + `, min_quantity = NULL`)
	o := x.order(storeOrder("5000", nil, want1(tea, 1)))
	ok204(t, "barangnya dihapus", x.do("DELETE", "/products/"+tea.Id.String(), nil))
	w := x.accept(o.Id, m{"total": "5000"})
	want(t, "terima barang yang udah dihapus", w, 422, "GOODS_GONE")
	if !strings.Contains(w.Body.String(), "Teh") || !strings.Contains(w.Body.String(), "Tolak") {
		t.Error("kalimatnya nggak jelas:", w.Body)
	}
	passed(t, x.do("POST", "/store/orders/"+o.Id.String()+"/reject", m{"reason": "Barangnya udah nggak ada"}))
}

// Pesanan dan chat yang dibiarkan diingatkan, tapi nggak berulang-ulang.
func TestStoreReminds(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	n := newNews(t, x.shop)
	noon := noon()
	told := func(kind, like string) int {
		return scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND kind = $2 AND title LIKE $3`, x.tenant, kind, like)
	}
	o := x.order(storeOrder("5000", nil, want1(tea, 1)))
	aged := func(d time.Duration) {
		force(t, `UPDATE store_requests SET created_at = $2 WHERE id = $1`, o.Id, noon.Add(-d))
		n.sweep(noon)
		n.sweep(noon)
	}
	aged(30 * time.Minute)
	is(t, "belum sejam", told("toko_pesan", "%belum dijawab%"), 0)
	aged(90 * time.Minute)
	is(t, "lewat sejam", told("toko_pesan", "%belum dijawab%"), 1)
	aged(13 * time.Hour)
	is(t, "hampir hangus", row(told("toko_pesan", "%belum dijawab%"), told("toko_pesan", "%hampir hangus%")), row(1, 1))
	is(t, "isinya kebuka di lonceng", strings.Contains(n.do("GET", "~/notifications", nil).Body.String(), "Rahasia Pembeli"), true)
	aged(25 * time.Hour)
	is(t, "yang hangus nggak diingatkan lagi", row(told("toko_pesan", "%belum dijawab%"), told("toko_pesan", "%hampir hangus%")), row(1, 1))

	id := uuid.New()
	say := func() {
		passed(t, x.buyer("POST", "/chats", m{"id": id, "key": secretKey, "name": "Sari", "message_id": uuid.New(), "text": "Masih ada kak"}))
	}
	wait := func() int {
		force(t, `UPDATE store_chats SET last_at = $2 WHERE id = $1`, id, noon.Add(-2*time.Hour))
		n.sweep(noon)
		n.sweep(noon)
		return told("toko_chat", "%belum dijawab%")
	}
	path := "/store/chats/" + id.String()
	say()
	ok204(t, "dibaca aja", x.do("POST", path+"/read", nil))
	is(t, "udah dibaca belum dibalas", wait(), 1)
	is(t, "sekali aja", wait(), 1)
	passed(t, x.do("POST", path+"/messages", m{"id": uuid.New(), "text": "Masih"}))
	is(t, "udah dibalas", wait(), 1)
	force(t, `UPDATE store_messages SET created_at = created_at - interval '2 minutes' WHERE tenant_id = $1`, x.tenant)
	say()
	is(t, "ditanya lagi", wait(), 2)
	ok204(t, "diblokir", x.do("POST", path+"/block", m{"blocked": true}))
	force(t, `UPDATE store_messages SET created_at = created_at - interval '2 minutes' WHERE tenant_id = $1`, x.tenant)
	is(t, "yang diblokir diam", wait(), 2)
}

// Batas toko: jumlah tiap barang, pesanan yang menunggu, dan pembeli yang berbagi alamat internet.
func TestStoreLimits(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	for _, n := range []int{-1, 0, 100, 1000} {
		want(t, fmt.Sprint("jumlah ", n), x.buyer("POST", "/orders", storeOrder(fmt.Sprint(5000*n), nil, want1(tea, n))), 400, "INVALID_INPUT")
	}
	passed(t, x.buyer("POST", "/orders", storeOrder("495000", nil, want1(tea, 99))))

	// Satu operator seluler dipakai banyak orang: pembeli toko lain nggak ikut ketahan.
	ip := newIP()
	from := func(x mall, p contract.Product) int {
		return client{ip: ip, on: x.door, rush: true}.do("POST", "/v1/shops/"+x.slug+"/orders", encode(storeOrder("5000", nil, want1(p, 1)))).Code
	}
	code := 0
	for range 41 {
		code = from(x, tea)
	}
	is(t, "satu alamat kebanyakan di satu toko", code, 429)
	y, coffee := openStore(t, "kelontong")
	is(t, "toko lain dari alamat yang sama", from(y, coffee), 200)

	force(t, `INSERT INTO store_requests (tenant_id, business_id, outlet_id, id, number, key_hash, phone_key, sealed_buyer, note, receive, area, pay, goods, extra, extra_name, shipping, total)
		SELECT tenant_id, business_id, outlet_id, gen_random_uuid(), 'TK-' || g, decode(md5(g::text) || md5(g::text), 'hex'), decode(md5('n' || g) || md5('m' || g), 'hex'), sealed_buyer, note, receive, area, pay, goods, extra, extra_name, shipping, total
		FROM (SELECT * FROM store_requests WHERE tenant_id = $1 LIMIT 1) r, generate_series(1, 200) g`, x.tenant)
	w := x.buyer("POST", "/orders", storeOrder("5000", nil, want1(tea, 1)))
	want(t, "toko yang kebanjiran", w, 422, "TOO_MANY")
	if !strings.Contains(w.Body.String(), "banyak banget") {
		t.Error("yang menahan bukan batas tokonya:", w.Body)
	}
}

// Uang yang dicatat nggak bisa lewat dari sisa tagihannya.
func TestOrderNeverOverpaid(t *testing.T) {
	s := newShop(t, "online", 1).open("0")
	tea := s.add("Teh", "pcs", "5000", "9", nil)
	o := s.order(m{"module": "pesanan", "customer": "Bu Ani", "title": "", "lines": []m{line(tea, 0, "2", nil)}})
	s.refuse("lebih dari totalnya", o, "payments", pay("10001"), 400, "INVALID_INPUT")
	s.next(&o, "payments", pay("4000"))
	s.refuse("lebih dari sisanya", o, "payments", pay("6001"), 400, "INVALID_INPUT")
	is(t, "lacinya cuma yang sah", s.drawer(), "4000")
	s.next(&o, "payments", pay("6000"))
	s.refuse("bayar lagi sesudah lunas", o, "payments", pay("1"), 400, "INVALID_INPUT")
	s.move(&o, "Dikemas", "Dikirim", "Diterima", "Selesai")
	s.settled()
}

// Yang dibatalkan toko beda dengan yang dibatalkan pembelinya, dan catatan dalam stafnya nggak ikut.
func TestStoreSaysWhoCancelled(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	see := func(id uuid.UUID) contract.ShopOrderState {
		return read[contract.ShopOrderState](t, x.buyer("POST", "/orders/status", m{"id": id, "key": secretKey}))
	}
	mine := x.order(storeOrder("5000", nil, want1(tea, 1)))
	passed(t, x.buyer("POST", "/orders/cancel", m{"id": mine.Id, "key": secretKey}))
	is(t, "dibatalin pembeli", string(*see(mine.Id).CancelledBy), "buyer")
	theirs := x.order(storeOrder("5000", nil, want1(tea, 1)))
	passed(t, x.accept(theirs.Id, m{"total": "5000"}))
	b := x.board("pesanan", "open")[0]
	x.next(&b, "cancel", m{"reason": "Orangnya cerewet", "used": false})
	w := x.buyer("POST", "/orders/status", m{"id": theirs.Id, "key": secretKey})
	s := read[contract.ShopOrderState](t, w)
	is(t, "dibatalin toko", []any{s.Status, string(*s.CancelledBy)}, []any{"cancelled", "shop"})
	if strings.Contains(w.Body.String(), "cerewet") {
		t.Error("catatan stafnya sampai ke pembeli:", w.Body)
	}
}

// Putusan tim sampai ke yang mengelola tokonya, sekali aja.
func TestStoreVerdictIsTold(t *testing.T) {
	x := newMall(t)
	passed(t, x.show(x.add("Teh", "pcs", "5000", "20", nil), nil))
	n, a := newNews(t, x.shop), newOffice(t).main()
	clerk := x.hire(t, "Kasir", x.role(t, "cashier"), x.outlets[0]).client
	decide := func(what, why string) {
		t.Helper()
		v := scalar[int32](t, `SELECT version FROM stores WHERE tenant_id = $1`, x.tenant)
		is(t, what, a.call("putuskanToko", x.business().Id, m{"putusan": what, "alasan": why, "versi": v}).OK, true)
		n.sweep(time.Now())
		n.sweep(time.Now())
	}
	told := func() string {
		return scalar[string](t, `SELECT coalesce(string_agg(title, '|' ORDER BY created_at), '') FROM notifications WHERE tenant_id = $1 AND kind = 'toko_dicek'`, x.tenant)
	}
	publish := func() { passed(t, x.do("POST", "/store/publish", m{"version": x.store().Version})) }
	publish()
	decide("tolak", "Fotonya pecah, ganti dulu ya")
	is(t, "ditolak", told(), "Toko online-mu perlu dibetulin")
	body := n.do("GET", "~/notifications", nil).Body.String()
	is(t, "alasannya ikut", strings.Contains(body, "Fotonya pecah"), true)
	publish()
	decide("setuju", "")
	decide("tutup", "Ada laporan penipuan")
	decide("buka", "")
	is(t, "semua putusannya", told(), "Toko online-mu perlu dibetulin|Toko online-mu udah tampil|Toko online-mu ditutup tim kami|Toko online-mu udah dibuka lagi")
	is(t, "kasir nggak ikut dapat", strings.Contains(n.kinds(clerk), "toko_dicek"), false)
}

// Fitur tambahan yang habis disebut tanggalnya, dan pesanan yang terlanjur masuk tetap bisa diterima.
func TestStoreAddonEnds(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	is(t, "masih jalan", x.store().AddonEnded == nil, true)
	o := x.order(storeOrder("5000", nil, want1(tea, 1)))
	force(t, `UPDATE addon_periods SET start_at = start_at - interval '60 days', end_at = now() - interval '1 hour' WHERE tenant_id = $1`, x.tenant)
	s := x.store()
	is(t, "udah habis", []any{s.Addon, s.AddonEnded != nil, s.WaitingOrders}, []any{false, true, int32(1)})
	want(t, "pesanan baru", x.buyer("POST", "/orders", storeOrder("5000", nil, want1(tea, 1))), 422, "SHOP_CLOSED")
	passed(t, x.accept(o.Id, m{"total": "5000"}))
	is(t, "yang belum pernah punya", newMall(t).store().AddonEnded == nil, true)
}

// Nota bayar di Riwayat tahu nomor pembelinya juga, dan cuma buat yang memang menjawab toko online.
func TestStoreReceiptKnowsTheBuyer(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	clerk := x.hire(t, "Stok", x.role(t, "inventory"), x.outlets[0]).client
	o := x.order(storeOrder("5000", nil, want1(tea, 1)))
	passed(t, x.accept(o.Id, m{"total": "5000"}))
	b := x.board("pesanan", "open")[0]
	passed(t, x.do("POST", "/orders/"+b.Id.String()+"/payments", m{"version": b.Version, "amount": "5000", "method": "cash"}))
	sale := scalar[uuid.UUID](t, `SELECT id FROM sales WHERE tenant_id = $1 AND order_id = $2 AND kind = 'order_payment'`, x.tenant, b.Id)
	link := read[contract.ReceiptLink](t, x.do("PUT", "/sales/"+sale.String()+"/link", nil))
	is(t, "nomornya ikut", link.Phone != nil && *link.Phone != "", true)
	if w := clerk.do("PUT", x.at("/sales/"+sale.String()+"/link"), ""); strings.Contains(w.Body.String(), "phone") {
		t.Error("yang nggak berhak dapat nomor pembelinya:", w.Body)
	}
}

// Masa coba nggak bisa diulang terus dari satu perangkat dengan nomor baru.
func TestTrialPerDevice(t *testing.T) {
	open(t, "kelontong")
	join := func(c client) (client, *httptest.ResponseRecorder) {
		w := c.do("POST", "/v1/auth/register", registerBody(newPhone(), goodPass, "kelontong", 1))
		if w.Code == 200 {
			c = c.enter(t, w)
		}
		return c, w
	}
	c := client{ip: newIP()}
	var w *httptest.ResponseRecorder
	for range 3 {
		c, w = join(c)
		passed(t, w)
		passed(t, c.do("POST", "/v1/auth/logout", ""))
	}
	_, w = join(c)
	want(t, "usaha keempat dari satu perangkat", w, 403, "DEVICE_SIGNUPS")
	_, w = join(client{ip: newIP()})
	passed(t, w)
}

// Yang membeli toko online nggak perlu menyalakan menunya sendiri, dan yang sengaja dimatikan sesudahnya tetap mati.
func TestStoreBoughtIsReady(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	want(t, "belum dibeli", s.do("GET", "/store", nil), 403, "FORBIDDEN")
	mall{shop: s}.own()
	passed(t, s.do("GET", "/store", nil))
}

// Tutup menghentikan pesanan, bukan pertanyaan.
func TestClosedStoreStillAnswers(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	passed(t, x.do("POST", "/store/open", m{"open": false}))
	p := read[contract.ShopPage](t, x.buyer("GET", "", nil))
	is(t, "halamannya", []any{p.Open, p.Orders, p.PayOnline, p.Chat}, []any{false, false, false, true})
	want(t, "pesan", x.buyer("POST", "/orders", storeOrder("5000", nil, want1(tea, 1))), 422, "SHOP_CLOSED")
	passed(t, x.buyer("POST", "/chats", m{"id": uuid.New(), "key": secretKey, "name": "Sari", "message_id": uuid.New(), "text": "Besok buka?"}))
}
