//go:build integration

package integration

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	nt "bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/fcm"
	"bantuumkm/api/migrations"
)

var pushAccount = func() string {
	k, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		panic(err)
	}
	der, _ := x509.MarshalPKCS8PrivateKey(k)
	raw, _ := json.Marshal(m{"type": "service_account", "project_id": "bantu-uji", "client_email": "kirim@bantu-uji.iam.gserviceaccount.com", "private_key": string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}))})
	return base64.StdEncoding.EncodeToString(raw)
}()

// google meniru FCM. code kosong berarti semua kiriman diterima.
type google struct {
	sync.Mutex
	t      *testing.T
	url    string
	status int
	code   string
	got    []string
}

func newGoogle(t *testing.T) *google {
	g := &google{t: t}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		if r.URL.Path == "/token" {
			io.WriteString(w, `{"access_token":"izin","expires_in":3600}`)
			return
		}
		g.Lock()
		defer g.Unlock()
		g.got = append(g.got, string(raw))
		if g.code != "" {
			w.WriteHeader(g.status)
			fmt.Fprintf(w, `{"error":{"code":%d,"details":[{"errorCode":%q}]}}`, g.status, g.code)
		}
	}))
	t.Cleanup(srv.Close)
	g.url = srv.URL
	return g
}

func (g *google) says(status int, code string) {
	g.Lock()
	defer g.Unlock()
	g.status, g.code = status, code
}

// take mengambil yang sudah sampai ke Google, lalu mengosongkannya.
func (g *google) take() []string {
	g.Lock()
	defer g.Unlock()
	out := g.got
	g.got = nil
	return out
}

// sender membuat pengirim baru, sama seperti server yang baru menyala.
func (g *google) sender() *fcm.Client {
	g.t.Helper()
	c, err := fcm.New(pushAccount)
	if err != nil {
		g.t.Fatal(err)
	}
	if err = c.Local(g.url); err != nil {
		g.t.Fatal(err)
	}
	return c
}

func (n news) hp(token string) *handset {
	n.t.Helper()
	p := newApp("HP pemilik").login(n.t, n.phone, goodPass)
	if w := p.do("PUT", "/v1/me/push-device", m{"token": token}); w.Code != 204 {
		n.t.Fatal(w.Code, w.Body)
	}
	return p
}

func (n news) devices() int {
	return scalar[int](n.t, `SELECT count(*) FROM identity.push_devices d JOIN identity.users u ON u.id = d.user_id WHERE u.phone_e164 = $1`, n.phone)
}

