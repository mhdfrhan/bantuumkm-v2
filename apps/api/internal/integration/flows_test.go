//go:build integration

package integration

import (
	"fmt"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
)

/* T07-M Alur usaha */

func (s shop) business() contract.Business {
	s.t.Helper()
	return s.overview(s.t).Businesses[0]
}

func (s shop) setFlows(c client, outlet *uuid.UUID, version int32, keys ...string) *httptest.ResponseRecorder {
	s.t.Helper()
	body := m{"flows": keys, "outlet_id": outlet, "expected_version": version}
	if keys == nil {
		body["flows"] = nil
	}
	return s.as(c, "PUT", "~/flows", body)
}

// flows memasang alur seluruh usaha lewat pemiliknya.
func (s shop) flows(keys ...string) shop {
	s.t.Helper()
	if w := s.setFlows(s.client, nil, s.business().Version, keys...); w.Code != 204 {
		s.t.Fatal(keys, w.Code, w.Body)
	}
	return s
}

// goods menyiapkan satu barang seharga 10.000 dengan stok 10. Laci dibuka 100.000.
func newFlowShop(t *testing.T, template string, keys ...string) (shop, contract.Product) {
	t.Helper()
	s := newShop(t, template, 1).open("100000").flows(keys...)
	s.do("PUT", "~/modules/stok", m{"enabled": true}) // di usaha jasa stoknya baru dihitung kalau dinyalakan
	return s, s.add("Barang uji", "pcs", "10000", "10", nil)
}

// two adalah isi pesanan dua barang seharga 20.000.
func two(p contract.Product, module string, more m) m {
	return with(m{"module": module, "customer": "Bu Rina", "title": "", "lines": []m{line(p, 0, "2", nil)}}, more)
}

// walk menjalankan langkah-langkahnya: "+5000" bayar, "KODE>Tahap" harus ditolak dengan kode itu, sisanya maju ke tahap itu.
func (s shop) walk(o *contract.Order, steps ...string) {
	s.t.Helper()
	for _, x := range steps {
		if amount, ok := strings.CutPrefix(x, "+"); ok {
			s.next(o, "payments", pay(amount))
		} else if code, to, ok := strings.Cut(x, ">"); ok {
			status := 422
			if code == "INVALID_INPUT" {
				status = 400
			}
			s.refuse(*o.Flow+" ke "+to, *o, "move", m{"to": to}, status, code)
		} else {
			s.move(o, x)
		}
	}
}

// done memeriksa akhir satu kerjaan: uangnya 20.000, stoknya keluar dua, dan terhitung terjual sekali.
func (s shop) done(o contract.Order) {
	s.t.Helper()
	is(s.t, "dibayar", o.Paid, "20000")
	is(s.t, "laci", s.drawer(), "120000")
	// Usaha jasa yang tidak punya fitur stok memang tidak pernah mengurangi apa pun.
	left := "8"
	if t, _ := catalog.FindTemplate(s.business().TemplateId); !slices.Contains(t.Active(s.business().ChosenModules), "stok") {
		left = "10"
	}
	is(s.t, "stok", s.stock("Barang uji"), left)
	is(s.t, "penjualan", s.report(s.client, "period=day").Sales, "20000")
	is(s.t, "tahapnya habis", o.Stage, o.Stages[len(o.Stages)-1])
	s.settled()
}

