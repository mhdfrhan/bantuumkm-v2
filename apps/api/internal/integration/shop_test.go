//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
)

type m map[string]any

// busy adalah server dengan banyak koneksi, untuk menguji beberapa kasir yang benar-benar bersamaan.
var busy = sync.OnceValue(func() http.Handler {
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=12")
	if err != nil {
		panic(err)
	}
	return api.NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box, Payments: []config.Payment{{Name: "fake", Keys: []string{payKey}}}}, d, industry.NewSet(d.MaxConns(), all.Modules), nil)
})

// closedHandler adalah server yang pembayarannya belum dibuka.
var closedHandler = sync.OnceValue(func() http.Handler {
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=2")
	if err != nil {
		panic(err)
	}
	return api.NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box}, d, industry.NewSet(d.MaxConns(), all.Modules), nil)
})

type shop struct {
	owner
	t   *testing.T
	out uuid.UUID
}

func newShop(t *testing.T, template string, outlets int) shop {
	t.Helper()
	o := signup(t, template, outlets)
	return shop{o, t, o.outlets[0]}
}

func (s shop) at(path string) string {
	if strings.HasPrefix(path, "~") {
		return s.owner.at("%s", path[1:])
	}
	return s.owner.at("/outlets/%s%s", s.out, path)
}

// as menjalankan permintaan sebagai orang lain. Alamat yang diawali ~ berlaku untuk seluruh usaha, sisanya untuk cabang ini.
func (s shop) as(c client, method, path string, body any) *httptest.ResponseRecorder {
	s.t.Helper()
	raw := ""
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			s.t.Fatal(err)
		}
		raw = string(b)
	}
	if c.key == "" {
		c.key = uuid.NewString()
	}
	return c.do(method, s.at(path), raw)
}
func (s shop) do(method, path string, body any) *httptest.ResponseRecorder {
	s.t.Helper()
	return s.as(s.client, method, path, body)
}

func (s shop) open(cash string) shop {
	s.t.Helper()
	read[contract.Shift](s.t, s.do("POST", "/shifts", m{"opening_cash": cash}))
	return s
}

// add menambah barang. extra menimpa isian bawaannya.
func (s shop) add(name, unit, price, stock string, extra m) contract.Product {
	s.t.Helper()
	p := m{"kind": "goods", "name": name, "base_unit": unit, "price": price}
	for k, v := range extra {
		p[k] = v
	}
	body := m{"product": p}
	if stock != "" {
		body["stock"] = stock
	}
	return read[contract.Product](s.t, s.do("POST", "/products", body))
}

func (s shop) products() map[string]contract.Product {
	s.t.Helper()
	out := map[string]contract.Product{}
	for path := "/products"; path != ""; {
		page := read[contract.ProductPage](s.t, s.do("GET", path, nil))
		for _, p := range page.Items {
			out[p.Name] = p
		}
		if path = ""; page.Next != nil {
			path = "/products?cursor=" + *page.Next
		}
	}
	return out
}

func (s shop) stock(name string) string {
	s.t.Helper()
	p := s.products()[name]
	if p.Stock == nil {
		return "-"
	}
	return p.Stock.String()
}

// drawer adalah uang yang seharusnya ada di laci.
func (s shop) drawer() money.Rupiah {
	s.t.Helper()
	x := read[contract.ShiftState](s.t, s.do("GET", "/shift", nil))
	if x.Shift == nil || x.Shift.Closed != nil {
		return -1
	}
	return x.Shift.Expected
}

func line(p contract.Product, unit int, quantity string, extra m) m {
	out := m{"product_id": p.Id, "unit_id": p.Units[unit].Id, "quantity": quantity}
	for k, v := range extra {
		out[k] = v
	}
	return out
}

func cart(lines ...m) m { return m{"lines": lines} }

func sell(c m, method, received string, extra m) m {
	out := m{"cart": c, "method": method, "received": received}
	for k, v := range extra {
		out[k] = v
	}
	return out
}

func (s shop) sold(body m) contract.SaleResult {
	s.t.Helper()
	return read[contract.SaleResult](s.t, s.do("POST", "/sales", body))
}

