package billing

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"bantuumkm/api/internal/money"
)

// Potongan Midtrans dihitung dari yang dibayar pelanggan. Sesudah dipotong, sisanya tidak boleh kurang dari harganya.
func TestMidtransFeeNeverShort(t *testing.T) {
	for total := money.Rupiah(1_000); total < 9_930_000; total += 997 {
		fee, err := Midtrans{}.Fee(total)
		if err != nil {
			t.Fatal(total, err)
		}
		cut := ((total+fee)*7 + 999) / 1000 // Dibulatkan ke atas, kemungkinan yang paling merugikan.
		if total+fee-cut < total || fee > total*8/1000+2 {
			t.Fatal("biayanya tidak pas:", total, fee, cut)
		}
	}
	for _, bad := range []money.Rupiah{-5, 0, 999, 9_930_001, 10_000_000, 1 << 62} {
		if fee, err := (Midtrans{}).Fee(bad); err == nil {
			t.Error("diterima:", bad, fee)
		}
	}
}

const midQR = "00020101021226620014COM.GO-JEK.WWW011993600914371868602610210G7186860260303UKE51440014ID.CO.QRIS.WWW0215AID8808358740670303UKE5204366053033605405690005802ID5909KaryaKita6012TOJO UNA-UNA61059468262395028A120261225153144h0Y4JS8Y7lID0703A0163045C00"

func TestMidtransOpen(t *testing.T) {
	var asked map[string]any
	code, body := 200, ""
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user, pass, _ := r.BasicAuth()
		if user != "kunci-server" || pass != "" {
			t.Error("kuncinya salah tempat")
		}
		asked = nil
		_ = json.NewDecoder(r.Body).Decode(&asked)
		w.WriteHeader(code)
		fmt.Fprint(w, body)
	}))
	defer srv.Close()
	g := newMidtrans("kunci-server", nil, srv.URL, true)
	answer := func(ref, gross, status, qr, at string) string {
		return fmt.Sprintf(`{"status_code":%q,"order_id":%q,"gross_amount":%q,"currency":"IDR","transaction_status":"pending","qr_string":%q,"expiry_time":"2030-01-02 03:04:05","actions":[{"name":"generate-qr-code","url":%q}]}`, status, ref, gross, qr, at)
	}
	const image = "https://api.sandbox.midtrans.com/v2/qris/x/qr-code"
	// 68517 ditambah biayanya persis 69000, sama dengan kode QRIS sungguhan dari mode uji Midtrans.
	open := func() (Page, error) {
		return g.Open(context.Background(), Bill{Ref: "BU-1", Total: 68_517, Until: time.Now().Add(30 * 24 * time.Hour)})
	}
	body = answer("BU-1", "69000.00", "201", midQR, image)
	p, err := open()
	if err != nil || p.Fee != 483 || p.Code != midQR || p.URL != image || p.Until.UTC().Format(time.RFC3339) != "2030-01-01T20:04:05Z" {
		t.Fatal(p, err)
	}
	if d := asked["transaction_details"].(map[string]any); d["gross_amount"] != 69000.0 || d["order_id"] != "BU-1" || len(asked) != 3 {
		t.Error("yang dikirim:", asked)
	}
	// Kode QR yang nominalnya beda tidak pernah digambar di halaman kita.
	body = answer("BU-1", "69000.00", "201", strings.Replace(midQR, "540569000", "540590000", 1), image)
	if p, err = open(); err != nil || p.Code != "" {
		t.Error("kode yang salah dipakai:", p, err)
	}
	for name, x := range map[string]string{"nomor lain": answer("BU-2", "69000.00", "201", midQR, image), "nominal lain": answer("BU-1", "68517.00", "201", midQR, image),
		"ditolak": answer("BU-1", "69000.00", "406", midQR, image), "alamat orang": answer("BU-1", "69000.00", "201", midQR, "https://midtrans.com.jahat.example/x"), "rusak": "<html>"} {
		body = x
		if _, err := open(); err == nil || strings.Contains(err.Error(), "kunci-server") {
			t.Error(name, err)
		}
	}
	code, body = 503, answer("BU-1", "69000.00", "201", midQR, image)
	if _, err := open(); err == nil {
		t.Error("penyedia mati dianggap jadi")
	}
}

func TestMidtransNews(t *testing.T) {
	keys := []string{"signature-secret-key-baru", "signature-secret-key-lama"}
	g := Midtrans{Key: "server-key", Secrets: keys}
	n := Notice{OrderID: "BU-1", StatusCode: "200", GrossAmount: "69487.00", Status: "settlement", Method: "qris", Currency: "IDR", Fraud: "accept"}
	verify := func(n Notice, key string) (Event, error) {
		n.Signature = Sign(n, key)
		raw, _ := json.Marshal(n)
		return g.Verify(nil, raw)
	}
	for _, k := range keys {
		if e, err := verify(n, k); err != nil || e.Status != "paid" || !e.Gross || e.net(487).Amount != 69000 {
			t.Error(e, err)
		}
	}
	// Server Key bukan kunci tanda tangan lagi, jadi tidak diterima kalau tidak dipasang sebagai kuncinya.
	for _, k := range []string{"server-key", "", "tebakan"} {
		if _, err := verify(n, k); !errors.Is(err, ErrBadSignature) {
			t.Error("diterima:", k, err)
		}
	}
	for _, x := range []string{"deny", "expire", "cancel", "failure"} {
		n.Status, n.StatusCode = x, "202"
		if e, err := verify(n, keys[0]); err != nil || e.Status != "" || !e.Gone {
			t.Error(x, "harusnya cuma menutup kodenya:", e, err)
		}
	}
	for _, x := range []Notice{{Status: "settlement", StatusCode: "201"}, {Status: "settlement", StatusCode: "200", Fraud: "deny"}, {Status: "capture", StatusCode: "200", Fraud: "challenge"}, {Status: "pending", StatusCode: "201"}, {Status: "lunas", StatusCode: "200"}} {
		x.OrderID, x.GrossAmount = "BU-1", "69487.00"
		if e, _ := verify(x, keys[0]); e.Status == "paid" {
			t.Error("dianggap lunas:", x)
		}
	}
}
