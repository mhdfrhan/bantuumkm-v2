//go:build integration

package integration

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/whatsapp"
)

const (
	waNumber = "+628990000001"
	waSecret = "rahasia-kabar-wa-khusus-uji-0123456789"
)

// gowa meniru penghubung WA: menerima perintah, dan mengirim kabar bertanda tangan.
type gowa struct {
	t  *testing.T
	on http.Handler
	c  config.Config

	mu     sync.Mutex
	phone  string
	up     bool
	broken bool
	device bool
	sent   []string // "nomor|isi"
	keys   []string
	chat   gowaLine // nomor obrolan
	said   []string // yang dikirim dari nomor obrolan
	signs  []string // tanda mengetik dan pesannya, berurutan
	shy    bool     // tanda mengetiknya gagal
}

type gowaLine struct {
	phone      string
	up, device bool
}

func (g *gowa) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if user, pass, _ := r.BasicAuth(); user != "bantu" || pass != "sandi-gowa-khusus-uji-012345" {
		w.WriteHeader(401)
		return
	}
	if g.broken {
		w.WriteHeader(500)
		return
	}
	ok := func(v any) { json.NewEncoder(w).Encode(m{"code": "SUCCESS", "results": v}) }
	at, n := "/devices/"+whatsapp.Device, gowaLine{g.phone, g.up, g.device}
	chat := r.Header.Get("X-Device-Id") == whatsapp.ChatDevice
	if chat {
		at, n = "/devices/"+whatsapp.ChatDevice, g.chat
	}
	defer func() {
		if chat {
			g.chat = n
		} else {
			g.phone, g.up, g.device = n.phone, n.up, n.device
		}
	}()
	switch route := r.Method + " " + r.URL.Path; {
	case route == "POST /devices":
		n.device = true
		ok(m{})
	case strings.HasPrefix(r.URL.Path, at) && !n.device:
		w.WriteHeader(404)
		fmt.Fprint(w, `{"code":"DEVICE_NOT_FOUND"}`)
	case route == "GET "+at+"/status":
		id := ""
		if n.phone != "" {
			id = strings.TrimPrefix(n.phone, "+") + "@s.whatsapp.net"
		}
		ok(m{"is_connected": n.up, "is_logged_in": n.up, "jid": id})
	case route == "GET "+at+"/login":
		ok(m{"qr_link": "http://alamat-lain.test/statics/qrcode/scan.png?tanda=1", "qr_duration": 30})
	case route == "GET /statics/qrcode/scan.png":
		w.Write([]byte("\x89PNG\r\n\x1a\nisi"))
	case route == "POST "+at+"/login/code":
		ok(m{"pair_code": "ABCD-1234"})
	case route == "POST "+at+"/logout":
		n.phone, n.up = "", false
		ok(m{})
	case route == "POST /send/presence", route == "POST /send/chat-presence":
		var in struct{ Phone, Action, Type string }
		json.NewDecoder(r.Body).Decode(&in)
		if !chat {
			g.t.Error("nomor kode ikut mengetik")
		}
		g.signs = append(g.signs, in.Type+in.Action)
		if g.shy {
			w.WriteHeader(500)
			return
		}
		ok(m{})
	case route == "POST /send/message":
		var in struct{ Phone, Message string }
		json.NewDecoder(r.Body).Decode(&in)
		if chat {
			g.said, g.signs = append(g.said, in.Phone+"|"+in.Message), append(g.signs, "pesan")
			ok(m{"message_id": "X"})
			return
		}
		g.sent, g.keys = append(g.sent, in.Phone+"|"+in.Message), append(g.keys, r.Header.Get("Idempotency-Key"))
		ok(m{"message_id": "X"})
	default:
		w.WriteHeader(400)
		g.t.Error("GOWA dipanggil di", route)
	}
}

