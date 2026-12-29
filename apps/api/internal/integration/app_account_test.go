//go:build integration

package integration

import (
	"context"
	"crypto/ed25519"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/sample"
)

// phone meniru aplikasi HP: tanpa Origin, tanpa cookie, token di kepala.
type handset struct {
	tokens     contract.AppTokens
	device, ip string
	name       string
	on         http.Handler
	extra      map[string]string
}

func newApp(name string) *handset { return &handset{name: name, ip: newIP()} }

func (p *handset) do(method, path string, body any) *httptest.ResponseRecorder {
	return p.with(p.tokens.AccessToken, method, path, body)
}

func (p *handset) with(token, method, path string, body any) *httptest.ResponseRecorder {
	raw := ""
	if s, ok := body.(string); ok {
		raw = s
	} else if body != nil {
		b, _ := json.Marshal(body)
		raw = string(b)
	}
	r := httptest.NewRequest(method, path, strings.NewReader(raw))
	r.RemoteAddr = p.ip + ":1000"
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-Bantu-App", "android")
	r.Header.Set("X-Bantu-Device-Name", url.PathEscape(p.name))
	r.Header.Set("Idempotency-Key", uuid.NewString())
	if token != "" {
		r.Header.Set("Authorization", "Bearer "+token)
	}
	if p.device != "" {
		r.Header.Set("X-Bantu-Device", p.device)
	}
	for k, v := range p.extra {
		r.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	h := p.on
	if h == nil {
		h = handler
	}
	h.ServeHTTP(w, r)
	return w
}

func (p *handset) take(t *testing.T, w *httptest.ResponseRecorder) *handset {
	t.Helper()
	x := read[contract.LoginResult](t, w)
	if x.App == nil || x.DeviceToken == nil || x.CsrfToken != "" || w.Header().Get("Set-Cookie") != "" {
		t.Fatal("jawaban buat aplikasi salah:", w.Body, w.Header())
	}
	p.tokens, p.device = *x.App, *x.DeviceToken
	return p
}

func (p *handset) login(t *testing.T, number, pass string) *handset {
	t.Helper()
	return p.take(t, p.with("", "POST", "/v1/auth/login", m{"phone": number, "password": pass}))
}

func (p *handset) refresh(token, pin string) *httptest.ResponseRecorder {
	in := m{"refresh_token": token}
	if pin != "" {
		in["pin"] = pin
	}
	return p.with("", "POST", "/v1/auth/refresh", in)
}

func TestAppSessionRotates(t *testing.T) {
	o := signup(t, "kelontong", 1)
	p := newApp("HP Bu Uji").login(t, o.phone, goodPass)
	me := read[contract.Me](t, p.do("GET", "/v1/me", nil))
	is(t, "akunnya sendiri", row(me.Memberships[0].TenantId, me.CsrfToken == ""), row(o.tenant, true))
	if w := p.do("PATCH", o.at("/outlets/%s", o.outlets[0]), m{"name": "Dari HP", "expected_version": 1}); w.Code != 204 {
		t.Fatal("menulis dari HP:", w.Code, w.Body)
	}
	one := p.tokens
	// Jawabannya hilang di jalan: token lama dikirim lagi, dan dijawab dengan pasangan yang sama.
	two := read[contract.AppTokens](t, p.refresh(one.RefreshToken, ""))
	again := read[contract.AppTokens](t, p.refresh(one.RefreshToken, ""))
	is(t, "ulangan dapat pasangan yang sama", row(again.AccessToken == two.AccessToken, again.RefreshToken == two.RefreshToken, two.RefreshToken != one.RefreshToken), "true true true")
	want(t, "token akses putaran lama", p.with(one.AccessToken, "GET", "/v1/me", nil), 401, "LOGIN_REQUIRED")
	if w := p.with(two.AccessToken, "GET", "/v1/me", nil); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	// Sesudah gantinya terpakai, token lama berarti ada dua pemegang.
	want(t, "token curian", p.refresh(one.RefreshToken, ""), 401, "LOGIN_REQUIRED")
	want(t, "pemiliknya ikut keluar", p.with(two.AccessToken, "GET", "/v1/me", nil), 401, "LOGIN_REQUIRED")
	want(t, "penyegarnya ikut mati", p.refresh(two.RefreshToken, ""), 401, "LOGIN_REQUIRED")
	is(t, "dicatat", scalar[int](t, `SELECT count(*) FROM identity.security_events e JOIN identity.users u ON u.id = e.user_id WHERE u.phone_e164 = $1 AND event = 'app_token_reused'`, o.phone), 1)

	// Yang mencuri dan memakai duluan juga ketahuan waktu pemiliknya kembali.
	p.login(t, o.phone, goodPass)
	thief := read[contract.AppTokens](t, p.refresh(p.tokens.RefreshToken, ""))
	p.with(thief.AccessToken, "GET", "/v1/me", nil)
	want(t, "pemilik memakai token lamanya", p.refresh(p.tokens.RefreshToken, ""), 401, "LOGIN_REQUIRED")
	want(t, "pencurinya keluar", p.with(thief.AccessToken, "GET", "/v1/me", nil), 401, "LOGIN_REQUIRED")
}

func TestAppRefreshInParallel(t *testing.T) {
	o := signup(t, "kelontong", 1)
	p := newApp("HP").login(t, o.phone, goodPass)
	p.on = busy()
	var wg sync.WaitGroup
	var mu sync.Mutex
	seen := map[string]bool{}
	for range 10 {
		wg.Go(func() {
			w := p.refresh(p.tokens.RefreshToken, "")
			if w.Code != 200 {
				t.Error(w.Code, w.Body)
				return
			}
			var x contract.AppTokens
			json.Unmarshal(w.Body.Bytes(), &x)
			mu.Lock()
			seen[x.RefreshToken] = true
			mu.Unlock()
		})
	}
	wg.Wait()
	is(t, "semua dapat putaran yang sama", len(seen), 1)
}

func TestAppDoorIsSeparate(t *testing.T) {
	o := signup(t, "kelontong", 1)
	p := newApp("HP").login(t, o.phone, goodPass)
	path, body := o.at("/outlets/%s", o.outlets[0]), m{"name": "X", "expected_version": 1}
	for name, extra := range map[string]map[string]string{
		"dari halaman lain":           {"Origin": "https://jahat.example"},
		"dari origin kosong":          {"Origin": "null"},
		"dengan cookie orang":         {"Cookie": o.cookie},
		"mengaku sistem lain":         {"X-Bantu-App": "windows"},
		"tanpa kepala aplikasi":       {"X-Bantu-App": ""},
		"cookie tanpa tanda aplikasi": {"X-Bantu-App": "", "Cookie": o.cookie, "X-CSRF-Token": o.csrf},
	} {
		q := *p
		q.extra = extra
		want(t, name, q.do("PATCH", path, body), 403, "BAD_ORIGIN")
	}
	q := *p
	q.extra = map[string]string{"Origin": origin}
	want(t, "token HP dari dashboard", q.do("PATCH", path, body), 401, "LOGIN_REQUIRED")
	want(t, "token HP buat baca dari dashboard", q.do("GET", "/v1/me", nil), 401, "LOGIN_REQUIRED")
	w := httptest.NewRecorder()
	r := httptest.NewRequest("OPTIONS", "/v1/me", nil)
	r.Header.Set("Origin", origin)
	handler.ServeHTTP(w, r)
	if h := strings.ToLower(w.Header().Get("Access-Control-Allow-Headers")); strings.Contains(h, "bantu") || strings.Contains(h, "authorization") {
		t.Error("kepala aplikasi diizinkan dari browser:", h)
	}
	// Browser tidak pernah menerima token, dan jalur HP tertutup buat browser.
	if x := read[contract.LoginResult](t, login(t, sample.PhoneOwnerA).do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, o.phone, goodPass))); x.App != nil || x.DeviceToken != nil {
		t.Error("browser menerima token HP")
	}
	for _, x := range [][2]string{{"POST", "/v1/auth/lock"}, {"PUT", "/v1/auth/pin"}, {"PUT", "/v1/auth/key"}, {"DELETE", "/v1/auth/key"}} {
		want(t, x[0]+x[1]+" dari browser", o.do(x[0], x[1], `{}`), 403, "APP_ONLY")
		want(t, x[0]+x[1]+" tanpa masuk", newApp("HP").do(x[0], x[1], `{}`), 401, "LOGIN_REQUIRED")
	}
	// Token yang diutak-atik.
	a, b := p.tokens.AccessToken, p.tokens.RefreshToken
	flip := func(s string, at int) string {
		c := byte('A')
		if s[at] == 'A' {
			c = 'B'
		}
		return s[:at] + string(c) + s[at+1:]
	}
	for name, token := range map[string]string{"nomor sesi": flip(a, 5), "putaran": flip(a, 26), "tanda": flip(a, 50), "penyegar dipakai masuk": b, "kepanjangan": a + "A", "kosong": "", "cookie web": cookieValue(o.client, "__Host-bantu_session")} {
		want(t, name, p.with(token, "GET", "/v1/me", nil), 401, "LOGIN_REQUIRED")
	}
	want(t, "akses dipakai menyegarkan", p.refresh(a, ""), 401, "LOGIN_REQUIRED")
	var leaked int
	admin.QueryRow(context.Background(), `SELECT count(*) FROM identity.app_sessions s WHERE s::text LIKE '%' || $1 || '%'`, a[30:]).Scan(&leaked)
	is(t, "token tersimpan di database", leaked, 0)
}