func is(t *testing.T, name string, got, want any) {
	t.Helper()
	if fmt.Sprint(got) != fmt.Sprint(want) {
		t.Errorf("%s: dapat %v, harusnya %v", name, got, want)
	}
}

// balanced membandingkan stok dan laci dengan jumlah semua catatannya. Dua angka itu tidak boleh pernah beda.
func (s shop) balanced() {
	s.t.Helper()
	is(s.t, "stok yang beda dari riwayatnya", scalar[int](s.t, `SELECT count(*) FROM stock_balances b WHERE b.tenant_id = $1
		AND b.quantity <> (SELECT coalesce(sum(quantity), 0) FROM stock_movements x WHERE x.tenant_id = b.tenant_id AND x.product_id = b.product_id)`, s.tenant), 0)
	is(s.t, "stok minus", scalar[int](s.t, `SELECT count(*) FROM stock_balances WHERE tenant_id = $1 AND quantity < 0`, s.tenant), 0)
	is(s.t, "nota yang pembayarannya beda dari totalnya", scalar[int](s.t, `SELECT count(*) FROM sales x WHERE x.tenant_id = $1
		AND x.total <> (SELECT coalesce(sum(amount), 0) FROM payments p WHERE p.tenant_id = x.tenant_id AND p.sale_id = x.id)`, s.tenant), 0)
	is(s.t, "nota yang barisnya beda dari totalnya", scalar[int](s.t, `SELECT count(*) FROM sales x WHERE x.tenant_id = $1 AND EXISTS (SELECT 1 FROM sale_lines l WHERE l.tenant_id = x.tenant_id AND l.sale_id = x.id)
		AND abs(x.total - x.charged) <> (SELECT sum(l.total) FROM sale_lines l WHERE l.tenant_id = x.tenant_id AND l.sale_id = x.id)`, s.tenant), 0)
}

