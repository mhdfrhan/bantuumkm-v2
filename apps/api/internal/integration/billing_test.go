//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const payKey = "kunci-khusus-uji-kabar-bayar-32-huruf"

// force menjalankan SQL admin tanpa penjaga tabelnya. Cuma untuk memajukan waktu dan mengisi bagian tim.
func force(t *testing.T, sql string, args ...any) {
	t.Helper()
	ctx := context.Background() // dipakai juga sesudah ujinya selesai
	err := pgx.BeginFunc(ctx, admin, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL session_replication_role = replica`); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, sql, args...)
		return err
	})
	if err != nil {
		t.Fatal(sql, err)
	}
}

// later memundurkan semua masa di satu ruang usaha, seolah-olah waktunya sudah lewat sekian hari.
func (o owner) later(t *testing.T, days int) {
	t.Helper()
	force(t, `UPDATE subscriptions SET start_at = start_at - make_interval(days => $2), end_at = end_at - make_interval(days => $2), paid_from = paid_from - make_interval(days => $2) WHERE tenant_id = $1`, o.tenant, days)
	force(t, `UPDATE addon_periods SET start_at = start_at - make_interval(days => $2), end_at = end_at - make_interval(days => $2) WHERE tenant_id = $1`, o.tenant, days)
}

func forSale(t *testing.T, skus ...string) {
	t.Helper()
	force(t, `UPDATE addon_versions SET status = 'public' WHERE sku = ANY($1)`, skus)
	t.Cleanup(func() {
		force(t, `UPDATE addon_versions SET status = 'draft' WHERE sku = ANY($1) AND sku NOT IN ('outlet1', 'staff5', 'brand_receipt', 'setup', 'migration', 'storefront')`, skus)
	})
}

// notify mengirim kabar bertanda tangan seperti penyedia bayar: tanpa sesi, tanpa Origin.
func notify(on http.Handler, n billing.Notice, key string) *httptest.ResponseRecorder {
	if n.StatusCode == "" {
		n.StatusCode = "200"
	}
	n.Method, n.Currency = "qris", "IDR"
	n.Signature = billing.Sign(n, key)
	raw, _ := json.Marshal(n)
	r := httptest.NewRequest("POST", "/v1/webhooks/payments/fake", strings.NewReader(string(raw)))
	r.RemoteAddr = newIP() + ":1000"
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	on.ServeHTTP(w, r)
	return w
}

func (s shop) news(p contract.BillingPayment, status string) {
	s.t.Helper()
	if w := notify(handler, s.notice(p, status), payKey); w.Code != 204 {
		s.t.Fatal(status, w.Code, w.Body)
	}
}

func (s shop) notice(p contract.BillingPayment, status string) billing.Notice {
	return billing.Notice{OrderID: scalar[string](s.t, `SELECT order_ref FROM billing_invoices WHERE tenant_id = $1 AND id = $2`, s.tenant, p.Id), GrossAmount: p.Total.String() + ".00", Status: status}
}

func (s shop) billing() contract.Billing {
	s.t.Helper()
	return read[contract.Billing](s.t, s.do("GET", "~/billing", nil))
}

func (s shop) quote(q m) contract.BillingQuote {
	s.t.Helper()
	return read[contract.BillingQuote](s.t, s.do("POST", "~/billing/quotes", q))
}

// bill membuat tagihan dari harga yang baru dihitung.
func (s shop) bill(q m) contract.BillingPayment {
	s.t.Helper()
	return read[contract.BillingPayment](s.t, s.do("POST", "~/billing/payments", m{"request": q, "expected_total": s.quote(q).Total}))
}

func (s shop) payment(id uuid.UUID) contract.BillingPayment {
	s.t.Helper()
	return read[contract.BillingPayment](s.t, s.do("GET", "~/billing/payments/"+id.String(), nil))
}

func (s shop) buy(q m) contract.BillingPayment {
	s.t.Helper()
	p := s.bill(q)
	s.news(p, "settlement")
	p = s.payment(p.Id)
	is(s.t, "lunas", p.Status, "paid")
	is(s.t, "terpasang", p.Held, false)
	return p
}

func wantPlan(key string, months int) m { return m{"kind": "plan", "plan": key, "months": months} }

func together(n int, fn func(i int) *httptest.ResponseRecorder) []*httptest.ResponseRecorder {
	out := make([]*httptest.ResponseRecorder, n)
	var wg sync.WaitGroup
	for i := range n {
		wg.Go(func() { out[i] = fn(i) })
	}
	wg.Wait()
	return out
}

// V02: dua layar bersamaan dan kabar yang diulang tetap jadi satu tagihan, satu masa, satu jejak.
func TestOnePaymentOneBenefit(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	b := s.billing()
	is(t, "masih coba", b.Plan.Status, "trial")
	is(t, "yang dijual", slices.Sorted(slices.Values(b.Sellable)), "[brand_receipt outlet1 setup staff5 storefront]")
	q := s.quote(wantPlan("mulai", 1))
	is(t, "harga", q.Total, "69000")
	is(t, "hitung harga tidak menagih", scalar[int](t, `SELECT count(*) FROM billing_invoices WHERE tenant_id = $1`, s.tenant), 0)
	want(t, "harga dari layar", s.do("POST", "~/billing/payments", m{"request": wantPlan("mulai", 1), "expected_total": "1"}), 409, "PRICE_CHANGED")
	want(t, "harga diselipkan", s.do("POST", "~/billing/payments", m{"request": with(wantPlan("mulai", 1), m{"price": "1"}), "expected_total": "69000"}), 400, "INVALID_INPUT")

	c := s.client
	c.on = busy()
	first := s.client
	first.key = uuid.NewString()
	ids := map[string]bool{}
	for i, w := range together(8, func(i int) *httptest.ResponseRecorder {
		x := c
		if i < 4 {
			x.key = first.key
		}
		return s.as(x, "POST", "~/billing/payments", m{"request": wantPlan("mulai", 1), "expected_total": "69000"})
	}) {
		p := read[contract.BillingPayment](t, w)
		ids[p.Id.String()] = true
		is(t, "belum aktif "+string(rune('0'+i)), p.Status, "pending")
	}
	is(t, "satu tagihan", len(ids), 1)
	is(t, "satu baris", scalar[int](t, `SELECT count(*) FROM billing_invoices WHERE tenant_id = $1`, s.tenant), 1)
	p := read[contract.BillingPaymentList](t, s.do("GET", "~/billing/payments", nil)).Items[0]
	want(t, "nomor kirim lama, isi baru", s.as(first, "POST", "~/billing/payments", m{"request": wantPlan("mulai", 6), "expected_total": "369000"}), 409, "IDEMPOTENCY_CONFLICT")

	// Yang tidak boleh melunasi apa pun.
	still := func(what string) {
		t.Helper()
		is(t, what, s.payment(p.Id).Status, "pending")
		is(t, what+": paket", s.billing().Plan.Status, "trial")
	}
	n := s.notice(p, "settlement")
	want(t, "tanda tangan palsu", notify(handler, n, "kunci-tebakan"), 403, "BAD_SIGNATURE")
	want(t, "tanpa tanda tangan", client{ip: newIP()}.do("POST", "/v1/webhooks/payments/fake", `{"order_id":"`+n.OrderID+`","transaction_status":"settlement","status_code":"200","gross_amount":"69000.00"}`), 403, "BAD_SIGNATURE")
	want(t, "penyedia lain", client{ip: newIP()}.do("POST", "/v1/webhooks/payments/midtrans", `{}`), 404, "NOT_FOUND")
	evil := httptest.NewRequest("POST", "/v1/webhooks/payments/fake", strings.NewReader("{}"))
	evil.RemoteAddr = newIP() + ":1"
	evil.Header.Set("Origin", "https://jahat.contoh")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, evil)
	want(t, "dari halaman orang lain", w, 403, "BAD_ORIGIN")
	still("sesudah dipalsukan")
	is(t, "kabar palsu tidak disimpan", scalar[int](t, `SELECT count(*) FROM billing_events WHERE order_ref = $1`, n.OrderID), 0)
	less := n
	less.GrossAmount = "1.00"
	is(t, "kurang bayar dicatat", notify(handler, less, payKey).Code, 204)
	still("kurang bayar")
	lost := n
	lost.OrderID = "BU-" + uuid.NewString()
	is(t, "tagihan tak dikenal", notify(handler, lost, payKey).Code, 204)
	is(t, "tercatat", scalar[string](t, `SELECT outcome FROM billing_events WHERE order_ref = $1`, lost.OrderID), "unknown_order")
	wait := s.notice(p, "pending")
	wait.StatusCode = "201"
	is(t, "masih menunggu", notify(handler, wait, payKey).Code, 204)
	still("kabar menunggu")

	for _, w := range together(8, func(int) *httptest.ResponseRecorder { return notify(busy(), n, payKey) }) {
		is(t, "kabar ulang", w.Code, 204)
	}
	n.TransactionID = "beda" // kabar lunas kedua dengan isi yang sedikit beda
	is(t, "kabar lunas lain", notify(handler, n, payKey).Code, 204)
	s.news(p, "expire")
	s.news(p, "pending")
	is(t, "tetap lunas", s.payment(p.Id).Status, "paid")
	is(t, "satu masa", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE tenant_id = $1 AND kind = 'paid'`, s.tenant), 1)
	is(t, "satu jejak", scalar[int](t, `SELECT count(*) FROM audit_events WHERE tenant_id = $1 AND action = 'billing.paid'`, s.tenant), 1)
	b = s.billing()
	is(t, "aktif", b.Plan.Status, "active")
	is(t, "sampai", b.Plan.EndAt.Equal(*q.Until), true)
	is(t, "riwayat bayar", len(b.Payments), 1)
	want(t, "dibatalin sesudah lunas", s.do("POST", "~/billing/payments/"+p.Id.String()+"/cancel", nil), 422, "NOT_ALLOWED")
	is(t, "jejaknya terbaca", strings.Contains(s.do("GET", "~/activity", nil).Body.String(), "BantuUMKM"), true)
}

