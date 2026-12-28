//go:build integration

package integration

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
)

var sumoSecret = "whsec_" + base64.StdEncoding.EncodeToString([]byte("rahasia-uji-kabar-bayar-24"))

// sumo meniru jawaban SumoPod yang sudah dicatat dari mode ujinya, termasuk menolak nomor yang sama dua kali.
type sumo struct {
	mu   sync.Mutex
	refs map[string]int64
	last string
	down bool
	life time.Duration
}

func (s *sumo) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	var in struct {
		Order  string `json:"order_id"`
		Amount int64  `json:"amount"`
	}
	_ = json.NewDecoder(r.Body).Decode(&in)
	switch _, seen := s.refs[in.Order]; {
	case s.down:
		w.WriteHeader(503)
		return
	case seen:
		w.WriteHeader(409)
		fmt.Fprint(w, `{"code":"ALREADY_EXISTS"}`)
		return
	}
	s.refs[in.Order], s.last = in.Amount, in.Order
	fee := (in.Amount*7+999)/1000 + 300
	w.WriteHeader(201)
	fmt.Fprintf(w, `{"payment_id":%q,"order_id":%q,"amount":%d,"fee":%d,"net_amount":%d,"currency":"IDR","payment_code":"kode-uji","payment_code_type":"QR_TEXT","payment_link_url":"https://pay-sandbox.sumopod.com/pay/%s","expires_at":%q}`,
		uuid.NewString(), in.Order, in.Amount, fee, in.Amount-fee, in.Order, time.Now().Add(s.life).Format(time.RFC3339))
}

func newSumo(t *testing.T) (*sumo, http.Handler, config.Config) {
	t.Helper()
	pay := &sumo{refs: map[string]int64{}, life: 24 * time.Hour}
	srv := httptest.NewServer(pay)
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=6")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { srv.Close(); d.Close() })
	cfg := config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box, Payments: []config.Payment{{Name: "sumopod", Token: "token", Keys: []string{sumoSecret}, URL: srv.URL, Test: true}}}
	return pay, api.NewHandler(cfg, d, industry.NewSet(d.MaxConns(), all.Modules), nil), cfg
}

// tell mengirim kabar seperti SumoPod. paid adalah yang dibayar pelanggan, biayanya dipotong dari situ.
func tell(on http.Handler, secret, kind, ref, payment string, paid int64) int {
	fee := (paid*7+999)/1000 + 300
	return tellRaw(on, secret, kind, ref, payment, paid, fee, paid-fee)
}

func tellRaw(on http.Handler, secret, kind, ref, payment string, amount, fee, net int64) int {
	raw := fmt.Sprintf(`{"event_type":"payment.%s","data":{"payment_id":%q,"order_id":%q,"amount":%d,"fee":%d,"net_amount":%d,"status":%q,"payment_method":"QRIS"}}`, kind, payment, ref, amount, fee, net, kind)
	id := "msg_" + uuid.NewString()
	sig, _ := billing.SignSumoPod(secret, id, "1798210354", []byte(raw))
	r := httptest.NewRequest("POST", "/v1/webhooks/payments/sumopod", strings.NewReader(raw))
	r.RemoteAddr = newIP() + ":1000"
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("svix-id", id)
	r.Header.Set("svix-timestamp", "1798210354")
	r.Header.Set("svix-signature", sig)
	w := httptest.NewRecorder()
	on.ServeHTTP(w, r)
	return w.Code
}