// POS01: beli per karung, jual per kilo, kiriman ulang bersamaan.
func TestSellByWeightOnce(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("100000")
	rice := s.add("Beras", "g", "16", "50000", m{"other_units": []m{{"name": "kg", "factor": "1000", "price": "16000"}, {"name": "karung", "factor": "25000", "price": "390000"}}, "cost": "14"})
	c := s.client
	c.on, c.key = busy(), uuid.NewString()
	body := sell(cart(line(rice, 1, "0.25", nil)), "cash", "10000", nil)
	got := make([]*httptest.ResponseRecorder, 10)
	var wg sync.WaitGroup
	for i := range got {
		wg.Go(func() { got[i] = s.as(c, "POST", "/sales", body) })
	}
	wg.Wait()
	first := read[contract.SaleResult](t, got[0])
	is(t, "total", first.Sale.Total, "4000")
	is(t, "kembalian", first.Change, "6000")
	for _, w := range got {
		if x := read[contract.SaleResult](t, w); x.Sale.Id != first.Sale.Id || x.Change != first.Change {
			t.Errorf("nota kembar: %+v", x)
		}
	}
	is(t, "stok", s.stock("Beras"), "49750")
	is(t, "laci", s.drawer(), "104000")
	is(t, "jumlah nota", scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1`, s.tenant), 1)

	// POS03: jawabannya hilang di jalan, lalu dikirim ulang belakangan.
	if x := read[contract.SaleResult](t, s.as(c, "POST", "/sales", body)); x.Sale.Id != first.Sale.Id {
		t.Error("kiriman ulang membuat nota baru")
	}
	body["received"] = "20000"
	want(t, "nomor kirim sama, isi beda", s.as(c, "POST", "/sales", body), 409, "IDEMPOTENCY_CONFLICT")
	s.balanced()
}

// POS02: dua kasir memperebutkan barang terakhir.
func TestLastItem(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	for round := range 5 {
		p := s.add(fmt.Sprintf("Sirup %d", round), "botol", "12000", "1", nil)
		var ok, short int
		var mu sync.Mutex
		var wg sync.WaitGroup
		for range 4 {
			wg.Go(func() {
				c := s.client
				c.on = busy()
				w := s.as(c, "POST", "/sales", sell(cart(line(p, 0, "1", nil)), "cash", "12000", nil))
				mu.Lock()
				defer mu.Unlock()
				if w.Code == 201 {
					ok++
				} else if strings.Contains(w.Body.String(), "OUT_OF_STOCK") {
					short++
				} else {
					t.Error(w.Code, w.Body)
				}
			})
		}
		wg.Wait()
		is(t, "yang berhasil dan yang ditolak", []int{ok, short}, []int{1, 3})
		is(t, "stok", s.stock(p.Name), "0")
	}
	is(t, "laci", s.drawer(), "60000")
	s.balanced()
}

// POS04: retur sebagian, bersamaan, dan barang rusak.
func TestReturns(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Kopi", "pcs", "3333", "10", m{"cost": "2000"})
	sale := s.sold(sell(m{"lines": []m{line(p, 0, "3", nil)}, "discount": m{"kind": "amount", "value": "1000"}}, "cash", "10000", nil)).Sale
	is(t, "total sesudah diskon", sale.Total, "8999")
	back := func(c client, n string, sellable bool) *httptest.ResponseRecorder {
		return s.as(c, "POST", "/sales/"+sale.Id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": n}}, "sellable": sellable, "reason": "Salah beli"})
	}
	want(t, "lebih dari yang dibeli", back(s.client, "4", true), 400, "INVALID_INPUT")
	want(t, "minus", back(s.client, "-1", true), 400, "INVALID_INPUT")
	var wg sync.WaitGroup
	var mu sync.Mutex
	total, done := money.Rupiah(0), 0
	for range 6 {
		wg.Go(func() {
			c := s.client
			c.on = busy()
			w := back(c, "1", true)
			mu.Lock()
			defer mu.Unlock()
			if w.Code == 201 {
				done++
				total += read[contract.Sale](t, w).Total
			}
		})
	}
	wg.Wait()
	is(t, "retur yang diterima", done, 3)
	is(t, "uang yang keluar", total, "-8999")
	is(t, "laci", s.drawer(), "0")
	is(t, "stok", s.stock("Kopi"), "10")
	want(t, "retur setelah habis", back(s.client, "1", true), 422, "ALREADY_DONE")

	sale = s.sold(sell(cart(line(p, 0, "2", nil)), "cash", "6666", nil)).Sale
	read[contract.Sale](t, back(s.client, "1", false))
	is(t, "yang rusak tidak boleh dijual lagi", s.stock("Kopi"), "8")
	is(t, "modal yang hilang tercatat", scalar[string](t, `SELECT coalesce(sum(value), 0)::text FROM stock_losses WHERE tenant_id = $1`, s.tenant), "2000")
	s.balanced()
}

// POS05: kalau satu tulisan gagal di tengah jalan, tidak ada satu pun yang tersisa.
func TestNothingPartial(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Gula", "kg", "15000", "5", nil)
	rule := "gagal_" + strings.ReplaceAll(p.Id.String(), "-", "")
	ctx := context.Background()
	if _, err := admin.Exec(ctx, fmt.Sprintf(`CREATE FUNCTION %[1]s() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN IF NEW.product_id = ''%[2]s'' THEN RAISE EXCEPTION ''sengaja gagal''; END IF; RETURN NEW; END';
		CREATE TRIGGER %[1]s BEFORE INSERT ON stock_movements FOR EACH ROW EXECUTE FUNCTION %[1]s()`, rule, p.Id)); err != nil {
		t.Fatal(err)
	}
	body, c := sell(cart(line(p, 0, "1", nil)), "cash", "15000", nil), s.client
	c.key = uuid.NewString()
	want(t, "gagal di tengah", s.as(c, "POST", "/sales", body), 503, "UNAVAILABLE")
	if _, err := admin.Exec(ctx, fmt.Sprintf(`DROP TRIGGER %[1]s ON stock_movements; DROP FUNCTION %[1]s()`, rule)); err != nil {
		t.Fatal(err)
	}
	is(t, "stok", s.stock("Gula"), "5")
	is(t, "laci", s.drawer(), "0")
	is(t, "nota", scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1`, s.tenant), 0)
	x := read[contract.SaleResult](t, s.as(c, "POST", "/sales", body))
	is(t, "nomor nota tidak bolong", x.Sale.Number, "A001")
	is(t, "stok sesudah dicoba lagi", s.stock("Gula"), "4")
	s.balanced()
}