func TestFlowSettings(t *testing.T) {
	open(t, "kafe")
	wrong := client{ip: newIP()}
	for _, bad := range []string{`["T1"]`, `["J6"]`, `["M1","M5"]`} {
		body := strings.Replace(registerBody(newPhone(), goodPass, "kafe", 1), `"template_id"`, `"flows":`+bad+`,"template_id"`, 1)
		want(t, "daftar dengan cara dari usaha lain "+bad, wrong.do("POST", "/v1/auth/register", body), 400, "INVALID_INPUT")
	}
	fresh := client{ip: newIP()}
	w := fresh.do("POST", "/v1/auth/register", strings.Replace(registerBody(newPhone(), goodPass, "kafe", 1), `"template_id"`, `"flows":["M3","M1","M3"],"template_id"`, 1))
	fresh = fresh.enter(t, w)
	id := read[contract.Me](t, fresh.do("GET", "/v1/me", "")).Memberships[0].TenantId
	is(t, "cara dari pendaftaran", read[contract.Workspace](t, fresh.do("GET", "/v1/tenants/"+id.String()+"/businesses", "")).Businesses[0].Flows, "[M3 M1]")

	s := newShop(t, "kafe", 2).open("0")
	is(t, "usaha lama belum memilih", len(s.business().Flows), 0)
	boss, k := s.hire(t, "Budi", s.role(t, "manager"), s.out), s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	for name, x := range map[string]client{"manajer": boss.client, "kasir": k.client} {
		want(t, name+" mengganti cara", s.setFlows(x, nil, s.business().Version, "M1"), 403, "FORBIDDEN")
		want(t, name+" mengganti cara cabang", s.setFlows(x, &s.out, 1, "M1"), 403, "FORBIDDEN")
	}
	want(t, "cara usaha lain", s.setFlows(s.client, nil, s.business().Version, "T1"), 400, "INVALID_INPUT")
	want(t, "tanpa pilihan", s.setFlows(s.client, nil, s.business().Version), 400, "INVALID_INPUT")
	want(t, "versi basi", s.setFlows(s.client, nil, 99, "M1"), 409, "VERSION_CONFLICT")
	other := uuid.New()
	want(t, "cabang yang tidak ada", s.setFlows(s.client, &other, 1, "M1"), 404, "NOT_FOUND")
	s.flows("M2")
	second := s.branch(1)
	if w := s.setFlows(s.client, &second.out, s.outlet(t, second.out).Version, "M3", "M1"); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "cara cabang kedua", *s.outlet(t, second.out).Flows, "[M3 M1]")
	is(t, "cabang pertama ikut usahanya", s.outlet(t, s.out).Flows == nil, true)
	is(t, "catatan siapa yang mengganti", scalar[int](t, `SELECT count(*) FROM audit_events WHERE tenant_id = $1 AND action IN ('business.flows', 'outlet.flows')`, s.tenant), 2)

	// Meja dipakai cara cabang kedua, jadi tidak bisa dimatikan. Sesudah caranya diganti baru bisa.
	want(t, "fitur yang dibutuhkan caranya", s.do("PUT", "~/modules/meja", m{"enabled": false}), 422, "STILL_USED")
	if w := s.setFlows(s.client, &second.out, s.outlet(t, second.out).Version); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "cabang kedua ikut lagi", s.outlet(t, second.out).Flows == nil, true)

	// Pindah jenis usaha: yang masih cocok tetap, yang tidak cocok diganti sarannya.
	open(t, "restoran", "gerobak")
	change := func(to string) {
		t.Helper()
		if w := s.do("PUT", "~/template", m{"template_id": to, "expected_version": s.business().Version}); w.Code != 204 {
			t.Fatal(to, w.Code, w.Body)
		}
	}
	change("gerobak")
	is(t, "cara yang masih cocok", s.business().Flows, "[M2]")
	change("restoran")
	is(t, "cara saran jenis usaha baru", s.business().Flows, "[M3]")
}

