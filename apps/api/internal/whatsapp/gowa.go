// Package whatsapp berbicara dengan GOWA, penghubung WA tidak resmi yang jalan di server sendiri.
// Yang dibaca cuma nomor pengirim dan isi pesannya. Tidak ada yang disimpan.
package whatsapp

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/rand/v2"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

// Device dan ChatDevice adalah nama tempat nomornya di GOWA. Satu GOWA cuma dipakai BantuUMKM, jadi namanya tetap.
// Nomor kode dan nomor obrolan selalu terpisah.
const (
	Device     = "bantuumkm"
	ChatDevice = "bantuumkm-obrolan"
)

// maxAge menolak kabar lama yang direkam lalu dikirim ulang.
const maxAge = 5 * time.Minute

var (
	ErrBadSignature = errors.New("tanda tangan kabar WA tidak cocok")
	errNoDevice     = errors.New("tempat nomornya belum ada di GOWA")
)

// Config kosong berarti GOWA belum dipasang. Isinya jangan pernah ditulis ke log.
type Config struct{ URL, User, Password, Secret string }

type Client struct {
	cfg  Config
	name string
	http *http.Client
	turn chan struct{}
	// typing menghitung orang yang sedang dijawab.
	typing atomic.Int32
}

// Pause adalah jeda sebelum membalas, supaya balasannya tidak beruntun. Cuma diganti waktu uji.
var Pause = func() time.Duration { return time.Second + rand.N(time.Second) }

// New mengembalikan nil kalau GOWA belum dipasang.
func New(cfg Config) *Client {
	if cfg.URL == "" {
		return nil
	}
	return &Client{
		cfg: cfg, name: Device, turn: make(chan struct{}, 1),
		http: &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }},
	}
}

// Chat memakai GOWA yang sama buat nomor obrolan. Antreannya sendiri, jadi obrolan tidak memperlambat kode.
func (c *Client) Chat() *Client {
	if c == nil {
		return nil
	}
	return &Client{cfg: c.cfg, name: ChatDevice, turn: make(chan struct{}, 1), http: c.http}
}