// Pelanggan membayar persis harga tagihannya. Biaya QRIS-nya dicatat jadi beban BantuUMKM, sekali tiap uang masuk.
func TestSumoPodPays(t *testing.T) {
	pay, on, cfg := newSumo(t)
	s := newShop(t, "kelontong", 1)
	s.on = on
	q := s.quote(wantPlan("mulai", 1))
	is(t, "nggak ada tambahan apa-apa", q.Fee, 0)
	p := s.bill(wantPlan("mulai", 1))
	is(t, "tagihannya tanpa biaya", p.Total.String()+" "+p.Fee.String(), "69000 0")
	is(t, "yang dikirim ke SumoPod harga aslinya", pay.refs[pay.last], int64(69000))
	is(t, "barisnya tidak memuat biaya", len(p.Lines), 1)
	is(t, "kode QRIS buat halaman sendiri", p.PayCode != nil && *p.PayCode == "kode-uji" && p.PayUntil != nil, true)
	first := pay.last

	open := func(id uuid.UUID) contract.BillingPayment {
		t.Helper()
		return read[contract.BillingPayment](t, s.do("POST", "~/billing/payments/"+id.String()+"/page", nil))
	}
	// Halaman yang masih hidup dipakai lagi.
	is(t, "halamannya sama", *open(p.Id).PayUrl, *p.PayUrl)
	is(t, "satu halaman", len(pay.refs), 1)
	// Halaman habis: tagihannya tetap menunggu, lalu dibukakan yang baru dengan nomor baru.
	is(t, "kabar habis", tell(on, sumoSecret, "expired", first, "p1", 69000), 204)
	is(t, "tagihannya masih menunggu", s.payment(p.Id).Status, "pending")
	is(t, "halaman mati tidak ditawarkan", s.payment(p.Id).PayUrl == nil && s.payment(p.Id).PayCode == nil, true)
	again := open(p.Id)
	second := pay.last
	is(t, "nomornya baru", second != first && *again.PayUrl != *p.PayUrl, true)
	force(t, `UPDATE billing_invoices SET pay_until = now() + interval '1 minute' WHERE id = $1`, p.Id)
	open(p.Id)
	is(t, "yang hampir habis diganti", len(pay.refs), 3)
	third := pay.last
	is(t, "kabar gagal dari halaman lama", tell(on, sumoSecret, "failed", second, "p2", 69000), 204)
	is(t, "tidak mematikan halaman sekarang", s.payment(p.Id).PayUrl != nil, true)

	// Palsu, salah nominal, dan nomor orang lain tidak mengubah apa-apa.
	other := "whsec_" + base64.StdEncoding.EncodeToString([]byte("kunci-penyerang-yang-panjang"))
	is(t, "tanda tangan palsu", tell(on, other, "completed", third, "p3", 69000), 403)
	is(t, "nomor tidak dikenal", tell(on, sumoSecret, "completed", "BU-"+uuid.NewString(), "p4", 69000), 204)
	is(t, "kurang bayar dicatat", tell(on, sumoSecret, "completed", third, "p5", 1000), 204)
	is(t, "belum lunas", s.payment(p.Id).Status, "pending")
	is(t, "timnya tahu", scalar[int](t, `SELECT count(*) FROM support_tickets WHERE tenant_id = $1`, s.tenant), 1)

	// Nomor halaman yang mana pun tetap sah, dan kiriman ulang tidak dihitung lagi.
	for range 3 {
		is(t, "lunas", tell(on, sumoSecret, "completed", second, "p6", 69000), 204)
	}
	p = s.payment(p.Id)
	is(t, "lunas dan terpasang", string(p.Status)+" "+fmt.Sprint(p.Held)+" "+p.Fee.String(), "paid false 0")
	is(t, "satu masa", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE invoice_id = $1`, p.Id), 1)
	is(t, "sudah lunas tidak dibukakan lagi", s.do("POST", "~/billing/payments/"+p.Id.String()+"/page", nil).Code, 422)

	// Halaman satunya ikut kebayar: masanya tetap satu, uang keduanya ditandai harus dibalikin.
	is(t, "bayar dobel", tell(on, sumoSecret, "completed", third, "p7", 69000), 204)
	is(t, "kiriman ulang yang dobel", tell(on, sumoSecret, "completed", third, "p7", 69000), 204)
	is(t, "masanya tetap satu", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE invoice_id = $1`, p.Id), 1)
	is(t, "biayanya sekali tiap uang masuk, kurang bayar juga", scalar[string](t, `SELECT string_agg(outcome || ' ' || cost || ' ' || cost_exact, ', ' ORDER BY id) FROM billing_events WHERE invoice_id = $1 AND cost > 0`, p.Id), "wrong_amount 307 true, accepted 783 true")
	is(t, "uang kelebihan sekali", scalar[int](t, `SELECT count(*) FROM billing_events WHERE invoice_id = $1 AND outcome = 'extra'`, p.Id), 1)

	o := newOffice(t)
	o.svc.Pay = billing.NewGateways(cfg)
	a := o.main()
	a.fresh()
	row := got[backInvoice](a, "semua", "tagihan").of(p.Id)
	is(t, "kelebihan dan sisa", row.Lebih+" "+row.Sisa, "69000 138000")
	a.no("isian_salah", "batalkanTagihan", p.Id, "Kelebihan", false, "138001")
	a.no("isian_salah", "batalkanTagihan", p.Id, "Kelebihan", false, "-1")
	a.no("isian_salah", "batalkanTagihan", p.Id, "Kelebihan", false, "0")
	got[any](a, "batalkanTagihan", p.Id, "Bayar dua kali", false, "69000")
	is(t, "paketnya tidak ikut ditutup", string(s.payment(p.Id).Status)+" "+s.billing().Plan.Key, "paid mulai")
}

type backRow struct {
	ID, Nomor, Status, Total, Lebih, Sisa string
	Lawan                                 *string
	Balik                                 *struct{ ID, Status, Cara, Bukti string }
}

