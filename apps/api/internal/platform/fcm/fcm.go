// Package fcm mengantar notifikasi ke aplikasi Android lewat Firebase Cloud Messaging HTTP v1.
package fcm

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

const (
	app     = "id.bantuumkm.kasir"
	channel = "kabar" // sama dengan saluran yang dibuat aplikasinya di lib/notif.ts
	scope   = "https://www.googleapis.com/auth/firebase.messaging"
	issuer  = "https://oauth2.googleapis.com/token"
	server  = "https://fcm.googleapis.com"
	rest    = 30 * time.Second
	wait    = 8 * time.Second
)

// ErrGone berarti pendaftaran HP-nya sudah tidak berlaku, jadi harus dibuang.
var ErrGone = errors.New("HP-nya sudah tidak terdaftar di Google")

var (
	projectForm = regexp.MustCompile(`^[a-z][a-z0-9-]{4,28}[a-z0-9]$`)
	mailForm    = regexp.MustCompile(`^[a-z0-9-]{1,63}@[a-z0-9.-]{1,120}\.gserviceaccount\.com$`)
)

// Message adalah semua yang boleh dilihat Google. Sealed sudah terkunci, dan kalau diisi, aplikasinya sendiri yang menampilkan kabarnya.
type Message struct {
	ID, Kind, Title, Body, Sealed string
	Life                          time.Duration
}

// Client memegang satu akun layanan. Kuncinya tidak pernah keluar dari sini, juga lewat pesan kesalahan.
type Client struct {
	project, mail string
	key           *rsa.PrivateKey
	issuer, base  string
	http          *http.Client

	mu     sync.Mutex
	pass   string
	until  time.Time // izin sementaranya berlaku sampai
	paused time.Time // Google lagi bermasalah, jangan dicoba sampai
	why    error
}

