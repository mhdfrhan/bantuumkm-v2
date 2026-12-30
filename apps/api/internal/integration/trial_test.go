//go:build integration

package integration

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/jpeg"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/workspace"
)

func (s shop) pretend(c client, id uuid.UUID, body string) *httptest.ResponseRecorder {
	return s.as(c, "POST", "~/billing/payments/"+id.String()+"/simulate", json.RawMessage(body))
}

// Masa uji: tombol simulasi cuma bisa dipakai pemilik buat tagihannya sendiri, dan hasilnya sama dengan kabar bayar asli.
func TestSimulatedPayment(t *testing.T) {
	s, x := newShop(t, "kelontong", 1), newShop(t, "kelontong", 1)
	k := s.hire(t, "Dewi", s.role(t, "manager"), s.out)
	p := s.bill(wantPlan("mulai", 1))
	is(t, "ditandai simulasi", p.Simulated, true)

	still := func(what string) {
		t.Helper()
		is(t, what, s.payment(p.Id).Status, "pending")
		is(t, what+": paket", s.billing().Plan.Status, "trial")
	}
	for name, w := range map[string]*httptest.ResponseRecorder{
		"karyawan":            s.pretend(k.client, p.Id, `{"result":"paid"}`),
		"tanpa masuk":         s.pretend(client{ip: newIP()}, p.Id, `{"result":"paid"}`),
		"tagihan usaha lain":  x.pretend(x.client, p.Id, `{"result":"paid"}`),
		"usaha lain langsung": s.pretend(x.client, p.Id, `{"result":"paid"}`),
		"hasil karangan":      s.pretend(s.client, p.Id, `{"result":"refunded"}`),
		"menyelipkan jumlah":  s.pretend(s.client, p.Id, `{"result":"paid","amount":"1"}`),
		"tagihan karangan":    s.pretend(s.client, uuid.New(), `{"result":"paid"}`),
	} {
		if w.Code < 400 {
			t.Error(name, "lolos", w.Code, w.Body)
		}
	}
	still("sesudah dicoba dibobol")

	bad := s.bill(wantPlan("mulai", 1))
	is(t, "gagal", read[contract.BillingPayment](t, s.pretend(s.client, bad.Id, `{"result":"failed"}`)).Status, "failed")
	is(t, "gagal tidak memasang paket", s.billing().Plan.Status, "trial")

	p = s.bill(wantPlan("mulai", 1))
	paid := 0
	for _, w := range together(6, func(int) *httptest.ResponseRecorder { return s.pretend(s.client, p.Id, `{"result":"paid"}`) }) {
		if w.Code == 200 {
			paid++
		} else if w.Code != 409 && w.Code != 422 {
			t.Error("ketukan bersamaan:", w.Code, w.Body)
		}
	}
	is(t, "ada yang jadi", paid > 0, true)
	is(t, "lunas", s.payment(p.Id).Status, "paid")
	is(t, "satu masa", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE tenant_id = $1 AND kind = 'paid'`, s.tenant), 1)
	is(t, "satu jejak", scalar[int](t, `SELECT count(*) FROM audit_events WHERE tenant_id = $1 AND action = 'billing.paid'`, s.tenant), 1)
	is(t, "tidak ada tiket kebayar dua kali", scalar[int](t, `SELECT count(*) FROM support_tickets WHERE tenant_id = $1`, s.tenant), 0)
	want(t, "sudah lunas", s.pretend(s.client, p.Id, `{"result":"failed"}`), 422, "NOT_ALLOWED")
	is(t, "tetap lunas", s.payment(p.Id).Status, "paid")

	// Dengan penyedia asli, server menolak menyala selama sisa masa uji masih ada.
	ctx := context.Background()
	real := billing.NewGateways(config.Config{Payments: []config.Payment{{Name: "midtrans", Token: "kunci", Keys: []string{payKey}, URL: "https://api.midtrans.com"}}})
	d := newOffice(t).svc.App
	if err := billing.NoLeftovers(ctx, d, real); err == nil {
		t.Error("penyedia asli menyala padahal masih ada tagihan simulasi")
	}
	if err := billing.NoLeftovers(ctx, d, billing.NewGateways(config.Config{Payments: []config.Payment{{Name: "fake", Keys: []string{payKey}}}})); err != nil {
		t.Error("masa uji sendiri ikut ditolak:", err)
	}
	if _, err := (billing.Service{DB: d, Pay: real}).Simulate(ctx, workspace.Caller{}, s.tenant, p.Id, p.Id, true, "uji"); err == nil {
		t.Error("simulasi jalan di penyedia asli")
	}
}

func TestPosters(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	writer := a.invite("penulis")
	var raw bytes.Buffer
	if err := jpeg.Encode(&raw, image.NewRGBA(image.Rect(0, 0, 80, 100)), nil); err != nil {
		t.Fatal(err)
	}
	b64 := base64.StdEncoding.EncodeToString(raw.Bytes())
	writer.no("tidak_diizinkan", "unggahPoster", b64)
	a.no("isian_salah", "unggahPoster", base64.StdEncoding.EncodeToString([]byte("<svg onload=alert(1)>")))
	pic := got[struct{ ID string }](a, "unggahPoster", b64).ID

	day := func(n int) string { return time.Now().In(settings.Jakarta).AddDate(0, 0, n).Format(time.DateOnly) }
	in := func(change m) m {
		x := m{"nama": "Uji", "gambar": pic, "teks": "Poster uji", "tampil": "dua", "tautan": "", "mulai": day(0), "selesai": "", "nyala": true}
		for k, v := range change {
			x[k] = v
		}
		return x
	}
	for name, bad := range map[string]m{
		"javascript": {"tautan": "javascript:alert(1)"}, "http": {"tautan": "http://jahat.test"}, "tanpa skema": {"tautan": "//jahat.test"}, "menyamar": {"tautan": "https://bantuumkm.id@jahat.test"}, "data": {"tautan": "data:text/html,x"},
		"gambar luar": {"gambar": "https://jahat.test/x.png"}, "gambar karangan": {"gambar": uuid.NewString()}, "tanpa gambar": {"gambar": ""}, "tempat karangan": {"tampil": "admin"}, "tanpa keterangan": {"teks": " "},
		"tanggal terbalik": {"selesai": day(-1)}, "tanggal rusak": {"mulai": "besok"},
	} {
		if r := a.call("simpan", "poster", nil, in(bad)); r.OK || r.Galat.Kode != "isian_salah" {
			t.Error(name, "diterima:", r.OK, r.Galat)
		}
	}
	writer.no("tidak_diizinkan", "simpan", "poster", nil, in(nil))

	site := client{ip: newIP()}
	shown := func() (out []string) {
		settings.Use(nil) // Server pelanggan membaca sendiri dari database, tidak dari ingatan server admin.
		var c contract.PublicConfig
		if err := json.Unmarshal(site.do("GET", "/v1/config", "").Body.Bytes(), &c); err != nil {
			t.Fatal(err)
		}
		for _, p := range c.Posters {
			out = append(out, string(p.Place)+" "+p.Link)
		}
		return out
	}
	photo := func() int { return site.do("GET", "/v1/article-images/"+pic, "").Code }
	is(t, "belum dipasang", len(shown()), 0)
	is(t, "gambarnya tertutup", photo(), 404)
	type saved struct{ Item struct{ ID string } }
	id := got[saved](a, "simpan", "poster", nil, in(nil)).Item.ID
	is(t, "tampil di dua tempat", strings.Join(shown(), "|"), "both ")
	is(t, "gambarnya terbuka", photo(), 200)
	for name, c := range map[string]m{"dimatikan": {"nyala": false}, "belum mulai": {"mulai": day(1)}, "sudah lewat": {"mulai": day(-3), "selesai": day(-1)}} {
		got[saved](a, "simpan", "poster", id, in(c))
		is(t, name, len(shown()), 0)
		is(t, name+": gambarnya", photo(), 404)
		is(t, name+": isinya tidak terbaca server pelanggan", scalarAsApp(t, `SELECT count(*) FROM backoffice.documents WHERE collection = 'poster'`), 0)
	}
	got[saved](a, "simpan", "poster", id, in(m{"tampil": "situs", "tautan": "https://bantuumkm.id/harga", "selesai": day(0)}))
	is(t, "hari terakhir tetap tampil", strings.Join(shown(), "|"), "site https://bantuumkm.id/harga")

	// Gambar poster tidak ikut dibersihkan, juga waktu posternya di Sampah.
	force(t, `UPDATE backoffice.images SET created_at = now() - interval '9 days' WHERE id = $1`, pic)
	a.fresh()
	got[any](a, "hapus", "poster", id)
	is(t, "di Sampah", len(shown()), 0)
	is(t, "di Sampah: gambarnya", photo(), 404)
	got[any](a, "rawatSekarang")
	is(t, "gambarnya masih disimpan", scalar[int](t, `SELECT count(*) FROM backoffice.images WHERE id = $1`, pic), 1)
}

func scalarAsApp(t *testing.T, sql string) (n int) {
	t.Helper()
	if err := runtime.QueryRow(context.Background(), sql).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func TestOpenTrial(t *testing.T) {
	o := newOffice(t)
	ctx := context.Background()
	force(t, `DELETE FROM backoffice.documents`)
	pay := o.svc.Pay
	o.svc.Pay = nil
	if _, err := o.svc.OpenTrial(ctx); err == nil {
		t.Error("masa uji terbuka tanpa simulasi bayar")
	}
	o.svc.Pay = pay
	a := o.main()
	done, err := o.svc.OpenTrial(ctx)
	if err != nil {
		t.Fatal(err)
	}
	is(t, "yang dipasang", len(done), 3)
	settings.Use(nil)
	var c contract.PublicConfig
	json.Unmarshal(client{ip: newIP()}.do("GET", "/v1/config", "").Body.Bytes(), &c)
	is(t, "pendaftaran", c.Settings["daftar_buka"]+c.Settings["saldo_nyala"], "yaya")
	is(t, "posternya", len(c.Posters), 1)
	is(t, "gambarnya", client{ip: newIP()}.do("GET", "/v1/article-images/"+c.Posters[0].Image.String(), "").Code, 200)

	// Yang sudah diubah tim tidak ditimpa waktu diulang.
	a.svc.Prepare(ctx)
	a.fresh()
	a.setting("daftar_buka", "tidak")
	got[any](a, "hapus", "poster", "masa-uji")
	done, err = o.svc.OpenTrial(ctx)
	is(t, "diulang", len(done), 0)
	is(t, "tanpa galat", err, nil)

	// Ditutup: Saldo dan posternya mati, dan pendaftaran tetap seperti pilihan tim.
	force(t, `DELETE FROM backoffice.documents`)
	if _, err = o.svc.OpenTrial(ctx); err != nil {
		t.Fatal(err)
	}
	if err = o.svc.EndTrial(ctx); err == nil {
		t.Error("ditutup selagi simulasinya masih nyala")
	}
	o.svc.Pay = nil
	if err = o.svc.EndTrial(ctx); err != nil {
		t.Fatal(err)
	}
	o.svc.Pay = pay
	settings.Use(nil)
	c = contract.PublicConfig{}
	json.Unmarshal(client{ip: newIP()}.do("GET", "/v1/config", "").Body.Bytes(), &c)
	is(t, "sesudah ditutup", c.Settings["daftar_buka"]+c.Settings["saldo_nyala"], "yatidak")
	is(t, "posternya mati", len(c.Posters), 0)
}