func newGowa(t *testing.T) *gowa {
	t.Helper()
	g := &gowa{t: t}
	srv := httptest.NewServer(g)
	d, err := db.Open(context.Background(), appURL)
	if err != nil {
		t.Fatal(err)
	}
	pause := whatsapp.Pause
	whatsapp.Pause = func() time.Duration { return 0 }
	g.c = config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box, WhatsApp: whatsapp.Config{URL: srv.URL, User: "bantu", Password: "sandi-gowa-khusus-uji-012345", Secret: waSecret}}
	g.on = api.NewHandler(g.c, d, industry.NewSet(d.MaxConns(), all.Modules), nil)
	t.Cleanup(func() {
		srv.Close()
		d.Close()
		whatsapp.Pause = pause
		force(t, `UPDATE identity.wa_channel SET enabled = false, link = 'empty', phone_e164 = NULL, stop_reason = NULL, stopped_at = NULL, stop_until = NULL`)
		force(t, `DELETE FROM identity.login_attempts WHERE purpose LIKE 'wa_%' OR purpose LIKE 'chat_%'`)
		force(t, `UPDATE identity.chat_channel SET enabled = false, link = 'empty', phone_e164 = NULL, stop_reason = NULL, stopped_at = NULL, stop_until = NULL`)
		force(t, `DELETE FROM identity.chat_questions`)
	})
	return g
}

// open menyambungkan nomornya dan menyalakan kodenya langsung di database.
func (g *gowa) open() {
	g.t.Helper()
	g.phone, g.up, g.device = waNumber, true, true
	force(g.t, `UPDATE identity.wa_channel SET enabled = true, link = 'up', phone_e164 = $1, stop_reason = NULL, stopped_at = NULL, stop_until = NULL`, waNumber)
}

func (g *gowa) post(raw, stamp, secret string) *httptest.ResponseRecorder {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(stamp + "." + raw))
	r := httptest.NewRequest("POST", "/v1/webhooks/whatsapp", strings.NewReader(raw))
	r.RemoteAddr = "198.51.100.77:1000"
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-Webhook-Timestamp", stamp)
	r.Header.Set("X-Webhook-Signature-256", "sha256="+hex.EncodeToString(mac.Sum(nil)))
	w := httptest.NewRecorder()
	g.on.ServeHTTP(w, r)
	return w
}

func stampOf(at time.Time) string { return fmt.Sprint(at.Unix()) }

func (g *gowa) hear(event, jid string, payload m) {
	g.t.Helper()
	raw, _ := json.Marshal(m{"event": event, "device_id": whatsapp.Device, "device_jid": jid, "payload": payload})
	if w := g.post(string(raw), stampOf(time.Now()), waSecret); w.Code != 204 {
		g.t.Fatal(event, w.Code, w.Body)
	}
}

func jidOf(phone string) string { return strings.TrimPrefix(phone, "+") + "@s.whatsapp.net" }

func (g *gowa) write(from, text string) {
	g.t.Helper()
	g.hear("message", jidOf(waNumber), m{"id": uuid.NewString(), "chat_id": from, "from": from, "body": text, "is_from_me": false})
}

// reply mengambil kode dari balasan terakhir, dan memastikan yang dibalas cuma satu.
func (g *gowa) reply(name, phone string, before int) string {
	g.t.Helper()
	if len(g.sent) != before+1 {
		g.t.Fatalf("%s: %d balasan baru, harusnya satu", name, len(g.sent)-before)
	}
	to, text, _ := strings.Cut(g.sent[before], "|")
	if to != jidOf(phone) {
		g.t.Errorf("%s: dibalas ke %s", name, to)
	}
	return digits.FindString(text)
}

func (g *gowa) quiet(name string, before int) {
	g.t.Helper()
	if len(g.sent) != before {
		g.t.Errorf("%s: dibalas %v", name, g.sent[before:])
	}
}

func (g *gowa) with(o owner) client { c := o.client; c.on = g.on; return c }

func (g *gowa) recover(phone string) contract.WhatsappAsk {
	g.t.Helper()
	return read[contract.WhatsappAsk](g.t, client{ip: newIP(), on: g.on}.do("POST", "/v1/auth/recovery/whatsapp", fmt.Sprintf(`{"phone":%q}`, phone)))
}

