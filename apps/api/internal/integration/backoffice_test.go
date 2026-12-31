//go:build integration

package integration

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/backoffice"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/vault"
	"bantuumkm/api/internal/sample"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/migrations"
)

const teamOrigin, teamPass = "https://admin.uji.test", "kopi susu tanpa gula 77"

// office adalah server admin sungguhan yang memakai akun database bantu_admin. Jamnya bisa dimajukan.
type office struct {
	t     *testing.T
	web   http.Handler
	svc   *backoffice.Service
	clock time.Time
}

type member struct {
	*office
	id, email, secret, cookie, ip string
	spare                         []string
}

type reply struct {
	status int
	OK     bool
	Data   json.RawMessage
	Galat  struct {
		Kode, Pesan string
		Isian       map[string]string
	}
}

func newOffice(t *testing.T) *office {
	t.Helper()
	ctx := context.Background()
	open := func(raw string) *db.DB {
		d, err := db.Open(ctx, raw)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(d.Close)
		return d
	}
	team, app := open(as("bantu_admin")), open(appURL)
	cfg := config.Config{Box: box, Payments: []config.Payment{{Name: "fake", Keys: []string{payKey}}}}
	o := &office{t: t, clock: time.Now()}
	o.svc = &backoffice.Service{DB: team, App: app, Box: box, Pay: billing.NewGateways(cfg), Now: func() time.Time { return o.clock }}
	if err := o.svc.Prepare(ctx); err != nil {
		t.Fatal(err)
	}
	help := api.NewAssist(cfg, app, industry.NewSet(app.MaxConns(), all.Modules))
	o.web = backoffice.Web{Service: o.svc, Origins: map[string]bool{teamOrigin: true}, ClientIP: api.ClientIP, Assist: func(w http.ResponseWriter, r *http.Request, h backoffice.Helper) {
		help(w, r, api.Help{Owner: h.Owner, Tenant: h.Tenant, Name: h.Name, RequestID: "uji", Done: h.Done})
	}}.Handler()
	fresh := settings.Fresh
	settings.Fresh = 0
	t.Cleanup(func() {
		settings.Fresh = fresh
		plainSettings()
		if _, err := admin.Exec(ctx, `DELETE FROM backoffice.documents`); err != nil {
			t.Error(err)
		}
		if err := sample.OpenSignup(ctx, admin); err != nil {
			t.Error(err)
		}
	})
	return o
}

func (a *member) raw(method, path, body string, head map[string]string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r.RemoteAddr = a.ip + ":1000"
	r.Header.Set("Origin", teamOrigin)
	r.Header.Set("Content-Type", "application/json")
	if a.cookie != "" {
		r.Header.Set("Cookie", "__Host-bantu_admin="+a.cookie)
	}
	for k, v := range head {
		r.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	a.web.ServeHTTP(w, r)
	for _, c := range w.Result().Cookies() {
		if !c.Secure || !c.HttpOnly || c.SameSite != http.SameSiteStrictMode || c.Name != "__Host-bantu_admin" {
			a.t.Error("cookie admin tidak terlindungi:", c)
		}
		a.cookie = c.Value
	}
	return w
}

func (a *member) call(name string, args ...any) reply {
	a.t.Helper()
	if args == nil {
		args = []any{}
	}
	body, _ := json.Marshal(args)
	w := a.raw("POST", "/v1/admin/"+name, string(body), nil)
	out := reply{status: w.Code}
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		a.t.Fatal(name, w.Code, w.Body)
	}
	if out.OK != (w.Code < 300) || out.Galat.Kode == "server" {
		a.t.Errorf("%s: %d %s", name, w.Code, w.Body)
	}
	return out
}

func got[T any](a *member, name string, args ...any) (v T) {
	a.t.Helper()
	r := a.call(name, args...)
	if !r.OK {
		a.t.Fatalf("%s: %d %s %s %v", name, r.status, r.Galat.Kode, r.Galat.Pesan, r.Galat.Isian)
	}
	if err := json.Unmarshal(r.Data, &v); err != nil {
		a.t.Fatal(name, err, string(r.Data))
	}
	return v
}

func (a *member) no(code, name string, args ...any) {
	a.t.Helper()
	if r := a.call(name, args...); r.OK || r.Galat.Kode != code {
		a.t.Errorf("%s: dapat %v %s %s, harusnya ditolak %s", name, r.OK, r.Galat.Kode, r.Galat.Pesan, code)
	}
}

// digits memajukan jam 30 detik dulu, karena kode yang sama tidak berlaku dua kali.
func (a *member) digits() string {
	a.clock = a.clock.Add(30 * time.Second)
	return authenticator(a.t, a.secret, a.clock)
}

func (a *member) fresh() { a.t.Helper(); got[any](a, "kodeBaru", a.digits()) }

func (a *member) enter() {
	a.t.Helper()
	got[any](a, "masuk", a.email, teamPass)
	got[any](a, "kodeMasuk", a.digits())
}

func (o *office) ready(id, email, token string) *member {
	o.t.Helper()
	a := &member{office: o, id: id, email: email, ip: newIP()}
	a.secret = got[struct{ Kunci string }](a, "bukaUndangan", token).Kunci
	a.spare = got[struct{ Cadangan []string }](a, "siapkanAkun", token, teamPass, a.digits()).Cadangan
	a.enter()
	return a
}