// New membaca berkas akun layanan dari Google yang sudah dijadikan base64. Kosong berarti tidak dipasang.
// Alamat yang tertulis di dalam berkasnya sengaja tidak dipakai, supaya berkas palsu tidak bisa membawa kunci kita ke tempat lain.
func New(account string) (*Client, error) {
	if account == "" {
		return nil, nil
	}
	raw, err := base64.StdEncoding.DecodeString(account)
	if err != nil {
		return nil, errors.New("PUSH_ACCOUNT bukan base64")
	}
	var x struct {
		Type    string `json:"type"`
		Project string `json:"project_id"`
		Mail    string `json:"client_email"`
		Key     string `json:"private_key"`
	}
	if json.Unmarshal(raw, &x) != nil || x.Type != "service_account" || !projectForm.MatchString(x.Project) || !mailForm.MatchString(x.Mail) {
		return nil, errors.New("PUSH_ACCOUNT bukan berkas akun layanan dari Google")
	}
	block, _ := pem.Decode([]byte(x.Key))
	if block == nil {
		return nil, errors.New("PUSH_ACCOUNT tidak memuat kunci yang bisa dibaca")
	}
	parsed, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	key, ok := parsed.(*rsa.PrivateKey)
	if err != nil || !ok || key.N.BitLen() < 2048 {
		return nil, errors.New("PUSH_ACCOUNT tidak memuat kunci yang bisa dibaca")
	}
	return &Client{project: x.Project, mail: x.Mail, key: key, issuer: issuer, base: server, http: &http.Client{
		// Pengalihan tidak pernah diikuti, karena izinnya ikut terbawa.
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}, nil
}

// Local mengarahkan semuanya ke Google tiruan di komputer sendiri. Cuma buat uji.
func (c *Client) Local(at string) error {
	u, err := url.Parse(at)
	if err != nil || u.Scheme != "http" || u.Hostname() != "127.0.0.1" {
		return errors.New("Google tiruan cuma boleh di komputer sendiri")
	}
	c.issuer, c.base = at+"/token", at
	return nil
}

// Project nomor proyeknya, bukan rahasia.
func (c *Client) Project() string { return c.project }

func (c *Client) sign(now time.Time) (string, error) {
	enc := func(v any) string {
		b, _ := json.Marshal(v)
		return base64.RawURLEncoding.EncodeToString(b)
	}
	body := enc(map[string]string{"alg": "RS256", "typ": "JWT"}) + "." + enc(map[string]any{"iss": c.mail, "scope": scope, "aud": issuer, "iat": now.Unix(), "exp": now.Add(time.Hour).Unix()})
	sum := sha256.Sum256([]byte(body))
	mark, err := rsa.SignPKCS1v15(rand.Reader, c.key, crypto.SHA256, sum[:])
	if err != nil {
		return "", errors.New("kunci notifikasi tidak bisa dipakai menandatangani")
	}
	return body + "." + base64.RawURLEncoding.EncodeToString(mark), nil
}

// post tidak pernah membawa alamat, isi, atau jawaban mentah ke pesan kesalahannya.
func (c *Client) post(ctx context.Context, at, kind, pass string, body io.Reader) (int, []byte, error) {
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, at, body)
	if err != nil {
		return 0, nil, errors.New("permintaan ke Google tidak sah")
	}
	r.Header.Set("Content-Type", kind)
	if pass != "" {
		r.Header.Set("Authorization", "Bearer "+pass)
	}
	res, err := c.http.Do(r)
	if err != nil {
		if ctx.Err() != nil {
			return 0, nil, errors.New("Google kelamaan menjawab")
		}
		return 0, nil, errors.New("Google tidak bisa dihubungi")
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	if err != nil {
		return 0, nil, errors.New("jawaban Google terputus")
	}
	return res.StatusCode, raw, nil
}

// permit memakai izin yang masih berlaku, atau meminta yang baru. Dipanggil sambil memegang mu, jadi yang bersamaan cukup sekali meminta.
func (c *Client) permit(ctx context.Context) (string, error) {
	now := time.Now()
	if c.pass != "" && now.Before(c.until) {
		return c.pass, nil
	}
	c.pass = ""
	signed, err := c.sign(now)
	if err != nil {
		return "", err
	}
	form := url.Values{"grant_type": {"urn:ietf:params:oauth:grant-type:jwt-bearer"}, "assertion": {signed}}
	status, raw, err := c.post(ctx, c.issuer, "application/x-www-form-urlencoded", "", strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	var x struct {
		Pass string `json:"access_token"`
		Life int    `json:"expires_in"`
	}
	if status != http.StatusOK {
		return "", fmt.Errorf("Google menolak kunci notifikasinya (%d)", status)
	}
	if json.Unmarshal(raw, &x) != nil || x.Pass == "" || x.Life < 1 {
		return "", errors.New("Google tidak memberi izin mengirim")
	}
	// Diganti lima menit lebih awal, supaya tidak habis di tengah kiriman.
	c.pass, c.until = x.Pass, now.Add(max(time.Duration(x.Life)*time.Second-5*time.Minute, time.Second))
	return c.pass, nil
}

// answer adalah bentuk penolakan FCM. Yang dibaca cuma kodenya.
type answer struct {
	Error struct {
		Status  string `json:"status"`
		Details []struct {
			Code string `json:"errorCode"`
		} `json:"details"`
	} `json:"error"`
}

var codeForm = regexp.MustCompile(`^[A-Z_]{3,40}$`)

func reason(raw []byte) string {
	var a answer
	if json.Unmarshal(raw, &a) != nil {
		return ""
	}
	for _, d := range a.Error.Details {
		if codeForm.MatchString(d.Code) {
			return d.Code
		}
	}
	if codeForm.MatchString(a.Error.Status) {
		return a.Error.Status
	}
	return ""
}

// push mengirim satu pesan dan mengembalikan kode jawabannya. try berarti cuma diperiksa Google, tidak diantar.
func (c *Client) push(ctx context.Context, token string, m Message, try bool) (int, string, error) {
	c.mu.Lock()
	pass, err := c.permit(ctx)
	c.mu.Unlock()
	if err != nil {
		return 0, "", err
	}
	life := min(max(m.Life, time.Minute), 6*time.Hour)
	data := map[string]string{"id": m.ID, "kind": m.Kind}
	android := map[string]any{"priority": "HIGH", "ttl": fmt.Sprintf("%ds", int(life.Seconds())), "restricted_package_name": app}
	message := map[string]any{"token": token, "data": data, "android": android}
	if m.Sealed != "" {
		// Tanpa "notification", jadi Android menyerahkannya ke aplikasi walau lagi ditutup. title dan message dipakai kalau isinya gagal dibuka.
		data["sealed"], data["title"], data["message"], data["tag"], data["channelId"] = m.Sealed, m.Title, m.Body, m.ID, channel
	} else {
		message["notification"] = map[string]string{"title": m.Title, "body": m.Body}
		android["notification"] = map[string]any{"channel_id": channel, "tag": m.ID, "visibility": "PRIVATE", "default_sound": true}
	}
	body, err := json.Marshal(map[string]any{"validate_only": try, "message": message})
	if err != nil {
		return 0, "", err
	}
	status, raw, err := c.post(ctx, c.base+"/v1/projects/"+c.project+"/messages:send", "application/json; charset=utf-8", pass, bytes.NewReader(body))
	if err != nil {
		return 0, "", err
	}
	if status == http.StatusUnauthorized {
		c.mu.Lock()
		if c.pass == pass {
			c.pass = ""
		}
		c.mu.Unlock()
	}
	return status, reason(raw), nil
}

// Send mengantar satu kabar. Masalah di pihak Google membuat kiriman berikutnya menunggu, tidak ikut menghabiskan waktu satu per satu.
func (c *Client) Send(ctx context.Context, token string, m Message) error {
	c.mu.Lock()
	paused, why := time.Now().Before(c.paused), c.why
	c.mu.Unlock()
	if paused {
		return why
	}
	ctx, cancel := context.WithTimeout(ctx, wait)
	defer cancel()
	status, code, err := c.push(ctx, token, m, false)
	switch {
	case err == nil && status == http.StatusOK:
		return nil
	case err == nil && (code == "UNREGISTERED" || code == "SENDER_ID_MISMATCH"):
		return ErrGone
	case err == nil && status == http.StatusBadRequest:
		// Bisa tokennya, bisa juga pesan kita sendiri. Jadi pendaftarannya tidak dibuang.
		return fmt.Errorf("Google menolak isi kirimannya (%s)", code)
	case err == nil:
		err = refused(status, code)
	}
	c.mu.Lock()
	c.paused, c.why = time.Now().Add(rest), err
	c.mu.Unlock()
	return err
}

func refused(status int, code string) error {
	why := ""
	switch status {
	case http.StatusForbidden:
		why = ". Akun layanannya belum boleh mengirim, atau Firebase Cloud Messaging API belum dinyalakan"
	case http.StatusNotFound:
		why = ". Proyeknya tidak ketemu"
	}
	return fmt.Errorf("Google menolak notifikasinya (%d %s)%s", status, code, why)
}

// Probe memeriksa izinnya tanpa mengirim ke siapa pun. Tokennya sengaja ngawur, jadi yang boleh mengirim dijawab "tokennya salah".
func (c *Client) Probe(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, 2*wait)
	defer cancel()
	status, code, err := c.push(ctx, "bukan-token", Message{ID: "coba", Kind: "coba", Title: "Coba", Body: "Coba"}, true)
	if err != nil {
		return err
	}
	if status != http.StatusBadRequest || code != "INVALID_ARGUMENT" {
		return refused(status, code)
	}
	return nil
}