func (g *gowa) reset(phone string, id uuid.UUID, code, pass string) *httptest.ResponseRecorder {
	return client{ip: newIP(), on: g.on}.do("POST", "/v1/auth/recovery/whatsapp/confirm", fmt.Sprintf(`{"phone":%q,"request_id":%q,"code":%q,"password":%q}`, phone, id, code, pass))
}

func (g *gowa) prove(o owner) {
	g.t.Helper()
	c, n := g.with(o), len(g.sent)
	a := read[contract.WhatsappAsk](g.t, c.do("POST", "/v1/me/phone", ""))
	g.write(jidOf(o.phone), a.Message)
	if w := c.do("POST", "/v1/me/phone/confirm", fmt.Sprintf(`{"request_id":%q,"code":%q}`, a.RequestId, g.reply("buktikan nomor", o.phone, n))); w.Code != 204 {
		g.t.Fatal(w.Code, w.Body)
	}
}

func (g *gowa) ready() bool {
	return read[contract.RecoveryOptions](g.t, client{ip: newIP(), on: g.on}.do("GET", "/v1/auth/recovery/options", "")).Whatsapp
}

func TestWhatsAppProvesPhone(t *testing.T) {
	g := newGowa(t)
	o, other := signup(t, "kelontong", 1), signup(t, "kelontong", 1)
	c := g.with(o)
	if g.ready() {
		t.Error("ditawarkan padahal nomornya belum tersambung")
	}
	want(t, "server tanpa GOWA", o.do("POST", "/v1/me/phone", ""), 503, "WHATSAPP_OFF")
	want(t, "belum dinyalakan", c.do("POST", "/v1/me/phone", ""), 503, "WHATSAPP_OFF")
	want(t, "pulihkan waktu belum dinyalakan", client{ip: newIP(), on: g.on}.do("POST", "/v1/auth/recovery/whatsapp", fmt.Sprintf(`{"phone":%q}`, o.phone)), 503, "WHATSAPP_OFF")
	g.open()
	if !g.ready() {
		t.Fatal("tidak ditawarkan padahal sudah tersambung")
	}
	want(t, "tanpa masuk", client{ip: newIP(), on: g.on}.do("POST", "/v1/me/phone", ""), 401, "LOGIN_REQUIRED")

	// Nomor yang belum dibuktikan tidak pernah bisa memulihkan akun, walau pesannya benar dari nomor itu.
	a := g.recover(o.phone)
	g.write(jidOf(o.phone), a.Message)
	g.quiet("nomor belum dibuktikan", 0)

	a = read[contract.WhatsappAsk](t, c.do("POST", "/v1/me/phone", ""))
	if a.To != waNumber || a.Minutes != 10 || scalar[int](t, `SELECT count(*) FROM identity.wa_codes WHERE id = $1 AND code_hash IS NOT NULL`, a.RequestId) != 0 {
		t.Error("kode dibuat sebelum orangnya mengirim pesan:", a)
	}
	g.write(jidOf(other.phone), a.Message)
	g.write(jidOf("+628123999999"), a.Message)
	g.write(jidOf(o.phone), "halo, ini jualan apa?")
	g.write(jidOf(o.phone), "Minta kode BantuUMKM: ABCDEFGH")
	g.quiet("pengirim atau isi yang salah", 0)
	confirm := func(c client, code string) *httptest.ResponseRecorder {
		return c.do("POST", "/v1/me/phone/confirm", fmt.Sprintf(`{"request_id":%q,"code":%q}`, a.RequestId, code))
	}
	want(t, "kode sebelum ada balasan", confirm(c, "00000000"), 422, "BAD_CODE")
	g.write(jidOf(o.phone), strings.ToLower(a.Message)+"  ")
	code := g.reply("buktikan", o.phone, 0)
	if scalar[int](t, `SELECT count(*) FROM identity.wa_codes WHERE id = $1 AND code_hash = $2`, a.RequestId, []byte(code)) != 0 {
		t.Error("kodenya disimpan apa adanya")
	}
	want(t, "kode punya orang lain", confirm(g.with(other), code), 422, "BAD_CODE")
	want(t, "kode dipakai buat ganti sandi", g.reset(o.phone, a.RequestId, code, otherPass), 422, "BAD_CODE")
	if w := confirm(c, code); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "kode dua kali", confirm(c, code), 422, "BAD_CODE")
	if me := read[contract.Me](t, c.do("GET", "/v1/me", "")); !me.User.PhoneVerified {
		t.Error("nomornya belum tercatat dicek")
	}
	want(t, "minta lagi", c.do("POST", "/v1/me/phone", ""), 422, "ALREADY_PROVEN")

	// Nomor yang diganti tim harus dibuktikan lagi, dan kode lamanya hilang.
	if _, err := admin.Exec(context.Background(), `UPDATE identity.users SET phone_e164 = $1 WHERE phone_e164 = $2`, newPhone(), o.phone); err != nil {
		t.Fatal(err)
	}
	if me := read[contract.Me](t, c.do("GET", "/v1/me", "")); me.User.PhoneVerified {
		t.Error("nomor baru ikut dianggap sudah dicek")
	}
	if scalar[int](t, `SELECT count(*) FROM identity.wa_codes WHERE id = $1`, a.RequestId) != 0 {
		t.Error("kode nomor lama masih ada")
	}
}