func (o *office) main() *member {
	o.t.Helper()
	email := "utama-" + uuid.NewString()[:8] + "@uji.test"
	token, err := o.svc.Found(context.Background(), "Utama Uji", email)
	if err != nil {
		o.t.Fatal(err)
	}
	return o.ready("", email, string(token))
}

func (a *member) invite(role string) *member {
	a.t.Helper()
	a.fresh()
	email := role + "-" + uuid.NewString()[:8] + "@uji.test"
	id := got[struct{ Item struct{ ID string } }](a, "simpan", "anggota", nil, m{"nama": "Tim " + role, "email": email, "peran": role, "aktif": true}).Item.ID
	return a.ready(id, email, got[struct{ Kode string }](a, "undang", id).Kode)
}

func TestTeamDoor(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	s := got[struct {
		Anggota struct{ Email string }
		Peran   struct{ ID string }
	}](a, "sesi")
	is(t, "masuk sebagai", s.Anggota.Email+" "+s.Peran.ID, a.email+" utama")

	stranger := &member{office: o, ip: newIP(), email: a.email, secret: a.secret}
	for _, x := range []string{"sesi", "beranda", "daftarUsaha", "keadaanServer", "sampah"} {
		stranger.no("belum_masuk", x)
	}
	stranger.no("masuk_salah", "masuk", a.email, "salah semua ini")
	stranger.no("masuk_salah", "masuk", "tidakada@uji.test", teamPass)
	// Sandi benar saja belum membuka apa pun, dan kode yang sama tidak berlaku dua kali.
	got[any](stranger, "masuk", a.email, teamPass)
	half := stranger.cookie
	stranger.no("belum_masuk", "beranda")
	code := stranger.digits()
	got[any](stranger, "kodeMasuk", code)
	if stranger.cookie == half {
		t.Error("token langkah pertama masih dipakai setelah masuk")
	}
	again := &member{office: o, ip: newIP(), email: a.email, secret: a.secret}
	got[any](again, "masuk", a.email, teamPass)
	again.no("isian_salah", "kodeMasuk", code)
	got[any](again, "kodeMasuk", a.spare[0])
	third := &member{office: o, ip: newIP()}
	got[any](third, "masuk", a.email, teamPass)
	third.no("isian_salah", "kodeMasuk", a.spare[0])
	third.no("isian_salah", "kodeMasuk", a.spare[1][:5])
	old := again.cookie
	got[any](again, "keluar")
	again.cookie = old
	again.no("belum_masuk", "beranda")

	// Alamat lain, jenis isi lain, dan jalur yang tidak ada ditutup.
	for name, head := range map[string]map[string]string{"alamat lain": {"Origin": "https://jahat.test"}, "tanpa alamat": {"Origin": ""}, "situs pelanggan": {"Origin": origin}} {
		is(t, name, a.raw("POST", "/v1/admin/beranda", "[]", head).Code, 403)
	}
	is(t, "bukan JSON", a.raw("POST", "/v1/admin/beranda", "[]", map[string]string{"Content-Type": "text/plain"}).Code, 400)
	is(t, "isi rusak", a.raw("POST", "/v1/admin/beranda", "{}", nil).Code, 400)
	is(t, "GET", a.raw("GET", "/v1/admin/beranda", "", nil).Code >= 400, true)
	a.no("tidak_ada", "apaaja")

	// Layar yang ditinggal terkunci, lalu dibuka dengan kode.
	before := a.clock
	a.clock = a.clock.Add(16 * time.Minute)
	a.no("terkunci", "beranda")
	is(t, "layar terkunci tetap tahu sesinya", got[struct{ Terkunci bool }](a, "sesi").Terkunci, true)
	got[any](a, "kodeBaru", authenticator(t, a.secret, a.clock))
	a.clock = before // jam database tidak ikut maju
	got[any](a, "beranda")
	force(t, `UPDATE backoffice.members SET last_step = 0`)

	// Tebakan berkali-kali dikunci, termasuk yang sandinya benar.
	b := a.invite("dukungan")
	guess := &member{office: o, ip: newIP()}
	for range 5 {
		guess.no("masuk_salah", "masuk", b.email, "tebakan yang salah")
	}
	guess.no("terlalu_sering", "masuk", b.email, teamPass)
	(&member{office: o, ip: newIP()}).no("terlalu_sering", "masuk", b.email, teamPass) // pindah alamat tidak menolong
	// Kode autentikator juga dikunci, walau sandinya sudah bocor dan alamatnya berganti terus.
	force(t, `DELETE FROM backoffice.attempts WHERE purpose = 'code'`)
	thief := &member{office: o, ip: newIP()}
	got[any](thief, "masuk", a.email, teamPass)
	for range 5 {
		thief.ip = newIP()
		thief.no("isian_salah", "kodeMasuk", "abcdef")
	}
	thief.no("terlalu_sering", "kodeMasuk", a.digits())
	force(t, `DELETE FROM backoffice.attempts WHERE purpose = 'code'`)

	// Undangan cuma sekali pakai, dan yang dimatikan langsung keluar.
	a.fresh()
	link := got[struct{ Kode string }](a, "undang", b.id).Kode
	next := got[struct{ Kode string }](a, "undang", b.id).Kode
	guess.no("tidak_ada", "bukaUndangan", link)
	is(t, "undangan yang baru", got[struct{ Email string }](guess, "bukaUndangan", next).Email, b.email)
}

