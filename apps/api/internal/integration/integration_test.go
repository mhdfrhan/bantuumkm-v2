//go:build integration

// Package integration menguji isolasi data di PostgreSQL nyata memakai akun server, bukan akun admin.
//
//	TEST_DATABASE_URL  akun admin database kosong khusus uji. Isinya akan dipakai dan tidak dibersihkan.
//	TEST_EMBEDDED=1    menjalankan PostgreSQL sementara. Pertama kali akan mengunduh programnya.
//	TEST_PORT          porta PostgreSQL sementara, supaya dua bagian uji bisa jalan bersamaan.
package integration

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	embeddedpostgres "github.com/fergusstrange/embedded-postgres"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/sample"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/migrations"
)

const (
	origin   = "http://localhost:3001"
	password = "contoh-sandi-uji"
	rolePass = "hanya-untuk-uji"
)

var (
	admin   *pgx.Conn
	runtime *pgxpool.Pool
	handler http.Handler
	appURL  string
	rawURL  string
	box     *secret.Box
	lastIP  atomic.Uint32
)

func TestMain(m *testing.M) {
	code, err := start(m)
	if err != nil {
		fmt.Fprintln(os.Stderr, "uji integrasi tidak bisa mulai:", err)
		code = 1
	}
	os.Exit(code)
}

func start(m *testing.M) (int, error) {
	ctx := context.Background()
	raw := os.Getenv("TEST_DATABASE_URL")
	if raw == "" {
		if os.Getenv("TEST_EMBEDDED") != "1" {
			return 1, fmt.Errorf("isi TEST_DATABASE_URL atau TEST_EMBEDDED=1")
		}
		port := uint32(54329)
		if n, err := strconv.ParseUint(os.Getenv("TEST_PORT"), 10, 16); err == nil {
			port = uint32(n)
		}
		dir, err := os.MkdirTemp("", "bantu-pg-")
		if err != nil {
			return 1, err
		}
		defer os.RemoveAll(dir)
		pg := embeddedpostgres.NewDatabase(embeddedpostgres.DefaultConfig().Port(port).RuntimePath(dir + "/run").DataPath(dir + "/data").Encoding("UTF8").Locale("C"))
		if err := pg.Start(); err != nil {
			return 1, err
		}
		defer pg.Stop()
		raw = fmt.Sprintf("postgres://postgres:postgres@localhost:%d/postgres?sslmode=disable", port)
	}
	var err error
	if admin, err = pgx.Connect(ctx, raw); err != nil {
		return 1, err
	}
	defer admin.Close(ctx)
	roles, err := os.ReadFile("../../../../infrastructure/db/roles.sql")
	if err != nil {
		return 1, err
	}
	if _, err = admin.Exec(ctx, string(roles)+"; ALTER ROLE bantu_migrator PASSWORD '"+rolePass+"'; ALTER ROLE bantu_app PASSWORD '"+rolePass+"'; ALTER ROLE bantu_admin PASSWORD '"+rolePass+"'; ALTER ROLE bantu_backup PASSWORD '"+rolePass+"'"); err != nil {
		return 1, err
	}
	rawURL = raw
	if _, err = migrations.Up(ctx, as("bantu_migrator"), all.Modules); err != nil {
		return 1, err
	}
	if err = sample.Insert(ctx, admin, password); err != nil {
		return 1, err
	}
	if err = sample.OpenSignup(ctx, admin); err != nil {
		return 1, err
	}
	// Satu koneksi saja, supaya pemakaian ulang koneksi antar ruang usaha benar-benar terjadi.
	appURL = as("bantu_app")
	pool, err := pgxpool.ParseConfig(appURL)
	if err != nil {
		return 1, err
	}
	pool.MaxConns = 1
	if runtime, err = pgxpool.NewWithConfig(ctx, pool); err != nil {
		return 1, err
	}
	defer runtime.Close()
	one, _ := url.Parse(appURL)
	query := one.Query()
	query.Set("pool_max_conns", "1")
	one.RawQuery = query.Encode()
	d, err := db.Open(ctx, one.String())
	if err != nil {
		return 1, err
	}
	defer d.Close()
	if box, err = secret.New(base64.StdEncoding.EncodeToString([]byte("kunci-khusus-uji-32-byte-panjang"))); err != nil {
		return 1, err
	}
	handler = api.NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box, Mail: true, Payments: []config.Payment{{Name: "fake", Keys: []string{payKey}}}}, d, industry.NewSet(d.MaxConns(), all.Modules), nil)
	plainSettings()
	return m.Run(), nil
}