func TestWhatsAppRecovery(t *testing.T) {
	g := newGowa(t)
	g.open()
	o, other := signup(t, "kelontong", 1), signup(t, "kelontong", 1)
	g.prove(o)
	g.prove(other)
	force(t, `DELETE FROM identity.login_attempts WHERE purpose LIKE 'wa_%'`)

	start := time.Now()
	unknown := g.recover("+628123888888")
	slow := time.Since(start)
	start = time.Now()
	a := g.recover(o.phone)
	if d := time.Since(start) - slow; d > 150*time.Millisecond || d < -150*time.Millisecond {
		t.Error("lama jawabannya membocorkan nomor yang terdaftar:", d)
	}
	if len(unknown.Message) != len(a.Message) || unknown.To != a.To || unknown.Minutes != a.Minutes {
		t.Error("jawabannya beda buat nomor yang tidak terdaftar:", unknown, a)
	}

	// Kabar palsu dan pesan yang bukan dari pemilik nomornya.
	n := len(g.sent)
	event := func(device string, p m) string {
		raw, _ := json.Marshal(m{"event": "message", "device_id": device, "payload": p})
		return string(raw)
	}
	good := m{"id": "1", "chat_id": jidOf(o.phone), "from": jidOf(o.phone), "body": a.Message}
	raw, now := event(whatsapp.Device, good), time.Now()
	want(t, "tanda tangan palsu", g.post(raw, stampOf(now), "rahasia-tebakan-orang-jahat-0123456789"), 403, "BAD_SIGNATURE")
	want(t, "pesan lama dikirim ulang", g.post(raw, stampOf(now.Add(-6*time.Minute)), waSecret), 403, "BAD_SIGNATURE")
	want(t, "waktu dari masa depan", g.post(raw, stampOf(now.Add(6*time.Minute)), waSecret), 403, "BAD_SIGNATURE")
	want(t, "tanpa waktu", g.post(raw, "", waSecret), 403, "BAD_SIGNATURE")
	want(t, "lewat browser", client{ip: newIP(), on: g.on}.do("POST", "/v1/webhooks/whatsapp", raw), 403, "BAD_SIGNATURE")
	for name, x := range map[string]string{
		"perangkat lain":   event("proyek-lain", good),
		"pesan sendiri":    event(whatsapp.Device, m{"from": jidOf(o.phone), "body": a.Message, "is_from_me": true}),
		"dari grup":        event(whatsapp.Device, m{"from": jidOf(o.phone), "chat_id": "120363@g.us", "body": a.Message}),
		"tanpa nomor":      event(whatsapp.Device, m{"from": "251556368777322@lid", "from_lid": jidOf(o.phone), "body": a.Message}),
		"nomor disamarkan": event(whatsapp.Device, m{"from": jidOf(o.phone) + "@lid", "body": a.Message}),
		"orang lain":       event(whatsapp.Device, m{"from": jidOf(other.phone), "body": a.Message}),
		"bukan pesan":      `[]`,
	} {
		if w := g.post(x, stampOf(time.Now()), waSecret); w.Code != 204 {
			t.Error(name, w.Code, w.Body)
		}
		g.quiet(name, n)
	}

	// Pesan yang sama sampai tiga kali bersamaan tetap dibalas sekali.
	together(3, func(int) *httptest.ResponseRecorder { return g.post(raw, stampOf(time.Now()), waSecret) })
	code := g.reply("pulihkan", o.phone, n)
	for range 5 {
		want(t, "tebak kode", g.reset(o.phone, a.RequestId, "00000000", otherPass), 422, "BAD_CODE")
	}
	want(t, "kode benar setelah lima tebakan", g.reset(o.phone, a.RequestId, code, otherPass), 422, "BAD_CODE")

	n = len(g.sent)
	a, b := g.recover(o.phone), g.recover(other.phone)
	g.write(jidOf(o.phone), a.Message)
	code = g.reply("pulihkan lagi", o.phone, n)
	want(t, "kode dipasangkan ke nomor lain", g.reset(other.phone, a.RequestId, code, otherPass), 422, "BAD_CODE")
	want(t, "kode di permintaan orang lain", g.reset(other.phone, b.RequestId, code, otherPass), 422, "BAD_CODE")
	want(t, "kode di permintaan lain", g.reset(o.phone, b.RequestId, code, otherPass), 422, "BAD_CODE")
	want(t, "sandi lemah", g.reset(o.phone, a.RequestId, code, "abc"), 400, "INVALID_INPUT")
	want(t, "cek kode salah", checkCode(client{ip: newIP(), on: g.on}, "whatsapp", o.phone, a.RequestId, "00000000"), 422, "BAD_CODE")
	is(t, "cek kode dulu", checkCode(client{ip: newIP(), on: g.on}, "whatsapp", o.phone, a.RequestId, code).Code, 204)
	if w := g.reset(o.phone, a.RequestId, code, otherPass); w.Code != 200 {
		t.Fatal("ganti sandi:", w.Code, w.Body)
	}
	want(t, "kode dua kali", g.reset(o.phone, a.RequestId, code, goodPass), 422, "BAD_CODE")
	want(t, "sesi lama", o.do("GET", "/v1/me", ""), 401, "LOGIN_REQUIRED")
	if w := (client{ip: newIP()}).do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, o.phone, otherPass)); w.Code != 200 {
		t.Error("sandi baru:", w.Code, w.Body)
	}
	if other.do("GET", "/v1/me", "").Code != 200 {
		t.Error("akun orang lain ikut keluar")
	}

	// Tiga balasan sejam tiap nomor, dan lima permintaan sejam.
	n = len(g.sent)
	g.write(jidOf(o.phone), g.recover(o.phone).Message)
	g.reply("balasan ketiga", o.phone, n)
	g.write(jidOf(o.phone), g.recover(o.phone).Message)
	g.quiet("balasan keempat", n+1)
	g.recover(o.phone)
	want(t, "permintaan keenam", client{ip: newIP(), on: g.on}.do("POST", "/v1/auth/recovery/whatsapp", fmt.Sprintf(`{"phone":%q}`, o.phone)), 429, "TOO_MANY_ATTEMPTS")

	// Jatah harian habis: tidak ditawarkan, dan pesan yang telanjur dikirim tidak dibalas.
	force(t, `INSERT INTO identity.login_attempts (purpose, account_key, ip) SELECT 'wa_day', sha256(''), '198.51.100.77' FROM generate_series(1, 50)`)
	n = len(g.sent)
	g.write(jidOf(other.phone), b.Message)
	g.quiet("jatah harian habis", n)
	if g.ready() {
		t.Error("tetap ditawarkan padahal jatahnya habis")
	}
	for i, x := range g.keys {
		for _, y := range g.keys[:i] {
			if x == "" || x == y {
				t.Error("nomor kirimnya kosong atau dobel:", x)
			}
		}
	}
}

