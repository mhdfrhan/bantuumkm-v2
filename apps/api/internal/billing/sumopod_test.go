package billing

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"bantuumkm/api/internal/money"
)

var sumoSecret = "whsec_" + base64.StdEncoding.EncodeToString([]byte("rahasia-uji-kabar-bayar-24"))

// Angkanya diambil dari jawaban mode uji SumoPod 25 Des 2026.
func TestSumoPodCost(t *testing.T) {
	for total, want := range map[money.Rupiah]money.Rupiah{1_000: 307, 69_000: 783, 159_000: 1_413, 9_930_000: 69_810, 10_000_000: 70_300} {
		if fee, err := (SumoPod{}).Cost(total); err != nil || fee != want {
			t.Error(total, fee, err)
		}
	}
	for _, total := range []money.Rupiah{-1, 0, 999, 10_000_001, 1 << 62} {
		if fee, err := (SumoPod{}).Cost(total); err == nil {
			t.Error("seharusnya ditolak:", total, fee)
		}
	}
}

func TestSumoPodOpen(t *testing.T) {
	var asked map[string]any
	answer := func(amount, fee, net string) string {
		return fmt.Sprintf(`{"payment_id":"x","order_id":"BU-1","amount":%s,"fee":%s,"net_amount":%s,"currency":"IDR","payment_link_url":"https://pay.sumopod.com/pay/x","expires_at":%q}`, amount, fee, net, time.Now().Add(time.Hour).Format(time.RFC3339))
	}
	code, body := 201, ""
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		asked = nil
		_ = json.Unmarshal(raw, &asked)
		if r.Header.Get("X-Api-Key") != "token-rahasia" || r.URL.Path != "/api/v1/payments" {
			t.Error("permintaannya salah:", r.URL.Path)
		}
		w.Header().Set("Location", "/lain")
		w.WriteHeader(code)
		fmt.Fprint(w, body)
	}))
	defer srv.Close()
	g := newSumoPod("token-rahasia", []string{sumoSecret}, srv.URL, "http://localhost:3001/paket")
	open := func(total money.Rupiah) (Page, error) {
		return g.Open(context.Background(), Bill{Ref: "BU-1", Total: total, Until: time.Now().Add(30 * 24 * time.Hour)})
	}
	body = answer("69000", "783", "68217")
	p, err := open(69000)
	if err != nil || p.URL != "https://pay.sumopod.com/pay/x" {
		t.Fatal(p, err)
	}
	if asked["amount"] != 69000.0 || asked["expires_in_hours"] != 24.0 {
		t.Error(asked)
	}
	// Tarif yang berubah jadi beban kita, dan pelanggan tetap membayar harga yang sama.
	body = answer("69000", "900", "68100")
	if _, err = open(69000); err != nil {
		t.Error(err)
	}
	body = answer("69783", "783", "69000")
	if _, err = open(69000); err == nil || !strings.Contains(err.Error(), "Charge fee to customer") {
		t.Error("biaya ditagih ke pelanggan:", err)
	}
	good := answer("69000", "783", "68217")
	for name, b := range map[string]string{
		"hitungannya beda":   answer("69000", "783", "69000"),
		"ditagih kurang":     answer("68000", "783", "67217"),
		"tagihannya lain":    strings.Replace(good, "BU-1", "BU-2", 1),
		"halaman orang lain": strings.Replace(good, "pay.sumopod.com", "pay.sumopod.com.jahat.example", 1),
		"tanpa https":        strings.Replace(good, "https://pay", "http://pay", 1),
		"mata uang lain":     strings.Replace(good, "IDR", "USD", 1),
		"bukan rupiah bulat": answer("69000.5", "783.5", "68217"),
		"biaya minus":        answer("69000", "-1000", "70000"),
		"bukan json":         "<html>",
	} {
		body = b
		if p, err = open(69000); err == nil {
			t.Error(name, p)
		}
	}
	body = `{"code":"ALREADY_EXISTS","message":"token-rahasia"}`
	for _, code = range []int{302, 400, 401, 409, 500} {
		if _, err = open(69000); err == nil || strings.Contains(err.Error(), "token-rahasia") {
			t.Error(code, err)
		}
	}
	asked = nil
	if _, err = open(10_000_001); err == nil || asked != nil {
		t.Error("lewat batas tetap dikirim:", err)
	}
}

func TestQrisCode(t *testing.T) {
	make := func(body string) string {
		body += "6304"
		crc := uint16(0xffff)
		for _, c := range []byte(body) {
			crc ^= uint16(c) << 8
			for range 8 {
				if crc&0x8000 != 0 {
					crc = crc<<1 ^ 0x1021
				} else {
					crc <<= 1
				}
			}
		}
		return body + fmt.Sprintf("%04X", crc)
	}
	good := make("00020101021226140010ID.CO.QRIS5303360540569783" + "5802ID5909BANTUUMKM")
	if !qrisFor(good, 69783) || !qrisFor(make("0002015408"+"69783.00"), 69783) {
		t.Error("QRIS yang benar ditolak")
	}
	for name, code := range map[string]string{"kosong": "", "kode uji": strings.Repeat("9546", 16), "nominal lain": make("000201540569000"), "tanpa nominal": make("0002015303360"), "angka pemeriksa salah": good[:len(good)-4] + "0000", "ada sen": make("0002015408" + "69783.50"), "panjangnya bohong": make("0002015499" + "1")} {
		if qrisFor(code, 69783) {
			t.Error(name)
		}
	}
}