// plainSettings membuang pengaturan yang tersisa dari uji lain. Pendaftarannya dibuka, karena hampir semua uji mulai dari orang yang mendaftar.
func plainSettings() {
	settings.Use([]settings.Edit{{Collection: "sistem", ID: "daftar_buka", Body: []byte(`{"nilai":"ya"}`)}, {Collection: "sistem", ID: "kode_kirim", Body: []byte(`{"nilai":"ya"}`)}})
}

func as(user string) string {
	u, _ := url.Parse(rawURL)
	u.User = url.UserPassword(user, rolePass)
	return u.String()
}

type client struct {
	cookie, csrf, ip, key string
	rush                  bool         // tidak mau antre, khusus menguji pembatasnya
	on                    http.Handler // kosong berarti server biasa yang koneksinya cuma satu
}

// newIP memberi tiap orang alamat sendiri supaya batas per alamat tidak mencampur uji yang berbeda.
func newIP() string {
	n := lastIP.Add(1)
	return fmt.Sprintf("192.0.%d.%d", 2+n/250, 1+n%250)
}

// enter mengambil cookie dan token dari jawaban masuk, daftar, atau kode keamanan.
func (c client) enter(t *testing.T, w *httptest.ResponseRecorder) client {
	t.Helper()
	var out contract.LoginResult
	json.Unmarshal(w.Body.Bytes(), &out)
	jar := map[string]string{}
	for _, x := range strings.Split(c.cookie, "; ") {
		if k, v, ok := strings.Cut(x, "="); ok {
			jar[k] = v
		}
	}
	for _, x := range w.Result().Cookies() {
		jar[x.Name] = x.Value
		if !x.Secure || !x.HttpOnly {
			t.Error("cookie tidak terlindungi:", x)
		}
	}
	all := []string{}
	for k, v := range jar {
		all = append(all, k+"="+v)
	}
	c.cookie, c.csrf = strings.Join(all, "; "), out.CsrfToken
	return c
}

// do mengantre kalau kena batas kecepatan, seperti orang yang menunggu sebentar. Uji mengirim jauh lebih rapat dari orang asli.
func (c client) do(method, path, body string) *httptest.ResponseRecorder {
	for {
		w := c.send(method, path, body)
		if c.rush || w.Code != 429 || !strings.Contains(w.Body.String(), `"TOO_MANY_REQUESTS"`) {
			return w
		}
		time.Sleep(200 * time.Millisecond)
	}
}

func (c client) send(method, path, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	if c.ip == "" {
		c.ip = "198.51.100.1"
	}
	r.RemoteAddr = c.ip + ":1000"
	r.Header.Set("Origin", origin)
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-CSRF-Token", c.csrf)
	if c.key != "" {
		r.Header.Set("Idempotency-Key", c.key)
	}
	if c.cookie != "" {
		r.Header.Set("Cookie", c.cookie)
	}
	w := httptest.NewRecorder()
	if c.on == nil {
		c.on = handler
	}
	c.on.ServeHTTP(w, r)
	return w
}

func login(t *testing.T, phone string) client {
	t.Helper()
	c := client{ip: newIP()}
	w := c.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, phone, password))
	if w.Code != 200 {
		t.Fatalf("login %s: %d %s", phone, w.Code, w.Body)
	}
	return c.enter(t, w)
}