func TestWhatsAppStopsItself(t *testing.T) {
	g := newGowa(t)
	me := jidOf(waNumber)
	reason := func() string {
		return scalar[string](t, `SELECT coalesce(stop_reason, '') FROM identity.wa_channel`)
	}
	g.open()
	g.hear("device.disconnected", me, m{"reason": "connection_lost", "auto_reconnect": true})
	if g.ready() || reason() != "" {
		t.Error("sambungan putus sebentar:", reason())
	}
	g.hear("device.connected", me, m{})
	if !g.ready() {
		t.Error("tidak nyala lagi sesudah nyambung sendiri")
	}
	until := time.Now().Add(time.Hour).UTC().Format(time.RFC3339)
	for _, x := range []struct {
		event, jid, why string
		payload         m
	}{
		{"device.temporary_ban", me, "ban", m{"code": 101, "expires_at": until}},
		{"device.reachout_timelock", me, "limited", m{"is_active": true, "ends_at": until}},
		{"device.logged_out", me, "logged_out", m{"code": 401}},
		{"device.disconnected", me, "refused", m{"reason": "client_outdated", "auto_reconnect": false}},
		{"device.connected", jidOf("+628990000002"), "replaced", m{}},
	} {
		g.open()
		o := signup(t, "kelontong", 1)
		a := read[contract.WhatsappAsk](t, g.with(o).do("POST", "/v1/me/phone", ""))
		g.hear(x.event, x.jid, x.payload)
		if g.ready() || reason() != x.why {
			t.Errorf("%s: masih nyala atau sebabnya salah: %s", x.event, reason())
		}
		n := len(g.sent)
		g.hear("device.connected", me, m{})
		g.write(jidOf(o.phone), a.Message)
		g.quiet(x.event, n)
		if g.ready() {
			t.Error(x.event, "nyala lagi tanpa admin")
		}
	}
	g.open()
	g.hear("device.reachout_timelock", me, m{"is_active": false})
	if !g.ready() {
		t.Error("batas yang sudah selesai malah mematikan")
	}

	// Server pelanggan cuma bisa mematikan, tidak bisa menyalakan.
	force(t, `UPDATE identity.wa_channel SET enabled = false`)
	d, err := db.Open(context.Background(), appURL)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	for _, sql := range []string{`UPDATE identity.wa_channel SET enabled = true`, `INSERT INTO identity.wa_codes (purpose, expires_at) VALUES ('test', now())`, `DELETE FROM identity.wa_codes`, `UPDATE identity.wa_codes SET user_id = NULL`} {
		if rolled(t, as("bantu_app"), sql) == nil {
			t.Error("server pelanggan boleh:", sql)
		}
	}
	if rolled(t, as("bantu_admin"), `SELECT code_hash FROM identity.wa_codes`) == nil {
		t.Error("server admin boleh membaca sidik kode")
	}
}

