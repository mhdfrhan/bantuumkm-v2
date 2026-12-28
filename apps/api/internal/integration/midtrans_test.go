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
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
)

const midSecret = "signature-secret-key-uji-midtrans"

// mid meniru Midtrans: bikin kode, ditanya keadaannya, dan ditutup. paid diisi seolah pelanggannya membayar dari aplikasi banknya.
type mid struct {
	mu                   sync.Mutex
	gross                map[string]int64
	state                map[string]string
	last                 string
	asked, shut, created int
	down                 bool
}

func (s *mid) set(ref, state string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.state[ref] = state
}

func (s *mid) notice(ref string) billing.Notice {
	code := map[string]string{"pending": "201", "settlement": "200", "expire": "407", "cancel": "200"}[s.state[ref]]
	return billing.Notice{OrderID: ref, StatusCode: code, GrossAmount: fmt.Sprintf("%d.00", s.gross[ref]), Status: s.state[ref], Method: "qris", Currency: "IDR", Fraud: "accept", TransactionID: "t-" + ref}
}

func (s *mid) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.down {
		w.WriteHeader(503)
		return
	}
	if r.URL.Path == "/v2/charge" {
		var in struct {
			Detail struct {
				Order string `json:"order_id"`
				Gross int64  `json:"gross_amount"`
			} `json:"transaction_details"`
		}
		_ = json.NewDecoder(r.Body).Decode(&in)
		ref := in.Detail.Order
		if _, seen := s.gross[ref]; seen {
			fmt.Fprint(w, `{"status_code":"406"}`)
			return
		}
		s.gross[ref], s.state[ref], s.last = in.Detail.Gross, "pending", ref
		s.created++
		fmt.Fprintf(w, `{"status_code":"201","order_id":%q,"gross_amount":"%d.00","currency":"IDR","transaction_status":"pending","qr_string":"","expiry_time":%q,"actions":[{"name":"generate-qr-code","url":"https://api.sandbox.midtrans.com/v2/qris/%s/qr-code"}]}`,
			ref, in.Detail.Gross, time.Now().In(time.FixedZone("WIB", 7*3600)).Add(23*time.Hour).Format(time.DateTime), ref)
		return
	}
	parts := strings.Split(r.URL.Path, "/")
	ref, verb := parts[2], parts[3]
	if _, ok := s.gross[ref]; !ok {
		fmt.Fprint(w, `{"status_code":"404"}`)
		return
	}
	if verb == "cancel" {
		if s.state[ref] != "pending" {
			fmt.Fprint(w, `{"status_code":"412"}`)
			return
		}
		s.state[ref] = "cancel"
		s.shut++
	} else {
		s.asked++
	}
	_ = json.NewEncoder(w).Encode(s.notice(ref))
}

func midNews(on http.Handler, n billing.Notice, key string) int {
	n.Signature = billing.Sign(n, key)
	raw, _ := json.Marshal(n)
	r := httptest.NewRequest("POST", "/v1/webhooks/payments/midtrans", strings.NewReader(string(raw)))
	r.RemoteAddr = newIP() + ":1000"
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	on.ServeHTTP(w, r)
	return w.Code
}

type both struct {
	sumo *sumo
	mid  *mid
	on   http.Handler
	svc  billing.Service
	pay  billing.Gateways
}

// newBoth memasang dua penyedia sekaligus, seperti di server asli.
func newBoth(t *testing.T) both {
	t.Helper()
	b := both{sumo: &sumo{refs: map[string]int64{}, life: 24 * time.Hour}, mid: &mid{gross: map[string]int64{}, state: map[string]string{}}}
	one, two := httptest.NewServer(b.sumo), httptest.NewServer(b.mid)
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=6")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { one.Close(); two.Close(); d.Close() })
	cfg := config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box, Payments: []config.Payment{
		{Name: "sumopod", Token: "token", Keys: []string{sumoSecret}, URL: one.URL, Test: true}, {Name: "midtrans", Token: "server-key", Keys: []string{midSecret}, URL: two.URL, Test: true}}}
	b.pay = billing.NewGateways(cfg)
	b.on, b.svc = api.NewHandler(cfg, d, industry.NewSet(d.MaxConns(), all.Modules), nil), billing.Service{DB: d, Pay: b.pay}
	return b
}