func TestWhoMayPay(t *testing.T) {
	s, x := newShop(t, "kelontong", 1), newShop(t, "kelontong", 1)
	k := s.hire(t, "Dewi", s.role(t, "manager"), s.out)
	p := s.bill(wantPlan("mulai", 1))
	pay := m{"request": wantPlan("mulai", 1), "expected_total": "69000"}
	id := uuid.NewString()
	calls := []struct {
		method, path string
		body         any
	}{
		{"GET", "~/billing", nil}, {"POST", "~/billing/quotes", wantPlan("mulai", 1)}, {"GET", "~/billing/payments", nil}, {"POST", "~/billing/payments", pay}, {"GET", "~/billing/payments/" + p.Id.String(), nil}, {"POST", "~/billing/payments/" + p.Id.String() + "/cancel", nil},
		{"PUT", "~/billing/trial-plan", m{"plan": "maju"}}, {"PUT", "~/billing/addons/" + id + "/reminder", m{"enabled": true}},
		{"GET", "~/support/tickets", nil}, {"POST", "~/support/tickets", m{"category": "Cara pakai", "title": "Halo", "body": "Mau tanya sesuatu"}}, {"POST", "~/support/tickets/" + id + "/messages", m{"body": "Halo"}}, {"POST", "~/support/tickets/" + id + "/close", nil}, {"POST", "~/support/tickets/" + id + "/offer-answer", m{"agree": true}},
		{"GET", "~/hardware/orders", nil}, {"POST", "~/hardware/orders", m{"bundles": m{}, "items": m{"hp": 1}, "address": "Jalan Mawar 10", "note": "", "sure": false}}, {"POST", "~/hardware/orders/" + id + "/actions", m{"action": "cancel"}}, {"POST", "~/hardware/orders/" + id + "/claims", m{"device": "hp", "problem": "mati total banget"}},
	}
	for _, c := range calls {
		want(t, "karyawan "+c.method+" "+c.path, s.as(k.client, c.method, c.path, c.body), 403, "FORBIDDEN")
		want(t, "usaha lain "+c.method+" "+c.path, s.as(x.client, c.method, c.path, c.body), 404, "NOT_FOUND")
		if w := s.as(client{ip: newIP()}, c.method, c.path, c.body); w.Code != 401 {
			t.Error("tanpa masuk", c.path, w.Code)
		}
	}
	want(t, "tagihan orang dari usaha sendiri", x.do("GET", "~/billing/payments/"+p.Id.String(), nil), 404, "NOT_FOUND")
	want(t, "kabar usaha lain", s.as(x.client, "GET", "~/notices", nil), 404, "NOT_FOUND")
	is(t, "karyawan tidak lihat kabar paket", len(read[contract.NoticeList](t, s.as(k.client, "GET", "~/notices", nil)).Items), 0)
	is(t, "melihat", s.do("GET", "~/billing", nil).Code, 200)
}