// rolled mencoba satu perintah sebagai peran database itu, lalu membatalkannya.
func rolled(t *testing.T, address, sql string) error {
	t.Helper()
	ctx := context.Background()
	c, err := pgx.Connect(ctx, address)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close(ctx)
	tx, err := c.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	_, err = tx.Exec(ctx, sql)
	return err
}

type waView struct {
	Terpasang, Nyala     bool
	Sambungan            string
	Nomor                *string
	Berhenti             *struct{ Sebab string }
	Terpakai, Akun_dicek int
	Tes_terakhir         *time.Time
}

func TestWhatsAppOffice(t *testing.T) {
	g := newGowa(t)
	o := newOffice(t)
	a := o.main()
	if v := got[waView](a, "keadaanWa"); v.Terpasang || v.Nyala || v.Sambungan != "kosong" {
		t.Error("belum dipasang:", v)
	}
	a.fresh()
	a.no("dilarang", "sambungkanWa", "")
	a.no("dilarang", "nyalakanWa", true)
	o.svc.WA = whatsapp.New(g.c.WhatsApp)

	helper := a.invite("dukungan")
	for _, x := range [][]any{{"keadaanWa"}, {"sambungkanWa", ""}, {"lepasWa"}, {"nyalakanWa", true}, {"cobaWa"}} {
		helper.no("tidak_diizinkan", x[0].(string), x[1:]...)
	}
	force(t, `UPDATE backoffice.sessions SET code_at = NULL`)
	for _, x := range [][]any{{"sambungkanWa", ""}, {"lepasWa"}, {"nyalakanWa", true}} {
		a.no("perlu_kode", x[0].(string), x[1:]...)
	}
	a.fresh()
	a.no("dilarang", "nyalakanWa", true)
	a.no("dilarang", "cobaWa")
	a.no("isian_salah", "sambungkanWa", "bukan nomor")
	qr := got[struct {
		Gambar, Kode *string
		Detik        int
	}](a, "sambungkanWa", "")
	if qr.Gambar == nil || !strings.HasPrefix(*qr.Gambar, "data:image/png;base64,") || qr.Kode != nil || qr.Detik != 30 {
		t.Error("QR:", qr)
	}
	if k := got[struct{ Gambar, Kode *string }](a, "sambungkanWa", "0899 0000 001"); k.Kode == nil || *k.Kode != "ABCD-1234" {
		t.Error("kode sambung:", k)
	}
	g.phone, g.up = waNumber, true
	if v := got[waView](a, "keadaanWa"); v.Sambungan != "jalan" || v.Nomor == nil || *v.Nomor != waNumber || v.Nyala {
		t.Error("sesudah dipindai:", v)
	}
	a.no("dilarang", "sambungkanWa", "")

	// Dicoba dari pesan sampai balasan, sebelum dinyalakan buat pelanggan.
	try := got[struct{ Nomor, Pesan string }](a, "cobaWa")
	g.write(jidOf("+628123777777"), try.Pesan)
	g.write(jidOf("+628123777777"), try.Pesan)
	if len(g.sent) != 1 || strings.Contains(g.sent[0], "Kode BantuUMKM kamu") || try.Nomor != waNumber {
		t.Error("percobaan tim:", g.sent, try)
	}
	if v := got[waView](a, "keadaanWa"); v.Tes_terakhir == nil || v.Terpakai != 1 {
		t.Error("percobaannya tidak tercatat:", v)
	}
	if g.ready() {
		t.Error("nyala sebelum disuruh")
	}
	got[any](a, "nyalakanWa", true)
	if !g.ready() || !got[waView](a, "keadaanWa").Nyala {
		t.Error("tidak nyala")
	}

	todo := func() bool {
		return strings.Contains(string(a.call("beranda").Data), "/sistem?bagian=wa")
	}
	if todo() {
		t.Error("beranda mengingatkan padahal sehat")
	}
	g.hear("device.temporary_ban", jidOf(waNumber), m{"expires_at": time.Now().Add(24 * time.Hour).UTC().Format(time.RFC3339)})
	if v := got[waView](a, "keadaanWa"); v.Nyala || v.Berhenti == nil || v.Berhenti.Sebab != "diblokir" || !todo() {
		t.Error("diblokir:", v)
	}
	a.fresh()
	a.no("dilarang", "nyalakanWa", true)
	a.no("dilarang", "cobaWa")
	force(t, `UPDATE identity.wa_channel SET stop_until = now() - interval '1 minute'`)
	got[any](a, "nyalakanWa", true)
	if !g.ready() || todo() {
		t.Error("tidak nyala lagi sesudah batasnya habis")
	}

	g.broken = true
	if v := got[waView](a, "keadaanWa"); v.Sambungan != "putus" || g.ready() {
		t.Error("GOWA mati:", v)
	}
	a.no("gangguan", "lepasWa")
	if scalar[bool](t, `SELECT enabled FROM identity.wa_channel`) {
		t.Error("masih nyala padahal nomornya mau dilepas")
	}
	g.broken = false
	got[any](a, "lepasWa")
	if v := got[waView](a, "keadaanWa"); v.Sambungan != "kosong" || v.Nomor != nil || v.Berhenti != nil {
		t.Error("sesudah dilepas:", v)
	}
	if n := scalar[int](t, `SELECT count(*) FROM backoffice.log WHERE item = 'wa'`); n < 6 {
		t.Error("yang tercatat cuma", n)
	}
}

