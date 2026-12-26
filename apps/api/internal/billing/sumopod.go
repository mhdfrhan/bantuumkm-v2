package billing

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/problem"
)

// SumoPod menerima bayaran langganan lewat QRIS. Biayanya dipotong dari uang yang masuk ke BantuUMKM, jadi Charge fee to customer di Fee Settings harus mati.
// Bentuk pesannya dari halaman Quick Start akun SumoPod, dicocokkan dengan mode ujinya 25 Des 2026.
type SumoPod struct {
	// Key membuat halaman bayar, Secrets memeriksa kabarnya. Dua-duanya jangan pernah ditulis ke log.
	Key     string
	Secrets []string
	URL     string
	// Back adalah halaman dashboard yang dibuka sesudah membayar. Tidak pernah dipakai sebagai tanda lunas.
	Back string
	// Test berarti mode uji. Kode QRIS-nya bohongan, jadi bentuknya tidak diperiksa.
	Test bool
	HTTP *http.Client
}

const (
	qrisLeast money.Rupiah = 1_000
	qrisMost  money.Rupiah = 10_000_000
)

func newSumoPod(key string, secrets []string, base, back string) SumoPod {
	return SumoPod{Key: key, Secrets: secrets, URL: base, Back: back, HTTP: straight()}
}