// Dari kejadian di kasir sampai ke Google: isinya, HP yang hilang, dan Google yang bermasalah.
func TestPushThroughGoogle(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 2))
	mira := n.hire(t, "Mira", n.role(t, "manager"), n.outlets[0])
	g := newGoogle(t)
	n.svc.Send = nt.Through(g.sender())
	n.register(n.client, "token-browser")
	n.hp("token-hp-android")
	is(t, "browser dan HP terdaftar", n.devices(), 2)
	amount := 700000
	spend := func() {
		t.Helper()
		// Kiriman sebelumnya dianggap sudah lama, supaya yang ini tidak digabung.
		sql(t, `UPDATE identity.push_outbox SET done_at = now() - interval '1 hour' WHERE tenant_id = $1 AND state = 'sent'`, n.tenant)
		amount++
		n.expense(mira.client, fmt.Sprint(amount))
	}
	last := func() string {
		t.Helper()
		return scalar[string](t, `SELECT state || coalesce(':' || why, '') FROM identity.push_outbox WHERE tenant_id = $1 ORDER BY id DESC LIMIT 1`, n.tenant)
	}

	spend()
	n.deliver()
	id := n.inbox(n.client).Items[0].Id.String()
	// Umurnya dihitung dari kejadiannya, dan jam ujinya berhenti, jadi pas sejam.
	want := `{"message":{"android":{"notification":{"channel_id":"kabar","default_sound":true,"tag":"` + id + `","visibility":"PRIVATE"},"priority":"HIGH","restricted_package_name":"id.bantuumkm.kasir","ttl":"3600s"},"data":{"id":"` + id + `","kind":"biaya_besar"},"notification":{"body":"Ada pengeluaran besar yang baru dicatat. Tekan buat lihat.","title":"Pengeluaran besar"},"token":"token-hp-android"},"validate_only":false}`
	is(t, "yang dilihat Google cuma ini, dan cuma buat HP", strings.Join(g.take(), "\n"), want)
	is(t, "browser belum punya jalan, jadi dibuang", n.devices(), 1)
	is(t, "terkirim", last(), "sent")

	// Pesan yang salah bentuk bukan salah HP-nya.
	g.says(400, "INVALID_ARGUMENT")
	spend()
	n.deliver()
	is(t, "ditolak tapi HP-nya tetap", row(n.devices(), last(), len(g.take())), "1 waiting 1")
	sql(t, `UPDATE identity.push_outbox SET state = 'dropped', done_at = now() WHERE tenant_id = $1 AND state = 'waiting'`, n.tenant)

	// Google mati: berhenti sebentar, tidak dikejar terus, lalu menyusul.
	g.says(503, "UNAVAILABLE")
	spend()
	n.deliver()
	sql(t, `UPDATE identity.push_outbox SET attempts = 20 WHERE tenant_id = $1 AND state = 'waiting'`, n.tenant)
	n.deliver()
	is(t, "sekali dicoba, lalu istirahat", row(n.devices(), last(), len(g.take())), "1 waiting 1")
	g.says(0, "")
	n.svc.Send = nt.Through(g.sender())
	n.deliver()
	is(t, "yang belum basi menyusul", row(last(), len(g.take())), "sent 1")

	// Yang keburu basi dibuang, tidak muncul tengah malam.
	g.says(503, "UNAVAILABLE")
	spend()
	n.deliver()
	g.take()
	g.says(0, "")
	n.svc.Send = nt.Through(g.sender())
	sql(t, `UPDATE identity.push_outbox SET next_at = now(), created_at = $2 WHERE tenant_id = $1 AND state = 'waiting'`, n.tenant, noon().Add(-61*time.Minute))
	if err := n.svc.Deliver(context.Background()); err != nil {
		t.Fatal(err)
	}
	is(t, "basi", row(last(), len(g.take())), "dropped:basi 0")

	// Aplikasinya sudah dihapus dari HP.
	g.says(404, "UNREGISTERED")
	spend()
	n.deliver()
	is(t, "HP yang hilang dibuang", row(n.devices(), len(g.take())), "0 1")
	spend()
	n.deliver()
	is(t, "tidak dikirimi lagi", len(g.take()), 0)
	is(t, "riwayatnya lengkap", n.inbox(n.client).Unread >= 6, true)
}

// Layarnya cuma boleh menawarkan izin kalau kabarnya memang bisa sampai ke perangkat itu.
func TestPushOfferedOnlyWhereItWorks(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 2))
	g := newGoogle(t)
	on := api.NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box, Push: g.sender()}, n.svc.DB, industry.NewSet(n.svc.DB.MaxConns(), all.Modules), nil)
	path := "/v1/tenants/" + n.tenant.String() + "/businesses/" + n.owner.business.String() + "/notification-settings"
	p := newApp("HP pemilik").login(t, n.phone, goodPass)
	p.extra = map[string]string{}
	offered := func(h http.Handler, kind string) bool {
		t.Helper()
		p.on, p.extra["X-Bantu-App"] = h, kind
		return read[contract.NotificationSettings](t, p.do("GET", path, nil)).Delivery
	}
	is(t, "Android, iPhone, dan tanpa pengirim", row(offered(on, "android"), offered(on, "ios"), offered(nil, "android")), "true false false")
	browser := n.client
	browser.on = on
	is(t, "browser", read[contract.NotificationSettings](t, n.as(browser, "GET", "~/notification-settings", nil)).Delivery, false)
}