// M1 dan M2: uangnya dulu, baru dapurnya dapat tiket.
func TestFlowPayFirst(t *testing.T) {
	s, p := newFlowShop(t, "kafe", "M1", "M2")
	two := cart(line(p, 0, "2", nil))
	want(t, "dibikin sebelum dibayar", s.do("POST", "/kitchen-orders", m{"cart": two, "details": m{"meja": "4"}}), 422, "NOT_PAID")
	want(t, "dibikin sebelum dibayar, caranya disebut", s.do("POST", "/kitchen-orders", m{"cart": two, "details": m{"meja": "4"}, "flow": "M1"}), 422, "NOT_PAID")
	want(t, "cara yang tidak dipakai cabangnya", s.do("POST", "/kitchen-orders", m{"cart": two, "flow": "M3"}), 400, "INVALID_INPUT")
	want(t, "cara yang tidak dipakai di kasir", s.do("POST", "/sales", sell(two, "cash", "20000", m{"flow": "M3"})), 400, "INVALID_INPUT")
	is(t, "laci sebelum ada yang jadi", s.drawer(), "100000")
	is(t, "stok sebelum ada yang jadi", s.stock("Barang uji"), "10")
	s.sold(sell(two, "cash", "20000", detail("meja", "4")))
	o := read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items[0]
	is(t, "alur tiket", *o.Flow, "M1")
	is(t, "sudah lunas", o.Paid, "20000")
	s.move(&o, "Siap disajikan", "Serahkan", "Tutup pesanan")
	s.done(o)

	// Nomor mejanya boleh kosong. Mejanya bisa dikasih belakangan dari tiketnya.
	s.sold(sell(cart(line(p, 0, "1", nil)), "cash", "10000", nil))
	n := read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items[0]
	is(t, "bayar dulu tanpa nomor meja", fmt.Sprint(*n.Flow, " ", *n.Customer), "M1 Tanpa meja")
	want(t, "mejanya menyusul", s.do("POST", "/orders/"+n.Id.String()+"/notes", m{"version": n.Version, "details": m{"meja": "7"}}), 200, "")
	n = read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items[0]
	is(t, "sesudah dikasih meja", *n.Customer, "7")
	s.move(&n, "Siap disajikan", "Serahkan", "Tutup pesanan")

	s.sold(sell(cart(line(p, 0, "1", nil)), "cash", "10000", m{"flow": "M2"}))
	x := read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items[0]
	is(t, "ambil sendiri tanpa meja", fmt.Sprint(*x.Flow, *x.Customer), "M2Bungkus")

	// Caranya diganti. Tiket lama tetap dengan alurnya, dan masih bisa diselesaikan.
	s.flows("M3")
	s.move(&x, "Siap disajikan", "Serahkan", "Tutup pesanan")
	is(t, "alur yang sudah jalan tidak ikut berubah", *x.Flow, "M2")
	s.settled()
}

// M3: makan dulu. Nambah pesanan boleh, menutup sebelum lunas tidak.
func TestFlowPayLater(t *testing.T) {
	s, p := newFlowShop(t, "restoran", "M3", "M4")
	o := read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil)), "details": m{"meja": "4"}}))
	is(t, "alur", *o.Flow, "M3")
	s.next(&o, "lines", m{"lines": []m{line(p, 0, "1", nil)}})
	s.move(&o, "Siap disajikan", "Serahkan")
	s.refuse("ditutup sebelum lunas", o, "move", m{"to": "Tutup pesanan"}, 422, "NOT_PAID")
	s.next(&o, "payments", pay("20000"))
	s.move(&o, "Tutup pesanan")
	s.done(o)
	// M4 beres di kasir, jadi dapurnya tidak dapat tiket.
	s.sold(sell(cart(line(p, 0, "1", nil)), "cash", "10000", m{"flow": "M4"}))
	is(t, "tiket dari yang langsung dibawa", len(read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items), 0)
	want(t, "cara tanpa dapur dikirim ke dapur", s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil)), "flow": "M4"}), 422, "NOT_PAID")
	s.settled()
}

// M5: pesanan buat tanggal tertentu. Uang muka sebelum masak, lunas sebelum beres, dan yang diambil sendiri tidak lewat tahap kirim.
func TestFlowDatedOrder(t *testing.T) {
	s, p := newFlowShop(t, "katering", "M5")
	due := m{"ends_at": slot(3, 9, 0)}
	want(t, "tanpa tanggal", s.do("POST", "/orders", two(p, "pesanan", nil)), 400, "INVALID_INPUT")
	o := s.order(two(p, "pesanan", due))
	is(t, "tahap yang diambil sendiri", o.Stages, "[Pesanan masuk Dikemas Siap diambil Selesai]")
	s.refuse("masak sebelum uang muka", o, "move", m{"to": "Dikemas"}, 422, "NO_DEPOSIT")
	s.refuse("lompat sampai selesai", o, "move", m{"to": "Selesai"}, 422, "NO_DEPOSIT")
	s.refuse("lewat tahap kirim", o, "move", m{"to": "Dikirim"}, 400, "INVALID_INPUT")
	s.next(&o, "payments", pay("5000"))
	s.move(&o, "Dikemas")
	is(t, "stok sesudah dikemas", s.stock("Barang uji"), "8")
	s.move(&o, "Siap diambil")
	s.refuse("selesai sebelum lunas", o, "move", m{"to": "Selesai"}, 422, "NOT_PAID")
	s.next(&o, "payments", pay("15000"))
	s.move(&o, "Selesai")
	s.done(o)

	far := s.order(two(p, "pesanan", with(due, detail("kirim", "Jalan Mawar 4"))))
	is(t, "tahap yang diantar", far.Stages, "[Pesanan masuk Dikemas Dikirim Diterima Selesai]")
	s.next(&far, "payments", pay("1000"))
	s.move(&far, "Dikemas", "Dikirim")
	// Alamatnya dihapus di tengah jalan. Tahapnya tetap punya sebelum dan sesudah yang benar.
	edit := with(two(p, "", due), m{"details": m{}})
	delete(edit, "module")
	s.next(&far, "", edit)
	is(t, "tahap sesudah alamatnya dihapus", far.Stage+fmt.Sprint(far.Stages), "Dikirim[Pesanan masuk Dikemas Siap diambil Selesai]")
	s.walk(&far, "NOT_PAID>Selesai", "+19000", "Selesai")
	s.settled()
}