// T03-A: satuan bertingkat memotong satu stok yang sama.
func TestUnits(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Mi instan", "pcs", "3500", "200", m{"other_units": []m{{"name": "pak", "factor": "5", "price": "17000"}, {"name": "dus", "factor": "40", "price": "130000"}}})
	x := s.sold(sell(cart(line(p, 2, "1", nil), line(p, 1, "1", nil), line(p, 0, "2", nil)), "qris", "", nil))
	is(t, "total", x.Sale.Total, "154000")
	is(t, "stok", s.stock("Mi instan"), "153")
	is(t, "QRIS tidak masuk laci", s.drawer(), "0")
	want(t, "satuan milik barang lain", s.do("POST", "/sales", sell(cart(m{"product_id": p.Id, "unit_id": uuid.New(), "quantity": "1"}), "cash", "99999", nil)), 400, "INVALID_INPUT")
	s.balanced()
}

// Harga dan total dari layar tidak pernah dipercaya.
func TestServerDecidesThePrice(t *testing.T) {
	s := newShop(t, "kelontong", 2).open("0")
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	p := s.add("Susu", "kaleng", "20000", "100", m{"cost": "15000"})
	one := cart(line(p, 0, "1", nil))
	want(t, "total di layar sudah basi", s.as(k.client, "POST", "/sales", sell(one, "cash", "20000", m{"billed": "100"})), 422, "PRICE_CHANGED")
	want(t, "uangnya kurang", s.as(k.client, "POST", "/sales", sell(one, "cash", "19999", nil)), 422, "NOT_ENOUGH")
	if w := s.as(k.client, "POST", "/sales", m{"cart": one, "method": "cash", "received": "20000", "total": "1"}); w.Code != 400 {
		t.Error("total kiriman diterima:", w.Code, w.Body)
	}
	want(t, "kasir ganti harga", s.as(k.client, "POST", "/sales", sell(cart(line(p, 0, "1", m{"price": "1000", "reason": "langganan"})), "cash", "20000", nil)), 403, "FORBIDDEN")
	big := func(v string) m {
		return m{"lines": []m{line(p, 0, "1", nil)}, "discount": m{"kind": "percent", "value": v}}
	}
	want(t, "diskon lewat batas kasir", s.as(k.client, "POST", "/sales", sell(big("50"), "cash", "20000", nil)), 422, "APPROVAL_NEEDED")
	want(t, "diskon lewat batas kasir walau masih untung", s.as(k.client, "POST", "/sales", sell(big("10"), "cash", "20000", nil)), 422, "APPROVAL_NEEDED")
	want(t, "diskon melebihi harga", s.do("POST", "/sales", sell(m{"lines": []m{line(p, 0, "1", nil)}, "discount": m{"kind": "amount", "value": "20001"}}, "cash", "20000", nil)), 422, "DISCOUNT_TOO_BIG")
	for _, q := range []string{"0", "-1", "1e3", "0.0001", "1,5", "99999999999999999999"} {
		if w := s.do("POST", "/sales", sell(cart(line(p, 0, q, nil)), "cash", "20000", nil)); w.Code != 400 && w.Code != 422 {
			t.Errorf("jumlah %q: %d %s", q, w.Code, w.Body)
		}
	}
	want(t, "barang cabang lain", shop{s.owner, t, s.outlets[1]}.open("0").do("POST", "/sales", sell(one, "qris", "", nil)), 400, "INVALID_INPUT")

	// Modal tidak pernah sampai ke kasir, di jawaban mana pun.
	for _, w := range []*httptest.ResponseRecorder{s.as(k.client, "GET", "/products", nil), s.as(k.client, "POST", "/quotes", one), s.as(k.client, "POST", "/sales", sell(one, "cash", "20000", nil)), s.as(k.client, "GET", "/sales", nil)} {
		if w.Code >= 300 || strings.Contains(w.Body.String(), "cost") || strings.Contains(w.Body.String(), "15000") {
			t.Error("modal terlihat kasir atau gagal:", w.Code, w.Body)
		}
	}
	if s.products()["Susu"].Cost == nil {
		t.Error("pemilik tidak melihat modalnya")
	}

	// Harga dan modal di nota lama tidak ikut berubah waktu barangnya diubah.
	old := scalar[string](t, `SELECT string_agg(cost::text || '/' || price::text || '/' || total::text, ',' ORDER BY sale_id, position) FROM sale_lines WHERE tenant_id = $1`, s.tenant)
	if w := s.edit(p, m{"price": "99000", "cost": "88000"}); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "nota lama sesudah modalnya diubah", scalar[string](t, `SELECT string_agg(cost::text || '/' || price::text || '/' || total::text, ',' ORDER BY sale_id, position) FROM sale_lines WHERE tenant_id = $1`, s.tenant), old)
	is(t, "modal yang dibekukan", strings.HasPrefix(old, "15000.000/20000/"), true)
	is(t, "laci", s.drawer(), "20000")
	s.balanced()
}