// Turn menunggu giliran, jadi pesannya keluar satu-satu. Panggil done kalau sudah selesai.
func (c *Client) Turn(ctx context.Context) (done func(), err error) {
	select {
	case c.turn <- struct{}{}:
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	done = func() { <-c.turn }
	t := time.NewTimer(Pause())
	defer t.Stop()
	select {
	case <-t.C:
		return done, nil
	case <-ctx.Done():
		done()
		return nil, ctx.Err()
	}
}

/* Kabar dari GOWA */

type Kind int

const (
	Ignored Kind = iota
	Message
	Up
	Down
	Refused
	LoggedOut
	Banned
	Limited
	// Team berarti tim membalas sendiri dari HP nomor itu.
	Team
)

type Event struct {
	Kind Kind
	// Device adalah nomor mana yang dapat kabar, dan ID nomor pesannya.
	Device, ID string
	// Phone adalah pengirim pesannya, orang yang dibalas kalau Kind-nya Team, atau nomor yang tersambung kalau Kind-nya Up. Selalu diawali +.
	Phone, Text string
	Until       *time.Time
}

var jid = regexp.MustCompile(`^([1-9][0-9]{7,14})(?::[0-9]+)?@s\.whatsapp\.net$`)

// phoneOf cuma menerima alamat yang memuat nomor. Alamat @lid tidak membuktikan nomor siapa pun.
func phoneOf(s string) string {
	if m := jid.FindStringSubmatch(s); m != nil {
		return "+" + m[1]
	}
	return ""
}

// Read memeriksa tanda tangan dan waktunya sebelum membaca isinya.
func (c *Client) Read(h http.Header, raw []byte, now time.Time) (e Event, err error) {
	stamp := h.Get("X-Webhook-Timestamp")
	at, err := strconv.ParseInt(stamp, 10, 64)
	if age := now.Sub(time.Unix(at, 0)); err != nil || age > maxAge || age < -maxAge {
		return e, ErrBadSignature
	}
	sent, err := hex.DecodeString(strings.TrimPrefix(h.Get("X-Webhook-Signature-256"), "sha256="))
	mac := hmac.New(sha256.New, []byte(c.cfg.Secret))
	mac.Write([]byte(stamp + "."))
	mac.Write(raw)
	if err != nil || !hmac.Equal(sent, mac.Sum(nil)) {
		return e, ErrBadSignature
	}
	var in struct {
		Event     string `json:"event"`
		Device    string `json:"device_id"`
		DeviceJID string `json:"device_jid"`
		Payload   struct {
			ID        string     `json:"id"`
			Source    string     `json:"source"`
			From      string     `json:"from"`
			Chat      string     `json:"chat_id"`
			Body      string     `json:"body"`
			Mine      bool       `json:"is_from_me"`
			Reconnect bool       `json:"auto_reconnect"`
			Active    bool       `json:"is_active"`
			Expires   *time.Time `json:"expires_at"`
			Ends      *time.Time `json:"ends_at"`
		} `json:"payload"`
	}
	if json.Unmarshal(raw, &in) != nil || (in.Device != Device && in.Device != ChatDevice) {
		return e, nil
	}
	defer func() { e.Device = in.Device }()
	p := in.Payload
	switch in.Event {
	case "message":
		if from := phoneOf(p.From); from != "" && !p.Mine && !strings.HasSuffix(p.Chat, "@g.us") && !strings.HasSuffix(p.Chat, "@broadcast") && !strings.HasSuffix(p.Chat, "@newsletter") {
			return Event{Kind: Message, ID: p.ID, Phone: from, Text: p.Body}, nil
		}
		// Yang dikirim server sendiri bertanda api, jadi bukan balasan tim.
		if to := phoneOf(p.Chat); to != "" && p.Mine && p.Source != "api" {
			return Event{Kind: Team, Phone: to}, nil
		}
	case "device.connected":
		if phone := phoneOf(in.DeviceJID); phone != "" {
			return Event{Kind: Up, Phone: phone}, nil
		}
	case "device.disconnected":
		if p.Reconnect {
			return Event{Kind: Down}, nil
		}
		return Event{Kind: Refused}, nil
	case "device.logged_out":
		return Event{Kind: LoggedOut}, nil
	case "device.temporary_ban":
		return Event{Kind: Banned, Until: p.Expires}, nil
	case "device.reachout_timelock":
		if p.Active {
			return Event{Kind: Limited, Until: p.Ends}, nil
		}
	}
	return e, nil
}

/* Perintah ke GOWA */

// call tidak pernah menyertakan isi pesan atau kuncinya di pesan kesalahan.
func (c *Client) call(ctx context.Context, method, path string, in, out any, head ...string) error {
	var body io.Reader
	if in != nil {
		raw, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body = bytes.NewReader(raw)
	}
	raw, status, err := c.do(ctx, method, path, body, head...)
	if err != nil {
		return err
	}
	if status != http.StatusOK {
		var e struct {
			Code string `json:"code"`
		}
		_ = json.Unmarshal(raw, &e)
		if status == http.StatusNotFound {
			return errNoDevice
		}
		return fmt.Errorf("GOWA menjawab %d %.40q", status, e.Code)
	}
	if out == nil {
		return nil
	}
	return json.Unmarshal(raw, &struct {
		Results any `json:"results"`
	}{out})
}

func (c *Client) do(ctx context.Context, method, path string, body io.Reader, head ...string) ([]byte, int, error) {
	// Menyiapkan QR atau kode sambung harus tersambung dulu ke WhatsApp, jadi bisa lebih dari 8 detik.
	wait := 8 * time.Second
	if strings.Contains(path, "/login") {
		wait = 14 * time.Second
	}
	short, cancel := context.WithTimeout(ctx, wait)
	defer cancel()
	r, err := http.NewRequestWithContext(short, method, c.cfg.URL+path, body)
	if err != nil {
		return nil, 0, errors.New("alamat GOWA tidak bisa dipakai")
	}
	r.SetBasicAuth(c.cfg.User, c.cfg.Password)
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-Device-Id", c.name)
	for i := 0; i+1 < len(head); i += 2 {
		r.Header.Set(head[i], head[i+1])
	}
	res, err := c.http.Do(r)
	if err != nil {
		if ctx.Err() != nil {
			return nil, 0, ctx.Err()
		}
		return nil, 0, errors.New("GOWA tidak bisa dihubungi")
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	return raw, res.StatusCode, err
}

// Send mengirim satu pesan. Dengan key yang sama, GOWA tidak mengirimnya dua kali.
func (c *Client) Send(ctx context.Context, phone, text, key string) error {
	return c.call(ctx, http.MethodPost, "/send/message", map[string]string{"phone": strings.TrimPrefix(phone, "+") + "@s.whatsapp.net", "message": text}, nil, "Idempotency-Key", key)
}

// Typing menampilkan "sedang mengetik" di HP orangnya sampai pesannya dikirim. Gagal pun dibiarkan, karena jawabannya lebih penting.
type Typing struct {
	c     *Client
	phone string
	stop  context.CancelFunc
	idle  chan struct{}
}

// Tandanya hilang sendiri di HP sesudah beberapa detik, jadi diulang.
const again = 8 * time.Second

func (c *Client) Type(ctx context.Context, phone string) *Typing {
	ctx, stop := context.WithCancel(ctx)
	t := &Typing{c, phone, stop, make(chan struct{})}
	c.typing.Add(1)
	go func() {
		defer close(t.idle)
		_ = c.presence(ctx, "available")
		for ctx.Err() == nil {
			_ = c.compose(ctx, phone, "start")
			select {
			case <-ctx.Done():
			case <-time.After(again):
			}
		}
	}()
	return t
}

// Hold berhenti mengulang tandanya. Dipanggil tepat sebelum pesannya dikirim, supaya tandanya tidak muncul lagi sesudahnya.
func (t *Typing) Hold() { t.stop(); <-t.idle }

// End mengembalikan nomornya ke tidak aktif. Selama nomornya aktif, HP tim tidak dapat pemberitahuan pesan.
func (t *Typing) End() {
	t.Hold()
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	_ = t.c.compose(ctx, t.phone, "stop")
	if t.c.typing.Add(-1) == 0 {
		_ = t.c.presence(ctx, "unavailable")
	}
}

func (c *Client) presence(ctx context.Context, kind string) error {
	return c.call(ctx, http.MethodPost, "/send/presence", map[string]string{"type": kind}, nil)
}

func (c *Client) compose(ctx context.Context, phone, action string) error {
	return c.call(ctx, http.MethodPost, "/send/chat-presence", map[string]string{"phone": strings.TrimPrefix(phone, "+") + "@s.whatsapp.net", "action": action}, nil)
}

// State adalah keadaan nomornya. Phone kosong berarti belum ada nomor yang tersambung.
type State struct {
	Phone string
	Up    bool
}

func (c *Client) State(ctx context.Context) (s State, err error) {
	var out struct {
		Connected bool   `json:"is_connected"`
		LoggedIn  bool   `json:"is_logged_in"`
		JID       string `json:"jid"`
	}
	if err = c.call(ctx, http.MethodGet, "/devices/"+c.name+"/status", nil, &out); errors.Is(err, errNoDevice) {
		return s, nil
	}
	if err != nil {
		return s, err
	}
	// Nomor yang masih terpasang tapi sambungannya putus tetap punya jid.
	s.Phone = phoneOf(out.JID)
	s.Up = s.Phone != "" && out.Connected && out.LoggedIn
	return s, nil
}

func (c *Client) ready(ctx context.Context) error {
	err := c.call(ctx, http.MethodGet, "/devices/"+c.name+"/status", nil, nil)
	if errors.Is(err, errNoDevice) {
		return c.call(ctx, http.MethodPost, "/devices", map[string]string{"device_id": c.name}, nil)
	}
	return err
}

// QR mengembalikan gambar buat dipindai dari HP yang nomornya mau disambungkan.
func (c *Client) QR(ctx context.Context) (image string, life int, err error) {
	if err = c.ready(ctx); err != nil {
		return "", 0, err
	}
	var out struct {
		Link string `json:"qr_link"`
		Life int    `json:"qr_duration"`
	}
	if err = c.call(ctx, http.MethodGet, "/devices/"+c.name+"/login", nil, &out); err != nil {
		return "", 0, err
	}
	// Alamatnya selalu GOWA sendiri. Yang dipakai dari jawabannya cuma nama berkasnya.
	u, err := url.Parse(out.Link)
	if err != nil || !strings.HasPrefix(u.Path, "/statics/") || strings.Contains(u.Path, "..") {
		return "", 0, errors.New("GOWA tidak memberi gambar QR")
	}
	raw, status, err := c.do(ctx, http.MethodGet, (&url.URL{Path: u.Path, RawQuery: u.RawQuery}).String(), nil)
	if err != nil {
		return "", 0, err
	}
	if status != http.StatusOK || !bytes.HasPrefix(raw, []byte("\x89PNG\r\n\x1a\n")) {
		return "", 0, errors.New("gambar QR dari GOWA tidak bisa dibaca")
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(raw), min(max(out.Life, 10), 120), nil
}

// PairCode dipakai kalau adminnya dibuka di HP yang sama, jadi QR-nya tidak bisa dipindai.
func (c *Client) PairCode(ctx context.Context, phone string) (string, error) {
	if err := c.ready(ctx); err != nil {
		return "", err
	}
	var out struct {
		Code string `json:"pair_code"`
	}
	err := c.call(ctx, http.MethodPost, "/devices/"+c.name+"/login/code", map[string]string{"phone": strings.TrimPrefix(phone, "+")}, &out)
	if err == nil && (out.Code == "" || len(out.Code) > 20) {
		err = errors.New("GOWA tidak memberi kode sambung")
	}
	return out.Code, err
}

func (c *Client) Logout(ctx context.Context) error {
	err := c.call(ctx, http.MethodPost, "/devices/"+c.name+"/logout", nil, nil)
	if errors.Is(err, errNoDevice) {
		return nil
	}
	return err
}