// straight tidak pernah mengikuti pengalihan, supaya kuncinya tidak terkirim ke alamat lain.
func straight() *http.Client {
	return &http.Client{Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

func (SumoPod) Name() string  { return "sumopod" }
func (g SumoPod) Trial() bool { return g.Test }
func (SumoPod) Watched() bool { return false }

// Cost adalah tarif QRIS: 0,7% dibulatkan ke atas, ditambah Rp300. Yang dicatat waktu lunas tetap angka dari SumoPod.
func (SumoPod) Cost(total money.Rupiah) (money.Rupiah, error) {
	return qrisCost(total, 300)
}

// qrisCost adalah 0,7% ditambah biaya tetap. Menolak total yang tidak bisa dibayar pakai QRIS. Dibatasi dulu supaya perkaliannya tidak pernah lewat batas angka.
func qrisCost(total, flat money.Rupiah) (money.Rupiah, error) {
	if total < qrisLeast {
		return 0, problem.Rule("NOT_ALLOWED", "Totalnya di bawah Rp1.000, jadi belum bisa dibayar pakai QRIS. Chat kami lewat menu Bantuan, ya.")
	}
	if total > qrisMost {
		return 0, tooBig
	}
	return (total*7+999)/1000 + flat, nil
}

var tooBig = problem.Rule("NOT_ALLOWED", "QRIS cuma bisa sampai Rp10 juta sekali bayar. Chat kami lewat menu Bantuan, nanti dibantu bayar pakai transfer.")

func (g SumoPod) Open(ctx context.Context, b Bill) (p Page, err error) {
	want, err := g.Cost(b.Total)
	if err != nil {
		return p, err
	}
	in := map[string]any{"order_id": b.Ref, "amount": int64(b.Total), "currency": "IDR", "payment_method_type_code": "QRIS",
		// Halamannya dibuat habis sebelum tagihannya, supaya tidak ada uang yang masuk ke tagihan yang sudah tutup.
		"expires_in_hours": min(max(int(math.Floor(time.Until(b.Until).Hours())), 1), 24)}
	if g.Back != "" {
		in["success_return_url"], in["cancel_return_url"] = g.Back, g.Back
	}
	raw, err := json.Marshal(in)
	if err != nil {
		return p, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, g.URL+"/api/v1/payments", bytes.NewReader(raw))
	if err != nil {
		return p, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Api-Key", g.Key)
	res, err := g.HTTP.Do(req)
	if err != nil {
		return p, err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	if err != nil {
		return p, err
	}
	if res.StatusCode != http.StatusCreated && res.StatusCode != http.StatusOK {
		var no struct {
			Code string `json:"code"`
		}
		_ = json.Unmarshal(body, &no)
		return p, fmt.Errorf("sumopod menjawab %d %q", res.StatusCode, method(no.Code))
	}
	var out struct {
		Order   string    `json:"order_id"`
		Amount  whole     `json:"amount"`
		Fee     whole     `json:"fee"`
		Net     whole     `json:"net_amount"`
		Money   string    `json:"currency"`
		URL     string    `json:"payment_link_url"`
		Expires time.Time `json:"expires_at"`
		Code    string    `json:"payment_code"`
		Kind    string    `json:"payment_code_type"`
	}
	if err = json.Unmarshal(body, &out); err != nil {
		return p, errors.New("jawaban sumopod tidak terbaca")
	}
	at, err := url.Parse(out.URL)
	if err != nil || at.Scheme != "https" || (at.Hostname() != "sumopod.com" && !strings.HasSuffix(at.Hostname(), ".sumopod.com")) {
		return p, errors.New("alamat halaman bayarnya bukan milik sumopod")
	}
	// Kalau biayanya ternyata ditambahkan ke pelanggan, halamannya tidak pernah diberikan. Pelanggan cuma boleh ditagih harga yang tadi dilihatnya.
	if out.Order == b.Ref && out.Amount.Rupiah > b.Total {
		return p, errors.New("sumopod menagih biayanya ke pelanggan, matikan Charge fee to customer di Fee Settings")
	}
	if out.Order != b.Ref || out.Money != "IDR" || out.Amount.Rupiah != b.Total || out.Fee.Rupiah < 0 || out.Net.Rupiah != b.Total-out.Fee.Rupiah {
		return p, errors.New("hitungan sumopod tidak cocok dengan tagihannya")
	}
	if out.Fee.Rupiah != want {
		slog.WarnContext(ctx, "tarif sumopod berubah", "order", b.Ref, "fee", out.Fee.Rupiah, "expected", want)
	}
	p = Page{URL: out.URL, Until: out.Expires}
	if out.Kind == "QR_TEXT" && (g.Test || qrisFor(out.Code, out.Amount.Rupiah)) && len(out.Code) <= 1000 {
		p.Code = out.Code
	} else {
		slog.WarnContext(ctx, "kode qris sumopod tidak dipakai, orangnya dibawa ke halaman mereka", "order", b.Ref, "kind", method(out.Kind))
	}
	return p, nil
}

// qrisFor memastikan kodenya benar QRIS dan nominalnya persis yang ditagih, sebelum digambar di halaman kita.
// Bentuknya nomor dua angka, panjang dua angka, lalu isinya. Nomor 54 nominal, 63 angka pemeriksa di paling akhir.
func qrisFor(code string, amount money.Rupiah) bool {
	if !strings.HasPrefix(code, "000201") || len(code) < 12 || code[len(code)-8:len(code)-4] != "6304" {
		return false
	}
	crc := uint16(0xffff)
	for _, c := range []byte(code[:len(code)-4]) {
		crc ^= uint16(c) << 8
		for range 8 {
			if crc&0x8000 != 0 {
				crc = crc<<1 ^ 0x1021
			} else {
				crc <<= 1
			}
		}
	}
	if !strings.EqualFold(fmt.Sprintf("%04X", crc), code[len(code)-4:]) {
		return false
	}
	for rest := code; len(rest) >= 4; {
		n, err := strconv.Atoi(rest[2:4])
		if err != nil || n < 0 || len(rest) < 4+n {
			return false
		}
		if rest[:2] == "54" {
			whole, cents, _ := strings.Cut(rest[4:4+n], ".")
			got, err := money.ParseRupiah(whole)
			return err == nil && strings.Trim(cents, "0") == "" && got == amount
		}
		rest = rest[4+n:]
	}
	return false
}

// Cancel tidak ada di SumoPod. Kalau halaman yang lama tetap dibayar, uangnya tercatat dan ditahan buat diperiksa tim.
func (SumoPod) Cancel(context.Context, string) error { return nil }

func (SumoPod) Check(context.Context, string) (Event, error) { return Event{}, ErrNoCheck }

// whole menolak angka yang bukan rupiah bulat.
type whole struct{ money.Rupiah }

func (w *whole) UnmarshalJSON(b []byte) (err error) {
	w.Rupiah, err = money.ParseRupiah(string(b))
	return err
}

// SumoPodNotice adalah isi kabar dari SumoPod. net_amount adalah uang yang benar-benar jadi milik BantuUMKM.
type SumoPodNotice struct {
	Type string `json:"event_type"`
	Data struct {
		Payment string `json:"payment_id"`
		Order   string `json:"order_id"`
		Amount  int64  `json:"amount"`
		Fee     int64  `json:"fee"`
		Net     int64  `json:"net_amount"`
		Status  string `json:"status"`
		Method  string `json:"payment_method"`
	} `json:"data"`
}

// SignSumoPod adalah tanda tangan Svix: HMAC-SHA256 dari nomor, waktu, dan isi mentahnya.
func SignSumoPod(secret, id, at string, body []byte) (string, error) {
	key, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(secret, "whsec_"))
	if err != nil || len(key) < 16 {
		return "", errors.New("kunci tanda tangan sumopod tidak sah")
	}
	h := hmac.New(sha256.New, key)
	h.Write([]byte(id + "." + at + "."))
	h.Write(body)
	return "v1," + base64.StdEncoding.EncodeToString(h.Sum(nil)), nil
}

// Verify sengaja tidak menolak kabar yang waktunya sudah lama, karena kabar lama bisa dikirim ulang dari halaman SumoPod.
// Kiriman ulang tetap aman: satu pembayaran cuma bisa dipasang sekali.
func (g SumoPod) Verify(head http.Header, body []byte) (e Event, err error) {
	if head.Get("svix-id") == "" || head.Get("svix-timestamp") == "" {
		return e, ErrBadSignature
	}
	good := false
	for _, key := range g.Secrets {
		want, err := SignSumoPod(key, head.Get("svix-id"), head.Get("svix-timestamp"), body)
		if err != nil {
			return e, ErrBadSignature
		}
		for _, s := range strings.Fields(head.Get("svix-signature")) {
			good = good || hmac.Equal([]byte(s), []byte(want))
		}
	}
	if !good {
		return e, ErrBadSignature
	}
	var n SumoPodNotice
	if err = json.Unmarshal(body, &n); err != nil {
		return e, problem.New(http.StatusBadRequest, "INVALID_INPUT", "Isinya tidak terbaca.")
	}
	kind, ok := strings.CutPrefix(n.Type, "payment.")
	if !ok || kind == "test" || n.Data.Order == "" {
		return e, nil // Tombol Save & Test. Tidak ada tagihannya.
	}
	d := n.Data
	e = Event{Ref: d.Order, Raw: kind, Method: method(d.Method), Rupiah: true}
	// Nominal yang hitungannya tidak masuk akal dibiarkan nol, jadi pasti tidak cocok dengan tagihan mana pun.
	if d.Net > 0 && d.Fee >= 0 && d.Net <= math.MaxInt64-d.Fee && d.Amount == d.Net+d.Fee {
		cut := money.Rupiah(d.Fee)
		e.Amount, e.Cut = money.Rupiah(d.Amount), &cut
	}
	switch {
	case kind == "completed" && d.Status == "completed":
		e.Status = "paid"
	case kind == "failed" || kind == "expired":
		// Yang selesai cuma halamannya. Tagihannya masih bisa dibukakan halaman baru.
		e.Gone = true
	}
	parts, _ := json.Marshal([]any{kind, d.Status, d.Payment, d.Order, d.Amount, d.Fee, d.Net})
	e.Fingerprint = sha256.Sum256(parts)
	return e, nil
}
