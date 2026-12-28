package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"

	. "bantuumkm/api/internal/contract"
)

const origin = "http://localhost:3001"

// Handler tanpa database: semua yang diuji di sini harus berhenti sebelum menyentuh data.
func call(t *testing.T, method, path, body string, header map[string]string) (*httptest.ResponseRecorder, Error) {
	t.Helper()
	h := NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}}, nil, nil, nil)
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	for k, v := range header {
		r.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	var e Error
	_ = json.Unmarshal(w.Body.Bytes(), &e)
	return w, e
}

func TestRejectedBeforeData(t *testing.T) {
	token := identity.NewToken()
	cookie := cookieName + "=" + string(token)
	outlet := "/v1/tenants/0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c0001/businesses/0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c0011/outlets/0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c0101"
	jsonType := "application/json"
	for name, c := range map[string]struct {
		method, path, body string
		header             map[string]string
		status             int
		code               string
	}{
		"me tanpa sesi":          {"GET", "/v1/me", "", nil, 401, "LOGIN_REQUIRED"},
		"konteks tanpa sesi":     {"GET", outlet + "/context", "", nil, 401, "LOGIN_REQUIRED"},
		"cookie asal":            {"GET", "/v1/me", "", map[string]string{"Cookie": cookieName + "=abc"}, 401, "LOGIN_REQUIRED"},
		"ubah tanpa origin":      {"PATCH", outlet, "{}", map[string]string{"Cookie": cookie, "X-CSRF-Token": token.CSRF()}, 403, "BAD_ORIGIN"},
		"ubah dari situs lain":   {"PATCH", outlet, "{}", map[string]string{"Origin": "https://jahat.example", "Cookie": cookie, "X-CSRF-Token": token.CSRF()}, 403, "BAD_ORIGIN"},
		"ubah tanpa csrf":        {"PATCH", outlet, "{}", map[string]string{"Origin": origin, "Cookie": cookie}, 403, "BAD_CSRF"},
		"csrf milik sesi lain":   {"PATCH", outlet, "{}", map[string]string{"Origin": origin, "Cookie": cookie, "X-CSRF-Token": identity.NewToken().CSRF()}, 403, "BAD_CSRF"},
		"keluar tanpa csrf":      {"POST", "/v1/auth/logout", "", map[string]string{"Origin": origin, "Cookie": cookie}, 403, "BAD_CSRF"},
		"login dari situs lain":  {"POST", "/v1/auth/login", "{}", map[string]string{"Origin": "null", "Content-Type": jsonType}, 403, "BAD_ORIGIN"},
		"login bukan json":       {"POST", "/v1/auth/login", "phone=1", map[string]string{"Origin": origin, "Content-Type": "application/x-www-form-urlencoded"}, 400, "INVALID_INPUT"},
		"login membawa peran":    {"POST", "/v1/auth/login", `{"phone":"081200000001","password":"x","role":"owner"}`, map[string]string{"Origin": origin, "Content-Type": jsonType}, 400, "INVALID_INPUT"},
		"login dua isi":          {"POST", "/v1/auth/login", `{"phone":"0","password":"x"}{}`, map[string]string{"Origin": origin, "Content-Type": jsonType}, 400, "INVALID_INPUT"},
		"login terlalu besar":    {"POST", "/v1/auth/login", `{"phone":"` + strings.Repeat("0", maxBody) + `"}`, map[string]string{"Origin": origin, "Content-Type": jsonType}, 400, "INVALID_INPUT"},
		"daftar tanpa syarat":    {"POST", "/v1/auth/register", `{"name":"A","phone":"081200000001","password":"x","accept_terms":false,"business":{"name":"B"}}`, map[string]string{"Origin": origin, "Content-Type": jsonType}, 400, "INVALID_INPUT"},
		"daftar kurang isian":    {"POST", "/v1/auth/register", `{"name":"A","phone":"081200000001","password":"x","accept_terms":true,"business":{}}`, map[string]string{"Origin": origin, "Content-Type": jsonType}, 400, "INVALID_INPUT"},
		"kode tanpa sesi":        {"POST", "/v1/me/email/confirm", `{"code":"123456"}`, map[string]string{"Origin": origin, "Content-Type": jsonType}, 401, "LOGIN_REQUIRED"},
		"autentikator dihapus":   {"POST", "/v1/auth/mfa/verify", `{"code":"123456"}`, map[string]string{"Origin": origin, "Content-Type": jsonType}, 404, "NOT_FOUND"},
		"karyawan tanpa sesi":    {"GET", strings.Split(outlet, "/outlets")[0] + "/staff", "", nil, 401, "LOGIN_REQUIRED"},
		"buang tanpa sesi":       {"DELETE", outlet + "?expected_version=1", "", map[string]string{"Origin": origin}, 401, "LOGIN_REQUIRED"},
		"undangan dari luar":     {"POST", "/v1/invitations/accept", "{}", map[string]string{"Origin": "https://jahat.example", "Content-Type": jsonType}, 403, "BAD_ORIGIN"},
		"login nomor asal":       {"POST", "/v1/auth/login", `{"phone":"halo","password":"x"}`, map[string]string{"Origin": origin, "Content-Type": jsonType}, 400, "INVALID_INPUT"},
		"alamat tidak ada":       {"GET", "/v1/rahasia", "", nil, 404, "NOT_FOUND"},
		"alamat luar tidak ada":  {"GET", "/apa", "", nil, 404, "NOT_FOUND"},
		"login lewat cara salah": {"GET", "/v1/auth/login", "", nil, 405, "METHOD_NOT_ALLOWED"},
	} {
		t.Run(name, func(t *testing.T) {
			w, e := call(t, c.method, c.path, c.body, c.header)
			if w.Code != c.status || e.Code != c.code {
				t.Fatalf("dapat %d %s, harusnya %d %s", w.Code, e.Code, c.status, c.code)
			}
			if e.RequestId == "" || e.RequestId != w.Header().Get("X-Request-Id") || w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("Set-Cookie") != "" {
				t.Error("header jawaban kurang tepat", w.Header())
			}
		})
	}
}

