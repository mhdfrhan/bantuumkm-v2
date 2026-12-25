//go:build integration

package integration

import (
	"context"
	"crypto/hmac"
	"crypto/sha1"
	"encoding/base32"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"regexp"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
)

const (
	goodPass  = "warung-kopi-senja-7"
	otherPass = "warung-teh-pagi-88"
)

var phones atomic.Uint32

func newPhone() string { return fmt.Sprintf("+62812700%05d", phones.Add(1)) }

func open(t *testing.T, templates ...string) {
	t.Helper()
	admin.Exec(context.Background(), `UPDATE business_templates SET status = 'pilot' WHERE id = ANY($1)`, templates)
	t.Cleanup(func() {
		admin.Exec(context.Background(), `UPDATE business_templates SET status = 'pilot' WHERE status = 'draft'`)
	})
}

func scalar[T any](t *testing.T, sql string, args ...any) (v T) {
	t.Helper()
	if err := admin.QueryRow(context.Background(), sql, args...).Scan(&v); err != nil {
		t.Fatal(sql, err)
	}
	return v
}

// authenticator menghitung kode sendiri dari RFC 6238, tidak meminjam kode server.
func authenticator(t *testing.T, secret string, at time.Time) string {
	t.Helper()
	raw, err := base32.StdEncoding.WithPadding(base32.NoPadding).DecodeString(strings.ReplaceAll(secret, " ", ""))
	if err != nil {
		t.Fatal(err)
	}
	h := hmac.New(sha1.New, raw)
	binary.Write(h, binary.BigEndian, uint64(at.Unix()/30))
	sum := h.Sum(nil)
	o := sum[19] & 15
	return fmt.Sprintf("%06d", binary.BigEndian.Uint32(sum[o:])&0x7fffffff%1_000_000)
}

func want(t *testing.T, name string, w *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	var e contract.Error
	json.Unmarshal(w.Body.Bytes(), &e)
	if w.Code != status || e.Code != code {
		t.Errorf("%s: dapat %d %s, harusnya %d %s", name, w.Code, w.Body, status, code)
	}
}