func cookieValue(c client, name string) string {
	_, v, _ := strings.Cut(c.cookie, name+"=")
	v, _, _ = strings.Cut(v, ";")
	return v
}

func outlet(tenant, business, id uuid.UUID) string {
	return fmt.Sprintf("/v1/tenants/%s/businesses/%s/outlets/%s", tenant, business, id)
}

func TestMeShowsOwnTenantOnly(t *testing.T) {
	for phone, want := range map[string]uuid.UUID{sample.PhoneOwnerA: sample.TenantA, sample.PhoneCashierA: sample.TenantA, sample.PhoneOwnerB: sample.TenantB} {
		var me contract.Me
		w := login(t, phone).do("GET", "/v1/me", "")
		json.Unmarshal(w.Body.Bytes(), &me)
		if w.Code != 200 || len(me.Memberships) != 1 || me.Memberships[0].TenantId != want {
			t.Errorf("%s: %d %s", phone, w.Code, w.Body)
		}
	}
}

// SEC01: kasir A1 mencoba A2 dan B1.
func TestCashierCannotLeaveOutlet(t *testing.T) {
	c := login(t, sample.PhoneCashierA)
	list := c.do("GET", "/v1/tenants/"+sample.TenantA.String()+"/businesses", "").Body.String()
	if !strings.Contains(list, sample.A1.String()) || strings.Contains(list, sample.A2.String()) || strings.Contains(list, "Terminal") {
		t.Error("daftar cabang salah:", list)
	}
	ok := c.do("GET", outlet(sample.TenantA, sample.Toko, sample.A1)+"/context", "")
	var ctx contract.OutletContext
	json.Unmarshal(ok.Body.Bytes(), &ctx)
	if ok.Code != 200 || ctx.TemplateId != "kelontong" || strings.Join(ctx.Menu, ",") != "sell,history,cash,more" || ctx.CanManageBilling || ctx.Industry != (contract.Industry{Id: "retail", State: contract.IndustryStateReady}) {
		t.Error("konteks A1:", ok.Code, ok.Body)
	}
	missing := outlet(sample.TenantA, sample.Toko, uuid.New())
	for name, path := range map[string]string{
		"A2":                outlet(sample.TenantA, sample.Toko, sample.A2),
		"B1":                outlet(sample.TenantB, sample.Laundry, sample.B1),
		"B1 lewat ruang A":  outlet(sample.TenantA, sample.Laundry, sample.B1),
		"B1 lewat bisnis A": outlet(sample.TenantA, sample.Toko, sample.B1),
		"A1 lewat ruang B":  outlet(sample.TenantB, sample.Toko, sample.A1),
	} {
		// Jawabannya harus sama persis dengan cabang yang memang tidak ada.
		for _, ask := range []func(string) *httptest.ResponseRecorder{
			func(p string) *httptest.ResponseRecorder { return c.do("GET", p+"/context", "") },
			func(p string) *httptest.ResponseRecorder {
				return c.do("PATCH", p, `{"name":"Dibajak","expected_version":1}`)
			},
		} {
			w, none := ask(path), ask(missing)
			var got, want contract.Error
			json.Unmarshal(w.Body.Bytes(), &got)
			json.Unmarshal(none.Body.Bytes(), &want)
			otherBusiness := !strings.Contains(path, sample.TenantA.String()+"/businesses/"+sample.Toko.String())
			if got.Code == "" || (w.Code != 404 && otherBusiness) || (!otherBusiness && (w.Code != none.Code || got.Code != want.Code || got.Message != want.Message)) {
				t.Errorf("%s memberi petunjuk: %d %s", name, w.Code, w.Body)
			}
		}
	}
	if w := c.do("GET", "/v1/tenants/"+sample.TenantB.String()+"/businesses", ""); w.Code != 404 {
		t.Error("ruang B terbuka:", w.Code)
	}
	if w := c.do("PATCH", outlet(sample.TenantA, sample.Toko, sample.A1), `{"name":"Punya Rina","expected_version":1}`); w.Code != 403 {
		t.Error("kasir bisa ganti nama cabang:", w.Code)
	}
}