func TestSumoPodVerify(t *testing.T) {
	g := SumoPod{Secrets: []string{sumoSecret}}
	send := func(secret, body string, change func(http.Header)) (Event, error) {
		h := http.Header{}
		sig, _ := SignSumoPod(secret, "msg_1", "1798210354", []byte(body))
		h.Set("svix-id", "msg_1")
		h.Set("svix-timestamp", "1798210354")
		h.Set("svix-signature", "v1,bukan "+sig)
		if change != nil {
			change(h)
		}
		return g.Verify(h, []byte(body))
	}
	notice := func(kind, status string, amount, fee, net int64) string {
		return fmt.Sprintf(`{"event_type":"payment.%s","data":{"payment_id":"p1","order_id":"BU-1","amount":%d,"fee":%d,"net_amount":%d,"status":%q,"payment_method":"QRIS","paid_at":"2026-12-25T10:00:00Z"}}`, kind, amount, fee, net, status)
	}
	good := notice("completed", "completed", 69000, 783, 68217)
	e, err := send(sumoSecret, good, nil)
	if err != nil || e.Status != "paid" || e.Amount != 69000 || e.Cut == nil || *e.Cut != 783 || e.Ref != "BU-1" || !e.Rupiah {
		t.Fatal(e, err)
	}
	again, _ := send(sumoSecret, good, func(h http.Header) {
		sig, _ := SignSumoPod(sumoSecret, "msg_2", "1798219999", []byte(good))
		h.Set("svix-id", "msg_2")
		h.Set("svix-timestamp", "1798219999")
		h.Set("svix-signature", sig)
	})
	if again.Fingerprint != e.Fingerprint {
		t.Error("kiriman ulang dianggap kabar baru")
	}
	for name, change := range map[string]func(http.Header){
		"tanpa tanda tangan": func(h http.Header) { h.Del("svix-signature") }, "tanpa nomor": func(h http.Header) { h.Del("svix-id") }, "tanpa waktu": func(h http.Header) { h.Del("svix-timestamp") },
		"nomor diganti": func(h http.Header) { h.Set("svix-id", "msg_9") }, "waktu diganti": func(h http.Header) { h.Set("svix-timestamp", "1") },
	} {
		if _, err := send(sumoSecret, good, change); !errors.Is(err, ErrBadSignature) {
			t.Error(name, err)
		}
	}
	if _, err = send("whsec_"+base64.StdEncoding.EncodeToString([]byte("rahasia-orang-lain-yang-beda")), good, nil); !errors.Is(err, ErrBadSignature) {
		t.Error("kunci lain:", err)
	}
	if _, err = (SumoPod{Secrets: []string{""}}).Verify(http.Header{"Svix-Id": {"a"}, "Svix-Timestamp": {"1"}, "Svix-Signature": {"v1,"}}, []byte(good)); !errors.Is(err, ErrBadSignature) {
		t.Error("kunci kosong:", err)
	}
	// Hitungan yang ngawur tidak pernah cocok dengan tagihannya.
	for _, x := range [][3]int64{{69000, 783, 69000}, {69000, 0, 68217}, {69000, 69000, 0}, {69000, 70000, -1000}, {69783, 783, 70000}, {68000, -1000, 69000}, {-9223372036854775808, 1, 9223372036854775807}} {
		if e, _ = send(sumoSecret, notice("completed", "completed", x[0], x[1], x[2]), nil); e.Amount == 69000 {
			t.Error("nominalnya dianggap cocok:", x)
		}
	}
	for body, want := range map[string]Event{
		notice("completed", "pending", 69783, 783, 69000): {}, notice("baru_nanti", "completed", 69783, 783, 69000): {},
		notice("failed", "failed", 69783, 783, 69000): {Gone: true}, notice("expired", "expired", 69783, 783, 69000): {Gone: true},
	} {
		if e, err = send(sumoSecret, body, nil); err != nil || e.Status != want.Status || e.Gone != want.Gone || e.Ref == "" {
			t.Error(body, e, err)
		}
	}
	if e, err = send(sumoSecret, `{"event_type":"payment.test","data":{"order_id":"BU-1"}}`, nil); err != nil || e.Ref != "" {
		t.Error("tombol uji:", e, err)
	}
	if _, err = send(sumoSecret, "bukan json", nil); err == nil || errors.Is(err, ErrBadSignature) {
		t.Error(err)
	}
}
