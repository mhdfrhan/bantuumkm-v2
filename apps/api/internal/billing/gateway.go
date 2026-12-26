package billing

import (
	"context"
	"crypto/sha256"
	"crypto/sha512"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/settings"
)

func isAbility(key string) bool { return catalog.IsAbility(key) }

// Bill adalah yang dikirim ke penyedia bayar. Tidak ada nama, nomor WA, atau nama usaha di dalamnya.
type Bill struct {
	Ref, Number string
	Total       money.Rupiah
	Until       time.Time
}

// Event adalah kabar yang tanda tangannya sudah cocok.
type Event struct {
	Ref string
	// Status dari sisi kita. Kosong berarti kabarnya tidak mengubah apa-apa.
	Status string
	Raw    string
	Method string
	// Amount adalah yang dibayar pelanggan. Sesudah net, biaya yang dulu ditambahkan ke pelanggan sudah dibuang.
	Amount money.Rupiah
	// Cut adalah potongan penyedianya. Kosong berarti kabarnya tidak menyebutnya.
	Cut *money.Rupiah
	// Exact berarti Cut dari penyedianya sendiri, bukan dari tarif.
	Exact  bool
	Rupiah bool
	// Gone berarti halaman bayarnya sudah tidak bisa dipakai.
	Gone bool
	// Fingerprint sama untuk kabar yang sama, jadi kiriman ulang tidak dipasang dua kali.
	Fingerprint [32]byte
	// Team dan Note cuma terisi kalau yang mencatat uangnya orang tim.
	Team, Note string
}

// Page adalah halaman bayar dari penyedianya. URL kosong berarti penyedianya tidak punya halaman.
type Page struct {
	URL string
	// Code adalah isi QRIS-nya, digambar di halaman BantuUMKM sendiri. Kosong berarti cuma bisa dibayar di URL.
	Code  string
	Until time.Time
}

// Gateway adalah satu penyedia bayar. SumoPod dan Midtrans dipilih pemilik 25 Des 2026.
type Gateway interface {
	Name() string
	// Cost adalah potongan penyedianya menurut tarif, ditanggung BantuUMKM. Pelanggan tetap membayar persis total. Kesalahannya berarti total segitu tidak bisa dibayar di sini.
	Cost(total money.Rupiah) (money.Rupiah, error)
	Open(context.Context, Bill) (Page, error)
	// Trial berarti mode uji, tidak ada uang sungguhan.
	Trial() bool
	// Watched berarti Check-nya bisa dipakai, jadi pembayaran yang kabarnya hilang tetap ketemu.
	Watched() bool
	Cancel(ctx context.Context, ref string) error
	// Check menanyakan keadaan terakhirnya, buat kabar yang tidak pernah sampai. Status kosong berarti belum ada pembayaran.
	Check(ctx context.Context, ref string) (Event, error)
	// Verify memeriksa tanda tangan sebelum membaca isinya. Ref kosong berarti kabarnya sah tapi bukan soal tagihan.
	Verify(head http.Header, body []byte) (Event, error)
}

// ErrNoCheck berarti penyedianya tidak punya cara menanyakan satu pembayaran.
var ErrNoCheck = errors.New("penyedia bayar tidak bisa ditanya")

// ErrBadSignature berarti kabarnya bukan dari penyedia bayar.
var ErrBadSignature = errors.New("tanda tangan kabar bayar tidak cocok")

// Gateways adalah semua penyedia yang kuncinya terpasang di server ini. Kosong berarti pembayaran belum dibuka.
// Yang tidak memakai uang sungguhan cuma boleh dipasang di komputer sendiri, diperiksa di platform/config.
type Gateways []Gateway

func NewGateways(c config.Config) (out Gateways) {
	for _, p := range c.Payments {
		switch p.Name {
		case "fake":
			out = append(out, Fake{Key: p.Keys[0]})
		case "sumopod":
			g := newSumoPod(p.Token, p.Keys, p.URL, c.PaymentBack)
			g.Test = p.Test
			out = append(out, g)
		case "midtrans":
			out = append(out, newMidtrans(p.Token, p.Keys, p.URL, p.Test))
		}
	}
	return out
}

// For mencari penyedia dari namanya. Dipakai buat nomor yang sudah pernah dibuka, apa pun pilihan admin sekarang.
func (g Gateways) For(name string) Gateway {
	for _, x := range g {
		if x.Name() == name {
			return x
		}
	}
	return nil
}

// Now adalah penyedia buat halaman bayar baru, sesuai pilihan di admin. Kalau yang dipilih belum terpasang, dipakai yang pertama supaya orang tetap bisa bayar.
func (g Gateways) Now() Gateway {
	if x := g.For(settings.Now().Text("bayar_lewat")); x != nil {
		return x
	}
	if len(g) > 0 {
		return g[0]
	}
	return nil
}

