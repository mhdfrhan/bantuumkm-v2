//go:build integration

package integration

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
)

const siteOrigin = "https://situs.uji.test"

func siteDoor(t *testing.T) http.Handler {
	t.Helper()
	d, err := db.Open(context.Background(), appURL)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(d.Close)
	return api.NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}, SiteOrigins: map[string]bool{siteOrigin: true}, Box: box}, d, industry.NewSet(d.MaxConns(), all.Modules), nil)
}

func knock(door http.Handler, ip, from, method, path, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r.RemoteAddr = ip + ":1000"
	r.Header.Set("Origin", from)
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	door.ServeHTTP(w, r)
	return w
}

// Pesan dari situs sampai ke admin, terkunci di database, dan formulirnya tidak bisa dipakai membanjiri.
func TestSiteLetters(t *testing.T) {
	door, ip, mark := siteDoor(t), newIP(), "tanda-"+newIP()
	letter := func(reply, message, more string) string {
		return fmt.Sprintf(`{"topic":"modul","name":"Bu Sri","reply":%q,"business":"Rental","message":%q%s}`, reply, message, more)
	}
	send := func(ip, from, body string) int { return knock(door, ip, from, "POST", "/v1/contact", body).Code }

	for name, body := range map[string]string{
		"kosong": `{"topic":"umum","name":" ","reply":"","message":""}`, "balasannya ngawur": letter("telepon aja", mark, ""), "topik lain": strings.Replace(letter("081200000003", mark, ""), "modul", "admin", 1),
		"kepanjangan": letter("081200000003", strings.Repeat("a", 2001), ""), "isian asing": letter("081200000003", mark, `,"assignee":"saya"`), "nama di email": letter("Sri <sri@contoh.test>", mark, ""),
		"cuma huruf tak terlihat": letter("081200000003", "\u202e\u200b", ""),
	} {
		if code := send(newIP(), siteOrigin, body); code != 400 {
			t.Error(name, code)
		}
	}
	if code := send(newIP(), "https://jahat.test", letter("081200000003", mark, "")); code != 403 {
		t.Error("situs lain:", code)
	}
	// Robot dijawab sama, tapi pesannya tidak disimpan.
	if code := send(newIP(), siteOrigin, letter("081200000003", mark, `,"website":"http://spam.test"`)); code != 204 {
		t.Error("robot:", code)
	}
	for i := range 6 {
		if code, want := send(ip, siteOrigin, letter("sri@contoh.test", mark+" <script>\u202e", "")), map[bool]int{true: 204, false: 429}[i < 5]; code != want {
			t.Errorf("kiriman ke-%d: %d, harusnya %d", i+1, code, want)
		}
	}
	is(t, "isinya terkunci", scalar[int](t, `SELECT count(*) FROM backoffice.letters WHERE position($1::bytea IN sealed) > 0`, []byte(mark)), 0)

	// Alamat situs cuma membuka satu pintu ini.
	w := knock(door, newIP(), siteOrigin, "POST", "/v1/contact", letter("081200000003", mark, ""))
	is(t, "tanpa kuki", w.Header().Get("Access-Control-Allow-Credentials"), "")
	for _, path := range []string{"/v1/auth/login", "/v1/receipts"} {
		if w := knock(door, newIP(), siteOrigin, "POST", path, `{}`); w.Code != 403 || w.Header().Get("Access-Control-Allow-Origin") != "" {
			t.Error("situs membuka", path, w.Code)
		}
	}
	d, err := pgx.Connect(context.Background(), appURL)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close(context.Background())
	if _, err := d.Exec(context.Background(), `SELECT 1 FROM backoffice.letters`); err == nil {
		t.Error("server pelanggan bisa membaca surat")
	}

	type row struct {
		ID, Topik, Nama, Balas, Pesan string
		Selesai                       *struct{ Oleh string }
	}
	o := newOffice(t)
	a := o.main()
	mine := []row{}
	for _, x := range got[[]row](a, "daftarSurat") {
		if strings.HasPrefix(x.Pesan, mark) {
			mine = append(mine, x)
		}
	}
	is(t, "yang sampai", len(mine), 6)
	last := mine[len(mine)-1]
	is(t, "isi", last.Topik+"|"+last.Nama+"|"+last.Balas+"|"+last.Pesan, "modul|Bu Sri|sri@contoh.test|"+mark+" <script>")
	is(t, "selesai", got[row](a, "tandaiSurat", last.ID, true).Selesai != nil, true)
	a.no("tidak_ada", "tandaiSurat", last.ID, true)
	money := a.invite("keuangan")
	money.no("tidak_diizinkan", "tandaiSurat", last.ID, false)

	// Yang belum dibalas tidak pernah ikut terbuang.
	force(t, `UPDATE backoffice.letters SET done_at = now() - interval '181 days' WHERE id = $1`, last.ID)
	force(t, `UPDATE backoffice.letters SET created_at = now() - interval '400 days' WHERE id = $1`, mine[0].ID)
	a.fresh()
	got[any](a, "rawatSekarang")
	is(t, "sesudah perawatan", scalar[string](t, `SELECT concat(count(*) FILTER (WHERE id = $1), count(*) FILTER (WHERE id = $2)) FROM backoffice.letters`, last.ID, mine[0].ID), "01")
}

