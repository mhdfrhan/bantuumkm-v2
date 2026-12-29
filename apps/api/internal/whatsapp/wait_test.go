package whatsapp

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/synctest"
	"time"
)

type slowly struct{ wait time.Duration }

func (s slowly) RoundTrip(r *http.Request) (*http.Response, error) {
	select {
	case <-r.Context().Done():
		return nil, r.Context().Err()
	case <-time.After(s.wait):
	}
	w := httptest.NewRecorder()
	w.WriteString(`{"code":"SUCCESS","results":{"pair_code":"ABCD-EFGH"}}`)
	return w.Result(), nil
}

// Penghubungnya bisa lambat waktu menyambungkan nomor. Mengirim pesan tetap tidak boleh ditunggu selama itu.
func TestPairingMayBeSlow(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c := &Client{http: &http.Client{Transport: slowly{11 * time.Second}}}
		if _, status, err := c.do(t.Context(), "GET", "/devices/x/login", nil); err != nil || status != 200 {
			t.Error("QR yang lambat dianggap gagal:", status, err)
		}
		if _, _, err := c.do(t.Context(), "POST", "/send/message", nil); err == nil {
			t.Error("kirim pesan ditunggu terlalu lama")
		}
	})
}