func TestCORS(t *testing.T) {
	if w, _ := call(t, "OPTIONS", "/v1/me", "", map[string]string{"Origin": origin}); w.Header().Get("Access-Control-Allow-Origin") != origin {
		t.Error("origin terdaftar ditolak")
	}
	if w, _ := call(t, "OPTIONS", "/v1/me", "", map[string]string{"Origin": "https://jahat.example"}); w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Error("origin asing diterima")
	}
}

// Kategori yang rusak menjawab untuk dirinya sendiri, tanpa membocorkan sebabnya.
func TestIndustryErrors(t *testing.T) {
	for _, c := range []struct {
		err    error
		status int
		code   string
	}{
		{industry.ErrPaused, 503, "INDUSTRY_UNAVAILABLE"}, {industry.ErrUpdating, 503, "INDUSTRY_UNAVAILABLE"},
		{industry.ErrBusy, 503, "INDUSTRY_UNAVAILABLE"}, {fmt.Errorf("fnb: %w", industry.ErrBroken), 503, "INDUSTRY_UNAVAILABLE"},
		{idempotency.ErrMismatch, 409, "IDEMPOTENCY_CONFLICT"},
		{problem.Forbidden, 403, "FORBIDDEN"}, {identity.ErrNoSession, 401, "LOGIN_REQUIRED"},
		{fmt.Errorf("pgx: rahasia fnb"), 503, "UNAVAILABLE"},
	} {
		r := httptest.NewRequest("POST", "/", nil)
		w := httptest.NewRecorder()
		respond(w, r.WithContext(context.WithValue(r.Context(), keyUser, identity.User{})), c.err, nil)
		if w.Code != c.status || !strings.Contains(w.Body.String(), c.code) || strings.Contains(w.Body.String(), "fnb") {
			t.Errorf("%v: %d %s", c.err, w.Code, w.Body)
		}
	}
}