// Tim cuma melihat jumlah yang macet, dan dikabari kalau jalurnya yang bermasalah, bukan satu dua HP.
func TestTeamSeesStuckPushes(t *testing.T) {
	ctx := context.Background()
	n := newNews(t, newShop(t, "kelontong", 2))
	mira := n.hire(t, "Mira", n.role(t, "manager"), n.outlets[0])
	n.hp("token-macet")
	sql(t, `DELETE FROM identity.push_outbox`)
	for i := range 6 {
		n.expense(mira.client, fmt.Sprint(700000+i))
	}
	set := func(q string) {
		t.Helper()
		sql(t, `WITH x AS (SELECT id, row_number() OVER (ORDER BY id) AS n FROM identity.push_outbox WHERE tenant_id = $1) UPDATE identity.push_outbox o SET `+q+` FROM x WHERE x.id = o.id`, n.tenant)
	}
	o := newOffice(t)
	a := o.main()
	type state struct {
		HP *struct{ Menunggu, Macet, Terkirim int } `json:"kabar_hp"`
	}
	see := func() string {
		t.Helper()
		x := got[state](a, "keadaanServer").HP
		if x == nil {
			return "belum dipasang"
		}
		return row(x.Menunggu, x.Macet, x.Terkirim)
	}
	is(t, "tanpa pengirim", see(), "belum dipasang")
	o.svc.Push = true
	is(t, "baru antre bukan macet", see(), "6 0 0")
	set(`attempts = 3`)
	is(t, "tiga kali belum macet", see(), "6 0 0")
	set(`attempts = CASE WHEN n > 2 THEN 4 ELSE 1 END, state = CASE WHEN n IN (1, 3) THEN 'dropped' WHEN n = 2 THEN 'sent' ELSE 'waiting' END, why = CASE WHEN n IN (1, 3) THEN 'basi' END, done_at = CASE WHEN n < 4 THEN now() END`)
	is(t, "yang basi karena gagal ikut, yang basi biasa tidak", see(), "3 4 1")

	told := func() bool {
		t.Helper()
		type todo struct{ ID string }
		for _, y := range got[struct{ Perlu []todo }](a, "beranda").Perlu {
			if y.ID == "server-notif" {
				return true
			}
		}
		return false
	}
	alert := func() bool {
		t.Helper()
		force(t, `DELETE FROM backoffice.alerts`)
		t.Cleanup(func() { force(t, `DELETE FROM backoffice.alerts`); force(t, `DELETE FROM backoffice.alert_letters`) })
		if err := o.svc.Alert(ctx); err != nil {
			t.Fatal(err)
		}
		force(t, `UPDATE backoffice.alerts SET since = since - interval '1 day'`)
		return told()
	}
	is(t, "empat macet belum dikabari", alert(), false)
	set(`attempts = 4, state = 'waiting', why = NULL, done_at = NULL`)
	is(t, "enam macet dikabari", alert(), true)
	o.svc.Push = false
	is(t, "sesudah dicopot tidak dikabari", alert(), false)

	// Isinya bukan urusan tim, dan databasenya sendiri yang menolak.
	team, err := pgx.Connect(ctx, as("bantu_admin"))
	if err != nil {
		t.Fatal(err)
	}
	defer team.Close(ctx)
	for _, col := range []string{"user_id", "tenant_id", "notification_id", "device_id", "kind"} {
		if _, err = team.Exec(ctx, `SELECT `+col+` FROM identity.push_outbox LIMIT 1`); err == nil || !strings.Contains(err.Error(), "42501") {
			t.Error("tim bisa membaca", col, err)
		}
	}
	if _, err = team.Exec(ctx, `SELECT sealed_token FROM identity.push_devices LIMIT 1`); err == nil || !strings.Contains(err.Error(), "42501") {
		t.Error("tim bisa membaca token HP:", err)
	}

	// Migrasinya bisa mundur dan maju lagi.
	owner, err := pgx.Connect(ctx, as("bantu_migrator"))
	if err != nil {
		t.Fatal(err)
	}
	defer owner.Close(ctx)
	raw, _ := migrations.FS.ReadFile("00063_push_watch.sql")
	up, down, _ := strings.Cut(strings.ReplaceAll(string(raw), "\r\n", "\n"), "-- +goose Down\n")
	tx, err := owner.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	allowed := func() (ok bool) {
		t.Helper()
		if err := tx.QueryRow(ctx, `SELECT has_column_privilege('bantu_admin', 'identity.push_outbox', 'state', 'SELECT')`).Scan(&ok); err != nil {
			t.Fatal(err)
		}
		return ok
	}
	for i, q := range []string{down, up} {
		if _, err = tx.Exec(ctx, q); err != nil {
			t.Fatal(err)
		}
		is(t, "izinnya sesudah mundur lalu maju", allowed(), i == 1)
	}
}
