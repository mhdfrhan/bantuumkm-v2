package settings

import (
	"context"
	"encoding/json"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestDefaults(t *testing.T) {
	s := Now()
	for id, want := range map[string]int{"trial_hari": 14, "tenggang_hari": 3, "sesi_hari": 30, "khusus_dari": 250000, "kode_menit": 15, "coba_masuk": 10} {
		if got := s.Int(id); got != want {
			t.Errorf("%s = %d, seharusnya %d", id, got, want)
		}
	}
	if s.On("daftar_buka") || s.On("kode_kirim") || s.On("rawat") || s.On("tidak_ada") || s.Hidden("kelontong") || !s.Allows("kasir", "x") {
		t.Error("bawaan pengaturan salah")
	}
	for _, c := range []string{"kategori", "jenis", "pola", "modul", "tulisan", "tanya", "peran"} {
		if len(Merge(c, nil)) == 0 {
			t.Error("bawaan kosong:", c)
		}
	}
	if len(s.Changes("jenis", "tulisan", "sistem")) != 0 {
		t.Error("tanpa suntingan tidak ada yang dikirim")
	}
}

func TestEdits(t *testing.T) {
	edit := func(c, id, body string, gone bool) Edit { return Edit{c, id, json.RawMessage(body), gone} }
	s := build([]Edit{
		edit("sistem", "trial_hari", `{"nilai":"9999"}`, false), edit("sistem", "tenggang_hari", `{"nilai":"abc"}`, false),
		edit("modul", "kasir", `{"nyala":false,"hanya":["b1"]}`, false), edit("modul", "stok", `{"hanya":["b1"]}`, false),
		edit("jenis", "kelontong", `{"tampil":false}`, false), edit("kategori", "fnb", `{"tampil":false}`, false),
		edit("tanya", "baru", `{"id":"baru","tanya":"Halo?"}`, false), edit("tanya", "buang", `{"id":"buang"}`, true),
	})
	if s.Int("trial_hari") != 90 || s.Int("tenggang_hari") != 3 {
		t.Error("nilai di luar batas harus dijepit, yang rusak kembali ke bawaan")
	}
	if s.Allows("kasir", "b1") || !s.Allows("stok", "b1") || s.Allows("stok", "b2") || !s.Allows("katalog", "b2") {
		t.Error("fitur yang dimatikan salah")
	}
	if !s.Hidden("kelontong") || !s.Hidden("restoran") || s.Hidden("laundry") {
		t.Error("jenis usaha yang disembunyikan salah")
	}
	all := Merge("tanya", s.edits)
	if n := len(Merge("tanya", nil)); len(all) != n+1 || idOf(all[n]) != "baru" {
		t.Error("buatan tim harus di belakang, yang dibuang tidak ikut")
	}
	var o Object
	_ = json.Unmarshal(Merge("jenis", s.edits)[0], &o)
	if d := Diff("jenis", o); len(d) != 1 || string(d["tampil"]) != "false" {
		t.Error("yang disimpan cuma yang beda:", d)
	}
}

func TestOlder(t *testing.T) {
	for _, x := range []struct {
		a, b string
		want bool
	}{{"1.0.0", "1.0.1", true}, {"1.10.0", "1.9.9", false}, {"2.0.0", "2.0.0", false}, {"", "1.0.0", false}, {"1.0", "1.0.1", false}, {"1.0.0.0", "2.0.0", false}} {
		if Older(x.a, x.b) != x.want {
			t.Error(x)
		}
	}
}

// Server yang baru menyala tidak boleh melayani dengan bawaan, termasuk permintaan yang datang waktu pembacaan pertamanya masih jalan.
func TestFirstRequestsWaitForDatabase(t *testing.T) {
	live.Store(unread())
	t.Cleanup(func() { Use(nil) })
	var reads atomic.Int32
	read := func(context.Context) ([]Edit, error) {
		reads.Add(1)
		time.Sleep(50 * time.Millisecond)
		return []Edit{{Collection: "sistem", ID: "daftar_buka", Body: []byte(`{"nilai":"ya"}`)}}, nil
	}
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			Refresh(t.Context(), read)
			if !Now().On("daftar_buka") {
				t.Error("dilayani dengan bawaan")
			}
		})
	}
	wg.Wait()
	if n := reads.Load(); n != 1 {
		t.Error("database dibaca", n, "kali")
	}
}

// Database yang sakit sejak awal tidak menahan server, dan tidak ditanya terus.
func TestSickDatabaseAtStart(t *testing.T) {
	live.Store(unread())
	t.Cleanup(func() { Use(nil) })
	reads := 0
	for range 3 {
		Refresh(t.Context(), func(context.Context) ([]Edit, error) { reads++; return nil, errors.New("mati") })
	}
	if reads != 1 || Now().On("daftar_buka") {
		t.Error("dibaca", reads, "kali, pendaftaran terbuka:", Now().On("daftar_buka"))
	}
}