// TestRecoveryFallback menjaga supaya jalan yang ditawarkan memang bisa mengirim kode.
func TestRecoveryFallback(t *testing.T) {
	g := newGowa(t)
	ways := func(on http.Handler) contract.RecoveryOptions {
		return read[contract.RecoveryOptions](t, client{ip: newIP(), on: on}.do("GET", "/v1/auth/recovery/options", ""))
	}
	is(t, "WA belum pernah dinyalakan", ways(g.on), contract.RecoveryOptions{})
	is(t, "cuma email", ways(handler), contract.RecoveryOptions{Email: true})
	g.open()
	is(t, "cuma WA", ways(g.on), contract.RecoveryOptions{Whatsapp: true})

	// Pengirim emailnya belum ada: jawabannya jujur, sama buat email mana pun, dan tidak ada surat yang ditumpuk.
	o := signup(t, "kelontong", 1)
	mail := uuid.NewString()[:8] + "@contoh.id"
	force(t, `UPDATE identity.users SET email = $2, email_verified_at = now() WHERE phone_e164 = $1`, o.phone, mail)
	letters := func() int { return scalar[int](t, `SELECT count(*) FROM identity.mail_outbox`) }
	before := letters()
	for _, to := range []string{mail, "tidak-ada@contoh.id", "bukan email"} {
		want(t, "pulihkan lewat email "+to, client{ip: newIP(), on: g.on}.do("POST", "/v1/auth/recovery", fmt.Sprintf(`{"email":%q}`, to)), 503, "EMAIL_OFF")
	}
	want(t, "pasang email", g.with(o).do("POST", "/v1/me/email", fmt.Sprintf(`{"email":"baru@contoh.id","password":%q}`, goodPass)), 503, "EMAIL_OFF")
	is(t, "surat yang tidak akan terkirim", letters(), before)

	// Diblokir sesudah kodenya dibalas: kode yang sudah sampai tetap berlaku, yang belum tidak dijanjikan lagi.
	g.prove(o)
	n := len(g.sent)
	a := g.recover(o.phone)
	g.write(jidOf(o.phone), a.Message)
	code := g.reply("sebelum diblokir", o.phone, n)
	g.hear("device.temporary_ban", jidOf(waNumber), m{"expires_at": time.Now().Add(time.Hour).UTC().Format(time.RFC3339)})
	is(t, "lagi berhenti", ways(g.on), contract.RecoveryOptions{WhatsappPaused: true})
	want(t, "minta lagi", client{ip: newIP(), on: g.on}.do("POST", "/v1/auth/recovery/whatsapp", fmt.Sprintf(`{"phone":%q}`, o.phone)), 503, "WHATSAPP_OFF")
	if w := g.reset(o.phone, a.RequestId, code, otherPass); w.Code != 200 {
		t.Error("kode yang sudah sampai ikut mati:", w.Code, w.Body)
	}
	if w := (client{ip: newIP(), on: g.on}).do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, o.phone, otherPass)); w.Code != 200 {
		t.Error("masuk ikut mati waktu WA berhenti:", w.Code, w.Body)
	}

	// Putus sebentar dan jatah habis juga dihitung berhenti, bukan tidak ada.
	g.open()
	force(t, `UPDATE identity.wa_channel SET link = 'down'`)
	is(t, "putus", ways(g.on), contract.RecoveryOptions{WhatsappPaused: true})
}