type backInvoice []backRow

func (l backInvoice) of(id uuid.UUID) (out backRow) {
	for _, x := range l {
		if x.ID == id.String() {
			out = x
		}
	}
	return out
}

func (l backInvoice) back(id uuid.UUID) (out []backRow) {
	for _, x := range l {
		if x.Lawan != nil && *x.Lawan == id.String() {
			out = append(out, x)
		}
	}
	return out
}

// Tagihan dari tim juga bisa dibayar sendiri, dan penyedia yang mati tidak menghilangkan tagihannya.
func TestSumoPodTeamInvoice(t *testing.T) {
	pay, on, _ := newSumo(t)
	s := newShop(t, "kelontong", 1)
	s.on = on
	o := newOffice(t)
	a := o.main()
	a.fresh()
	in := m{"usaha_id": s.tenant, "jatuh_tempo": o.clock.AddDate(0, 0, 7).Format("2006-01-02"), "promo": "", "jenis": "lain", "nama": "Kunjungan", "jumlah": "50000"}
	x := got[bill](a, "terbitkan", in)
	id := uuid.MustParse(x.ID)
	p := s.payment(id)
	is(t, "bisa dibayar, halamannya belum dibuka", fmt.Sprint(p.Payable, p.PayUrl == nil, p.Fee), "true true 0")
	pay.down = true
	want(t, "penyedianya mati", s.do("POST", "~/billing/payments/"+x.ID+"/page", nil), 503, "PAYMENT_DOWN")
	is(t, "tagihannya aman", s.payment(id).Status, "pending")
	pay.down = false
	want(t, "orang lain", newShop(t, "kelontong", 1).as(s.client, "GET", "~/billing/payments/"+x.ID, nil), 404, "NOT_FOUND")
	read[contract.BillingPayment](t, s.do("POST", "~/billing/payments/"+x.ID+"/page", nil))
	is(t, "lunas", tell(on, sumoSecret, "completed", pay.last, "t1", 50000), 204)
	is(t, "status", s.payment(id).Status, "paid")

	in["jumlah"] = "12000000"
	big := got[bill](a, "terbitkan", in)
	is(t, "lewat batas QRIS", s.payment(uuid.MustParse(big.ID)).Payable, false)
	is(t, "ditolak dengan jelas", s.do("POST", "~/billing/payments/"+big.ID+"/page", nil).Code, 422)
}

