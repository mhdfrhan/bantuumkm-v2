package billing

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"math"
	"net/http"
	"net/url"
	"strings"
	"time"

	"bantuumkm/api/internal/money"
)

// Midtrans menerima bayaran langganan lewat QRIS di Core API. Tidak seperti SumoPod, Midtrans memotong biayanya dari uang yang masuk,
// jadi biayanya kita tambahkan sendiri ke nominal yang ditagih. Yang sampai ke BantuUMKM tetap harga penuh.
// https://docs.midtrans.com/reference/qris, dicocokkan dengan mode ujinya 25 Des 2026.
type Midtrans struct {
	// Key membuat tagihan, Secrets memeriksa kabarnya. Dua-duanya jangan pernah ditulis ke log.
	Key     string
	Secrets []string
	URL     string
	Test    bool
	HTTP    *http.Client
}

func newMidtrans(key string, secrets []string, base string, test bool) Midtrans {
	return Midtrans{Key: key, Secrets: secrets, URL: base, Test: test, HTTP: straight()}
}

func (Midtrans) Name() string  { return "midtrans" }
func (g Midtrans) Trial() bool { return g.Test }
func (Midtrans) Watched() bool { return true }

// Fee: potongan QRIS Midtrans 0,7% dari yang dibayar pelanggan, bukan dari harganya. Jadi dibagi 993, lalu dibulatkan ke atas.
// https://midtrans.com/id/biaya
func (Midtrans) Fee(total money.Rupiah) (money.Rupiah, error) {
	return qrisFee(total, func(t money.Rupiah) money.Rupiah { return (t*7 + 992) / 993 })
}

// call mengirim satu permintaan. Kesalahannya tidak pernah memuat kunci atau isi jawabannya.
func (g Midtrans) call(ctx context.Context, verb, path string, in, out any) error {
	var body io.Reader
	if in != nil {
		raw, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, verb, g.URL+path, body)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Content-Type", "application/json")
	req.SetBasicAuth(g.Key, "")
	res, err := g.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	if err != nil {
		return err
	}
	if res.StatusCode >= 500 || json.Unmarshal(raw, out) != nil {
		return fmt.Errorf("midtrans menjawab %d", res.StatusCode)
	}
	return nil
}

func (g Midtrans) Open(ctx context.Context, b Bill) (p Page, err error) {
	fee, err := g.Fee(b.Total)
	if err != nil {
		return p, err
	}
	gross := b.Total + fee
	// Halamannya dibuat habis sebelum tagihannya, paling lama sehari.
	minutes := min(max(int(math.Floor(time.Until(b.Until).Minutes())), 15), 24*60)
	in := map[string]any{"payment_type": "qris", "transaction_details": map[string]any{"order_id": b.Ref, "gross_amount": int64(gross)},
		"custom_expiry": map[string]any{"expiry_duration": minutes, "unit": "minute"}}
	var out struct {
		Notice
		QR      string `json:"qr_string"`
		Expires string `json:"expiry_time"`
		Actions []struct {
			Name string `json:"name"`
			URL  string `json:"url"`
		} `json:"actions"`
	}
	if err = g.call(ctx, http.MethodPost, "/v2/charge", in, &out); err != nil {
		return p, err
	}
	if out.StatusCode != "201" {
		return p, fmt.Errorf("midtrans menolak tagihan, status %q", method(out.StatusCode))
	}
	if e := out.event(); e.Ref != b.Ref || e.Amount != gross || !e.Rupiah || out.Status != "pending" {
		return p, errors.New("jawaban midtrans tidak cocok dengan tagihannya")
	}
	p.Fee = fee
	// Jam dari Midtrans selalu WIB.
	if p.Until, err = time.ParseInLocation(time.DateTime, out.Expires, wib); err != nil {
		p.Until, err = time.Now().Add(time.Duration(minutes)*time.Minute), nil
	}
	// Gambar QR dari Midtrans cuma cadangan. Yang dipakai kodenya, digambar di halaman kita.
	for _, a := range out.Actions {
		if at, e := url.Parse(a.URL); a.Name == "generate-qr-code" && e == nil && at.Scheme == "https" && strings.HasSuffix(at.Hostname(), ".midtrans.com") {
			p.URL = a.URL
		}
	}
	if len(out.QR) <= 1000 && qrisFor(out.QR, gross) {
		p.Code = out.QR
	} else {
		slog.WarnContext(ctx, "kode qris midtrans tidak dipakai, orangnya dibawa ke gambar mereka", "order", b.Ref)
	}
	if p.URL == "" {
		return Page{}, errors.New("midtrans tidak memberi alamat kode qr")
	}
	return p, nil
}

var wib = time.FixedZone("WIB", 7*60*60)

// Cancel menutup yang belum dibayar. Yang sudah dibayar ditolak Midtrans, dan Check yang menemukannya.
func (g Midtrans) Cancel(ctx context.Context, ref string) error {
	var out Notice
	if err := g.call(ctx, http.MethodPost, "/v2/"+url.PathEscape(ref)+"/cancel", nil, &out); err != nil {
		return err
	}
	// 412 berarti sudah selesai: sudah tertutup, atau sudah dibayar dan ditemukan Check.
	if out.StatusCode != "200" && out.StatusCode != "404" && out.StatusCode != "412" {
		return fmt.Errorf("midtrans tidak menutup tagihannya, status %q", method(out.StatusCode))
	}
	return nil
}

// Check bertanya langsung ke Midtrans. Jawabannya lewat sambungan kita sendiri ke alamat mereka, jadi isinya bisa dipercaya tanpa tanda tangan.
func (g Midtrans) Check(ctx context.Context, ref string) (e Event, err error) {
	var out Notice
	if err = g.call(ctx, http.MethodGet, "/v2/"+url.PathEscape(ref)+"/status", nil, &out); err != nil {
		return e, err
	}
	switch out.StatusCode {
	case "404":
		return e, nil // Kodenya belum pernah jadi.
	case "200", "201", "202", "407":
	default:
		return e, fmt.Errorf("midtrans tidak menjawab keadaannya, status %q", method(out.StatusCode))
	}
	if out.OrderID != ref {
		return e, errors.New("midtrans menjawab nomor yang lain")
	}
	return g.mean(out.event()), nil
}

func (g Midtrans) Verify(_ http.Header, body []byte) (Event, error) {
	e, err := readNotice(body, g.Secrets)
	return g.mean(e), err
}

// mean: gagal, habis, dan batal di Midtrans cuma menutup kode QR-nya. Tagihannya sendiri tetap menunggu dan bisa dibukakan kode baru.
func (Midtrans) mean(e Event) Event {
	e.Gross = true
	if e.Status == "failed" || e.Status == "expired" || e.Status == "cancelled" {
		e.Status, e.Gone = "", true
	}
	return e
}