// Peran apa pun tetap masuk selama aplikasinya masih dipakai, juga sesudah lama ditinggal.
func TestAppStaysSignedIn(t *testing.T) {
	o := signup(t, "kelontong", 1)
	k := o.hire(t, "Rina", o.role(t, "cashier"), o.outlets[0])
	for name, p := range map[string]*handset{"pemilik": newApp("HP Pemilik").login(t, o.phone, goodPass), "kasir": newApp("HP Kasir").login(t, k.phone, otherPass)} {
		left := func(set string) int {
			t.Helper()
			if set != "" {
				force(t, `UPDATE identity.app_sessions SET `+set+` WHERE id = $1`, p.tokens.SessionId)
			}
			return scalar[int](t, `SELECT round(extract(epoch FROM expires_at - now()) / 86400)::int FROM identity.app_sessions WHERE id = $1`, p.tokens.SessionId)
		}
		left(`last_seen_at = now() - interval '100 days', expires_at = now() + interval '1 day', access_until = now() - interval '1 second'`)
		p.tokens = read[contract.AppTokens](t, p.refresh(p.tokens.RefreshToken, ""))
		is(t, name+" dibuka lagi sesudah 100 hari", left(""), 180)
		left(`last_seen_at = now() - interval '2 minutes', expires_at = now() + interval '1 day'`)
		is(t, name+" memakai aplikasinya", p.do("GET", "/v1/me", nil).Code, 200)
		is(t, name+" masanya mulai lagi", left(""), 180)
		// Yang memilih tidak diingat tetap habis pada waktunya.
		left(`remember = false, last_seen_at = now() - interval '2 minutes', expires_at = now() + interval '1 day'`)
		p.do("GET", "/v1/me", nil)
		is(t, name+" yang tidak diingat", left(""), 1)
	}
}