// Persetujuan terikat ke isi keranjang, harga, dan orangnya.
func TestApprovals(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	k, boss := s.hire(t, "Rina", s.role(t, "cashier"), s.out), s.hire(t, "Budi", s.role(t, "manager"), s.out)
	p := s.add("Teh", "dus", "100000", "10", nil)
	deal := m{"lines": []m{line(p, 0, "1", nil)}, "discount": m{"kind": "percent", "value": "15"}}
	want(t, "minta tanpa alasan", s.as(k.client, "POST", "/held-carts", m{"name": "", "cart": deal, "reason": " "}), 422, "APPROVAL_NEEDED")
	held := read[contract.HeldCart](t, s.as(k.client, "POST", "/held-carts", m{"name": "Bu Tini", "cart": deal, "reason": "Langganan lama"}))
	pay := func(c m) *httptest.ResponseRecorder {
		return s.as(k.client, "POST", "/sales", sell(c, "cash", "100000", m{"held_id": held.Id}))
	}
	want(t, "bayar sebelum disetujui", pay(deal), 422, "APPROVAL_NEEDED")
	decide := func(c client, yes bool, note string) *httptest.ResponseRecorder {
		return s.as(c, "POST", "/approvals/"+held.Id.String(), m{"approve": yes, "note": note})
	}
	want(t, "menyetujui permintaan sendiri", decide(k.client, true, ""), 403, "FORBIDDEN")
	want(t, "tolak tanpa alasan", decide(boss.client, false, ""), 400, "INVALID_INPUT")
	list := read[contract.ApprovalList](t, s.as(boss.client, "GET", "/approvals", nil)).Items
	if len(list) != 1 || !list[0].CanDecide || list[0].DiscountBp != 1500 {
		t.Fatalf("daftar permintaan: %+v", list)
	}
	if w := decide(boss.client, true, ""); w.Code != 204 {
		t.Fatal("setujui:", w.Code, w.Body)
	}
	deeper := m{"lines": []m{line(p, 0, "1", nil)}, "discount": m{"kind": "percent", "value": "40"}}
	want(t, "potongan diperbesar sesudah disetujui", pay(deeper), 422, "APPROVAL_NEEDED")
	want(t, "barangnya ditambah sesudah disetujui", pay(m{"lines": []m{line(p, 0, "5", nil)}, "discount": deal["discount"]}), 422, "APPROVAL_NEEDED")
	x := read[contract.SaleResult](t, pay(deal))
	is(t, "total", x.Sale.Total, "85000")
	if x.Sale.Approver == nil || *x.Sale.Approver != "Budi" {
		t.Error("nama yang menyetujui tidak ikut di nota")
	}
	want(t, "persetujuan dipakai dua kali", pay(deal), 422, "ALREADY_DONE")

	// Diskonnya masih dalam batas, tapi jatuhnya di bawah modal. Yang jatah diskonnya besar pun tidak bisa meloloskan permintaannya sendiri.
	thin := s.add("Gula", "kg", "20000", "10", m{"cost": "19500"})
	loss := m{"lines": []m{line(thin, 0, "1", nil)}, "discount": m{"kind": "percent", "value": "5"}}
	for name, c := range map[string]client{"kasir": k.client, "manajer": boss.client} {
		want(t, name+" jual di bawah modal", s.as(c, "POST", "/sales", sell(loss, "cash", "20000", nil)), 422, "APPROVAL_NEEDED")
	}
	own := read[contract.HeldCart](t, s.as(boss.client, "POST", "/held-carts", m{"name": "Rugi", "cart": loss, "reason": "Habisin stok"}))
	want(t, "manajer menyetujui permintaannya sendiri", s.as(boss.client, "POST", "/approvals/"+own.Id.String(), m{"approve": true, "note": ""}), 403, "FORBIDDEN")

	// Kasir mengajukan retur, manajer yang mengeluarkan uangnya.
	sale := x.Sale.Id.String()
	ask := m{"sellable": true, "reason": "Kemasannya sobek"}
	want(t, "kasir retur sendiri", s.as(k.client, "POST", "/sales/"+sale+"/returns", ask), 403, "FORBIDDEN")
	if w := s.as(k.client, "POST", "/sales/"+sale+"/return-requests", ask); w.Code != 204 {
		t.Fatal("ajukan:", w.Code, w.Body)
	}
	want(t, "ajukan dua kali", s.as(k.client, "POST", "/sales/"+sale+"/return-requests", ask), 422, "ALREADY_DONE")
	list = read[contract.ApprovalList](t, s.as(boss.client, "GET", "/approvals", nil)).Items
	path := "/approvals/" + list[0].Id.String()
	want(t, "kasir menyetujui retur", s.as(k.client, "POST", path, m{"approve": true, "note": ""}), 403, "FORBIDDEN")
	b := boss.client
	b.key = uuid.NewString()
	for range 2 {
		if w := s.as(b, "POST", path, m{"approve": true, "note": ""}); w.Code != 204 {
			t.Fatal("setujui retur:", w.Code, w.Body)
		}
	}
	is(t, "laci", s.drawer(), "0")
	is(t, "stok", s.stock("Teh"), "10")
	s.balanced()
}