// M8: galon diantar. Alamatnya wajib, dan orang lain tidak melihatnya di status pesanan.
func TestFlowDelivered(t *testing.T) {
	s, p := newFlowShop(t, "depot", "M7", "M8")
	want(t, "tanpa alamat", s.do("POST", "/orders", two(p, "pesanan", nil)), 400, "INVALID_INPUT")
	o := s.order(two(p, "pesanan", detail("kirim", "Jalan Mawar 4")))
	is(t, "alur", *o.Flow, "M8")
	s.move(&o, "Dikemas", "Dikirim", "Diterima")
	s.refuse("beres sebelum dibayar", o, "move", m{"to": "Selesai"}, 422, "NOT_PAID")
	link := read[contract.ReceiptLink](t, s.do("POST", "/orders/"+o.Id.String()+"/link", nil))
	w := client{ip: newIP()}.do("POST", "/v1/receipts", `{"code":"`+link.Code+`"}`)
	if r := read[contract.PublicReceipt](t, w); len(*r.Progress) != 5 || strings.Contains(w.Body.String(), "Mawar") {
		t.Error("status di nota:", w.Body)
	}
	s.next(&o, "payments", pay("20000"))
	s.move(&o, "Selesai")
	s.done(o)
	want(t, "caranya diubah lewat isian", s.act(s.client, o, "", m{"customer": "X", "title": "X", "flow": "M5"}), 400, "INVALID_INPUT")
}

// Usaha yang tidak pernah memilih alur jalan persis seperti dulu.
func TestNoFlowStaysAsBefore(t *testing.T) {
	s := newShop(t, "kafe", 1).open("0")
	p := s.add("Kopi", "gelas", "10000", "10", nil)
	s.sold(sell(cart(line(p, 0, "1", nil)), "cash", "10000", nil))
	o := read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil))}))
	is(t, "tanpa alur", fmt.Sprint(o.Flow == nil, len(o.Stages)), "true 6")
	want(t, "cara yang tidak pernah dipilih", s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil)), "flow": "M3"}), 400, "INVALID_INPUT")
	is(t, "tiket", len(read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items), 2)
	s.settled()
}

// Alur yang tersimpan di kerjaan tidak bisa diganti siapa pun, juga lewat akun aplikasinya langsung.
func TestFlowIsFrozen(t *testing.T) {
	s, p := newFlowShop(t, "katering", "M5")
	o := s.order(two(p, "pesanan", m{"ends_at": slot(3, 9, 0)}))
	for _, sql := range []string{`UPDATE orders SET flow = NULL WHERE id = $1`, `UPDATE orders SET made_for = NULL WHERE id = $1`} {
		if _, err := runtime.Exec(t.Context(), sql, o.Id); err == nil || !strings.Contains(err.Error(), "permission denied") {
			t.Error("alurnya bisa diganti:", err)
		}
	}
	if slices.Contains(o.Stages, "Dikirim") || o.Total != money.Rupiah(20000) {
		t.Error("kerjaan:", o)
	}
}