// Perawatan cuma membuang yang memang sudah tidak berguna.
func TestUpkeepDropsOldLeftovers(t *testing.T) {
	s := newShop(t, "kelontong", 1)
	force(t, `INSERT INTO idempotency_keys (tenant_id, operation, key, request_hash, created_at) SELECT $1, 'uji.lama', gen_random_uuid(), sha256('x'), now() - make_interval(days => d) FROM unnest(ARRAY[59, 61]) d`, s.tenant)
	force(t, `INSERT INTO identity.mail_outbox (sealed_message, created_at, sent_at) SELECT 'a', now() - make_interval(days => c), CASE WHEN k >= 0 THEN now() - make_interval(days => k) END FROM (VALUES (6, -1), (8, -1), (40, 29), (40, 31)) x(c, k)`)
	before := scalar[int](t, `SELECT count(*) FROM identity.mail_outbox`)
	o := newOffice(t)
	a := o.main()
	a.fresh()
	got[any](a, "rawatSekarang")
	is(t, "nomor kirim", scalar[int](t, `SELECT count(*) FROM idempotency_keys WHERE tenant_id = $1 AND operation = 'uji.lama'`, s.tenant), 1)
	is(t, "surat", before-scalar[int](t, `SELECT count(*) FROM identity.mail_outbox`) >= 2, true)
	is(t, "surat yang masih berguna", scalar[int](t, `SELECT count(*) FROM identity.mail_outbox WHERE created_at < now() - interval '5 days'`), 2)
}

// Lima kali salah berturut-turut dikabari sekali, tanpa mengunci pemiliknya.
func TestWrongPasswordIsTold(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 1))
	guess := func(times int) {
		for range times {
			client{ip: newIP()}.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":"salah semua 1"}`, n.phone))
		}
	}
	count := func() (many int) {
		for _, x := range n.inbox(n.client).Items {
			if x.Kind == "masuk_salah" {
				many++
			}
		}
		return many
	}
	guess(4)
	is(t, "empat kali", count(), 0)
	if w := (client{ip: newIP()}).do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, n.phone, goodPass)); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	guess(4)
	is(t, "sudah benar, hitungannya mulai lagi", count(), 0)
	guess(4)
	is(t, "dikabari sekali", count(), 1)
	n.deliver()
	is(t, "tanpa angka dan nama di layar terkunci", scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND kind = 'masuk_salah'`, n.tenant), 1)
	if w := (client{ip: newIP()}).do("POST", "/v1/auth/login", `{"phone":"081299990000","password":"salah semua 1"}`); w.Code != 401 {
		t.Error("nomor yang nggak ada:", w.Code)
	}
}
