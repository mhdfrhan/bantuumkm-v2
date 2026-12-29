//go:build integration

package integration

import (
	"context"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	nt "bantuumkm/api/internal/notify"
)

type rescue struct {
	Keadaan, Oleh string
	Disetujui     *string
	Punyaku       bool
	Siap          *time.Time
}
type helpCode struct {
	Kode   string
	Sampai time.Time
}

func helpReset(phone, code, pass string) *httptest.ResponseRecorder {
	return client{ip: newIP()}.do("POST", "/v1/auth/recovery/help", fmt.Sprintf(`{"phone":%q,"code":%q,"password":%q}`, phone, code, pass))
}

func signIn(phone, pass string) int {
	return client{ip: newIP()}.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, phone, pass)).Code
}

// older memundurkan waktu permintaannya, seolah sudah sekian jam lewat.
func older(t *testing.T, s shop, hours int) {
	t.Helper()
	force(t, `UPDATE identity.recovery_helps SET asked_at = asked_at - make_interval(hours => $2), ready_at = ready_at - make_interval(hours => $2), ends_at = ends_at - make_interval(hours => $2) WHERE asked_tenant = $1 AND closed_at IS NULL`, s.tenant, hours)
}

func TestRescueAlone(t *testing.T) {
	alone(t)
	o := newOffice(t)
	a := o.main()
	s := newShop(t, "kelontong", 1)
	n := newNews(t, s)
	id := s.tenant.String()
	finance := a.invite("keuangan")
	a.fresh()

	finance.no("tidak_diizinkan", "bantuanMasuk", id)
	finance.fresh()
	finance.no("tidak_diizinkan", "mintaBantuanMasuk", id, "Pura-pura")
	a.fresh()
	a.no("isian_salah", "mintaBantuanMasuk", id, "  ")
	want(t, "belum ada kode", helpReset(s.phone, "ABCDEFGH23", otherPass), 422, "BAD_CODE")

	x := got[rescue](a, "mintaBantuanMasuk", id, "Video call, nunjukin tokonya")
	if x.Keadaan != "jeda" || x.Siap == nil || time.Until(*x.Siap) < 23*time.Hour || !x.Punyaku {
		t.Fatal("jeda 24 jam tidak dipasang:", x)
	}
	a.no("dilarang", "mintaBantuanMasuk", id, "Dua kali")
	a.no("dilarang", "kodeBantuanMasuk", id)
	a.no("dilarang", "putuskanBantuanMasuk", id, true)
	a.no("dilarang", "bantuAkun", id, "keluarkan")

	// Pemiliknya tahu, dan tidak ada orang lain yang tahu.
	help := func(c client) contract.RecoveryHelp {
		return read[contract.RecoveryHelp](t, c.do("GET", "/v1/me/recovery-help", ""))
	}
	if h := help(s.client); !h.Open || h.ReadyAt == nil || h.Coded {
		t.Error("pemilik tidak melihat permintaannya:", h)
	}
	n.sweep(time.Now())
	is(t, "dikabari", strings.Contains(n.kinds(n.client), nt.HelpAsked), true)
	other := newShop(t, "kelontong", 1)
	is(t, "akun lain", help(other.client).Open, false)
	want(t, "ditolak orang lain", other.client.do("DELETE", "/v1/me/recovery-help", ""), 404, "HELP_GONE")
	want(t, "tanpa masuk", client{ip: newIP()}.do("DELETE", "/v1/me/recovery-help", ""), 401, "LOGIN_REQUIRED")

	older(t, s, 25)
	force(t, `UPDATE backoffice.sessions SET code_at = NULL`)
	a.no("perlu_kode", "kodeBantuanMasuk", id)
	a.fresh()
	first := got[helpCode](a, "kodeBantuanMasuk", id)
	k := got[helpCode](a, "kodeBantuanMasuk", id)
	if len(k.Kode) != 11 || k.Kode == first.Kode || time.Until(k.Sampai) > 31*time.Minute {
		t.Error("kodenya aneh:", len(k.Kode), k.Sampai)
	}
	is(t, "disimpan apa adanya", scalar[int](t, `SELECT count(*) FROM identity.recovery_helps WHERE code_hash IN ($1, $2)`, []byte(k.Kode), []byte(strings.ReplaceAll(k.Kode, "-", ""))), 0)
	if strings.Contains(string(a.call("catatan").Data), k.Kode) || strings.Contains(string(a.call("bantuanMasuk", id).Data), k.Kode) {
		t.Error("kodenya ikut tercatat")
	}
	is(t, "kodenya udah dibuat", help(s.client).Coded, true)
	n.sweep(time.Now())
	is(t, "dikabari dua kali", scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND kind = $2`, s.tenant, nt.HelpAsked), 2)

	want(t, "kode lama", helpReset(s.phone, first.Kode, otherPass), 422, "BAD_CODE")
	want(t, "nomor orang lain", helpReset(other.phone, k.Kode, otherPass), 422, "BAD_CODE")
	want(t, "nomor tidak terdaftar", helpReset(newPhone(), k.Kode, otherPass), 422, "BAD_CODE")
	want(t, "cek kode tim yang salah", checkCode(client{ip: newIP()}, "help", s.phone, uuid.Nil, "ZZZZZZZZZZ"), 422, "BAD_CODE")
	is(t, "cek kode tim", checkCode(client{ip: newIP()}, "help", s.phone, uuid.Nil, k.Kode).Code, 204)
	if w := helpReset(s.phone, k.Kode, "123"); w.Code < 400 {
		t.Error("sandi pendek diterima")
	}
	if w := helpReset(s.phone, strings.ToLower(strings.ReplaceAll(k.Kode, "-", " ")), otherPass); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "dipakai dua kali", helpReset(s.phone, k.Kode, goodPass), 422, "BAD_CODE")
	want(t, "sesi lama", s.client.do("GET", "/v1/me", ""), 401, "LOGIN_REQUIRED")
	is(t, "sandi lama", signIn(s.phone, goodPass) == 200, false)
	is(t, "sandi baru", signIn(s.phone, otherPass), 200)
	is(t, "keadaannya", got[rescue](a, "bantuanMasuk", id).Keadaan, "dipakai")
	is(t, "tercatat di usahanya", scalar[int](t, `SELECT count(*) FROM audit_events WHERE tenant_id = $1 AND action IN ('team.account', 'account.help_used')`, s.tenant), 4)
}

func TestRescueNeedsTwo(t *testing.T) {
	alone(t)
	o := newOffice(t)
	a := o.main()
	b := a.invite("utama")
	s := newShop(t, "kelontong", 1)
	id := s.tenant.String()
	a.fresh()

	// Akun yang dibajak mengundang penyetujunya sendiri: belum dihitung selama sehari.
	is(t, "anggota baru belum dihitung", got[rescue](a, "mintaBantuanMasuk", id, "Uji").Keadaan, "jeda")
	b.fresh()
	b.no("dilarang", "putuskanBantuanMasuk", id, true)
	a.fresh()
	is(t, "dibatalin", got[rescue](a, "putuskanBantuanMasuk", id, false).Keadaan, "batal")

	force(t, `UPDATE backoffice.members SET ready_at = now() - interval '2 days' WHERE active`)
	x := got[rescue](a, "mintaBantuanMasuk", id, "Uji")
	if x.Keadaan != "menunggu" || x.Siap != nil {
		t.Fatal("tidak menunggu orang kedua:", x)
	}
	a.no("dilarang", "putuskanBantuanMasuk", id, true)
	a.no("dilarang", "kodeBantuanMasuk", id)
	b.fresh()
	x = got[rescue](b, "putuskanBantuanMasuk", id, true)
	if x.Keadaan != "siap" || x.Disetujui == nil {
		t.Fatal("tidak siap sesudah disetujui:", x)
	}
	a.fresh()
	k := got[helpCode](a, "kodeBantuanMasuk", id)

	// Pemilik aslinya menolak: kodenya mati saat itu juga, dan tidak bisa langsung diminta lagi.
	if w := s.client.do("DELETE", "/v1/me/recovery-help", ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "sesudah ditolak", helpReset(s.phone, k.Kode, otherPass), 422, "BAD_CODE")
	is(t, "keadaannya", got[rescue](a, "bantuanMasuk", id).Keadaan, "ditolak")
	a.no("dilarang", "mintaBantuanMasuk", id, "Maksa")
	a.no("dilarang", "kodeBantuanMasuk", id)
	is(t, "sandinya tetap", signIn(s.phone, goodPass), 200)
	if text := s.do("GET", "~/activity", nil).Body.String(); !strings.Contains(text, "Nolak bantuan masuk") {
		t.Error("penolakannya tidak tercatat")
	}
}

func TestRescueCannotBeTricked(t *testing.T) {
	alone(t)
	o := newOffice(t)
	a := o.main()
	id := func(s shop) string { return s.tenant.String() }
	ready := func() (shop, string) {
		s := newShop(t, "kelontong", 1)
		a.fresh()
		got[rescue](a, "mintaBantuanMasuk", id(s), "Uji")
		older(t, s, 25)
		return s, got[helpCode](a, "kodeBantuanMasuk", id(s)).Kode
	}
	expire := `UPDATE identity.recovery_helps SET code_at = code_at - interval '31 minutes', code_ends_at = code_ends_at - interval '31 minutes', asked_at = asked_at - interval '2 hours', ready_at = ready_at - interval '2 hours' WHERE asked_tenant = $1`

	s, k := ready()
	force(t, expire, s.tenant)
	want(t, "lewat 30 menit", helpReset(s.phone, k, otherPass), 422, "BAD_CODE")

	// Sepuluh tebakan mematikan kodenya, juga dari banyak alamat.
	s, k = ready()
	force(t, `UPDATE identity.recovery_helps SET attempts = 9 WHERE asked_tenant = $1`, s.tenant)
	want(t, "tebakan", helpReset(s.phone, "ZZZZZZZZZZ", otherPass), 422, "BAD_CODE")
	want(t, "sesudah sepuluh tebakan", helpReset(s.phone, k, otherPass), 422, "BAD_CODE")
	for range 12 {
		helpReset(s.phone, "ZZZZZZZZZZ", otherPass)
	}
	is(t, "dibatasi per nomor", helpReset(s.phone, "ZZZZZZZZZZ", otherPass).Code, 429)

	// Dipakai bersamaan, cuma satu yang menang.
	s, k = ready()
	won := 0
	for _, w := range together(4, func(i int) *httptest.ResponseRecorder {
		return helpReset(s.phone, k, fmt.Sprintf("%s-%d", otherPass, i))
	}) {
		if w.Code == 200 {
			won++
		}
	}
	is(t, "yang menang", won, 1)

	// Nomornya diganti tim: yang jalan mati, dan yang baru menunggu sehari.
	s, k = ready()
	phone := newPhone()
	got[any](a, "simpan", "profil", id(s), m{"nama": "Warung Uji", "pemilik": "Bu Uji", "nomor_wa": phone, "email": "", "jenis": "kelontong"})
	want(t, "nomor baru", helpReset(phone, k, otherPass), 422, "BAD_CODE")
	is(t, "keadaannya", got[rescue](a, "bantuanMasuk", id(s)).Keadaan, "ganti_nomor")
	a.no("dilarang", "mintaBantuanMasuk", id(s), "Uji")

	// Server admin yang dibajak tetap ditahan database.
	s = newShop(t, "kelontong", 1)
	got[rescue](a, "mintaBantuanMasuk", id(s), "Uji")
	where := ` WHERE asked_tenant = '` + id(s) + `'`
	me := scalar[string](t, `SELECT asked_by::text FROM identity.recovery_helps`+where)
	for _, sql := range []string{
		`UPDATE identity.recovery_helps SET code_hash = sha256('x')` + where, `UPDATE identity.recovery_helps SET ready_at = now()` + where, `UPDATE identity.recovery_helps SET solo = false, attempts = 0` + where,
		`UPDATE identity.recovery_helps SET approved_by = '` + me + `', approved_name = 'x'` + where, `SELECT code_hash FROM identity.recovery_helps`,
		`INSERT INTO identity.recovery_helps (user_id, asked_tenant, asked_business, asked_by, asked_name, reason, solo, ready_at) SELECT user_id, asked_tenant, asked_business, asked_by, 'x', 'x', false, now() FROM identity.recovery_helps LIMIT 1`,
		`UPDATE identity.users SET phone_moved_at = NULL`,
	} {
		if rolled(t, as("bantu_admin"), sql) == nil {
			t.Error("server admin boleh:", sql)
		}
	}
	for _, sql := range []string{`UPDATE identity.recovery_helps SET code_hash = sha256('x')`, `UPDATE identity.recovery_helps SET ready_at = now()`, `DELETE FROM identity.recovery_helps`,
		`INSERT INTO identity.recovery_helps (user_id, asked_tenant, asked_business, asked_by, asked_name, reason, solo) SELECT gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'x', 'x', true`} {
		if rolled(t, appURL, sql) == nil {
			t.Error("server pelanggan boleh:", sql)
		}
	}
	is(t, "tanpa orangnya tidak kelihatan", scalarAsApp(t, `SELECT count(*) FROM identity.recovery_helps`), 0)
	if _, err := admin.Exec(context.Background(), `UPDATE identity.recovery_helps SET closed_at = NULL, closed_why = NULL WHERE closed_at IS NOT NULL`); err == nil {
		t.Error("permintaan yang sudah selesai bisa dibuka lagi")
	}
}