// SEC02: langsung ke database dengan akun server dan satu koneksi yang dipakai bergantian.
func TestRowSecurity(t *testing.T) {
	ctx := context.Background()
	tables := []string{"tenants", "memberships", "businesses", "outlets", "roles", "role_modules", "role_specials", "role_assignments", "audit_events", "idempotency_keys", "outlet_devices", "enabled_modules", "subscriptions", "billing_invoices", "addon_grants", "addon_periods", "credit_wallets", "credit_entries", "support_tickets", "support_messages", "custom_offers", "hardware_orders", "hardware_history", "hardware_warranties", "hardware_claims", "notifications", "notification_recipients", "notification_settings", "notification_rules", "notification_told"}
	scope := func(tx pgx.Tx, tenant string) {
		if _, err := tx.Exec(ctx, `SELECT set_config('app.tenant_id', $1, true)`, tenant); err != nil {
			t.Fatal(err)
		}
	}
	for _, step := range []uuid.UUID{sample.TenantA, sample.TenantB, uuid.Nil, sample.TenantA} {
		tx, err := runtime.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if step != uuid.Nil {
			scope(tx, step.String())
		}
		for _, table := range tables {
			column := "tenant_id"
			if table == "tenants" {
				column = "id"
			}
			var total, foreign int
			if err := tx.QueryRow(ctx, fmt.Sprintf(`SELECT count(*), count(*) FILTER (WHERE %s <> $1) FROM %s`, column, table), step).Scan(&total, &foreign); err != nil {
				t.Fatal(table, err)
			}
			if foreign != 0 || (step == uuid.Nil && total != 0) || (step != uuid.Nil && table == "outlets" && total == 0) {
				t.Errorf("%s dalam konteks %s: %d baris, %d asing", table, step, total, foreign)
			}
		}
		tx.Commit(ctx)
	}
	try := func(sql string, args ...any) (int64, error) {
		tx, err := runtime.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer tx.Rollback(ctx)
		scope(tx, sample.TenantA.String())
		tag, err := tx.Exec(ctx, sql, args...)
		return tag.RowsAffected(), err
	}
	if n, err := try(`UPDATE outlets SET name = 'Dibajak' WHERE id = $1`, sample.B1); n != 0 || err != nil {
		t.Errorf("cabang B terjangkau dari A: %d baris, %v", n, err)
	}
	// Pembanding: query yang sama harus berhasil di ruang sendiri, supaya uji di atas tidak lolos karena salah tulis.
	if n, err := try(`UPDATE outlets SET name = 'Boleh' WHERE id = $1`, sample.A1); n != 1 || err != nil {
		t.Errorf("cabang sendiri tidak terjangkau: %d baris, %v", n, err)
	}
	for name, c := range map[string]struct {
		sql  string
		args []any
	}{
		"audit atas nama B":  {`INSERT INTO audit_events (tenant_id, actor_user_id, action, object_id, changes, request_id) VALUES ($1,$2,'x',$2,'{}','x')`, []any{sample.TenantB, sample.OwnerA}},
		"pindah ruang":       {`UPDATE outlets SET tenant_id = $1`, []any{sample.TenantB}},
		"ubah audit":         {`UPDATE audit_events SET action = 'x'`, nil},
		"hapus audit":        {`DELETE FROM audit_events`, nil},
		"hapus cabang":       {`DELETE FROM outlets`, nil},
		"naik peran":         {`INSERT INTO role_assignments (tenant_id, membership_id, role_id) SELECT tenant_id, id, id FROM memberships`, nil},
		"jadi pemilik":       {`INSERT INTO role_assignments (tenant_id, membership_id, role_id) SELECT m.tenant_id, m.id, r.id FROM memberships m JOIN roles r USING (tenant_id) WHERE r.is_owner AND m.id = $1`, []any{sample.StaffCashierA}},
		"tukar jadi pemilik": {`UPDATE role_assignments SET role_id = $1 WHERE membership_id = $2`, []any{sample.RoleID(0, "owner"), sample.StaffCashierA}},
		"copot pemilik":      {`UPDATE role_assignments SET role_id = $1 WHERE membership_id = $2`, []any{sample.RoleID(0, "cashier"), sample.StaffOwnerA}},
		"nonaktif pemilik":   {`UPDATE memberships SET status = 'inactive' WHERE id = $1`, []any{sample.StaffOwnerA}},
		"ubah peran pemilik": {`UPDATE roles SET name = 'x' WHERE is_owner`, nil},
		"pasang paket":       {`INSERT INTO subscriptions (tenant_id, plan_version_id, kind, start_at, end_at) VALUES ($1,'maju-1','paid',now(),now() + interval '30 days')`, []any{sample.TenantA}},
		"coba lebih lama":    {`INSERT INTO subscriptions (tenant_id, plan_version_id, kind, start_at, end_at) VALUES ($1,'maju-1','trial',now() - interval '1 hour',now() + interval '300 days')`, []any{sample.TenantA}},
		"panjangin paket":    {`UPDATE subscriptions SET end_at = end_at + interval '1 year'`, nil},
		"ubah paket":         {`UPDATE plan_versions SET staff_limit = 999`, nil},
		"lunasin sendiri":    {`UPDATE billing_invoices SET status = 'paid', paid_at = now()`, nil},
		"bikin tagihan":      {`INSERT INTO billing_invoices (tenant_id, id, business_id, number, order_ref, lane, kind, request, lines, total, created_by, expires_at) VALUES ($1, gen_random_uuid(), $2, 'BU261225-AAAAAA', 'BU-' || gen_random_uuid(), 'plan', 'plan', '{}', '[]', 1, $3, now() + interval '1 day')`, []any{sample.TenantA, sample.Toko, sample.OwnerA}},
		"pasang fitur":       {`INSERT INTO addon_grants (tenant_id, sku, quantity, many, bought_at, anchor_day) VALUES ($1,'staff5',1,true,now(),1)`, []any{sample.TenantA}},
		"isi kuota":          {`INSERT INTO credit_wallets (tenant_id, business_id, sku, balance) VALUES ($1,$2,'wa_credits',100)`, []any{sample.TenantA, sample.Toko}},
		"baca kabar bayar":   {`SELECT * FROM billing_events`, nil},
		"baca nomor tagihan": {`SELECT * FROM billing_order_refs`, nil},
		"ngaku tim":          {`INSERT INTO support_messages (tenant_id, ticket_id, sender, author_name, body) VALUES ($1, gen_random_uuid(), 'team', 'BantuUMKM', 'x')`, []any{sample.TenantA}},
		"nawar sendiri":      {`UPDATE custom_offers SET rent = 1`, nil},
		"harga alat sendiri": {`UPDATE hardware_orders SET total = 1`, nil},
		"ubah harga fitur":   {`UPDATE addon_versions SET price = 1`, nil},
		"bikin kabar":        {`INSERT INTO announcements (title, body, starts_at, ends_at) VALUES ('x','x',now(),now() + interval '1 day')`, nil},
		"baca surat":         {`SELECT * FROM identity.mail_outbox`, nil},
		"hapus jejak akun":   {`DELETE FROM identity.security_events`, nil},
		"buka jenis usaha":   {`UPDATE business_templates SET status = 'public'`, nil},
		"matikan RLS":        {`ALTER TABLE outlets DISABLE ROW LEVEL SECURITY`, nil},
		"jadi pemilik tabel": {`SET ROLE bantu_migrator`, nil},
	} {
		if _, err := try(c.sql, c.args...); err == nil {
			t.Errorf("%s tidak ditolak", name)
		}
	}
	// Baris akun orang lain tidak bisa disentuh, walau tabelnya tidak punya ruang usaha.
	for _, sql := range []string{`UPDATE identity.users SET password_hash = '$argon2id$x'`, `UPDATE identity.factors SET confirmed_at = now()`, `UPDATE identity.email_codes SET attempts = 0`} {
		if n, err := try(sql); n != 0 {
			t.Errorf("%s: %d baris, %v", sql, n, err)
		}
	}
	if _, err := admin.Exec(ctx, `INSERT INTO role_assignments (tenant_id, membership_id, role_id, business_id, outlet_id)
		SELECT m.tenant_id, m.id, r.id, $2, $3 FROM memberships m JOIN roles r USING (tenant_id) WHERE m.user_id = $1 AND r.code = 'cashier'`, sample.CashierA, sample.Laundry, sample.B1); err == nil {
		t.Error("FK gabungan menerima cabang milik ruang lain")
	}
}

