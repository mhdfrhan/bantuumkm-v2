//go:build integration

package integration

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/settings"
)

// Selama kode dimatikan tim, tidak ada satu pun jalan yang mengirim WA atau surat berisi kode, walau penghubungnya menyala.
func TestCodesOff(t *testing.T) {
	g := newGowa(t)
	g.open()
	o := signup(t, "kelontong", 1)
	g.prove(o)
	mail := uuid.NewString()[:8] + "@contoh.id"
	force(t, `UPDATE identity.users SET email = $2, email_verified_at = now() WHERE phone_e164 = $1`, o.phone, mail)
	letters := func() int { return scalar[int](t, `SELECT count(*) FROM identity.mail_outbox`) }
	ways := func(on http.Handler) contract.RecoveryOptions {
		return read[contract.RecoveryOptions](t, client{ip: newIP(), on: on}.do("GET", "/v1/auth/recovery/options", ""))
	}
	onWA := func(path, body string) *httptest.ResponseRecorder {
		return client{ip: newIP(), on: g.on}.do("POST", path, body)
	}

	// Diminta sebelum dimatikan, pesannya baru datang sesudahnya.
	late := g.recover(o.phone)
	settings.Use([]settings.Edit{{Collection: "sistem", ID: "daftar_buka", Body: []byte(`{"nilai":"ya"}`)}})
	t.Cleanup(plainSettings)
	n, before := len(g.sent), letters()

	is(t, "pilihan lewat WA", ways(g.on), contract.RecoveryOptions{})
	is(t, "pilihan lewat email", ways(handler), contract.RecoveryOptions{})
	g.write(jidOf(o.phone), late.Message)
	g.quiet("permintaan lama", n)
	for _, phone := range []string{o.phone, "+628129999999"} {
		want(t, "lupa sandi WA "+phone, onWA("/v1/auth/recovery/whatsapp", fmt.Sprintf(`{"phone":%q}`, phone)), 503, "WHATSAPP_OFF")
	}
	for _, to := range []string{mail, "tidak-ada@contoh.id"} {
		want(t, "lupa sandi email "+to, client{ip: newIP()}.do("POST", "/v1/auth/recovery", fmt.Sprintf(`{"email":%q}`, to)), 503, "EMAIL_OFF")
	}
	want(t, "pasang email", o.do("POST", "/v1/me/email", fmt.Sprintf(`{"email":"baru@contoh.id","password":%q}`, goodPass)), 503, "EMAIL_OFF")
	want(t, "mengaku kodenya nyala", client{ip: newIP()}.do("POST", "/v1/auth/recovery?kode_kirim=ya", fmt.Sprintf(`{"email":%q}`, mail)), 503, "EMAIL_OFF")
	// Tanpa kode, tidak ada jalan pintas buat mengganti kata sandi.
	want(t, "kode tebakan WA", g.reset(o.phone, late.RequestId, "000000", otherPass), 422, "BAD_CODE")
	want(t, "kode tebakan tim", client{ip: newIP()}.do("POST", "/v1/auth/recovery/help", fmt.Sprintf(`{"phone":%q,"code":"ABCDEFGH23","password":%q}`, o.phone, otherPass)), 422, "BAD_CODE")
	is(t, "surat baru", letters(), before)

	// Yang tidak butuh kode tetap jalan.
	fresh := signup(t, "kelontong", 1)
	want(t, "buktikan nomor", g.with(fresh).do("POST", "/v1/me/phone", ""), 503, "WHATSAPP_OFF")
	if w := onWA("/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, fresh.phone, goodPass)); w.Code != 200 {
		t.Error("masuk ikut mati:", w.Code, w.Body)
	}
	is(t, "WA sesudah semuanya", len(g.sent), n)

	plainSettings()
	is(t, "dinyalakan lagi", ways(g.on), contract.RecoveryOptions{Whatsapp: true})
}