func read[T any](t *testing.T, w *httptest.ResponseRecorder) (v T) {
	t.Helper()
	if w.Code >= 300 || json.Unmarshal(w.Body.Bytes(), &v) != nil {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	return v
}

type owner struct {
	client
	phone            string
	tenant, business uuid.UUID
	outlets          []uuid.UUID
	secret           string
	backup           []string
}

func registerBody(phone, pass, template string, outlets int) string {
	return fmt.Sprintf(`{"name":"Bu Uji","phone":%q,"password":%q,"accept_terms":true,"business":{"name":"Warung Uji","template_id":%q,"outlets":%d,"timezone":"Asia/Makassar"}}`, phone, pass, template, outlets)
}

func (o owner) space() string { return "/v1/tenants/" + o.tenant.String() + "/businesses" }
func (o owner) at(path string, args ...any) string {
	return o.space() + "/" + o.business.String() + fmt.Sprintf(path, args...)
}

func (o owner) overview(t *testing.T) contract.Workspace {
	t.Helper()
	return read[contract.Workspace](t, o.do("GET", o.space(), ""))
}

func signup(t *testing.T, template string, outlets int) owner {
	t.Helper()
	open(t, template)
	o := owner{client: client{ip: newIP()}, phone: newPhone()}
	w := o.do("POST", "/v1/auth/register", registerBody(o.phone, goodPass, template, outlets))
	if w.Code != 200 {
		t.Fatal("daftar:", w.Code, w.Body)
	}
	o.client = o.enter(t, w)
	o.tenant = read[contract.Me](t, o.do("GET", "/v1/me", "")).Memberships[0].TenantId
	b := o.overview(t).Businesses[0]
	o.business = b.Id
	for _, x := range b.Outlets {
		o.outlets = append(o.outlets, x.Id)
	}
	return o
}

func secure(t *testing.T, c client, pass string) (client, string, []string) {
	t.Helper()
	s := read[contract.MfaSetup](t, c.do("POST", "/v1/auth/mfa/setup", fmt.Sprintf(`{"password":%q}`, pass)))
	w := c.do("POST", "/v1/auth/mfa/activate", fmt.Sprintf(`{"code":%q}`, authenticator(t, s.Secret, time.Now())))
	return c.enter(t, w), s.Secret, read[contract.MfaActivated](t, w).BackupCodes
}

func securedOwner(t *testing.T, template string, outlets int) owner {
	t.Helper()
	o := signup(t, template, outlets)
	o.client, o.secret, o.backup = secure(t, o.client, goodPass)
	return o
}

func (o owner) role(t *testing.T, code string) uuid.UUID {
	t.Helper()
	for _, r := range read[contract.RoleList](t, o.do("GET", o.at("/roles"), "")).Roles {
		if r.Code != nil && *r.Code == code {
			return r.Id
		}
	}
	t.Fatal("peran tidak ada:", code)
	return uuid.Nil
}

func (o owner) post(path, body string) *httptest.ResponseRecorder {
	o.key = uuid.NewString()
	return o.do("POST", o.at("%s", path), body)
}

func staffBody(name, phone string, role, outlet uuid.UUID) string {
	return fmt.Sprintf(`{"name":%q,"phone":%q,"title":"","role_id":%q,"outlet_id":%q}`, name, phone, role, outlet)
}

type worker struct {
	client
	id    uuid.UUID
	phone string
}

// hire menambah karyawan, mengundang, lalu menerima undangannya.
func (o owner) hire(t *testing.T, name string, role, outlet uuid.UUID) worker {
	t.Helper()
	k := worker{phone: newPhone(), client: client{ip: newIP()}}
	k.id = read[contract.Created](t, o.post("/staff", staffBody(name, k.phone, role, outlet))).Id
	i := read[contract.Invitation](t, o.do("PUT", o.at("/staff/%s/invitation", k.id), ""))
	w := k.do("POST", "/v1/invitations/accept", fmt.Sprintf(`{"code":%q,"password":%q}`, i.Code, otherPass))
	if w.Code != 200 {
		t.Fatal("terima undangan:", w.Code, w.Body)
	}
	k.client = k.enter(t, w)
	return k
}

func (o owner) staff(t *testing.T, id uuid.UUID) contract.Staff {
	t.Helper()
	for _, s := range read[contract.StaffList](t, o.do("GET", o.at("/staff"), "")).Staff {
		if s.Id == id {
			return s
		}
	}
	return contract.Staff{}
}

func updateBody(s contract.Staff, outlet uuid.UUID, active bool) string {
	return fmt.Sprintf(`{"name":%q,"phone":%q,"outlet_id":%q,"active":%v,"expected_version":%d}`, s.Name, s.Phone, outlet, active, s.Version)
}

func lastMail(t *testing.T) identity.Mail {
	t.Helper()
	m, err := identity.OpenMail(box, scalar[[]byte](t, `SELECT sealed_message FROM identity.mail_outbox ORDER BY id DESC LIMIT 1`))
	if err != nil {
		t.Fatal(err)
	}
	return m
}

var digits = regexp.MustCompile(`[0-9]{8}`)

func TestSignupMakesOneBusiness(t *testing.T) {
	ctx := context.Background()
	phone, c := newPhone(), client{ip: newIP()}
	admin.Exec(ctx, `UPDATE business_templates SET status = 'draft' WHERE id = 'laundry'`)
	want(t, "jenis usaha yang belum dibuka", c.do("POST", "/v1/auth/register", registerBody(phone, goodPass, "laundry", 1)), 400, "INVALID_INPUT")
	open(t, "kelontong")
	want(t, "sandi lemah", c.do("POST", "/v1/auth/register", registerBody(phone, "12345678", "kelontong", 1)), 400, "INVALID_INPUT")
	want(t, "minta paket sendiri", c.do("POST", "/v1/auth/register", strings.Replace(registerBody(phone, goodPass, "kelontong", 1), `{"name"`, `{"plan":"maju","name"`, 1)), 400, "INVALID_INPUT")
	if n := scalar[int](t, `SELECT count(*) FROM identity.users WHERE phone_e164 = $1`, phone); n != 0 {
		t.Error("akun terlanjur dibuat dari isian yang salah")
	}

	// Tombol daftar ditekan delapan kali bersamaan.
	var wg sync.WaitGroup
	tenants := sync.Map{}
	for range 8 {
		wg.Go(func() {
			c := client{ip: c.ip}
			w := c.do("POST", "/v1/auth/register", registerBody(phone, goodPass, "kelontong", 1))
			if w.Code != 200 {
				t.Error("daftar bersamaan:", w.Code, w.Body)
				return
			}
			tenants.Store(read[contract.Me](t, c.enter(t, w).do("GET", "/v1/me", "")).Memberships[0].TenantId, true)
		})
	}
	wg.Wait()
	n := 0
	tenants.Range(func(_, _ any) bool { n++; return true })
	if n != 1 || scalar[int](t, `SELECT count(*) FROM memberships WHERE phone_e164 = $1`, phone) != 1 {
		t.Error("daftar berkali-kali membuat lebih dari satu usaha:", n)
	}
	want(t, "nomor orang lain", c.do("POST", "/v1/auth/register", registerBody(phone, otherPass, "kelontong", 1)), 400, "INVALID_INPUT")

	o := signup(t, "kelontong", 5)
	v := o.overview(t)
	d := v.Duties[0]
	if v.Name != "Bu Uji" || len(v.Businesses[0].Outlets) != 5 || v.Businesses[0].Outlets[0].Timezone != "Asia/Makassar" || v.Plan.Key != "maju" || v.Plan.Status != "trial" ||
		len(v.Duties) != 1 || !d.Role.IsOwner || d.OutletId != nil || !slices.Contains(d.ActiveModules, "satuan") || *v.Usage != struct {
		Outlets int64 `json:"outlets"`
		Staff   int64 `json:"staff"`
	}{5, 0} {
		t.Errorf("isi ruang usaha baru: %+v", v)
	}
	if left := time.Until(v.Plan.EndAt); left > 14*24*time.Hour || left < 14*24*time.Hour-time.Minute {
		t.Error("masa coba bukan 14 hari:", left)
	}
	if n := scalar[int](t, `SELECT count(*) FROM roles WHERE tenant_id = $1`, o.tenant); n != 7 {
		t.Error("peran bawaan:", n)
	}
	var raw string
	admin.QueryRow(ctx, `SELECT coalesce(string_agg(changes::text, ''), '') FROM audit_events WHERE tenant_id = $1`, o.tenant).Scan(&raw)
	if raw == "" || strings.Contains(raw, o.phone) || strings.Contains(raw, goodPass) {
		t.Error("jejak audit kosong atau memuat data pribadi:", raw)
	}
}

func TestRememberMe(t *testing.T) {
	o := signup(t, "kelontong", 1)
	for body, long := range map[string]bool{`,"remember":false}`: false, `,"remember":true}`: true, `}`: true} {
		c := client{ip: newIP()}
		w := c.do("POST", "/v1/auth/login", strings.TrimSuffix(fmt.Sprintf(`{"phone":%q,"password":%q}`, o.phone, goodPass), "}")+body)
		if w.Code != 200 {
			t.Fatal(w.Code, w.Body)
		}
		age := -1
		for _, x := range w.Result().Cookies() {
			if x.Name == "__Host-bantu_session" {
				age = x.MaxAge
			}
		}
		days := scalar[float64](t, `SELECT extract(epoch FROM expires_at - created_at) / 86400 FROM identity.sessions WHERE user_id = (SELECT id FROM identity.users WHERE phone_e164 = $1) ORDER BY created_at DESC LIMIT 1`, o.phone)
		if (age == 180*24*3600) != long || (age == 0) == long || (days > 179) != long || (days < 1.01) == long {
			t.Errorf("%s: cookie %d detik, sesi %.1f hari", body, age, days)
		}
	}
}

func TestSecurityCode(t *testing.T) {
	ctx := context.Background()
	o := signup(t, "kelontong", 1)
	want(t, "karyawan tanpa kode", o.do("GET", o.at("/staff"), ""), 403, "MFA_REQUIRED")
	want(t, "peran tanpa kode", o.do("GET", o.at("/roles"), ""), 403, "MFA_REQUIRED")
	want(t, "sampah tanpa kode", o.do("GET", o.at("/trash"), ""), 403, "MFA_REQUIRED")
	want(t, "aktifkan tanpa disiapkan", o.do("POST", "/v1/auth/mfa/activate", `{"code":"123456"}`), 409, "MFA_NOT_READY")
	want(t, "siapkan dengan sandi salah", o.do("POST", "/v1/auth/mfa/setup", `{"password":"salah-sandi-ini"}`), 400, "INVALID_INPUT")
	s := read[contract.MfaSetup](t, o.do("POST", "/v1/auth/mfa/setup", fmt.Sprintf(`{"password":%q}`, goodPass)))
	want(t, "belum aktif tetap ditolak", o.do("GET", o.at("/staff"), ""), 403, "MFA_REQUIRED")
	want(t, "kode asal", o.do("POST", "/v1/auth/mfa/activate", `{"code":"000000"}`), 422, "BAD_CODE")
	want(t, "kode lama", o.do("POST", "/v1/auth/mfa/activate", fmt.Sprintf(`{"code":%q}`, authenticator(t, s.Secret, time.Now().Add(-10*time.Minute)))), 422, "BAD_CODE")
	code := authenticator(t, s.Secret, time.Now())
	w := o.do("POST", "/v1/auth/mfa/activate", fmt.Sprintf(`{"code":%q}`, code))
	old, on := o.client, o.enter(t, w)
	backup := read[contract.MfaActivated](t, w).BackupCodes
	want(t, "sesi sebelum kode", old.do("GET", "/v1/me", ""), 401, "LOGIN_REQUIRED")
	if got := on.do("GET", o.at("/staff"), ""); got.Code != 200 || len(backup) != 10 {
		t.Error("setelah kode:", got.Code, got.Body, backup)
	}
	want(t, "timpa kode yang aktif", on.do("POST", "/v1/auth/mfa/setup", fmt.Sprintf(`{"password":%q}`, goodPass)), 409, "MFA_ALREADY_ON")

	// Yang cuma tahu sandinya tetap tertahan di bagian rawan, dan kode yang sudah dipakai tidak bisa diputar ulang.
	thief := client{ip: newIP()}
	thief = thief.enter(t, thief.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, o.phone, goodPass)))
	want(t, "sesi lain", thief.do("GET", o.at("/staff"), ""), 403, "MFA_REQUIRED")
	want(t, "kode dipakai ulang", thief.do("POST", "/v1/auth/mfa/verify", fmt.Sprintf(`{"code":%q}`, code)), 422, "BAD_CODE")
	w = thief.do("POST", "/v1/auth/mfa/verify", fmt.Sprintf(`{"code":%q}`, strings.ToLower(backup[0][:5]+"-"+backup[0][5:])))
	in := thief.enter(t, w)
	if read[contract.MfaVerified](t, w).BackupCodesLeft != 9 || in.do("GET", o.at("/staff"), "").Code != 200 {
		t.Error("kode cadangan tidak berlaku:", w.Body)
	}
	want(t, "kode cadangan dua kali", in.do("POST", "/v1/auth/mfa/verify", fmt.Sprintf(`{"code":%q}`, backup[0])), 422, "BAD_CODE")
	want(t, "tebakan keenam", in.do("POST", "/v1/auth/mfa/verify", fmt.Sprintf(`{"code":%q}`, backup[1])), 429, "TOO_MANY_ATTEMPTS")

	// Kode yang sudah lewat 12 jam ditanya lagi.
	admin.Exec(ctx, `UPDATE identity.sessions SET mfa_at = now() - interval '12 hours 1 minute' WHERE mfa_at IS NOT NULL`)
	want(t, "kode kemarin", on.do("GET", o.at("/staff"), ""), 403, "MFA_REQUIRED")
	var plain bool
	admin.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM identity.factors WHERE encode(sealed_secret, 'escape') LIKE '%' || $1 || '%')`, s.Secret).Scan(&plain)
	if plain {
		t.Error("rahasia kode tersimpan apa adanya")
	}
}

func TestRecovery(t *testing.T) {
	ctx := context.Background()
	o, other := securedOwner(t, "kelontong", 1), signup(t, "kelontong", 1)
	mail := strings.TrimPrefix(o.phone, "+") + "@contoh.id"
	ask := func(c client, mail string) uuid.UUID {
		return read[contract.CodeSent](t, c.do("POST", "/v1/auth/recovery", fmt.Sprintf(`{"email":%q}`, mail))).RequestId
	}
	reset := func(c client, mail string, id uuid.UUID, code, pass string) *httptest.ResponseRecorder {
		return c.do("POST", "/v1/auth/recovery/confirm", fmt.Sprintf(`{"email":%q,"request_id":%q,"code":%q,"password":%q}`, mail, id, code, pass))
	}
	letters := func() int { return scalar[int](t, `SELECT count(*) FROM identity.mail_outbox`) }
	want(t, "ganti email pakai sandi salah", o.do("POST", "/v1/me/email", fmt.Sprintf(`{"email":%q,"password":"bukan-sandinya"}`, mail)), 400, "INVALID_INPUT")
	id := read[contract.CodeSent](t, o.do("POST", "/v1/me/email", fmt.Sprintf(`{"email":%q,"password":%q}`, mail, goodPass))).RequestId
	code := digits.FindString(lastMail(t).Text)

	// Email yang belum dicek tidak bisa dipakai memulihkan akun.
	before := letters()
	ask(client{ip: newIP()}, mail)
	if letters() != before {
		t.Error("kode terkirim ke email yang belum dicek")
	}
	want(t, "kode email milik orang lain", other.do("POST", "/v1/me/email/confirm", fmt.Sprintf(`{"request_id":%q,"code":%q}`, id, code)), 422, "BAD_CODE")
	if w := o.do("POST", "/v1/me/email/confirm", fmt.Sprintf(`{"request_id":%q,"code":%q}`, id, code)); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "kode email dua kali", o.do("POST", "/v1/me/email/confirm", fmt.Sprintf(`{"request_id":%q,"code":%q}`, id, code)), 422, "BAD_CODE")

	// Jawaban dan lamanya mirip, terdaftar atau tidak.
	start := time.Now()
	ask(client{ip: newIP()}, "tidak-ada@contoh.id")
	unknown := time.Since(start)
	start = time.Now()
	c := client{ip: newIP()}
	id = ask(c, mail)
	if d := time.Since(start) - unknown; d > 150*time.Millisecond || d < -150*time.Millisecond {
		t.Error("lama jawabannya membocorkan email yang terdaftar:", d)
	}
	m := lastMail(t)
	code = digits.FindString(m.Text)
	if m.To != mail || code == "" {
		t.Fatal("surat salah alamat:", m.To)
	}
	for range 5 {
		want(t, "tebak kode", reset(c, mail, id, "00000000", otherPass), 422, "BAD_CODE")
	}
	want(t, "kode benar setelah lima tebakan", reset(c, mail, id, code, otherPass), 422, "BAD_CODE")

	c = client{ip: newIP()}
	id = ask(c, mail)
	code = digits.FindString(lastMail(t).Text)
	want(t, "kode dipasangkan ke email lain", reset(c, "tidak-ada@contoh.id", id, code, otherPass), 422, "BAD_CODE")
	want(t, "sandi baru lemah", reset(c, mail, id, code, "abc"), 400, "INVALID_INPUT")
	if w := reset(c, mail, id, code, otherPass); w.Code != 204 {
		t.Fatal("ganti sandi:", w.Code, w.Body)
	}
	want(t, "kode dua kali", reset(c, mail, id, code, goodPass), 422, "BAD_CODE")
	want(t, "sesi lama", o.do("GET", "/v1/me", ""), 401, "LOGIN_REQUIRED")
	try := func(pass string) *httptest.ResponseRecorder {
		return client{ip: newIP()}.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, o.phone, pass))
	}
	want(t, "sandi lama", try(goodPass), 401, "BAD_CREDENTIALS")
	in := client{ip: newIP()}.enter(t, try(otherPass))
	want(t, "email saja tidak cukup untuk bagian rawan", in.do("GET", o.at("/staff"), ""), 403, "MFA_REQUIRED")

	// Kode yang kedaluwarsa.
	c = client{ip: newIP()}
	id = ask(c, mail)
	code = digits.FindString(lastMail(t).Text)
	admin.Exec(ctx, `UPDATE identity.email_codes SET expires_at = now() - interval '1 second' WHERE id = $1`, id)
	want(t, "kode kedaluwarsa", reset(c, mail, id, code, goodPass), 422, "BAD_CODE")
}

// Orang iseng yang menebak-nebak sandi tidak bisa mengunci pemilik nomornya di perangkat yang biasa dia pakai.
func TestStrangerCannotLockOwnerOut(t *testing.T) {
	o := signup(t, "kelontong", 1)
	for range 12 {
		client{ip: newIP()}.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":"tebakan-ngawur"}`, o.phone))
	}
	body := fmt.Sprintf(`{"phone":%q,"password":%q}`, o.phone, goodPass)
	want(t, "perangkat baru ikut tertahan", client{ip: newIP()}.do("POST", "/v1/auth/login", body), 429, "TOO_MANY_ATTEMPTS")
	if w := o.do("POST", "/v1/auth/login", body); w.Code != 200 {
		t.Error("pemilik terkunci di perangkatnya sendiri:", w.Code, w.Body)
	}
}

