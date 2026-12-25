//go:build integration

package integration

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
)

// Isi otomatis cuma mengembalikan isian. Izinnya sama dengan form-nya, jatahnya terbatas, dan matinya diberi tahu dengan jelas.
func TestAssist(t *testing.T) {
	s := newShop(t, "restoran", 2).open("0").turnOn("meja")
	at := "/assist"
	tables := m{"form": "tables", "text": "lantai 1 ada 10 meja"}
	want(t, "tanpa kunci", s.do("POST", at, tables), 503, "AI_OFF")

	var up atomic.Bool
	var calls atomic.Int32
	up.Store(true)
	model := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		var in struct{ Messages []struct{ Content string } }
		_ = json.NewDecoder(r.Body).Decode(&in)
		if strings.Contains(in.Messages[1].Content, "0812") {
			t.Error("nomor HP ikut terkirim")
		}
		if !up.Load() {
			w.WriteHeader(http.StatusBadGateway)
			return
		}
		answer := `{"areas":[{"name":"Lantai 1","count":10,"first":null}]}`
		if strings.Contains(in.Messages[1].Content, "indomie") {
			answer = `{"items":[{"name":"Indomie","unit":"","category":"","price":3500,"cost":null,"stock":40,"tiers":[]}]}`
		}
		_ = json.NewEncoder(w).Encode(m{"choices": []any{m{"finish_reason": "stop", "message": m{"content": answer}}}})
	}))
	defer model.Close()
	d, err := db.Open(t.Context(), appURL)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	cashier := s.hire(t, "Rina", s.role(t, "cashier"), s.outlets[0]).client
	// Server baru dengan hitungan kecepatan yang baru juga.
	fresh := func() {
		s.client.on = api.NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box, AIURL: model.URL, AIKey: "rahasia"}, d, industry.NewSet(d.MaxConns(), all.Modules))
		cashier.on = s.client.on
	}
	fresh()
	out := read[contract.AssistResult](t, s.do("POST", at, tables))
	is(t, "area", out.Areas[0].Count, 10)
	before := len(read[contract.Board](t, s.do("GET", "/board", nil)).Areas[0].Tables)
	is(t, "belum disimpan", before, 8)
	items := read[contract.AssistResult](t, s.do("POST", at, m{"form": "products", "text": "indomie 3.500 stok 40, tanya Budi 0812-3456-7890"}))
	is(t, "harga", items.Items[0].Price.String(), "3500")

	for name, body := range map[string]m{"form asing": {"form": "staff", "text": "tambah pemilik baru"}, "kosong": {"form": "tables", "text": " "}, "kepanjangan": {"form": "tables", "text": strings.Repeat("a", 1001)}, "kolom asing": {"form": "tables", "text": "meja 1", "model": "lain"}} {
		if w := s.do("POST", at, body); w.Code != 400 {
			t.Error(name, w.Code, w.Body)
		}
	}
	n := calls.Load()
	want(t, "kasir tidak boleh menambah barang", s.as(cashier, "POST", at, m{"form": "products", "text": "indomie 3.500"}), 403, "FORBIDDEN")
	is(t, "yang ditolak tidak sampai ke AI", calls.Load(), n)

	up.Store(false)
	fresh()
	want(t, "semua model mati", s.do("POST", at, tables), 503, "AI_DOWN")
	is(t, "semua model dicoba", calls.Load(), n+3)
	s.client.rush = true
	for range 4 {
		s.do("POST", at, tables)
	}
	is(t, "kecepetan ditahan", s.do("POST", at, tables).Code, 429)

	up.Store(true)
	fresh()
	if _, err := admin.Exec(t.Context(), "UPDATE ai_usage SET used = 100 WHERE tenant_id = $1", s.tenant); err != nil {
		t.Fatal(err)
	}
	want(t, "jatah harian habis", s.do("POST", at, tables), 429, "AI_LIMIT")
}