// Fake adalah penyedia tiruan. Tidak ada uang sungguhan, tapi bentuk kabar dan tanda tangannya sama dengan Midtrans.
type Fake struct{ Key string }

func (Fake) Name() string                             { return "fake" }
func (Fake) Trial() bool                              { return true }
func (Fake) Watched() bool                            { return false }
func (Fake) Cost(money.Rupiah) (money.Rupiah, error)  { return 0, nil }
func (Fake) Open(context.Context, Bill) (Page, error) { return Page{}, nil }
func (Fake) Cancel(context.Context, string) error     { return nil }

// Check di penyedia tiruan tidak tahu apa-apa, karena uangnya memang tidak ada.
func (Fake) Check(context.Context, string) (Event, error) { return Event{}, nil }
func (f Fake) Verify(_ http.Header, body []byte) (Event, error) {
	return readNotice(body, []string{f.Key})
}

// Notice adalah kabar dalam bentuk Midtrans. Isian lain diabaikan, karena penyedianya bisa menambah isian kapan saja.
type Notice struct {
	OrderID       string `json:"order_id"`
	StatusCode    string `json:"status_code"`
	GrossAmount   string `json:"gross_amount"`
	Signature     string `json:"signature_key"`
	Status        string `json:"transaction_status"`
	Fraud         string `json:"fraud_status,omitempty"`
	Method        string `json:"payment_type"`
	Currency      string `json:"currency,omitempty"`
	TransactionID string `json:"transaction_id,omitempty"`
	RefundAmount  string `json:"refund_amount,omitempty"`
	RefundKey     string `json:"refund_key,omitempty"`
}

// Sign adalah rumus tanda tangan Midtrans: SHA512(order_id + status_code + gross_amount + kunci).
// Sejak 28 Oktober 2026 kuncinya Signature Secret Key, bukan Server Key.
// https://docs.midtrans.com/docs/https-notification-webhooks
func Sign(n Notice, key string) string {
	h := sha512.Sum512([]byte(n.OrderID + n.StatusCode + n.GrossAmount + key))
	return hex.EncodeToString(h[:])
}

func readNotice(body []byte, keys []string) (e Event, err error) {
	var n Notice
	if err = json.Unmarshal(body, &n); err != nil {
		return e, ErrBadSignature
	}
	good := false
	for _, key := range keys {
		good = good || key != "" && subtle.ConstantTimeCompare([]byte(strings.ToLower(n.Signature)), []byte(Sign(n, key))) == 1
	}
	if !good || n.OrderID == "" || n.StatusCode == "" || n.GrossAmount == "" {
		return e, ErrBadSignature
	}
	return n.event(), nil
}

func (n Notice) event() (e Event) {
	e = Event{Ref: n.OrderID, Raw: n.Status, Method: method(n.Method), Rupiah: n.Currency == "" || n.Currency == "IDR", Status: meaning(n)}
	whole, cents, _ := strings.Cut(n.GrossAmount, ".")
	// Yang bukan rupiah bulat dibiarkan nol, jadi pasti tidak cocok dengan tagihan mana pun.
	if amount, err := money.ParseRupiah(whole); err == nil && strings.Trim(cents, "0") == "" {
		e.Amount = amount
	}
	parts, _ := json.Marshal([]string{n.OrderID, n.Status, n.Fraud, n.StatusCode, n.GrossAmount, n.TransactionID, n.RefundAmount, n.RefundKey})
	e.Fingerprint = sha256.Sum256(parts)
	return e
}

// meaning menerjemahkan status Midtrans. Yang tidak dikenal tidak pernah dianggap lunas.
func meaning(n Notice) string {
	switch n.Status {
	case "settlement", "capture":
		switch {
		case n.StatusCode == "200" && (n.Fraud == "" || n.Fraud == "accept"):
			return "paid"
		case n.Fraud == "deny":
			return "failed"
		}
		return "review"
	case "deny", "failure":
		return "failed"
	case "expire":
		return "expired"
	case "cancel":
		return "cancelled"
	case "refund":
		return "refunded"
	case "partial_refund", "chargeback", "partial_chargeback":
		return "disputed"
	}
	return ""
}

func method(s string) string {
	if len(s) > 40 {
		s = s[:40]
	}
	return strings.Map(func(r rune) rune {
		if r == '_' || (r >= '0' && r <= '9') || (r >= 'a' && r <= 'z') {
			return r
		}
		return -1
	}, strings.ToLower(s))
}