func TestRuntimeRoleMustBeLimited(t *testing.T) {
	u, _ := url.Parse(appURL)
	u.User = url.UserPassword("bantu_migrator", rolePass)
	if d, err := db.Open(context.Background(), u.String()); err == nil {
		d.Close()
		t.Error("server mau jalan dengan akun pemilik tabel")
	}
}

func TestRenameWritesAuditOnce(t *testing.T) {
	ctx := context.Background()
	c, path := login(t, sample.PhoneOwnerA), outlet(sample.TenantA, sample.Toko, sample.A2)
	count := func() (n int) {
		admin.QueryRow(ctx, `SELECT count(*) FROM audit_events WHERE object_id = $1`, sample.A2).Scan(&n)
		return n
	}
	before := count()
	if w := c.do("PATCH", path, `{"name":" Terminal  Baru ","expected_version":1}`); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if w := c.do("PATCH", path, `{"name":"Versi lama","expected_version":1}`); w.Code != 409 {
		t.Error("versi lama diterima:", w.Code)
	}
	for _, body := range []string{`{"name":" ","expected_version":2}`, `{"name":"Baru","expected_version":2,"tenant_id":"` + sample.TenantB.String() + `"}`, `{"name":"Baru"}`} {
		if w := c.do("PATCH", path, body); w.Code != 400 {
			t.Errorf("%s: %d", body, w.Code)
		}
	}
	if w := c.do("GET", "/v1/tenants/"+sample.TenantA.String()+"/businesses", ""); !strings.Contains(w.Body.String(), `"Terminal Baru"`) {
		t.Error("nama baru tidak terlihat:", w.Body)
	}
	if w := login(t, sample.PhoneManagerA).do("PATCH", path, `{"name":"Punya Dewi","expected_version":2}`); w.Code != 403 {
		t.Error("manajer bisa ganti nama cabang:", w.Code)
	}
	if got := count() - before; got != 1 {
		t.Errorf("audit bertambah %d, harusnya 1", got)
	}
}