// Utang, batasnya, pelunasan dari dua tempat, dan retur nota yang belum lunas.
func TestDebts(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	want(t, "utang sebelum fiturnya nyala", s.do("POST", "/sales", sell(cart(line(s.add("Garam", "pcs", "1", "5", nil), 0, "1", nil)), "credit", "", nil)), 422, "FEATURE_OFF")
	s.do("PUT", "~/modules/bayar_nanti", m{"enabled": true})
	p := s.add("Minyak", "liter", "18000", "50", nil)
	tini := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini", "phone": "081277778888", "address": "Jl. Mawar 3", "credit_limit": "100000"}))
	is(t, "nomornya rapi", *tini.Phone, "+6281277778888")
	is(t, "kontaknya terkunci di database", scalar[bool](t, `SELECT position('81277778888'::bytea IN sealed_contact) = 0 FROM customers WHERE id = $1`, tini.Id), true)
	who := func(n string) m { return m{"lines": []m{line(p, 0, n, nil)}, "customer_id": tini.Id} }
	want(t, "utang tanpa nama", s.do("POST", "/sales", sell(cart(line(p, 0, "1", nil)), "credit", "", nil)), 400, "INVALID_INPUT")
	a := s.sold(sell(who("3"), "credit", "", nil)).Sale // 54.000
	s.sold(sell(who("2"), "credit", "", m{"payments": []m{{"method": "credit", "amount": "26000"}, {"method": "cash", "amount": "10000"}}, "received": "10000"}))
	want(t, "lewat batas utang", s.do("POST", "/sales", sell(who("2"), "credit", "", nil)), 400, "INVALID_INPUT")
	pay := func(c client, n string) *httptest.ResponseRecorder {
		return s.as(c, "POST", "/customers/"+tini.Id.String()+"/payments", m{"amount": n, "method": "cash"})
	}
	want(t, "bayar lebih", pay(s.client, "80001"), 400, "INVALID_INPUT")
	var wg sync.WaitGroup
	var mu sync.Mutex
	ok := 0
	for range 4 {
		wg.Go(func() {
			c := s.client
			c.on = busy()
			w := pay(c, "50000")
			mu.Lock()
			defer mu.Unlock()
			if w.Code == 200 {
				ok++
			}
		})
	}
	wg.Wait()
	is(t, "pelunasan bersamaan", ok, 1)
	is(t, "laci", s.drawer(), "60000")
	back := read[contract.Sale](t, s.do("POST", "/sales/"+a.Id.String()+"/returns", m{"sellable": true, "reason": "Batal"}))
	is(t, "yang tunai cuma yang sudah dibayar", s.drawer(), "10000") // 54.000 dikurangi sisa utang 4.000
	is(t, "nota retur", back.Total, "-54000")
	h := read[contract.CustomerHistory](t, s.do("GET", "~/customers/"+tini.Id.String()+"/history", nil))
	is(t, "sisa utang", h.Customer.Debt, "26000")
	want(t, "hapus yang masih punya utang", s.do("DELETE", "~/customers/"+tini.Id.String(), nil), 422, "STILL_USED")
	read[contract.Customer](t, pay(s.client, "26000"))
	if w := s.do("DELETE", "~/customers/"+tini.Id.String(), nil); w.Code != 204 {
		t.Error(w.Code, w.Body)
	}
	is(t, "utang di nota sama dengan yang tercatat", scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1 AND debt <> 0`, s.tenant), 0)
	s.balanced()
}

// Tautan nota: bisa dibuka tanpa masuk, bisa dicabut, dan tidak membawa data orang.
func TestReceiptLink(t *testing.T) {
	s := newShop(t, "kelontong", 2).open("0")
	p := s.add("Roti", "pcs", "8000", "20", nil)
	tini := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini", "phone": "081277779999"}))
	sale := s.sold(sell(m{"lines": []m{line(p, 0, "2", nil)}, "customer_id": tini.Id}, "cash", "20000", nil)).Sale
	link := "/sales/" + sale.Id.String() + "/link"
	code := read[contract.ReceiptLink](t, s.do("PUT", link, nil)).Code
	is(t, "kodenya tetap", read[contract.ReceiptLink](t, s.do("PUT", link, nil)).Code, code)
	is(t, "kodenya tidak tersimpan", scalar[int](t, `SELECT count(*) FROM identity.receipt_links WHERE position($1::bytea IN code_hash) > 0`, []byte(code)), 0)
	look := func(code string) *httptest.ResponseRecorder {
		return client{ip: newIP()}.do("POST", "/v1/receipts", fmt.Sprintf(`{"code":%q}`, code))
	}
	w := look(code)
	r := read[contract.PublicReceipt](t, w)
	is(t, "total di nota", r.Total, "16000")
	for _, secret := range []string{"Tini", "0812", "Bu Uji", "stock", "cost", s.tenant.String()} {
		if strings.Contains(w.Body.String(), secret) {
			t.Errorf("nota publik membawa %q: %s", secret, w.Body)
		}
	}
	is(t, "cara bayar", *r.Payments, "[{16000 cash}]")
	is(t, "tanpa diskon", r.Discount == nil && r.Other == nil, true)
	// Yang dilihat pembeli harus bisa dijumlah sendiri, dan tidak membocorkan harga asli atau alasan tawarnya.
	for name, x := range map[string]struct {
		line      m
		cart      m
		price     string
		value     string
		cut       string
		total     string
		forbidden string
	}{
		"ditawar turun":  {m{"price": "7000", "reason": "Langganan lama"}, nil, "8000", "16000", "2000", "14000", "Langganan"},
		"ditawar naik":   {m{"price": "9000", "reason": "Titipan sales"}, nil, "9000", "18000", "", "18000", `"8000"`},
		"diskon barang":  {m{"discount": m{"kind": "amount", "value": "1000"}}, nil, "8000", "16000", "1000", "15000", "discount_"},
		"diskon di nota": {nil, m{"discount": m{"kind": "percent", "value": "10"}}, "8000", "16000", "1600", "14400", "percent"},
	} {
		cart := with(m{"lines": []m{line(p, 0, "2", x.line)}}, x.cart)
		sold := s.sold(sell(cart, "cash", "20000", nil)).Sale
		w := look(read[contract.ReceiptLink](t, s.do("PUT", "/sales/"+sold.Id.String()+"/link", nil)).Code)
		r := read[contract.PublicReceipt](t, w)
		cut := ""
		if r.Discount != nil {
			cut = r.Discount.String()
		}
		is(t, name, []string{r.Lines[0].Price.String(), r.Lines[0].Value.String(), cut, r.Total.String()}, fmt.Sprint([]string{x.price, x.value, x.cut, x.total}))
		if strings.Contains(w.Body.String(), x.forbidden) || r.Other != nil {
			t.Errorf("%s: %s", name, w.Body)
		}
	}
	s.do("PUT", "~/modules/bayar_nanti", m{"enabled": true})
	owed := s.sold(sell(m{"lines": []m{line(p, 0, "1", nil)}, "customer_id": tini.Id}, "credit", "0", nil)).Sale
	debt := read[contract.PublicReceipt](t, look(read[contract.ReceiptLink](t, s.do("PUT", "/sales/"+owed.Id.String()+"/link", nil)).Code))
	is(t, "yang bayar nanti tidak ditulis sebagai bayaran", []any{*debt.Payments, debt.Paid, debt.Total}, "[[] 0 8000]")
	want(t, "kode ngawur", look("AAAAAAAAAAAAAAAAAAAA"), 404, "RECEIPT_NOT_FOUND")
	if w := s.do("DELETE", link, nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "sesudah dicabut", look(code), 404, "RECEIPT_NOT_FOUND")
	if again := read[contract.ReceiptLink](t, s.do("PUT", link, nil)).Code; again == code {
		t.Error("kode lama hidup lagi")
	}
	want(t, "kode lama sesudah dibagikan ulang", look(code), 404, "RECEIPT_NOT_FOUND")
}

// Laci, tutup kasir, dan uang keluar.
func TestCashDrawer(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	p := s.add("Kopi", "pcs", "5000", "10", nil)
	want(t, "tunai sebelum buka kasir", s.do("POST", "/sales", sell(cart(line(p, 0, "1", nil)), "cash", "5000", nil)), 422, "SHIFT_CLOSED")
	s.open("50000")
	want(t, "buka dua kali", s.do("POST", "/shifts", m{"opening_cash": "0"}), 422, "SHIFT_OPEN")
	s.sold(sell(cart(line(p, 0, "2", nil)), "cash", "10000", nil))
	want(t, "ambil lebih dari isi laci", s.do("POST", "/cash-moves", m{"kind": "withdraw", "amount": "60001", "reason": "Setor"}), 400, "INVALID_INPUT")
	read[contract.Shift](t, s.do("POST", "/cash-moves", m{"kind": "withdraw", "amount": "20000", "reason": "Setor"}))
	want(t, "belanja lebih dari isi laci", s.do("POST", "/expenses", m{"description": "Listrik", "category": "Listrik", "amount": "99999", "method": "cash"}), 422, "CASH_SHORT")
	e := read[contract.Expense](t, s.do("POST", "/expenses", m{"description": "Es batu", "category": "Bahan", "amount": "15000", "method": "cash"}))
	is(t, "laci", s.drawer(), "25000")
	read[contract.Expense](t, s.do("POST", "/expenses/"+e.Id.String()+"/cancel", m{"reason": "Salah catat"}))
	want(t, "batalkan dua kali", s.do("POST", "/expenses/"+e.Id.String()+"/cancel", m{"reason": "Lagi"}), 422, "ALREADY_DONE")
	is(t, "laci sesudah batal", s.drawer(), "40000")
	want(t, "beda tanpa alasan", s.do("POST", "/shifts/close", m{"counted": "39000"}), 400, "INVALID_INPUT")
	x := read[contract.Shift](t, s.do("POST", "/shifts/close", m{"counted": "39000", "reason": "Kurang kembalian"}))
	is(t, "selisih", x.Closed.Counted-x.Expected, "-1000")
	is(t, "laci tertutup", s.drawer(), "-1")
	want(t, "jual tunai sesudah tutup", s.do("POST", "/sales", sell(cart(line(p, 0, "1", nil)), "cash", "5000", nil)), 422, "SHIFT_CLOSED")
	is(t, "riwayat laci", len(read[contract.ShiftPage](t, s.do("GET", "/shifts", nil)).Items), 1)
	s.balanced()
}
