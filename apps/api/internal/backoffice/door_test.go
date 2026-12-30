package backoffice

import (
	"net/http"
	"net/http/httptest"
	"net/netip"
	"slices"
	"strings"
	"testing"
)

// Halaman admin terbuka buat umum (keputusan 0033), jadi tiap jalur harus menolak orang yang belum masuk.
// DB-nya kosong: jalur yang sempat menyentuh data tanpa sesi akan panik dan menjawab 500.
func TestStrangerOpensNothing(t *testing.T) {
	const home = "https://admin.uji.test"
	n := 0
	web := Web{Service: &Service{}, Origins: map[string]bool{home: true}, ClientIP: func(*http.Request, []netip.Prefix) netip.Addr {
		n++
		return netip.AddrFrom4([4]byte{10, 9, byte(n >> 8), byte(n)})
	}}
	web.Assist = func(http.ResponseWriter, *http.Request, Helper) { t.Error("bantuan terbuka tanpa masuk") }
	h := web.Handler()
	ask := func(method, path, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.Header.Set("Origin", home)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	id := "11111111-1111-4111-8111-111111111111"
	// Cuma tujuh ini yang boleh dipakai sebelum masuk. Menambah satu berarti menambah pintu buat umum.
	doors := []string{"bukaUndangan", "kodeBaru", "kodeMasuk", "keluar", "masuk", "sesi", "siapkanAkun"}
	refused := 0
	for name := range calls {
		if slices.Contains(doors, name) {
			continue
		}
		// Isian yang kurang boleh ditolak lebih dulu, karena belum menyentuh data.
		for _, body := range []string{"[]", `["x"]`, `["x","x"]`, `["x","x","x"]`, `[{}]`, `["` + id + `"]`, `["` + id + `","x"]`, `["` + id + `",{}]`, `["` + id + `",1,"x"]`} {
			switch w := ask("POST", "/v1/admin/"+name, body); w.Code {
			case 401:
				refused++
			case 400, 404:
			default:
				t.Errorf("%s %s: dijawab %d %s", name, body, w.Code, w.Body)
			}
		}
	}
	if refused < 4*len(calls) {
		t.Errorf("cuma %d dari %d jalur yang sampai ke pemeriksaan sesi, ujinya kurang menyentuh", refused, len(calls))
	}
	for _, path := range []string{"/v1/admin/gambar/" + id, strings.Replace(AssistPath, "{tenant}", id, 1) + "/v1/tenants/" + id + "/sales"} {
		if w := ask("GET", path, ""); w.Code != 401 {
			t.Errorf("%s: dijawab %d", path, w.Code)
		}
	}
}
