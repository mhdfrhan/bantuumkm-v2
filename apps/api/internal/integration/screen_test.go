//go:build integration

package integration

import (
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"testing"

	"bantuumkm/api/internal/contract"
)

func js(v any) string { b, _ := json.Marshal(v); return string(b) }

func tablet(t *testing.T) (client, string) {
	t.Helper()
	c := client{ip: newIP()}
	w := c.do("POST", "/v1/kitchen-screen/code", "")
	code := read[contract.ScreenCode](t, w).Code
	return c.enter(t, w), code
}

func (s shop) screen(c client) contract.ScreenState {
	s.t.Helper()
	return read[contract.ScreenState](s.t, c.do("GET", "/v1/kitchen-screen", ""))
}

func TestKitchenScreen(t *testing.T) {
	s := newShop(t, "kafe", 1).open("0").grown().turnOn("meja")
	tea := s.add("Es teh", "gelas", "5000", "50", m{"category": "Minuman"})
	rice := s.add("Nasi goreng", "porsi", "20000", "50", m{"category": "Makanan"})
	tab, code := tablet(t)
	is(t, "sebelum dipasang belum lihat apa-apa", s.screen(tab).Ready, false)
	add := func(c client, code, name string) string {
		return s.as(c, "POST", "/kitchen-screens", m{"code": code, "name": name}).Body.String()
	}
	wrong := "000000"
	if code == wrong {
		wrong = "000001"
	}
	want(t, "kode salah", s.do("POST", "/kitchen-screens", m{"code": wrong, "name": "Depan"}), 400, "INVALID_INPUT")
	manager := s.hire(t, "Mira", s.role(t, "manager"), s.out)
	want(t, "manajer memasang", s.as(manager.client, "POST", "/kitchen-screens", m{"code": code, "name": "Depan"}), 403, "FORBIDDEN")
	screen := read[contract.KitchenScreen](t, s.do("POST", "/kitchen-screens", m{"code": code[:3] + " " + code[3:], "name": "Dapur depan"}))
	if !strings.Contains(add(s.client, code, "Lagi"), "INVALID_INPUT") {
		t.Error("kode kepakai dua kali")
	}

	o := read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(rice, 0, "2", m{"note": "Nggak pedas"}), line(tea, 0, "1", nil)), "details": m{"meja": "4"}}))
	raw := tab.do("GET", "/v1/kitchen-screen", "").Body.String()
	for _, leak := range []string{"20000", "45000", "total", "price", "paid", "customer"} {
		if strings.Contains(raw, leak) {
			t.Errorf("layar dapur memuat %q: %s", leak, raw)
		}
	}
	state := s.screen(tab)
	is(t, "sudah terpasang", []string{state.Name, fmt.Sprint(state.Ready), fmt.Sprint(state.Categories)}, []string{"Dapur depan", "true", "[Makanan Minuman]"})
	k := state.Tickets[0]
	is(t, "isi tiketnya", []string{k.Number, k.Details["meja"], k.Lines[0].Name, k.Lines[0].Quantity.String(), *k.Lines[0].Note, *k.Lines[1].Category}, []string{o.Number, "4", "Nasi goreng", "2", "Nggak pedas", "Minuman"})
	put := func(c client, body m) string {
		w := c.do("PUT", "/v1/kitchen-screen/ticket", js(body))
		return fmt.Sprint(w.Code)
	}
	is(t, "loncat tahap", put(tab, m{"order_id": k.Id, "version": k.Version, "to": "Siap disajikan"}), "400")
	is(t, "menutup pesanan dari layar", put(tab, m{"order_id": k.Id, "version": k.Version, "to": "Tutup pesanan"}), "400")
	is(t, "tanpa perintah", put(tab, m{"order_id": k.Id, "version": k.Version}), "400")
	is(t, "centang yang nggak ada", put(tab, m{"order_id": k.Id, "version": k.Version, "ticks": []string{"7"}}), "400")

	// Dua tablet menekan bersamaan: satu yang jadi, stoknya kepotong sekali.
	var wg sync.WaitGroup
	got := make([]string, 4)
	for i := range got {
		wg.Go(func() { got[i] = put(tab, m{"order_id": k.Id, "version": k.Version, "to": "Siapkan"}) })
	}
	wg.Wait()
	is(t, "cuma satu yang jadi", strings.Count(strings.Join(got, " "), "200"), 1)
	is(t, "stok kepotong sekali", s.stock("Nasi goreng"), "48")
	k = s.screen(tab).Tickets[0]
	k = read[contract.ScreenTicket](t, tab.do("PUT", "/v1/kitchen-screen/ticket", js(m{"order_id": k.Id, "version": k.Version, "ticks": []string{"1"}})))
	is(t, "centang", k.Ticks, []string{"1"})
	k = read[contract.ScreenTicket](t, tab.do("PUT", "/v1/kitchen-screen/ticket", js(m{"order_id": k.Id, "version": k.Version, "to": "Siap disajikan"})))
	is(t, "siap di daftar kasir juga", read[contract.Order](t, s.do("GET", "/orders/"+o.Id.String(), nil)).Stage, "Siap disajikan")
	s.balanced()

	is(t, "kelihatan kapan terakhir dipakai", read[contract.KitchenScreens](t, s.do("GET", "/kitchen-screens", nil)).Items[0].LastSeenAt != nil, true)
	s.do("DELETE", "/kitchen-screens/"+screen.Id.String(), nil)
	want(t, "layar yang dicabut", tab.do("GET", "/v1/kitchen-screen", ""), 404, "SCREEN_NOT_FOUND")
	is(t, "layar yang dicabut memindah pesanan", put(tab, m{"order_id": k.Id, "version": k.Version, "to": "Siapkan"}), "404")
}