// Isian wajib yang ketinggalan tidak boleh dibaca sebagai false atau nol.
func TestDecodeNeedsEveryField(t *testing.T) {
	for body, want := range map[string]bool{
		`{"name":"A","phone":"1","outlet_id":"0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c0101","active":true,"expected_version":1}`:                 true,
		`{"name":"A","phone":"1","outlet_id":"0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c0101","active":true,"expected_version":1,"schedule":null}`: true,
		`{"name":"A","phone":"1","outlet_id":"0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c0101","expected_version":1}`:                               false,
		`{"name":"A","phone":"1","outlet_id":"0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c0101","active":null,"expected_version":1}`:                 false,
		`{"name":"A","phone":"1","outlet_id":"0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c0101","active":true,"expected_version":1,"role":"owner"}`:  false,
		`null`: false, `[]`: false, ``: false,
	} {
		r := httptest.NewRequest("PATCH", "/", strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		var in UpdateStaffRequest
		if got := decode(httptest.NewRecorder(), r, &in); got != want {
			t.Errorf("%s: %v", body, got)
		}
	}
}

// Satu alamat yang membanjiri server ditahan sebelum menyentuh data, alamat lain tidak ikut kena.
func TestFloodIsStopped(t *testing.T) {
	h := NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}}, nil, nil, nil)
	send := func(ip string) int {
		r := httptest.NewRequest("GET", "/v1/me", nil)
		r.RemoteAddr = ip + ":1"
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code == 429 && w.Header().Get("Retry-After") == "" {
			t.Error("tidak ada lama tunggunya")
		}
		return w.Code
	}
	codes := map[int]int{}
	for range 400 {
		codes[send("203.0.113.1")]++
	}
	if codes[401] < 150 || codes[429] < 150 {
		t.Error("banjir permintaan tidak ditahan:", codes)
	}
	if got := send("203.0.113.2"); got != 401 {
		t.Error("alamat lain ikut tertahan:", got)
	}
}

func TestSessionCookie(t *testing.T) {
	c := cookie(cookieName, "x", 60)
	if !c.Secure || !c.HttpOnly || c.SameSite != http.SameSiteLaxMode || c.Path != "/" || c.Domain != "" || !strings.HasPrefix(c.Name, "__Host-") {
		t.Errorf("%+v", c)
	}
}

func TestClientIP(t *testing.T) {
	proxies := []netip.Prefix{netip.MustParsePrefix("10.0.0.0/8")}
	for _, c := range []struct{ remote, forwarded, want string }{
		{"203.0.113.9:1", "1.1.1.1", "203.0.113.9"},
		{"10.0.0.1:1", "1.1.1.1, 203.0.113.9", "203.0.113.9"},
		{"10.0.0.1:1", "203.0.113.9, 10.0.0.2", "203.0.113.9"},
		{"10.0.0.1:1", "palsu", "10.0.0.1"},
		{"10.0.0.1:1", "", "10.0.0.1"},
		{"[2001:db8:1:2:aaaa::1]:1", "", "2001:db8:1:2::"},
		{"[2001:db8:1:2:bbbb::2]:1", "", "2001:db8:1:2::"},
		{"10.0.0.1:1", "2001:db8:1:3::9", "2001:db8:1:3::"},
		{"[::ffff:203.0.113.9]:1", "", "203.0.113.9"},
	} {
		r := httptest.NewRequest("GET", "/", nil)
		r.RemoteAddr = c.remote
		r.Header.Set("X-Forwarded-For", c.forwarded)
		if got := ClientIP(r, proxies); got.String() != c.want {
			t.Errorf("%+v: %s", c, got)
		}
	}
}