// Naik, turun, telat bayar, dan masa yang sudah lewat.
func TestPlanPeriods(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	try := func(key string) *httptest.ResponseRecorder {
		return s.do("PUT", "~/billing/trial-plan", m{"plan": key})
	}
	is(t, "coba Maju", read[contract.Billing](t, try("maju")).Plan.Key, "maju")
	want(t, "coba Khusus", try("khusus"), 400, "INVALID_INPUT")
	is(t, "hari cobanya tetap", scalar[bool](t, `SELECT end_at - start_at = interval '14 days' FROM subscriptions WHERE tenant_id = $1`, s.tenant), true)
	is(t, "balik ke Mulai", read[contract.Billing](t, try("mulai")).Plan.Key, "mulai")
	s.buy(wantPlan("mulai", 1))
	want(t, "coba sesudah bayar", try("maju"), 422, "NOT_ALLOWED")

	s.later(t, 24)
	up := with(wantPlan("tumbuh", 1), m{"now": true})
	q := s.quote(up)
	is(t, "ada potongan", len(q.Lines) == 2 && q.Lines[1].Amount < 0 && q.Total == 159000+q.Lines[1].Amount, true)
	s.buy(up)
	b := s.billing()
	is(t, "langsung Tumbuh", b.Plan.Key, "tumbuh")
	is(t, "satu masa yang jalan", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE tenant_id = $1 AND kind = 'paid' AND replaced_at IS NULL`, s.tenant), 1)

	// Turun paket jalan sesudah masa sekarang habis, dan yang sudah dibayar tidak bisa ditimpa paket lain.
	s.buy(wantPlan("mulai", 1))
	b = s.billing()
	is(t, "masih Tumbuh", b.Plan.Key, "tumbuh")
	is(t, "berikutnya", b.Next.Key, "mulai")
	is(t, "nyambung", b.Next.StartAt.Equal(b.Plan.EndAt), true)
	want(t, "paket lain lagi", s.do("POST", "~/billing/quotes", wantPlan("maju", 1)), 400, "INVALID_INPUT")

	days := func(at time.Time) int { return int(time.Until(at).Hours() / 24) }
	s.later(t, days(b.Next.EndAt)+2)
	b = s.billing()
	is(t, "tenggang", b.Plan.Status, "grace")
	is(t, "tetap bisa jualan", s.do("POST", "/shifts", m{"opening_cash": "0"}).Code < 300, true)
	s.buy(wantPlan("mulai", 1))
	is(t, "tiga hari tenggang tidak gratis", s.billing().Plan.StartAt.Before(time.Now().Add(-24*time.Hour)), true)

	s.later(t, 60)
	is(t, "cuma bisa dibaca", s.billing().Plan.Status, "read_only")
	s.buy(wantPlan("mulai", 1))
	b = s.billing()
	is(t, "aktif lagi dari hari ini", b.Plan.Status == "active" && time.Since(b.Plan.StartAt) < time.Minute, true)
}

// Uang yang datang di keadaan yang sudah berubah tidak pernah ditebak: dicatat, ditahan, dan tim diberi tahu.
func TestStrayMoney(t *testing.T) {
	tickets := func(s shop) []contract.Ticket {
		return read[contract.TicketList](t, s.do("GET", "~/support/tickets", nil)).Items
	}
	held := func(what string, s shop, p contract.BillingPayment) {
		t.Helper()
		now := s.payment(p.Id)
		is(t, what+": uangnya tercatat", now.Status, "paid")
		is(t, what+": ditahan", now.Held, true)
		is(t, what+": tidak memasang apa pun", scalar[int](t, `SELECT (SELECT count(*) FROM subscriptions WHERE invoice_id = $1) + (SELECT count(*) FROM addon_periods WHERE invoice_id = $1)`, p.Id), 0)
		is(t, what+": tim tahu", strings.Contains(tickets(s)[0].Title, p.Number), true)
	}
	s := newShop(t, "kelontong", 1)
	p := s.bill(wantPlan("mulai", 1))
	is(t, "dibatalin", read[contract.BillingPayment](t, s.do("POST", "~/billing/payments/"+p.Id.String()+"/cancel", nil)).Status, "cancelled")
	s.news(p, "settlement")
	held("bayar sesudah dibatalin", s, p)
	is(t, "tetap coba", s.billing().Plan.Status, "trial")

	// Yang lewat waktu di layar tapi penyedianya bilang lunas tetap dipasang.
	p = s.bill(wantPlan("mulai", 1))
	force(t, `UPDATE billing_invoices SET created_at = created_at - interval '2 days', expires_at = expires_at - interval '2 days' WHERE id = $1`, p.Id)
	is(t, "kelihatan lewat", s.payment(p.Id).Status, "expired")
	s.news(p, "settlement")
	is(t, "tetap dipasang", s.payment(p.Id).Held, false)
	is(t, "aktif", s.billing().Plan.Status, "active")

	// Uang kembali datang duluan.
	x := newShop(t, "kelontong", 1)
	p = x.bill(wantPlan("mulai", 1))
	x.news(p, "refund")
	x.news(p, "settlement")
	held("uangnya sudah kembali", x, p)

	// Potongan dari masa yang sudah berubah.
	y := newShop(t, "kelontong", 1)
	y.buy(wantPlan("mulai", 1))
	y.later(t, 30)
	p = y.bill(with(wantPlan("tumbuh", 1), m{"now": true}))
	addon := y.buy(m{"kind": "addon", "addon": "staff5", "count": 1})
	is(t, "paket dasarnya ikut", len(addon.Lines), 2)
	y.news(p, "settlement")
	held("potongannya basi", y, p)

	// Uang kembali menutup yang dibeli dan menghidupkan masa lamanya.
	z := newShop(t, "kelontong", 1)
	z.buy(wantPlan("mulai", 6))
	z.later(t, 30)
	before := z.billing().Plan.EndAt
	p = z.buy(with(wantPlan("maju", 12), m{"now": true}))
	is(t, "Maju", z.billing().Plan.Key, "maju")
	for range 2 {
		z.news(p, "refund")
	}
	b := z.billing()
	is(t, "balik ke Mulai", b.Plan.Key, "mulai")
	is(t, "masa lamanya utuh", b.Plan.EndAt.Equal(before), true)
	is(t, "dikembalikan", z.payment(p.Id).Status, "refunded")
	z.news(p, "settlement")
	is(t, "tidak hidup lagi", z.billing().Plan.Key, "mulai")
	is(t, "tiketnya satu", len(tickets(z)), 1)
	p = z.buy(m{"kind": "addon", "addon": "brand_receipt", "count": 1})
	z.news(p, "partial_refund")
	is(t, "kembali sebagian tidak mencabut", len(z.billing().Addons), 1)
	is(t, "tapi diperiksa", len(tickets(z)), 2)
	z.news(p, "refund")
	is(t, "lisensinya dicabut", len(z.billing().Addons), 0)
	z.buy(m{"kind": "addon", "addon": "brand_receipt", "count": 1})
	is(t, "boleh beli lagi", len(z.billing().Addons), 1)
	// Yang ditandai dicurigai menahan tagihan baru di jalur yang sama.
	p = z.bill(wantPlan("mulai", 1))
	n := z.notice(p, "capture")
	n.Fraud = "challenge"
	notify(handler, n, payKey)
	is(t, "dicek", z.payment(p.Id).Status, "review")
	want(t, "bayar lagi selagi dicek", z.do("POST", "~/billing/payments", m{"request": wantPlan("mulai", 6), "expected_total": "369000"}), 422, "NOT_ALLOWED")
}

// V01 dan V04: menyalakan fitur tidak menagih, dan lisensi nota selamat walau paketnya sempat habis.
func TestReceiptLicence(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	s.do("PUT", "~/modules/utang", m{"enabled": true})
	is(t, "tidak ada tagihan", scalar[int](t, `SELECT count(*) FROM billing_invoices WHERE tenant_id = $1`, s.tenant), 0)
	style := func(design string) *httptest.ResponseRecorder {
		return s.do("PATCH", "~", m{"name": "Toko", "receipt_address": "", "receipt_phone": "", "receipt_footer": "", "receipt_design": design, "expected_version": s.business().Version})
	}
	want(t, "gaya premium tanpa lisensi", style("bold"), 400, "INVALID_INPUT")
	want(t, "gaya ngawur", style("emas"), 400, "INVALID_INPUT")
	licence := m{"kind": "addon", "addon": "brand_receipt", "count": 1}
	is(t, "nota ditambah paket sebulan", s.quote(licence).Total, "118000")
	s.buy(licence)
	is(t, "gaya lembut", style("tint").Code, 204)
	is(t, "gaya lembut tampil", s.business().ReceiptDesign, "tint")
	is(t, "pasang", style("bold").Code, 204)
	is(t, "tampil", s.business().ReceiptDesign, "bold")
	want(t, "beli dua kali", s.do("POST", "~/billing/quotes", licence), 400, "INVALID_INPUT")
	p := s.add("Kopi", "pcs", "5000", "10", nil)
	sold := s.sold(sell(cart(line(p, 0, "1", nil)), "cash", "5000", nil))
	code := read[contract.ReceiptLink](t, s.do("PUT", "/sales/"+sold.Sale.Id.String()+"/link", nil)).Code
	open := func() contract.PublicReceipt {
		return read[contract.PublicReceipt](t, client{ip: newIP()}.do("POST", "/v1/receipts", `{"code":"`+code+`"}`))
	}
	is(t, "nota pembeli", *open().Design, "bold")

	other := newShop(t, "kelontong", 1)
	want(t, "usaha lain ikut pakai", other.do("PATCH", "~", m{"name": "Toko", "receipt_address": "", "receipt_phone": "", "receipt_footer": "", "receipt_design": "bold", "expected_version": other.business().Version}), 400, "INVALID_INPUT")

	s.later(t, 90)
	is(t, "paket habis, nota balik biasa", s.business().ReceiptDesign, "standard")
	is(t, "nota pembeli tetap kebuka", *open().Design, "standard")
	is(t, "lisensinya masih punya", len(s.billing().Addons), 1)
	want(t, "tidak ditawari beli lagi", s.do("POST", "~/billing/quotes", licence), 400, "INVALID_INPUT")
	s.buy(wantPlan("mulai", 1))
	is(t, "gayanya balik sendiri", s.business().ReceiptDesign, "bold")
	is(t, "dibayar sekali", scalar[int](t, `SELECT count(*) FROM billing_invoices WHERE tenant_id = $1 AND kind = 'addon'`, s.tenant), 1)
}

// V03: satu layar dapur buat satu cabang, tidak bisa dipindah atau dipakai cabang lain.
func TestOutletLicence(t *testing.T) {
	forSale(t, "kds")
	s, x := newShop(t, "kafe", 2), newShop(t, "kafe", 1)
	kds := func(ids ...uuid.UUID) m { return m{"kind": "addon", "addon": "kds", "count": 1, "outlets": ids} }
	want(t, "tanpa cabang", s.do("POST", "~/billing/quotes", kds()), 400, "INVALID_INPUT")
	want(t, "cabang orang", s.do("POST", "~/billing/quotes", kds(x.out)), 400, "INVALID_INPUT")
	want(t, "cabang dobel", s.do("POST", "~/billing/quotes", kds(s.out, s.out)), 400, "INVALID_INPUT")
	s.buy(kds(s.outlets[0]))
	b := s.billing()
	is(t, "satu hak", len(b.Addons), 1)
	is(t, "buat cabang pertama", *b.Addons[0].OutletId, s.outlets[0])
	end := *b.Addons[0].Until
	s.buy(with(kds(), m{"grant_id": b.Addons[0].Id}))
	b = s.billing()
	is(t, "perpanjang tidak menambah hak", len(b.Addons), 1)
	is(t, "disambung dari habisnya", b.Addons[0].Until.After(end.AddDate(0, 0, 27)), true)
	want(t, "perpanjang punya orang", x.do("POST", "~/billing/quotes", with(kds(), m{"grant_id": b.Addons[0].Id})), 400, "INVALID_INPUT")
	remind := func(on bool) contract.Billing {
		return read[contract.Billing](t, s.do("PUT", "~/billing/addons/"+b.Addons[0].Id.String()+"/reminder", m{"enabled": on}))
	}
	is(t, "pengingat nyala", remind(true).Addons[0].Remind, true)
	want(t, "pengingat punya orang", x.do("PUT", "~/billing/addons/"+b.Addons[0].Id.String()+"/reminder", m{"enabled": true}), 404, "NOT_FOUND")
	s.later(t, int(time.Until(*b.Addons[0].Until).Hours()/24)-1)
	is(t, "diingatkan", strings.Contains(s.do("GET", "~/notices", nil).Body.String(), "Layar dapur mau habis"), true)
}

// BILL01 dan V13: jatah yang menyusut menahan yang paling baru, tanpa menghapus siapa pun.
func TestQuotaShrinks(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	cashier := s.role(t, "cashier")
	a := s.hire(t, "Ani", cashier, s.out)
	s.hire(t, "Beni", cashier, s.out)
	s.hire(t, "Cici", cashier, s.out)
	want(t, "karyawan keempat", s.post("/staff", staffBody("Dodi", newPhone(), cashier, s.out)), 422, "QUOTA_REACHED")
	s.buy(m{"kind": "addon", "addon": "staff5", "count": 1})
	is(t, "jatah", s.billing().Plan.StaffLimit, 8)
	for range 4 {
		read[contract.Created](t, s.post("/staff", staffBody("Dodi", newPhone(), cashier, s.out)))
	}
	// Satu kursi tersisa, dua permintaan bersamaan.
	c := s.owner
	c.on = busy()
	ok := 0
	for _, w := range together(2, func(i int) *httptest.ResponseRecorder {
		return c.post("/staff", staffBody("Eka", newPhone(), cashier, s.out))
	}) {
		if w.Code == 201 {
			ok++
		} else {
			want(t, "yang kalah", w, 422, "QUOTA_REACHED")
		}
	}
	is(t, "kursi terakhir", ok, 1)

	b := s.billing()
	s.buy(wantPlan("mulai", 1)) // paketnya jalan terus, tambahan karyawannya habis
	s.later(t, int(time.Until(*b.Addons[0].Until).Hours()/24)+1)
	b = s.billing()
	is(t, "jatah susut", b.Plan.StaffLimit, 3)
	is(t, "tidak ada yang hilang", b.Staff, 8)
	is(t, "pemilik dikabari", strings.Contains(s.do("GET", "~/notices", nil).Body.String(), "kelebihan 5 orang"), true)
	newest := scalar[uuid.UUID](t, `SELECT id FROM memberships WHERE tenant_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1`, s.tenant)
	inv := read[contract.Invitation](t, s.owner.do("PUT", s.at("~/staff/"+newest.String()+"/invitation"), ""))
	k := client{ip: newIP()}
	k = k.enter(t, k.do("POST", "/v1/invitations/accept", `{"code":"`+inv.Code+`","password":"`+otherPass+`"}`))
	want(t, "yang paling baru", s.as(k, "POST", "/shifts", m{"opening_cash": "0"}), 403, "STAFF_PAUSED")
	is(t, "yang lama tetap kerja", s.as(a.client, "POST", "/shifts", m{"opening_cash": "0"}).Code < 300, true)
	is(t, "yang baru masih bisa lihat", s.as(k, "GET", "/products", nil).Code, 200)

	x := newShop(t, "kelontong", 2)
	want(t, "turun paket kelebihan cabang", x.do("POST", "~/billing/quotes", wantPlan("mulai", 1)), 400, "INVALID_INPUT")
	is(t, "cabangnya utuh", len(x.business().Outlets), 2)
	x.buy(wantPlan("tumbuh", 1))
	force(t, `UPDATE subscriptions SET outlet_limit = 1 WHERE tenant_id = $1`, x.tenant)
	x.out = x.outlets[1]
	if x.outlet(t, x.outlets[1]).Id == uuid.Nil {
		t.Fatal("cabang hilang")
	}
	codes := map[int]int{}
	for _, id := range x.outlets {
		x.out = id
		codes[x.do("POST", "/shifts", m{"opening_cash": "0"}).Code]++
	}
	is(t, "satu cabang jalan, satu ditahan", codes[422] == 1 && len(codes) == 2, true)
}

func TestCredits(t *testing.T) {
	forSale(t, "ai_message")
	s := newShop(t, "kelontong", 1)
	s.buy(m{"kind": "addon", "addon": "ai_message", "count": 1})
	is(t, "saldo", s.billing().Credits[0].Balance, 100)
	d, err := db.Open(t.Context(), appURL+"&pool_max_conns=8")
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	user := scalar[uuid.UUID](t, `SELECT user_id FROM memberships WHERE tenant_id = $1 ORDER BY created_at LIMIT 1`, s.tenant)
	use := func(op string, n int32) (again bool, err error) {
		err = workspace.Open(context.Background(), d, workspace.Caller{User: user}, s.tenant, func(ctx context.Context, w *workspace.Space) error {
			again, err = billing.UseCredit(ctx, w, s.owner.business, "ai_message", op, n)
			return err
		})
		return again, err
	}
	if _, err := use("banyak", 99); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	won := 0
	for i := range 8 {
		wg.Go(func() {
			if _, err := use("terakhir-"+string(rune('a'+i)), 1); err == nil {
				mu.Lock()
				won++
				mu.Unlock()
			} else if p := new(problem.Problem); !errors.As(err, &p) || p.Code != "CREDIT_EMPTY" {
				t.Errorf("kuota habis dijawab: %v", err)
			}
		})
	}
	wg.Wait()
	is(t, "kuota terakhir", won, 1)
	again, err := use("banyak", 99)
	is(t, "diulang tidak memotong lagi", again && err == nil, true)
	is(t, "habis, bukan minus", s.billing().Credits[0].Balance, 0)
	s.buy(m{"kind": "addon", "addon": "ai_message", "count": 2})
	is(t, "isi ulang", s.billing().Credits[0].Balance, 200)
	s.later(t, 90)
	if _, err := use("beku", 1); err == nil {
		t.Error("kuota kepakai waktu paketnya habis")
	}
	is(t, "tidak hangus", s.billing().Credits[0].Balance, 200)
}

func TestSupportAndCustom(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	ask := m{"category": "Modul khusus", "title": "Catat panen", "body": "Aku butuh catat panen tiap minggu."}
	for name, bad := range map[string]m{"kategori ngawur": {"category": "x"}, "judul kosong": {"title": " "}, "isi pendek": {"body": "halo"}} {
		want(t, name, s.do("POST", "~/support/tickets", with(ask, bad)), 400, "INVALID_INPUT")
	}
	c := s.client
	c.key, c.on = uuid.NewString(), busy()
	for _, w := range together(4, func(int) *httptest.ResponseRecorder { return s.as(c, "POST", "~/support/tickets", ask) }) {
		read[contract.Ticket](t, w)
	}
	all := read[contract.TicketList](t, s.do("GET", "~/support/tickets", nil)).Items
	is(t, "satu tiket", len(all), 1)
	id := all[0].Id.String()
	is(t, "tutup", read[contract.Ticket](t, s.do("POST", "~/support/tickets/"+id+"/close", nil)).Status, "done")
	is(t, "dibalas jadi jalan lagi", read[contract.Ticket](t, s.do("POST", "~/support/tickets/"+id+"/messages", m{"body": "Masih butuh, ya."})).Status, "working")
	want(t, "belum ada tawaran", s.do("POST", "~/support/tickets/"+id+"/offer-answer", m{"agree": true}), 404, "NOT_FOUND")

	force(t, `INSERT INTO custom_offers (tenant_id, ticket_id, name, items, rent, outlet_limit, staff_limit) VALUES ($1, $2, 'Modul panen', '{Catat panen}', 300000, 2, 5)`, s.tenant, all[0].Id)
	rent := m{"kind": "custom", "ticket_id": id}
	want(t, "ditagih sebelum siap", s.do("POST", "~/billing/quotes", rent), 422, "NOT_ALLOWED")
	is(t, "setuju", read[contract.Ticket](t, s.do("POST", "~/support/tickets/"+id+"/offer-answer", m{"agree": true})).Offer.Status, "building")
	want(t, "jawab dua kali", s.do("POST", "~/support/tickets/"+id+"/offer-answer", m{"agree": false}), 422, "NOT_ALLOWED")
	force(t, `UPDATE custom_offers SET status = 'ready' WHERE tenant_id = $1`, s.tenant)
	is(t, "sewanya dari kesepakatan", s.quote(rent).Total, "300000")
	s.buy(rent)
	b := s.billing()
	is(t, "Khusus", b.Plan.Key, "khusus")
	is(t, "jatahnya", []int32{b.Plan.OutletLimit, b.Plan.StaffLimit}, "[2 5]")
	is(t, "kesepakatannya", b.Custom.Rent, "300000")
	last := read[contract.TicketList](t, s.do("GET", "~/support/tickets", nil)).Items[0].Offer
	is(t, "jalan", []any{last.Items, last.Name, last.OutletLimit, last.Rent, last.StaffLimit, last.Status}, "[[Catat panen] Modul panen 2 300000 5 running]")
	s.buy(rent)
	is(t, "perpanjang", s.billing().Plan.EndAt.After(b.Plan.EndAt), true)
	x := newShop(t, "kelontong", 1)
	want(t, "sewa modul orang", x.do("POST", "~/billing/quotes", rent), 404, "NOT_FOUND")
}

func TestHardware(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	ask := m{"bundles": m{"ringkas": 1}, "items": m{}, "address": "Jalan Mawar 10, Makassar", "note": "", "sure": false}
	for name, bad := range map[string]m{"kosong": {"bundles": m{}}, "minus": {"bundles": m{"ringkas": -1}}, "tidak ada": {"items": m{"emas": 1}}, "alamat pendek": {"address": "Jl"}, "tanpa pasangan": {"bundles": m{}, "items": m{"kertas80": 1}}} {
		want(t, name, s.do("POST", "~/hardware/orders", with(ask, bad)), 400, "INVALID_INPUT")
	}
	o := read[contract.HardwareOrder](t, s.do("POST", "~/hardware/orders", ask))
	is(t, "belum ada harga", o.Total == nil && o.Status == "requested", true)
	is(t, "alamatnya terkunci", scalar[bool](t, `SELECT position('Mawar'::bytea IN sealed_address) = 0 FROM hardware_orders WHERE id = $1`, o.Id), true)
	path := "~/hardware/orders/" + o.Id.String()
	act := func(a string) *httptest.ResponseRecorder { return s.do("POST", path+"/actions", m{"action": a}) }
	bill := m{"kind": "hardware", "order_id": o.Id}
	want(t, "ditagih sebelum ada harga", s.do("POST", "~/billing/quotes", bill), 422, "NOT_ALLOWED")
	force(t, `UPDATE hardware_orders SET total = 1500000, status = 'quoted' WHERE id = $1`, o.Id)
	is(t, "harga dari tim", s.quote(bill).Total, "1500000")
	p := s.bill(bill)
	want(t, "dibatalin selagi tagihannya kebuka", act("cancel"), 422, "NOT_ALLOWED")
	s.news(p, "settlement")
	want(t, "dibatalin sesudah dibayar", act("cancel"), 422, "NOT_ALLOWED")
	want(t, "diterima sebelum dikirim", act("receive"), 422, "NOT_ALLOWED")
	want(t, "langkah ngawur", act("paid"), 422, "NOT_ALLOWED")
	want(t, "klaim sebelum garansi", s.do("POST", path+"/claims", m{"device": "hp", "problem": "Layarnya mati total"}), 400, "INVALID_INPUT")
	force(t, `UPDATE hardware_orders SET status = 'shipped' WHERE id = $1`, o.Id)
	act("receive")
	o = read[contract.HardwareOrder](t, act("test_print"))
	is(t, "selesai", o.Status, "done")
	is(t, "kertas tidak bergaransi", len(o.Warranties), 2)
	claim := m{"device": "hp", "problem": "Layarnya mati total"}
	is(t, "klaim", len(read[contract.HardwareOrder](t, s.do("POST", path+"/claims", claim)).Claims), 1)
	want(t, "klaim dobel", s.do("POST", path+"/claims", claim), 400, "INVALID_INPUT")
	is(t, "tidak mengganggu paket", s.billing().Plan.Status, "trial")
}

// Lapisan terakhir: akun yang boleh menulis uang pun tidak bisa memasang apa pun tanpa kabar lunas.
func TestBillingRoleIsCaged(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	p := s.bill(wantPlan("mulai", 1))
	done := s.buy(m{"kind": "addon", "addon": "staff5", "count": 1})
	try := func(sql string, args ...any) error {
		tx, err := runtime.Begin(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		defer tx.Rollback(t.Context())
		for _, q := range []string{`SELECT set_config('app.tenant_id', '` + s.tenant.String() + `', true)`, `SET LOCAL ROLE bantu_billing`} {
			if _, err := tx.Exec(t.Context(), q); err != nil {
				t.Fatal(err)
			}
		}
		_, err = tx.Exec(t.Context(), sql, args...)
		return err
	}
	const row = `INSERT INTO subscriptions (tenant_id, plan_version_id, kind, start_at, end_at, invoice_id, paid_from, price, anchor_day) VALUES ($1, 'maju-1', 'paid', now(), now() + interval '1 year', $2, now(), 1, 1)`
	for name, c := range map[string]struct {
		sql  string
		args []any
	}{
		"masa tanpa lunas":        {row, []any{s.tenant, p.Id}},
		"masa dari tagihan lama":  {row, []any{s.tenant, done.Id}},
		"masa tanpa tagihan":      {`INSERT INTO subscriptions (tenant_id, plan_version_id, kind, start_at, end_at) VALUES ($1, 'maju-1', 'paid', now(), now() + interval '1 year')`, []any{s.tenant}},
		"lunas tanpa kabar":       {`UPDATE billing_invoices SET status = 'paid', paid_at = now() WHERE id = $1`, []any{p.Id}},
		"ubah total":              {`UPDATE billing_invoices SET total = 1 WHERE id = $1`, []any{p.Id}},
		"lunas jadi menunggu":     {`UPDATE billing_invoices SET status = 'pending', paid_at = NULL WHERE id = $1`, []any{done.Id}},
		"panjangin masa":          {`UPDATE subscriptions SET end_at = end_at + interval '1 year'`, nil},
		"panjangin fitur":         {`UPDATE addon_periods SET end_at = end_at + interval '1 year'`, nil},
		"fitur dari tagihan lama": {`INSERT INTO addon_periods (tenant_id, grant_id, invoice_id, start_at) SELECT tenant_id, id, $1, now() FROM addon_grants`, []any{p.Id}},
		"kuota gratis":            {`INSERT INTO credit_entries (tenant_id, business_id, sku, operation, delta) VALUES ($1, $2, 'ai_message', 'x', 100)`, []any{s.tenant, s.owner.business}},
		"hapus tagihan":           {`DELETE FROM billing_invoices`, nil},
		"baca kasir":              {`SELECT * FROM sales`, nil},
		"baca akun orang":         {`SELECT * FROM identity.users`, nil},
	} {
		if try(c.sql, c.args...) == nil {
			t.Error(name, "tidak ditolak")
		}
	}
	if err := try(`UPDATE billing_invoices SET status = 'cancelled' WHERE id = $1`, p.Id); err != nil {
		t.Error("pembandingnya ikut gagal:", err)
	}
}

func TestPaymentClosed(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	c := s.client
	c.on = closedHandler()
	is(t, "harga tetap bisa dilihat", s.as(c, "POST", "~/billing/quotes", wantPlan("mulai", 1)).Code, 200)
	is(t, "belum dibuka", read[contract.Billing](t, s.as(c, "GET", "~/billing", nil)).Open, false)
	want(t, "bayar", s.as(c, "POST", "~/billing/payments", m{"request": wantPlan("mulai", 1), "expected_total": "69000"}), 503, "PAYMENT_CLOSED")
	is(t, "kabar bayar", notify(c.on, billing.Notice{OrderID: "x", GrossAmount: "1"}, payKey).Code, 404)
	is(t, "tidak ada tagihan", scalar[int](t, `SELECT count(*) FROM billing_invoices WHERE tenant_id = $1`, s.tenant), 0)
}