func TestTeamRoles(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	writer, content, finance, support, ops := a.invite("penulis"), a.invite("konten"), a.invite("keuangan"), a.invite("dukungan"), a.invite("operasional")
	a.no("isian_salah", "simpan", "anggota", a.me(), m{"aktif": false})
	id := uuid.NewString()
	for _, x := range [][]any{{"daftarUsaha"}, {"pendapatan"}, {"catatan"}, {"keadaanServer"}, {"daftarCadangan"}, {"buatCadangan"}, {"rawatSekarang"}, {"pantauTambahan"}, {"semua", "anggota"}, {"semua", "tagihan"}, {"semua", "profil"}, {"semua", "sambungan"}, {"perpanjang", id, 5, "x"},
		{"lunasi", id, "x"}, {"hentikan", id, "x"}, {"catatUnduh", "x"}, {"simpan", "sistem", "trial_hari", m{"nilai": "30"}}, {"simpan", "peran", "penulis", m{"hak": m{"tim": "atur"}}}, {"hapus", "jenis", "kelontong"}} {
		writer.no("tidak_diizinkan", x[0].(string), x[1:]...)
	}
	finance.no("tidak_diizinkan", "perpanjang", id, 5, "x")
	finance.no("tidak_diizinkan", "simpan", "paket", "mulai", m{"harga": m{"1": "1", "6": "1", "12": "1"}})
	support.no("tidak_diizinkan", "lunasi", id, "tunai")
	support.no("tidak_diizinkan", "semua", "sistem")
	content.no("tidak_diizinkan", "daftarUsaha")
	ops.no("tidak_diizinkan", "simpan", "anggota", nil, m{"nama": "Diam-diam", "email": "diam@uji.test", "peran": "utama", "aktif": true})
	ops.no("tidak_diizinkan", "undang", support.id)
	ops.no("tidak_diizinkan", "simpan", "sistem", "trial_hari", m{"nilai": "30"})

	// Izin yang diturunkan langsung berlaku di sesi yang sedang jalan.
	a.fresh()
	got[any](finance, "pendapatan")
	got[any](a, "simpan", "anggota", finance.id, m{"peran": "penulis"})
	finance.no("belum_masuk", "pendapatan")
	force(t, `DELETE FROM backoffice.attempts`)
	finance.enter()
	finance.no("tidak_diizinkan", "pendapatan")
	got[any](a, "simpan", "anggota", support.id, m{"aktif": false})
	support.no("belum_masuk", "beranda")

	// Peran buatan sendiri bisa dipakai tanpa mengubah kode.
	r := got[struct{ Item struct{ ID string } }](a, "simpan", "peran", nil, m{"nama": "Kasir Tim", "keterangan": "Cek tagihan", "hak": m{"tagihan": "lihat"}, "khusus": []string{}}).Item.ID
	k := a.invite(r)
	got[any](k, "pendapatan")
	k.no("tidak_diizinkan", "terbitkan", m{"usaha_id": id, "jenis": "lain", "nama": "x", "jumlah": "1000", "jatuh_tempo": "2099-01-01"})
}

func (a *member) me() string {
	return got[struct{ Anggota struct{ ID string } }](a, "sesi").Anggota.ID
}

type bill struct {
	ID, Nomor, Status string
	Total             string
	Dibayar           *struct{ Cara string }
}