// Satu akun yang membanjiri ditahan tanpa mengganggu akun lain, dan orang luar tidak bisa menghabiskan jatah usaha orang.
func TestFloodStaysWithItsSender(t *testing.T) {
	o := securedOwner(t, "kelontong", 2)
	cashier := o.role(t, "cashier")
	var insiders, outsiders []client
	for i := range 8 {
		insiders = append(insiders, o.hire(t, fmt.Sprintf("Kasir %d", i), cashier, o.outlets[0]).client)
		outsiders = append(outsiders, signup(t, "kelontong", 1).client)
	}
	flood := func(from []client, times int, path string) map[int]int {
		var mu sync.Mutex
		var wg sync.WaitGroup
		codes := map[int]int{}
		slots := make(chan struct{}, 100) // di bawah batas serentak seluruh server
		for _, c := range from {
			c.rush = true
			for range times {
				slots <- struct{}{}
				wg.Go(func() {
					defer func() { <-slots }()
					w := c.do("GET", path, "")
					mu.Lock()
					defer mu.Unlock()
					codes[w.Code]++
					if w.Code == 429 && w.Header().Get("Retry-After") == "" {
						t.Error("tidak ada lama tunggunya")
					}
				})
			}
		}
		wg.Wait()
		return codes
	}

	path := o.at("/outlets/%s/context", o.outlets[0])
	if codes := flood(outsiders, 55, path); codes[404] <= 300 || codes[200] != 0 {
		t.Error("orang luar:", codes)
	}
	o.rush = true
	if w := o.do("GET", path, ""); w.Code != 200 {
		t.Error("orang luar menghabiskan jatah usaha ini:", w.Code, w.Body)
	}
	o.rush = false

	// Alamatnya berganti-ganti, jadi yang menahan pasti batas per akun.
	var hopping []client
	for range 5 {
		c := outsiders[0]
		c.ip = newIP()
		hopping = append(hopping, c)
	}
	if codes := flood(hopping, 50, "/v1/me"); codes[200] < 1 || codes[429] < 50 {
		t.Error("satu akun membanjiri:", codes)
	}
	if w := o.do("GET", "/v1/me", ""); w.Code != 200 {
		t.Error("akun lain ikut tertahan:", w.Code)
	}
	// Tiap orang masih di bawah jatahnya sendiri, jadi yang menahan pasti batas per usaha.
	if codes := flood(insiders, 55, path); codes[429] < 1 || codes[200] < 300 {
		t.Error("batas per usaha:", codes)
	}
}