func TestSessionLifecycle(t *testing.T) {
	ctx := context.Background()
	first := login(t, sample.PhoneOwnerA)
	var leaked int
	admin.QueryRow(ctx, `SELECT count(*) FROM identity.sessions WHERE encode(token_hash, 'escape') LIKE '%' || $1 || '%'`, cookieValue(first, "__Host-bantu_session")).Scan(&leaked)
	if leaked != 0 {
		t.Error("token asli tersimpan di database")
	}
	// Masuk lagi dari browser yang sama mematikan sesi lama.
	w := first.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, sample.PhoneOwnerA, password))
	if w.Code != 200 || first.do("GET", "/v1/me", "").Code != 401 {
		t.Error("sesi lama masih hidup setelah masuk ulang")
	}
	out := login(t, sample.PhoneOwnerA)
	if out.do("POST", "/v1/auth/logout", "").Code != 204 || out.do("GET", "/v1/me", "").Code != 401 {
		t.Error("sesi masih hidup setelah keluar")
	}
	for name, sql := range map[string]string{
		"lama menganggur": `UPDATE identity.sessions SET last_seen_at = now() - interval '31 days' WHERE revoked_at IS NULL AND user_id = $1`,
		"kedaluwarsa":     `UPDATE identity.sessions SET expires_at = now() - interval '1 second' WHERE revoked_at IS NULL AND user_id = $1`,
	} {
		c := login(t, sample.PhoneOwnerA)
		admin.Exec(ctx, sql, sample.OwnerA)
		if c.do("GET", "/v1/me", "").Code != 401 {
			t.Error("sesi masih hidup:", name)
		}
	}
}