func TestAppSessionEnds(t *testing.T) {
	o := signup(t, "kelontong", 1)
	k := o.hire(t, "Rina", o.role(t, "cashier"), o.outlets[0])
	user := scalar[uuid.UUID](t, `SELECT id FROM identity.users WHERE phone_e164 = $1`, k.phone)
	enter := func() *handset { return newApp("HP Rina").login(t, k.phone, otherPass) }
	dead := func(name string, p *handset) {
		t.Helper()
		want(t, name+": akses", p.do("GET", "/v1/me", nil), 401, "LOGIN_REQUIRED")
		want(t, name+": penyegar", p.refresh(p.tokens.RefreshToken, ""), 401, "LOGIN_REQUIRED")
	}
	p := enter()
	if w := p.do("POST", "/v1/auth/logout", nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	dead("keluar", p)
	for name, sql := range map[string]string{
		"kedaluwarsa": `UPDATE identity.app_sessions SET expires_at = now() - interval '1 second' WHERE revoked_at IS NULL AND user_id = $1`,
	} {
		p := enter()
		if _, err := admin.Exec(context.Background(), sql, user); err != nil {
			t.Fatal(err)
		}
		dead(name, p)
	}
	p = enter()
	admin.Exec(context.Background(), `UPDATE identity.app_sessions SET access_until = now() - interval '1 second' WHERE revoked_at IS NULL AND user_id = $1`, user)
	want(t, "akses lewat 15 menit", p.do("GET", "/v1/me", nil), 401, "LOGIN_REQUIRED")
	p.tokens = read[contract.AppTokens](t, p.refresh(p.tokens.RefreshToken, ""))
	if w := p.do("GET", "/v1/me", nil); w.Code != 200 {
		t.Error("sesudah disegarkan:", w.Code)
	}
	other := newApp("HP lain").login(t, k.phone, otherPass)
	if w := o.do("DELETE", o.at("/staff/%s", k.id), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	dead("dikeluarkan pemilik", p)
	dead("dikeluarkan pemilik, HP kedua", other)
}

func TestAppPin(t *testing.T) {
	o := signup(t, "kelontong", 1)
	p := newApp("HP toko").login(t, o.phone, goodPass)
	want(t, "kunci tanpa PIN", p.do("POST", "/v1/auth/lock", nil), 422, "PIN_NEEDED")
	for _, bad := range []string{"123456", "111111", "121212", "12345", "abcdef", ""} {
		want(t, "PIN "+bad, p.do("PUT", "/v1/auth/pin", m{"pin": bad}), 400, "INVALID_INPUT")
	}
	if w := p.do("PUT", "/v1/auth/pin", m{"pin": "918273"}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "ganti PIN tanpa sandi", p.do("PUT", "/v1/auth/pin", m{"pin": "564738"}), 400, "INVALID_INPUT")
	want(t, "ganti PIN sandi salah", p.do("PUT", "/v1/auth/pin", m{"pin": "564738", "password": "salah-sekali-9"}), 400, "INVALID_INPUT")
	if w := p.do("POST", "/v1/auth/lock", nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "sesudah dikunci", p.do("GET", "/v1/me", nil), 401, "LOGIN_REQUIRED")
	want(t, "segarkan tanpa PIN", p.refresh(p.tokens.RefreshToken, ""), 403, "PIN_REQUIRED")
	want(t, "PIN salah", p.refresh(p.tokens.RefreshToken, "918274"), 422, "BAD_PIN")
	next := read[contract.AppTokens](t, p.refresh(p.tokens.RefreshToken, "918273"))
	if w := p.with(next.AccessToken, "GET", "/v1/me", nil); w.Code != 200 {
		t.Fatal("sesudah PIN benar:", w.Code, w.Body)
	}
	p.tokens = next

	// Dua orang di HP yang sama punya PIN sendiri-sendiri.
	k := o.hire(t, "Rina", o.role(t, "cashier"), o.outlets[0])
	q := &handset{name: p.name, ip: p.ip, device: p.device}
	q.login(t, k.phone, otherPass)
	q.do("PUT", "/v1/auth/pin", m{"pin": "918273"})
	is(t, "sesi berdampingan", row(p.do("GET", "/v1/me", nil).Code, q.do("GET", "/v1/me", nil).Code), "200 200")
	is(t, "PIN yang sama tidak kelihatan sama", scalar[int](t, `SELECT count(DISTINCT pin_hash) FROM identity.app_sessions WHERE id IN ($1, $2)`, p.tokens.SessionId, q.tokens.SessionId), 2)

	// Tebakan bersamaan berhenti di lima, dan PIN yang benar pun ikut ditahan.
	p.do("POST", "/v1/auth/lock", nil)
	p.on = busy()
	var wg sync.WaitGroup
	var mu sync.Mutex
	codes := map[int]int{}
	for i := range 20 {
		wg.Go(func() {
			w := p.refresh(p.tokens.RefreshToken, fmt.Sprintf("70%04d", i*37))
			mu.Lock()
			codes[w.Code]++
			mu.Unlock()
		})
	}
	wg.Wait()
	is(t, "tebakan, ditambah satu yang salah tadi", row(codes[422], codes[429]), "4 16")
	want(t, "PIN benar waktu ditahan", p.refresh(p.tokens.RefreshToken, "918273"), 429, "TOO_MANY_ATTEMPTS")
	if w := q.do("GET", "/v1/me", nil); w.Code != 200 {
		t.Error("orang lain di HP itu ikut tertahan:", w.Code)
	}
	// Lupa PIN: masuk lagi pakai sandi, sesi yang terkunci diganti.
	old := p.tokens
	p.login(t, o.phone, goodPass)
	want(t, "sesi lama diganti", p.refresh(old.RefreshToken, "918273"), 401, "LOGIN_REQUIRED")
}

type finger struct {
	id   uuid.UUID
	priv ed25519.PrivateKey
}

func (p *handset) enroll(t *testing.T, pass string) finger {
	t.Helper()
	pub, priv, _ := ed25519.GenerateKey(nil)
	return finger{read[contract.Created](t, p.do("PUT", "/v1/auth/key", m{"public_key": base64.RawURLEncoding.EncodeToString(pub), "password": pass})).Id, priv}
}

func (p *handset) challenge(t *testing.T, id uuid.UUID) contract.AppChallenge {
	t.Helper()
	return read[contract.AppChallenge](t, p.with("", "POST", "/v1/auth/key/challenge", m{"key_id": id}))
}

func (p *handset) touch(f finger, c contract.AppChallenge) *httptest.ResponseRecorder {
	nonce, _ := base64.RawURLEncoding.DecodeString(c.Nonce)
	sig := ed25519.Sign(f.priv, identity.SignedText(c.ChallengeId, nonce))
	return p.with("", "POST", "/v1/auth/key/login", m{"key_id": f.id, "challenge_id": c.ChallengeId, "signature": base64.RawURLEncoding.EncodeToString(sig)})
}

func TestFingerprintLogin(t *testing.T) {
	o := signup(t, "kelontong", 1)
	p := newApp("HP Bu Uji").login(t, o.phone, goodPass)
	pub, _, _ := ed25519.GenerateKey(nil)
	want(t, "tanpa sandi yang benar", p.do("PUT", "/v1/auth/key", m{"public_key": base64.RawURLEncoding.EncodeToString(pub), "password": "salah-sekali-9"}), 400, "INVALID_INPUT")
	want(t, "kunci asal", p.do("PUT", "/v1/auth/key", m{"public_key": "abc", "password": goodPass}), 400, "INVALID_INPUT")
	f := p.enroll(t, goodPass)
	p.do("POST", "/v1/auth/logout", nil)
	c := p.challenge(t, f.id)
	p.take(t, p.touch(f, c))
	if w := p.do("GET", "/v1/me", nil); w.Code != 200 {
		t.Fatal("masuk pakai sidik jari:", w.Code, w.Body)
	}
	want(t, "tanda tangan dipakai ulang", p.touch(f, c), 401, "BAD_KEY")
	c = p.challenge(t, f.id)
	_, stranger, _ := ed25519.GenerateKey(nil)
	want(t, "kunci orang lain", p.touch(finger{f.id, stranger}, c), 401, "BAD_KEY")
	want(t, "tantangannya hangus sesudah salah", p.touch(f, c), 401, "BAD_KEY")
	c = p.challenge(t, f.id)
	admin.Exec(context.Background(), `UPDATE identity.app_challenges SET expires_at = now() - interval '1 second' WHERE id = $1`, c.ChallengeId)
	want(t, "tantangan basi", p.touch(f, c), 401, "BAD_KEY")
	c = p.challenge(t, f.id)
	want(t, "dari HP lain", newApp("HP maling").touch(f, c), 401, "BAD_KEY")
	none := p.challenge(t, uuid.New())
	want(t, "kunci yang tidak ada", p.touch(finger{uuid.New(), f.priv}, none), 401, "BAD_KEY")
	b := signup(t, "kelontong", 1)
	q := newApp("HP lain").login(t, b.phone, goodPass)
	g := q.enroll(t, goodPass)
	want(t, "tantangan milik kunci lain", p.touch(f, q.challenge(t, g.id)), 401, "BAD_KEY")

	// Dimatikan sendiri, dan mati ikut ganti sandi.
	if w := q.do("DELETE", "/v1/auth/key", nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "sesudah dimatikan", q.touch(g, q.challenge(t, g.id)), 401, "BAD_KEY")
	admin.Exec(context.Background(), `UPDATE identity.users SET email = 'jari@example.com', email_verified_at = now() WHERE phone_e164 = $1`, o.phone)
	id := read[contract.CodeSent](t, o.do("POST", "/v1/auth/recovery", `{"email":"jari@example.com"}`)).RequestId
	if w := o.do("POST", "/v1/auth/recovery/confirm", fmt.Sprintf(`{"email":"jari@example.com","request_id":%q,"code":%q,"password":%q}`, id, digits.FindString(lastMail(t).Text), otherPass)); w.Code != 200 {
		t.Fatal("ganti sandi:", w.Code, w.Body)
	}
	want(t, "sidik jari sesudah ganti sandi", p.touch(f, p.challenge(t, f.id)), 401, "BAD_KEY")
	want(t, "sesi HP sesudah ganti sandi", p.refresh(p.tokens.RefreshToken, ""), 401, "LOGIN_REQUIRED")

	// Dari aplikasi juga langsung masuk, lewat token di badan jawaban dan tanpa cookie.
	id = read[contract.CodeSent](t, p.do("POST", "/v1/auth/recovery", `{"email":"jari@example.com"}`)).RequestId
	p.take(t, p.with("", "POST", "/v1/auth/recovery/confirm", fmt.Sprintf(`{"email":"jari@example.com","request_id":%q,"code":%q,"password":%q}`, id, digits.FindString(lastMail(t).Text), goodPass+"-hp")))
	is(t, "langsung masuk", p.do("GET", "/v1/me", nil).Code, 200)
}

func TestRemovingALostPhone(t *testing.T) {
	o, b := signup(t, "kelontong", 1), signup(t, "kelontong", 1)
	lost, kept := newApp("HP hilang").login(t, o.phone, goodPass), newApp("HP baru").login(t, o.phone, goodPass)
	f := lost.enroll(t, goodPass)
	lost.do("POST", "/v1/auth/logout", nil)
	list := read[contract.AppDeviceList](t, kept.do("GET", "/v1/me/devices", nil)).Items
	is(t, "yang tinggal sidik jarinya tetap kelihatan", len(list), 2)
	var id uuid.UUID
	for _, d := range list {
		if d.Name == "HP hilang" {
			id = d.Id
			is(t, "keadaannya", row(d.SignedIn, d.Fingerprint, d.Current), "false true false")
		} else {
			is(t, "HP ini", row(d.SignedIn, d.Fingerprint, d.Current), "true false true")
		}
	}
	want(t, "HP milik orang lain", b.do("DELETE", "/v1/me/devices/"+id.String(), ""), 404, "NOT_FOUND")
	// Dari dashboard juga bisa.
	if w := o.do("DELETE", "/v1/me/devices/"+id.String(), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "sidik jari di HP hilang", lost.touch(f, lost.challenge(t, f.id)), 401, "BAD_KEY")
	is(t, "yang lain tetap masuk", kept.do("GET", "/v1/me", nil).Code, 200)
	is(t, "tinggal satu", len(read[contract.AppDeviceList](t, o.do("GET", "/v1/me/devices", "")).Items), 1)
}