type payWay struct {
	ID                                   string
	Terpasang, Uji, Dipakai, Cek_sendiri bool
	Kabar_terakhir                       *time.Time
	Menunggu                             int
}

func useMidtrans(t *testing.T, b both) (*office, *member) {
	t.Helper()
	o := newOffice(t)
	o.svc.Pay = b.pay
	a := o.main()
	a.fresh()
	got[any](a, "simpan", "sistem", "bayar_lewat", m{"nilai": "midtrans"})
	t.Cleanup(func() {
		force(t, `DELETE FROM backoffice.documents WHERE collection = 'sistem' AND id = 'bayar_lewat'`)
	})
	return o, a
}

// Tombol bayar yang ketekan dua kali: satu tagihan, satu kode bayar, dan dua-duanya dapat kode yang sama, bukan pesan galat.
func TestPayTappedTwice(t *testing.T) {
	b := newBoth(t)
	useMidtrans(t, b)
	for range 4 {
		s := newShop(t, "kelontong", 1)
		c := s.client
		c.on, c.key = b.on, uuid.NewString()
		before := b.mid.created
		codes := map[string]bool{}
		for _, w := range together(6, func(int) *httptest.ResponseRecorder {
			return s.as(c, "POST", "~/billing/payments", m{"request": wantPlan("mulai", 1), "expected_total": "69000"})
		}) {
			p := read[contract.BillingPayment](t, w)
			codes[p.Id.String()+*p.PayUrl] = true
		}
		is(t, "satu tagihan dan satu kode", len(codes), 1)
		is(t, "kode yang dibuka di penyedia", b.mid.created-before, 1)
	}
}