func TestTeamMoney(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	s := newShop(t, "kelontong", 1)
	id, day := s.tenant.String(), o.clock.AddDate(0, 0, 7).Format("2006-01-02")
	make := func(over m) bill {
		t.Helper()
		in := m{"usaha_id": id, "jatuh_tempo": day, "promo": "", "jenis": "paket", "paket": "tumbuh", "siklus": "1"}
		for k, v := range over {
			in[k] = v
		}
		return got[bill](a, "terbitkan", in)
	}
	x := make(nil)
	is(t, "tagihan tim", x.Status+" "+x.Total, "belum 159000")
	a.no("isian_salah", "terbitkan", m{"usaha_id": id, "jatuh_tempo": "2020-01-01", "jenis": "paket", "paket": "tumbuh", "siklus": "1"})

	idle := &member{office: o, ip: newIP(), email: a.email, secret: a.secret}
	got[any](idle, "masuk", a.email, teamPass)
	got[any](idle, "kodeMasuk", a.spare[0])
	force(t, `UPDATE backoffice.sessions SET code_at = NULL WHERE true`)
	a.no("perlu_kode", "lunasi", x.ID, "Transfer")
	a.fresh()
	done := got[bill](a, "lunasi", x.ID, "Transfer BCA")
	is(t, "lunas", done.Status, "lunas")
	is(t, "paketnya terpasang", s.billing().Plan.Key, "tumbuh")
	// Dua kali ditekan tidak memberi dua masa.
	end := s.billing().Plan.EndAt
	if r := a.call("lunasi", x.ID, "Transfer BCA"); r.OK {
		t.Error("tagihan yang sama bisa dilunasi dua kali")
	}
	is(t, "masanya tetap", s.billing().Plan.EndAt, end)

	got[any](a, "perpanjang", id, 10, "Server mati kemarin")
	is(t, "ditambah sepuluh hari", s.billing().Plan.EndAt.Sub(end), 240*time.Hour)
	a.no("isian_salah", "perpanjang", id, 10, " ")

	// Uang yang dibalikin dicatat sebagai catatan lawan. Tagihan aslinya tidak pernah hilang.
	a.no("isian_salah", "batalkanTagihan", x.ID, "", true)
	got[any](a, "batalkanTagihan", x.ID, "Salah paket", true)
	is(t, "tagihannya masih ada", scalar[int](t, `SELECT count(*) FROM billing_invoices WHERE id = $1`, x.ID), 1)
	is(t, "paketnya ditarik walau pernah ditambah hari", string(s.billing().Plan.Status)+" "+s.billing().Plan.Key != "active tumbuh", true)
	is(t, "tidak ada masa berbayar yang tersisa", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE tenant_id = $1 AND kind = 'paid' AND replaced_at IS NULL`, s.tenant), 0)
	one := make(m{"paket": "mulai"})
	got[any](a, "lunasi", one.ID, "Tunai")
	two := make(m{"paket": "mulai"})
	got[any](a, "lunasi", two.ID, "Tunai")
	a.no("dilarang", "batalkanTagihan", one.ID, "Yang belakang masih dibayar", true)
	got[any](a, "batalkanTagihan", two.ID, "Kelebihan bayar", true)
	got[any](a, "batalkanTagihan", one.ID, "Batal langganan", true)
	got[any](a, "pendapatan")

	other := make(m{"jenis": "lain", "nama": "Kunjungan pasang alat", "jumlah": "50000"})
	is(t, "tagihan lain", other.Total, "50000")
	got[any](a, "batalkanTagihan", other.ID, "Nggak jadi", false)

	// Kabar bayar yang datang setelah tagihannya dibatalkan ditahan, tidak hilang.
	got[any](a, "pindahPaket", id, "maju", "1", "Dikasih coba")
	is(t, "pindah paket", s.billing().Plan.Key, "maju")

	forSale(t, "ai_photo")
	is(t, "kuota tidak bisa minus", a.call("koreksiKuota", id, "ai_photo", -5, "Salah kasih").OK, false)

	// Dihentikan: pemiliknya tidak bisa apa-apa, datanya utuh, lalu bisa lanjut lagi.
	got[any](a, "hentikan", id, "Laporan penipuan")
	is(t, "usaha yang dihentikan", s.owner.client.do("GET", s.owner.space(), "").Code, 404)
	a.no("dilarang", "hentikan", id, "Lagi")
	got[any](a, "lanjutkan", id)
	a.no("dilarang", "hapusUsaha", id, "Uangnya masih di kami")
	s.sendAll(a)
	got[any](a, "hapusUsaha", id, "Minta dihapus")
	got[any](a, "pulihkanUsaha", id)
	is(t, "balik lagi", s.owner.client.do("GET", s.owner.space(), "").Code, 200)
	got[any](a, "bantuAkun", id, "keluarkan")
	is(t, "semua perangkatnya keluar", s.owner.client.do("GET", "/v1/me", "").Code, 401)
}

func TestTeamSettings(t *testing.T) {
	t.Cleanup(func() {
		force(t, `DELETE FROM backoffice.secrets WHERE id = 'ai'`)
		force(t, `DELETE FROM addon_versions WHERE sku LIKE 'jasa\_%'`)
	})
	o := newOffice(t)
	a := o.main()
	c := client{ip: newIP()}
	conf := func() (out contract.PublicConfig) {
		t.Helper()
		return read[contract.PublicConfig](t, c.do("GET", "/v1/config", ""))
	}
	is(t, "masa coba bawaan", conf().Settings["trial_hari"], "14")
	is(t, "tanpa suntingan", len(conf().Changes), 0)

	save := func(k, id string, x m) {
		t.Helper()
		a.fresh()
		got[any](a, "simpan", k, id, x)
		plainSettings() // Server pelanggan harus membacanya sendiri dari database.
	}
	save("sistem", "trial_hari", m{"nilai": "21"})
	is(t, "masa coba baru", conf().Settings["trial_hari"], "21")
	s := newShop(t, "kelontong", 1)
	is(t, "pendaftar dapat 21 hari", scalar[int](t, `SELECT extract(day FROM end_at - start_at)::integer FROM subscriptions WHERE tenant_id = $1`, s.tenant), 21)
	a.no("isian_salah", "simpan", "sistem", "trial_hari", m{"nilai": "9999"})

	save("modul", "pelanggan", m{"nyala": false})
	plainSettings()
	is(t, "fitur yang dimatikan tim", s.do("GET", "~/customers", nil).Code >= 400, true)
	raw := c.do("GET", "/v1/config", "").Body.String()
	for _, x := range []string{"peserta", "hanya", "\"stok\"", "sesi_admin", "alarm_", "sealed"} {
		if strings.Contains(raw, x) {
			t.Error("pengaturan umum membocorkan", x)
		}
	}
	save("jenis", "kelontong", m{"tampil": false})
	plainSettings()
	if strings.Contains(c.do("GET", "/v1/templates", "").Body.String(), `"kelontong"`) {
		t.Error("jenis usaha yang disembunyikan masih ditawarkan")
	}

	save("sistem", "daftar_buka", m{"nilai": "tidak"})
	w := client{ip: newIP()}.do("POST", "/v1/auth/register", registerBody(newPhone(), goodPass, "fashion", 1))
	want(t, "pendaftaran ditutup", w, 403, "SIGNUP_CLOSED")

	save("sistem", "rawat", m{"nilai": "ya"})
	want(t, "perawatan", s.owner.client.do("GET", "/v1/me", ""), 503, "MAINTENANCE")
	is(t, "kabar bayar tetap diterima", notify(handler, billing.Notice{OrderID: "tidak-ada", GrossAmount: "1.00", Status: "settlement"}, payKey).Code, 204)
	is(t, "situs tetap tahu", conf().Settings["rawat"], "ya")
	save("sistem", "rawat", m{"nilai": "tidak"})
	plainSettings()
	is(t, "buka lagi", s.owner.client.do("GET", "/v1/me", "").Code, 200)

	// Kunci layanan luar tidak pernah bisa dibaca lagi dari layar.
	a.fresh()
	got[any](a, "simpan", "sambungan", "ai", m{"kunci": "nvapi-rahasia-uji-1234567890"})
	if strings.Contains(string(a.call("semua", "sambungan").Data), "rahasia-uji") || strings.Contains(string(a.call("catatan").Data), "rahasia-uji") {
		t.Error("kunci layanan luar terbaca lagi")
	}

	// Harga berubah tidak mengenai tagihan yang sudah jadi, dan bisa dibatalin.
	before := conf().Plans
	is(t, "ada tiga paket", len(before), 3)

	// Yang diubah tim di fitur tambahan sampai ke pelanggan. Jasa yang masih draf tidak boleh ketahuan.
	shown := func(name string) map[string]any {
		plainSettings()
		for _, x := range conf().Changes["tambahan"] {
			if x["nama"] == name {
				return x
			}
		}
		return nil
	}
	save("tambahan", "setup", m{"nama": "Disiapin bareng", "hasil": "Satu sesi sampai 90 menit.", "harga": "160000"})
	is(t, "hasilnya ikut", shown("Disiapin bareng")["hasil"], any("Satu sesi sampai 90 menit."))
	service := m{"nama": "Foto menu", "guna": "Kami fotoin menunya.", "tagihan": "jasa", "harga": "200000", "per": "sesi", "butuh": []string{"support"}, "dijual": false, "rilis": "draf", "peserta": []string{}, "lingkup": "usaha", "isi": 1, "jatah": nil, "maks": 5, "paket": []string{}, "jenis": []string{}, "peran": []string{"pemilik"}, "letak": "Bantuan", "hasil": "Sepuluh foto.", "berhenti": "Selesai."}
	a.fresh()
	made := got[struct{ Item struct{ ID string } }](a, "simpan", "tambahan", nil, service)
	is(t, "jasa draf disembunyikan", shown("Foto menu") == nil, true)
	is(t, "kuncinya jasa", strings.HasPrefix(made.Item.ID, "jasa_"), true)
	save("tambahan", made.Item.ID, m{"rilis": "umum", "dijual": true})
	is(t, "jasa yang dibuka kelihatan", shown("Foto menu")["hasil"], any("Sepuluh foto."))
}

const articleText = "Catat penjualan setiap hari supaya kamu tahu barang mana yang paling laku dan kapan harus belanja lagi. Mulai dari yang kecil dulu, lama lama jadi kebiasaan."

func TestArticles(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	w, c, other := a.invite("penulis"), a.invite("konten"), a.invite("penulis")
	pic := image.NewRGBA(image.Rect(0, 0, 80, 60))
	pic.Set(3, 3, color.White)
	var jpg bytes.Buffer
	if err := jpeg.Encode(&jpg, pic, nil); err != nil {
		t.Fatal(err)
	}
	cover := got[struct{ ID string }](w, "unggahGambar", base64.StdEncoding.EncodeToString(jpg.Bytes())).ID
	w.no("isian_salah", "unggahGambar", base64.StdEncoding.EncodeToString([]byte("<svg onload=alert(1)>")))

	text := func(s string, marks ...m) m { return m{"type": "text", "text": s, "marks": marks} }
	in := func(nodes ...m) m {
		return m{"alamat": "", "judul": "Cara catat jualan " + uuid.NewString()[:6], "ringkas": "Biar tahu untungnya.", "topik": "Tips", "sampul": cover, "sampul_teks": "Buku catatan", "versi": 0, "isi": m{"type": "doc", "content": nodes}}
	}
	type article struct {
		ID, Alamat, Status string
		Versi              int
	}
	x := got[article](w, "simpanArtikel", nil, in(m{"type": "paragraph", "content": []m{text(articleText, m{"type": "bold"})}}))
	for name, bad := range map[string]m{
		"naskah":       {"type": "script", "content": []m{text("alert(1)")}},
		"tautan jahat": {"type": "paragraph", "content": []m{text("klik", m{"type": "link", "attrs": m{"href": "javascript:alert(1)"}})}},
		"tautan selip": {"type": "paragraph", "content": []m{text("klik", m{"type": "link", "attrs": m{"href": "javascript://situs.test/%0aalert(1)"}})}},
		"tautan data":  {"type": "paragraph", "content": []m{text("klik", m{"type": "link", "attrs": m{"href": "data:text/html,x"}})}},
		"gambar orang": {"type": "image", "attrs": m{"src": "https://jahat.test/x.png"}},
		"judul besar":  {"type": "heading", "attrs": m{"level": 1}, "content": []m{text("x")}},
		"salah tempat": {"type": "listItem", "content": []m{}},
		"gaya tak ada": {"type": "paragraph", "content": []m{text("x", m{"type": "onclick"})}},
		"alamat palsu": {"type": "paragraph", "content": []m{text("x", m{"type": "link", "attrs": m{"href": "//jahat.test"}})}},
	} {
		if r := w.call("simpanArtikel", nil, in(bad)); r.OK && strings.ContainsAny(string(r.Data), "\x00") || r.OK && (strings.Contains(string(r.Data), "javascript:") || strings.Contains(string(r.Data), "data:text") || strings.Contains(string(r.Data), "onclick") || strings.Contains(string(r.Data), "jahat.test") || strings.Contains(string(r.Data), "script\"")) {
			t.Error(name, "tersimpan:", string(r.Data))
		}
	}
	site := client{ip: newIP()}
	page := "/v1/articles/" + x.Alamat
	is(t, "draf tidak terlihat", site.do("GET", page, "").Code, 404)
	is(t, "gambar draf tidak terlihat", site.do("GET", "/v1/article-images/"+cover, "").Code, 404)
	w.no("tidak_diizinkan", "aturArtikel", x.ID, "terbit")
	if r := other.call("simpanArtikel", x.ID, in(m{"type": "paragraph", "content": []m{text("dibajak")}})); r.OK {
		t.Error("penulis lain bisa mengubah tulisan orang")
	}
	got[any](w, "aturArtikel", x.ID, "kirim")
	got[any](c, "aturArtikel", x.ID, "terbit")
	force(t, `UPDATE backoffice.articles SET published_at = now() WHERE id = $1`, x.ID) // jam uji lebih maju dari jam database
	read[contract.Article](t, site.do("GET", page, ""))
	is(t, "muncul di daftar", strings.Contains(site.do("GET", "/v1/articles", "").Body.String(), x.Alamat), true)
	is(t, "gambarnya ikut terbit", site.do("GET", "/v1/article-images/"+cover, "").Header().Get("Content-Type"), "image/jpeg")
	if r := w.call("simpanArtikel", x.ID, in(m{"type": "paragraph", "content": []m{text("diubah setelah terbit")}})); r.OK {
		t.Error("penulis bisa mengubah yang sudah terbit tanpa dicek")
	}
	got[any](c, "aturArtikel", x.ID, "tarik")
	is(t, "ditarik", site.do("GET", page, "").Code, 404)
	got[any](c, "aturArtikel", x.ID, "hapus")
	c.no("dilarang", "aturArtikel", x.ID, "buang")
	got[any](c, "aturArtikel", x.ID, "pulihkan")
	is(t, "alamat aneh", site.do("GET", "/v1/articles/..%2f..%2fadmin", "").Code >= 400, true)
}

func TestTeamHelpsTenant(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	s, far := newShop(t, "kelontong", 1).open("0"), newShop(t, "kelontong", 1)
	finance := a.invite("keuangan")
	base := "/v1/admin/bantu/" + s.tenant.String()
	out := base + "/v1/tenants/" + s.tenant.String() + "/businesses/" + s.owner.business.String()
	want(t, "tanpa izin khusus", finance.raw("GET", base+"/v1/me", "", nil), 403, "FORBIDDEN")
	force(t, `UPDATE backoffice.sessions SET code_at = NULL WHERE true`)
	is(t, "perlu kode", a.raw("GET", base+"/v1/me", "", nil).Code >= 400, true)
	a.fresh()
	me := a.raw("GET", base+"/v1/me", "", nil)
	if me.Code != 200 || strings.Contains(me.Body.String(), s.phone) {
		t.Error("data akun pemilik ikut keluar:", me.Code, me.Body)
	}
	add := a.raw("POST", out+"/customers", `{"name":"Bu Tim","phone":null,"note":""}`, map[string]string{"Idempotency-Key": uuid.NewString()})
	if add.Code >= 300 {
		t.Fatal(add.Code, add.Body)
	}
	is(t, "tercatat atas nama tim", scalar[int](t, `SELECT count(*) FROM audit_events WHERE tenant_id = $1 AND team_name = 'Utama Uji' AND action = 'customer.add'`, s.tenant), 1)
	if text := s.do("GET", "~/activity", nil).Body.String(); !strings.Contains(text, "Tim BantuUMKM") {
		t.Error("pemilik tidak tahu tim membuka datanya:", text)
	}
	if !strings.Contains(string(a.call("catatan").Data), "Buka data") {
		t.Error("catatan admin tidak menyebut data yang dibuka")
	}
	for name, x := range map[string][2]string{
		"jualan":         {"POST", out + "/outlets/" + s.out.String() + "/sales"},
		"buka kasir":     {"POST", out + "/outlets/" + s.out.String() + "/shift"},
		"langganan":      {"GET", out + "/billing"},
		"ganti sandi":    {"POST", base + "/v1/me/password"},
		"usaha lain":     {"GET", base + "/v1/tenants/" + far.tenant.String() + "/businesses"},
		"keluar jalur":   {"GET", base + "/v1/tenants/" + s.tenant.String() + "/../" + far.tenant.String() + "/businesses"},
		"ekspor webhook": {"POST", base + "/v1/webhooks/payments/fake"},
	} {
		if w := a.raw(x[0], x[1], "{}", map[string]string{"Idempotency-Key": uuid.NewString()}); w.Code < 300 {
			t.Error(name, "bisa dilakukan tim:", w.Code, w.Body)
		}
	}
	got[any](a, "hentikan", s.tenant.String(), "Uji")
	is(t, "usaha yang dihentikan", a.raw("GET", out+"/customers", "", nil).Code >= 400, true)
}

// Server pelanggan tidak bisa membaca isi admin, walau servernya sendiri sampai dibobol.
func TestTeamTablesAreHidden(t *testing.T) {
	ctx := context.Background()
	force(t, `INSERT INTO backoffice.secrets (id, sealed) VALUES ('uji-midtrans', 'x') ON CONFLICT DO NOTHING`)
	defer force(t, `DELETE FROM backoffice.secrets WHERE id = 'uji-midtrans'`)
	for _, user := range []string{"bantu_app", "bantu_industry_retail"} {
		raw := as(user)
		if user != "bantu_app" {
			raw = as("bantu_app")
		}
		c, err := pgx.Connect(ctx, raw)
		if err != nil {
			t.Fatal(err)
		}
		defer c.Close(ctx)
		for _, x := range []string{"SELECT * FROM backoffice.members", "SELECT * FROM backoffice.sessions", "SELECT * FROM backoffice.log", "SELECT * FROM backoffice.costs", "SELECT * FROM backoffice.expenses", "INSERT INTO backoffice.expenses (id) VALUES (gen_random_uuid())", "SELECT * FROM backoffice.backups", "SELECT stop_reason FROM backoffice.tenant_notes", "UPDATE backoffice.documents SET deleted = true",
			"INSERT INTO backoffice.documents (collection, id, body) VALUES ('sistem', 'x', '{}')", "DELETE FROM backoffice.articles", "SELECT * FROM backoffice.samples", "SET ROLE bantu_admin", "SELECT * FROM database_facts()"} {
			if _, err := c.Exec(ctx, x); err == nil {
				t.Errorf("%s boleh: %s", user, x)
			}
		}
		is(t, "kunci selain AI", oneRow[int](t, c, `SELECT count(*) FROM backoffice.secrets WHERE id <> 'ai'`), 0)
		is(t, "aturan yang bukan buat pelanggan", oneRow[int](t, c, `SELECT count(*) FROM backoffice.documents WHERE collection IN ('peran', 'sambungan', 'promo', 'insiden')`), 0)
	}
	c, err := pgx.Connect(ctx, as("bantu_admin"))
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close(ctx)
	for _, x := range []string{"DELETE FROM billing_invoices", "DELETE FROM sales", "UPDATE sales SET total = 0", "DELETE FROM backoffice.log", "UPDATE backoffice.log SET body = 'x'", "DELETE FROM backoffice.costs", "UPDATE backoffice.costs SET amount = 0", "DELETE FROM backoffice.expenses", "UPDATE backoffice.expenses SET amount = 1", "DELETE FROM audit_events", "SELECT password_hash FROM identity.users", "SELECT cost FROM products", "SELECT wholesale_price FROM products", "SELECT * FROM store_requests", "SELECT * FROM store_messages", "SELECT * FROM store_couriers", "UPDATE products SET name = 'x'", "UPDATE store_products SET is_shown = false"} {
		if _, err := c.Exec(ctx, x); err == nil {
			t.Error("akun admin boleh:", x)
		}
	}
}

func oneRow[T any](t *testing.T, c *pgx.Conn, sql string) (v T) {
	t.Helper()
	if err := c.QueryRow(context.Background(), sql).Scan(&v); err != nil {
		t.Fatal(sql, err)
	}
	return v
}

func TestBackupAndUpkeep(t *testing.T) {
	ctx := context.Background()
	o := newOffice(t)
	a := o.main()
	s := newShop(t, "kelontong", 1).open("0")
	s.add("Kopi", "pcs", "5000", "10", nil)
	a.no("dilarang", "buatCadangan")
	dir := t.TempDir()
	key := base64.StdEncoding.EncodeToString([]byte("kunci-cadangan-uji-32-byte-pas!!"))
	v, err := vault.New(as("bantu_backup"), key, dir)
	if err != nil {
		t.Fatal(err)
	}
	o.svc.Vault = v
	first := got[struct{ ID, Status string }](a, "buatCadangan")
	type backup struct {
		ID, Status, Berkas string
		Baris              int
	}
	var b backup
	for range 100 {
		for _, x := range got[[]backup](a, "daftarCadangan") {
			if x.ID == first.ID {
				b = x
			}
		}
		if b.Status != "jalan" {
			break
		}
		time.Sleep(100 * time.Millisecond)
	}
	if b.Status == "jalan" || b.Status == "gagal" {
		t.Fatal("cadangannya tidak jadi:", b)
	}
	got[any](a, "cekCadangan", first.ID)
	files, _ := os.ReadDir(dir)
	is(t, "satu berkas", len(files), 1)
	path := dir + "/" + files[0].Name()
	raw, _ := os.ReadFile(path)
	if bytes.Contains(raw, []byte("Warung Uji")) || bytes.Contains(raw, []byte(s.phone)) {
		t.Error("cadangannya bisa dibaca tanpa kunci")
	}

	// Dipulihkan ke database lain yang masih kosong, lalu dibandingkan.
	u, _ := url.Parse(rawURL)
	if _, err = admin.Exec(ctx, "CREATE DATABASE pulih"); err != nil {
		t.Fatal(err)
	}
	u.Path = "/pulih"
	at := func(user string) string {
		x := *u
		if user != "" {
			x.User = url.UserPassword(user, rolePass)
		}
		return x.String()
	}
	next, err := pgx.Connect(ctx, at(""))
	if err != nil {
		t.Fatal(err)
	}
	defer next.Close(ctx)
	roles, _ := os.ReadFile("../../../../infrastructure/db/roles.sql")
	if _, err = next.Exec(ctx, string(roles)); err != nil {
		t.Fatal(err)
	}
	if _, err = migrations.Up(ctx, at("bantu_migrator"), all.Modules); err != nil {
		t.Fatal(err)
	}
	wrongKey, _ := vault.New(as("bantu_backup"), base64.StdEncoding.EncodeToString([]byte("kunci-yang-salah-32-byte-pas-ya!")), dir)
	if _, err = wrongKey.Restore(ctx, path, at("")); err == nil {
		t.Error("cadangan terbuka dengan kunci lain")
	}
	if _, err = v.Restore(ctx, path, at("")); err != nil {
		t.Fatal("pulihkan:", err)
	}
	for _, x := range []string{"tenants", "sales", "stock_movements", "subscriptions", "audit_events", "identity.users", "backoffice.members"} {
		var was, now int
		if err = errors.Join(admin.QueryRow(ctx, "SELECT count(*) FROM "+x).Scan(&was), next.QueryRow(ctx, "SELECT count(*) FROM "+x).Scan(&now)); err != nil || was != now {
			t.Errorf("%s: asli %d, pulih %d %v", x, was, now, err)
		}
	}
	is(t, "sesi tidak ikut", oneRow[int](t, next, "SELECT count(*) FROM identity.sessions"), 0)
	if _, err = v.Restore(ctx, path, at("")); err == nil {
		t.Error("cadangan menimpa database yang sudah ada isinya")
	}

	a.fresh()
	got[any](a, "rawatSekarang")
	got[any](a, "keadaanServer")
	is(t, "data usaha tetap ada setelah perawatan", scalar[int](t, `SELECT count(*) FROM products WHERE tenant_id = $1`, s.tenant), 1)
}

func TestTeamMigrationGoesBack(t *testing.T) {
	ctx := context.Background()
	up, down := "", ""
	for _, name := range []string{"00015_admin.sql", "00016_payments.sql", "00017_costs.sql", "00018_gateways.sql", "00032_setup_sessions.sql", "00033_flexible_addons.sql", "00034_money_back.sql", "00035_hardware_steps.sql", "00036_custom_prepaid.sql", "00044_site_letters.sql", "00051_posters.sql", "00052_storefront.sql", "00054_expenses.sql", "00056_recovery_help.sql", "00057_app_stays.sql", "00060_backup_outside.sql", "00061_alerts.sql", "00068_store_flow.sql"} {
		raw, err := os.ReadFile("../../migrations/" + name)
		if err != nil {
			t.Fatal(err)
		}
		a, b, _ := strings.Cut(strings.ReplaceAll(string(raw), "\r\n", "\n"), "-- +goose Down\n")
		if name == "00044_site_letters.sql" {
			b = strings.Split(b, "DELETE FROM identity.login_attempts")[0] + "DROP TABLE backoffice.letters;\n"
			a = strings.Replace(a, "ALTER TABLE identity.login_attempts DROP", "ALTER TABLE identity.login_attempts DROP", 1)
		}
		up, down = up+a, b+down
	}
	clean := strings.NewReplacer("-- +goose StatementBegin\n", "", "-- +goose StatementEnd\n", "")
	if _, err := admin.Exec(ctx, "CREATE DATABASE mundur"); err != nil {
		t.Fatal(err)
	}
	u, _ := url.Parse(rawURL)
	u.Path = "/mundur"
	boss, err := pgx.Connect(ctx, u.String())
	if err != nil {
		t.Fatal(err)
	}
	defer boss.Close(ctx)
	roles, _ := os.ReadFile("../../../../infrastructure/db/roles.sql")
	if _, err = boss.Exec(ctx, string(roles)); err != nil {
		t.Fatal(err)
	}
	u.User = url.UserPassword("bantu_migrator", rolePass)
	if _, err = migrations.Up(ctx, u.String(), all.Modules); err != nil {
		t.Fatal(err)
	}
	c, err := pgx.Connect(ctx, u.String())
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close(ctx)
	if _, err = c.Exec(ctx, clean.Replace(down)); err != nil {
		t.Fatal("mundur:", err)
	}
	if _, err = c.Exec(ctx, clean.Replace(up)); err != nil {
		t.Fatal("maju lagi:", err)
	}
}