func TestRevokedMemberLosesAccessAtOnce(t *testing.T) {
	ctx := context.Background()
	c := login(t, sample.PhoneCashierA)
	path := outlet(sample.TenantA, sample.Toko, sample.A1) + "/context"
	if c.do("GET", path, "").Code != 200 {
		t.Fatal("kasir harusnya bisa masuk dulu")
	}
	admin.Exec(ctx, `UPDATE memberships SET status = 'revoked' WHERE user_id = $1`, sample.CashierA)
	defer admin.Exec(ctx, `UPDATE memberships SET status = 'active' WHERE user_id = $1`, sample.CashierA)
	if w := c.do("GET", path, ""); w.Code != 404 {
		t.Error("akses belum berhenti:", w.Code)
	}
	if w := c.do("GET", "/v1/me", ""); strings.Contains(w.Body.String(), sample.TenantA.String()) {
		t.Error("ruang usaha masih muncul:", w.Body)
	}
}

func TestLoginLimits(t *testing.T) {
	try := func(phone, pass, ip string) *httptest.ResponseRecorder {
		return client{ip: ip}.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, phone, pass))
	}
	known, unknown := try(sample.PhoneOwnerB, "salah-sandi", "198.51.100.20"), try("081299999999", "salah-sandi", "198.51.100.20")
	var a, b contract.Error
	json.Unmarshal(known.Body.Bytes(), &a)
	json.Unmarshal(unknown.Body.Bytes(), &b)
	if known.Code != 401 || unknown.Code != 401 || a.Code != b.Code || a.Message != b.Message {
		t.Error("jawaban membocorkan nomor yang terdaftar")
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	codes := map[int]int{}
	for range 25 {
		wg.Go(func() {
			w := try(sample.PhoneManagerA, "salah-sandi", "198.51.100.21")
			mu.Lock()
			codes[w.Code]++
			mu.Unlock()
		})
	}
	wg.Wait()
	if codes[401] != 10 || codes[429] != 15 {
		t.Errorf("batas akun tertembus: %v", codes)
	}
	if w := try(sample.PhoneManagerA, password, "198.51.100.22"); w.Code != 429 || w.Header().Get("Retry-After") == "" {
		t.Error("akun yang dibatasi masih bisa dicoba dari IP lain:", w.Code)
	}
}

func TestLoginLimitPerIP(t *testing.T) {
	try := func(n int, ip string) int {
		return client{ip: ip}.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":"0813000001%02d","password":"salah-sandi"}`, n)).Code
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	codes := map[int]int{}
	for n := range 60 {
		wg.Go(func() {
			code := try(n, "198.51.100.30")
			mu.Lock()
			codes[code]++
			mu.Unlock()
		})
	}
	wg.Wait()
	if codes[401] != 50 || codes[429] != 10 {
		t.Errorf("batas IP tertembus: %v", codes)
	}
	if code := try(70, "198.51.100.31"); code != 401 {
		t.Error("IP lain ikut tertahan:", code)
	}
}