// Pilihan di admin cuma berlaku buat kode baru. Yang sudah terbuka tetap selesai di penyedia asalnya.
func TestSwitchGateway(t *testing.T) {
	b := newBoth(t)
	s := newShop(t, "kelontong", 1)
	s.on = b.on
	old := s.bill(wantPlan("mulai", 1))
	is(t, "SumoPod tanpa tambahan", old.Fee, 0)
	first := b.sumo.last
	_, a := useMidtrans(t, b)
	ways := got[[]payWay](a, "caraBayar")
	is(t, "yang dipakai", fmt.Sprint(ways[0].Dipakai, ways[1].Dipakai, ways[1].Terpasang, ways[1].Uji, ways[1].Cek_sendiri), "false true true true true")
	a.no("isian_salah", "simpan", "sistem", "bayar_lewat", m{"nilai": "xendit"})

	is(t, "kode lama tetap dipakai", *read[contract.BillingPayment](t, s.do("POST", "~/billing/payments/"+old.Id.String()+"/page", nil)).PayUrl, *old.PayUrl)
	is(t, "Midtrans belum disentuh", b.mid.created, 0)
	is(t, "Midtrans nggak bisa ngabarin nomor SumoPod", midNews(b.on, billing.Notice{OrderID: first, StatusCode: "200", GrossAmount: "69000.00", Status: "settlement"}, midSecret), 204)
	is(t, "tetap menunggu", s.payment(old.Id).Status, "pending")
	is(t, "SumoPod tetap bisa melunasi", tell(b.on, sumoSecret, "completed", first, "sw1", 69000), 204)
	is(t, "lunas", s.payment(old.Id).Status, "paid")

	is(t, "Midtrans tanpa tambahan", s.quote(wantPlan("mulai", 1)).Fee, 0)
	p := s.bill(wantPlan("mulai", 1))
	is(t, "yang ditagih persis harganya", b.mid.gross[b.mid.last], int64(69000))
	is(t, "tagihannya harga asli", p.Total.String()+" "+p.Fee.String(), "69000 0")
	ref := b.mid.last
	is(t, "SumoPod nggak bisa ngabarin nomor Midtrans", tell(b.on, sumoSecret, "completed", ref, "sw2", 69000), 204)
	is(t, "masih menunggu", s.payment(p.Id).Status, "pending")

	n := billing.Notice{OrderID: ref, StatusCode: "200", GrossAmount: "69000.00", Status: "settlement", Method: "qris", Currency: "IDR", Fraud: "accept"}
	is(t, "tanda tangan palsu", midNews(b.on, n, "tebakan"), 403)
	short := n
	short.GrossAmount = "68999.00"
	is(t, "kurang serupiah dicatat", midNews(b.on, short, midSecret), 204)
	is(t, "belum lunas", s.payment(p.Id).Status, "pending")
	for range 3 {
		is(t, "kabar lunas", midNews(b.on, n, midSecret), 204)
	}
	is(t, "lunas sekali", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE invoice_id = $1`, p.Id), 1)
	is(t, "yang dicatat harga penuh", scalar[string](t, `SELECT amount::text FROM billing_events WHERE invoice_id = $1 AND outcome = 'accepted'`, p.Id), "69000")
	row := got[[]struct {
		ID    string
		Bayar *struct {
			Nama, Biaya, Ditanggung string
			Perkiraan               bool
		}
	}](a, "semua", "tagihan")
	for _, x := range row {
		if x.ID == p.Id.String() || x.ID == old.Id.String() {
			is(t, "penyedianya di admin", fmt.Sprint(x.Bayar.Nama, " ", x.Bayar.Biaya, " ", x.Bayar.Ditanggung, " ", x.Bayar.Perkiraan), map[bool]string{true: "Midtrans 0 483 true", false: "SumoPod 0 783 false"}[x.ID == p.Id.String()])
		}
	}
	is(t, "kabar terakhir kelihatan", got[[]payWay](a, "caraBayar")[1].Kabar_terakhir != nil, true)
}

// Pelanggan membayar lalu menutup browsernya, dan webhook-nya tidak pernah sampai. Pembayarannya tetap harus ketemu.
func TestPaidButNobodyTold(t *testing.T) {
	b := newBoth(t)
	useMidtrans(t, b)
	s := newShop(t, "kelontong", 1)
	s.on = b.on
	due := func(ref string) {
		force(t, `UPDATE billing_order_refs SET next_check = now(), asked_at = NULL WHERE order_ref = $1`, ref)
	}
	sweep := func() {
		t.Helper()
		if err := b.svc.Sweep(context.Background()); err != nil {
			t.Fatal(err)
		}
	}
	watched := func(ref string) bool {
		return scalar[bool](t, `SELECT next_check IS NOT NULL FROM billing_order_refs WHERE order_ref = $1`, ref)
	}
	status := func(id uuid.UUID) string {
		return scalar[string](t, `SELECT status FROM billing_invoices WHERE id = $1`, id)
	}

	p := s.bill(wantPlan("mulai", 1))
	ref := b.mid.last
	due(ref)
	b.mid.down = true
	sweep()
	is(t, "Midtrans mati, nanti ditanya lagi", status(p.Id)+fmt.Sprint(watched(ref)), "pendingtrue")
	b.mid.down = false
	due(ref)
	sweep()
	is(t, "belum dibayar", status(p.Id), "pending")
	was := b.mid.asked
	sweep()
	is(t, "yang belum waktunya nggak ditanya", b.mid.asked, was)
	b.mid.set(ref, "settlement")
	due(ref)
	sweep()
	is(t, "ketemu lunas sendiri", status(p.Id)+fmt.Sprint(watched(ref)), "paidfalse")
	is(t, "paketnya jalan", s.billing().Plan.Status, "active")
	is(t, "webhook yang telat nggak dihitung lagi", midNews(b.on, b.mid.notice(ref), midSecret), 204)
	is(t, "satu masa", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE invoice_id = $1`, p.Id), 1)
	is(t, "bukan uang kedua", scalar[int](t, `SELECT count(*) FROM billing_events WHERE invoice_id = $1 AND outcome = 'extra'`, p.Id), 0)

	// Orangnya menunggu di layar: ditanyakan langsung, tapi nggak lebih dari sekali per sepuluh detik.
	p = s.bill(wantPlan("mulai", 1))
	ref = b.mid.last
	s.payment(p.Id)
	was = b.mid.asked
	s.payment(p.Id)
	is(t, "dibatasi", b.mid.asked, was)
	b.mid.set(ref, "settlement")
	due(ref)
	is(t, "lunas di layar", s.payment(p.Id).Status, "paid")

	// Sudah dibayar tapi orangnya menekan Batalin. Uangnya nggak boleh hilang.
	p = s.bill(wantPlan("mulai", 1))
	ref = b.mid.last
	b.mid.set(ref, "settlement")
	due(ref)
	is(t, "nggak bisa dibatalin", s.do("POST", "~/billing/payments/"+p.Id.String()+"/cancel", nil).Code, 422)
	is(t, "malah lunas", s.payment(p.Id).Status, "paid")

	// Kode yang hampir habis ternyata sudah dibayar: nggak dibukakan kode kedua.
	p = s.bill(wantPlan("mulai", 1))
	ref = b.mid.last
	b.mid.set(ref, "settlement")
	due(ref)
	force(t, `UPDATE billing_invoices SET pay_until = now() + interval '1 minute' WHERE id = $1`, p.Id)
	made := b.mid.created
	is(t, "langsung lunas", read[contract.BillingPayment](t, s.do("POST", "~/billing/payments/"+p.Id.String()+"/page", nil)).Status, "paid")
	is(t, "nggak ada kode kedua", b.mid.created, made)

	// Kode lama ditutup waktu diganti, dan tagihan yang dibatalin nggak bisa dibayar lagi.
	p = s.bill(wantPlan("mulai", 1))
	ref = b.mid.last
	force(t, `UPDATE billing_invoices SET pay_until = now() + interval '1 minute' WHERE id = $1`, p.Id)
	s.do("POST", "~/billing/payments/"+p.Id.String()+"/page", nil)
	is(t, "kodenya baru, yang lama ditutup", fmt.Sprintf("%v %s", b.mid.last != ref, b.mid.state[ref]), "true cancel")
	is(t, "kabar tutup nggak membatalkan tagihannya", midNews(b.on, b.mid.notice(ref), midSecret), 204)
	is(t, "masih bisa dibayar", s.payment(p.Id).Status, "pending")
	ref = b.mid.last
	is(t, "dibatalin", s.do("POST", "~/billing/payments/"+p.Id.String()+"/cancel", nil).Code, 200)
	is(t, "di Midtrans ikut tertutup", b.mid.state[ref], "cancel")

	// Keburu masuk sesudah dibatalin: uangnya tercatat dan ditahan buat dicek tim.
	b.mid.set(ref, "settlement")
	due(ref)
	sweep()
	is(t, "ditahan", status(p.Id)+fmt.Sprint(s.payment(p.Id).Held), "paidtrue")
}

// Nomor yang sudah dibuka di satu penyedia nggak bisa dipindah, walau servernya salah.
func TestRefKeepsItsGateway(t *testing.T) {
	b := newBoth(t)
	s := newShop(t, "kelontong", 1)
	s.on = b.on
	s.bill(wantPlan("mulai", 1))
	if _, err := admin.Exec(context.Background(), `UPDATE billing_order_refs SET provider = 'midtrans' WHERE order_ref = $1`, b.sumo.last); err == nil {
		t.Error("nomornya bisa pindah penyedia")
	}
}
