//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/settings"
)

// Server yang baru dipasang belum punya suntingan apa pun, jadi pendaftarannya harus tertutup sampai tim membukanya.
func TestSignupStartsClosed(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	old := newShop(t, "kelontong", 1)
	force(t, `DELETE FROM backoffice.documents`)
	settings.Use(nil)

	people := func() int { return scalar[int](t, `SELECT count(*) FROM identity.users`) }
	shops := func() int { return scalar[int](t, `SELECT count(*) FROM tenants`) }
	users, tenants := people(), shops()
	phone := newPhone()
	body := registerBody(phone, goodPass, "kelontong", 1)
	for name, x := range map[string]string{
		"nomor baru": body,
		// Nomor yang sudah terdaftar dijawab sama, jadi tidak bisa dipakai menebak siapa pelanggan kita.
		"nomor lama":                 registerBody(old.phone, goodPass, "kelontong", 1),
		"mengaku sudah dibuka":       strings.Replace(body, `{"name"`, `{"daftar_buka":"ya","name"`, 1),
		"minta jenis yang belum ada": strings.Replace(body, `"template_id":"kelontong"`, `"template_id":null,"request":{"story":"Usaha titip hewan","name":"Titip hewan","pattern":"jasa"}`, 1),
	} {
		c := client{ip: newIP()}
		w := c.do("POST", "/v1/auth/register", x)
		if w.Code < 400 || len(w.Result().Cookies()) != 0 {
			t.Error(name, "lolos", w.Code, w.Body)
		}
		if name != "mengaku sudah dibuka" {
			want(t, name, w, 403, "SIGNUP_CLOSED")
		}
	}
	want(t, "cerita AI", client{ip: newIP()}.do("POST", "/v1/onboarding/assist", `{"turns":[{"answer":"kedai kopi"}]}`), 403, "SIGNUP_CLOSED")
	is(t, "tidak ada akun baru", people(), users)
	is(t, "tidak ada usaha baru", shops(), tenants)

	var conf contract.PublicConfig
	json.Unmarshal(client{ip: newIP()}.do("GET", "/v1/config", "").Body.Bytes(), &conf)
	is(t, "situs tahu", conf.Settings["daftar_buka"], "tidak")
	// Yang sudah jadi pelanggan tidak ikut kena.
	is(t, "pelanggan lama tetap bisa masuk", client{ip: newIP()}.do("POST", "/v1/auth/login", `{"phone":"`+old.phone+`","password":"`+goodPass+`"}`).Code, 200)

	a.fresh()
	a.setting("daftar_buka", "ya")
	settings.Use(nil)
	is(t, "sesudah dibuka tim", client{ip: newIP()}.do("POST", "/v1/auth/register", body).Code, 200)
}