// Celah 4: uang balik tidak pernah disebut sudah dikirim sebelum ada nomor buktinya.
func TestMoneyGoesBack(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	a.fresh()
	s := newShop(t, "kelontong", 1)
	p := s.buy(wantPlan("tumbuh", 1))
	rows := func() []backRow { t.Helper(); return got[backInvoice](a, "semua", "tagihan").back(p.Id) }
	last := func() string {
		return scalar[string](t, `SELECT m.body FROM support_messages m JOIN support_tickets k ON k.id = m.ticket_id WHERE m.tenant_id = $1 ORDER BY m.created_at DESC, k.number DESC LIMIT 1`, s.tenant)
	}
	mine := func() []contract.BillingRefund {
		for _, x := range read[contract.BillingPaymentList](t, s.do("GET", "~/billing/payments", nil)).Items {
			if x.Id == p.Id {
				return x.Refunds
			}
		}
		return nil
	}
	income := func() string { return got[struct{ Langganan_bulan_ini string }](a, "beranda").Langganan_bulan_ini }
	was := income()
	half := got[backRow](a, "batalkanTagihan", p.Id, "Server mati dua hari", false, "50000")
	is(t, "sebagian, lagi disiapin", half.Total+" "+half.Balik.Status, "-50000 proses")
	is(t, "paketnya tetap jalan", s.billing().Plan.Key, "tumbuh")
	if text := last(); !strings.Contains(text, "disiapin") || strings.Contains(text, "udah kami kirim") {
		t.Error("kabarnya kecepetan:", text)
	}
	is(t, "pelanggan lihat prosesnya", string(mine()[0].Status), "process")
	a.no("isian_salah", "kirimUangBalik", half.Balik.ID, "Transfer BCA", " ")
	a.no("isian_salah", "kirimUangBalik", half.Balik.ID, "", "123")
	a.no("dilarang", "kirimUangBalik", half.Balik.ID, "Transfer BCA", "TRF-001") // nomornya belum dibuka
	s.account("1234567890")
	open := func(refund string) {
		t.Helper()
		got[any](a, "bukaRekening", scalar[string](t, `SELECT id::text FROM refund_requests WHERE refund_id = $1`, refund))
	}
	open(half.Balik.ID)
	sent := got[backRow](a, "kirimUangBalik", half.Balik.ID, "Transfer BCA", "TRF-001")
	is(t, "terkirim", sent.Balik.Status+" "+sent.Balik.Bukti, "dikirim TRF-001")
	if text := last(); !strings.Contains(text, "udah kami kirim lewat Transfer BCA") || !strings.Contains(text, "TRF-001") {
		t.Error("kabar terkirim:", text)
	}
	a.no("dilarang", "kirimUangBalik", half.Balik.ID, "Transfer BCA", "TRF-002")
	a.no("dilarang", "batalUangBalik", half.Balik.ID)
	is(t, "balik lagi", got[backRow](a, "ulangUangBalik", half.Balik.ID).Balik.Status, "proses")
	open(half.Balik.ID)
	got[any](a, "kirimUangBalik", half.Balik.ID, "Transfer BRI", "TRF-003")
	is(t, "bukti buat pelanggan", mine()[0].Proof, "TRF-003")
	is(t, "buktinya juga di rincian satu tagihan", s.payment(p.Id).Refunds[0].Proof, "TRF-003")

	// Yang salah catat bisa dibatalkan selama belum dikirim, dan jatahnya kembali.
	wrongOne := got[backRow](a, "batalkanTagihan", p.Id, "Salah ketik", false, "9000")
	got[any](a, "batalUangBalik", wrongOne.Balik.ID)
	is(t, "sisa yang dibatalkan", len(rows()), 1)
	a.no("dilarang", "kirimUangBalik", wrongOne.Balik.ID, "Transfer", "X")
	a.no("isian_salah", "batalkanTagihan", p.Id, "Kelebihan", true, "109001")
	// Dua petugas menekan bersamaan: totalnya tidak pernah lewat dari uang yang masuk.
	together(4, func(int) *httptest.ResponseRecorder {
		b := *a
		b.call("batalkanTagihan", p.Id, "Batal langganan", true, "")
		return httptest.NewRecorder()
	})
	is(t, "tidak lebih dari yang dibayar", scalar[int64](t, `SELECT sum(amount) FROM billing_refunds WHERE invoice_id = $1 AND status <> 'cancelled'`, p.Id), int64(159000))
	is(t, "tagihannya ditutup", s.payment(p.Id).Status, "refunded")
	is(t, "paketnya ditarik", s.billing().Plan.Key == "tumbuh", false)
	all := rows()
	is(t, "dua catatan", len(all), 2)
	a.no("dilarang", "batalUangBalik", all[0].Balik.ID)
	a.no("dilarang", "batalkanTagihan", p.Id, "Lagi", true)
	is(t, "tagihan aslinya utuh", got[backInvoice](a, "semua", "tagihan").of(p.Id).Total, "159000")
	before, _ := money.ParseRupiah(was)
	now, _ := money.ParseRupiah(income())
	is(t, "pemasukan ikut berkurang", before-now, money.Rupiah(159000))

	// Lapisan database: server biasa tidak bisa mencatat atau mengubah uang balik, dan isinya tidak bisa diganti.
	ctx := context.Background()
	for name, sql := range map[string]string{
		"catat":  `INSERT INTO billing_refunds (tenant_id, id, invoice_id, amount, whole, reason, status, team_name) VALUES ('` + s.tenant.String() + `', gen_random_uuid(), '` + p.Id.String() + `', 1, false, 'x', 'process', 'x')`,
		"ubah":   `UPDATE billing_refunds SET status = 'process', method = '', proof = '', sent_by = NULL, sent_at = NULL WHERE tenant_id = '` + s.tenant.String() + `'`,
		"jumlah": `UPDATE billing_refunds SET amount = 1 WHERE tenant_id = '` + s.tenant.String() + `'`,
		"hapus":  `DELETE FROM billing_refunds WHERE tenant_id = '` + s.tenant.String() + `'`,
	} {
		for _, role := range []string{"bantu_app", "bantu_billing"} {
			err := pgx.BeginFunc(ctx, runtime, func(tx pgx.Tx) error {
				if _, err := tx.Exec(ctx, `SELECT set_config('app.tenant_id', $1, true)`, s.tenant.String()); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `SET LOCAL ROLE `+role); err != nil {
					return err
				}
				_, err := tx.Exec(ctx, sql)
				return err
			})
			if err == nil || !strings.Contains(err.Error(), "42501") {
				t.Errorf("%s sebagai %s: %v", name, role, err)
			}
		}
	}
	is(t, "usaha lain tidak melihatnya", len(read[contract.BillingPaymentList](t, newShop(t, "kelontong", 1).do("GET", "~/billing/payments", nil)).Items), 0)
}