func TestKitchenScreenAttacks(t *testing.T) {
	s, x := newShop(t, "kafe", 1).open("0").grown(), newShop(t, "restoran", 1).open("0").grown()
	tea := s.add("Es teh", "gelas", "5000", "50", nil)
	theirs := x.add("Soto", "porsi", "15000", "50", nil)
	pair := func(s shop, name string) client {
		c, code := tablet(t)
		read[contract.KitchenScreen](t, s.do("POST", "/kitchen-screens", m{"code": code, "name": name}))
		return c
	}
	mine := pair(s, "Satu")
	o := read[contract.Order](t, x.do("POST", "/kitchen-orders", m{"cart": cart(line(theirs, 0, "1", nil))}))
	read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(tea, 0, "1", nil))}))
	is(t, "cuma pesanan usahanya", len(s.screen(mine).Tickets), 1)
	want(t, "memindah pesanan usaha lain", mine.do("PUT", "/v1/kitchen-screen/ticket", js(m{"order_id": o.Id, "version": o.Version, "to": "Siapkan"})), 404, "SCREEN_NOT_FOUND")

	// Kunci layar bukan sesi: tidak ada jalur lain yang terbuka.
	for _, path := range []string{"/v1/me", s.at("/sales"), s.at("/orders?module=dapur&state=open")} {
		want(t, "layar membuka "+path, mine.do("GET", path, ""), 401, "LOGIN_REQUIRED")
	}
	want(t, "kunci karangan", client{ip: newIP(), cookie: "__Host-bantu_screen=" + strings.Repeat("A", 43)}.do("GET", "/v1/kitchen-screen", ""), 404, "SCREEN_NOT_FOUND")
	want(t, "tanpa kunci", client{ip: newIP()}.do("GET", "/v1/kitchen-screen", ""), 404, "SCREEN_NOT_FOUND")
	want(t, "mencabut layar usaha lain", x.do("DELETE", "/kitchen-screens/"+read[contract.KitchenScreens](t, s.do("GET", "/kitchen-screens", nil)).Items[0].Id.String(), nil), 404, "NOT_FOUND")

	// Paling banyak lima, juga kalau dipasang bersamaan.
	var wg sync.WaitGroup
	codes := make([]string, 6)
	for i := range codes {
		_, codes[i] = tablet(t)
	}
	for i, c := range codes {
		wg.Go(func() { s.do("POST", "/kitchen-screens", m{"code": c, "name": fmt.Sprint("Layar ", i)}) })
	}
	wg.Wait()
	is(t, "paling banyak lima", len(read[contract.KitchenScreens](t, s.do("GET", "/kitchen-screens", nil)).Items), 5)

	// Kode yang sudah lewat.
	_, old := tablet(t)
	force(t, `UPDATE identity.screen_keys SET code_expires_at = now() - interval '1 second' WHERE tenant_id IS NULL`)
	want(t, "kode yang sudah lewat", x.do("POST", "/kitchen-screens", m{"code": old, "name": "Telat"}), 400, "INVALID_INPUT")

	// Menebak kode.
	for range 12 {
		x.do("POST", "/kitchen-screens", m{"code": "123456", "name": "Tebak"})
	}
	want(t, "menebak kode terus", x.do("POST", "/kitchen-screens", m{"code": "123456", "name": "Tebak"}), 429, "TOO_MANY_ATTEMPTS")
	spam := client{ip: newIP()}
	for range 40 {
		spam.do("POST", "/v1/kitchen-screen/code", "")
	}
	want(t, "minta kode terus", spam.do("POST", "/v1/kitchen-screen/code", ""), 429, "TOO_MANY_ATTEMPTS")

	// Turun paket: layarnya berhenti, daftar dapur biasa tetap jalan.
	read[any](t, s.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	want(t, "layar sesudah turun paket", mine.do("GET", "/v1/kitchen-screen", ""), 403, "PLAN_REQUIRED")
	is(t, "daftar dapur biasa", len(read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items), 1)

	// Yang memasang bukan pemilik lagi.
	y := newShop(t, "kafe", 1).open("0").grown()
	other := pair(y, "Dua")
	is(t, "masih jalan", y.screen(other).Ready, true)
	force(t, `UPDATE kitchen_screens SET created_by = $2 WHERE tenant_id = $1`, y.tenant, y.hire(t, "Koki", y.role(t, "operator"), y.out).id)
	want(t, "pemasangnya bukan pemilik", other.do("GET", "/v1/kitchen-screen", ""), 404, "SCREEN_NOT_FOUND")
}
