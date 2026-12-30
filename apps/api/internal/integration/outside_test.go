//go:build integration

package integration

import (
	"context"
	"encoding/base64"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"bantuumkm/api/internal/platform/vault"
)

// Server yang hilang total harus bisa dibangun lagi dari cadangan di luar, dan kiriman yang gagal harus ketahuan.
func TestBackupLeavesTheServer(t *testing.T) {
	ctx := context.Background()
	force(t, `DELETE FROM backoffice.backups`)
	o := newOffice(t)
	a := o.main()
	type todo struct{ ID, Teks, Ket string }
	warned := func() string {
		for _, x := range got[struct{ Perlu []todo }](a, "beranda").Perlu {
			if x.ID == "cadangan" {
				return x.Teks + "|" + x.Ket
			}
		}
		return ""
	}
	is(t, "belum disiapkan", strings.HasPrefix(warned(), "Cadangan data belum disiapkan"), true)

	var mu sync.Mutex
	files, down, puts := map[string][]byte{}, true, 0
	bucket := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		body, _ := io.ReadAll(r.Body)
		switch {
		case down:
			w.WriteHeader(http.StatusForbidden)
		case r.Method == http.MethodPut:
			puts++
			files[r.URL.Path] = body
		case r.Method == http.MethodGet && files[r.URL.Path] != nil:
			_, _ = w.Write(files[r.URL.Path])
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer bucket.Close()
	key := base64.StdEncoding.EncodeToString([]byte("kunci-cadangan-uji-32-byte-pas!!"))
	v, err := vault.New(as("bantu_backup"), key, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	o.svc.Vault = v
	first := got[struct{ ID string }](a, "buatCadangan")
	type backup struct {
		ID, Status, Masalah string
		Luar                *time.Time
		Luar_masalah        string
	}
	wait := func(what string, ok func(backup) bool) (b backup) {
		t.Helper()
		for range 150 {
			for _, x := range got[[]backup](a, "daftarCadangan") {
				if x.ID == first.ID {
					b = x
				}
			}
			if ok(b) {
				return b
			}
			time.Sleep(100 * time.Millisecond)
		}
		t.Fatalf("%s: %+v", what, b)
		return b
	}
	wait("jadi", func(b backup) bool { return b.Status == "jadi" })
	is(t, "tanpa tempat luar", strings.HasPrefix(warned(), "Cadangan belum disimpan di luar server"), true)

	if o.svc.Outside, err = vault.NewRemote(bucket.URL, "ember-uji", "nomor-kunci", "rahasia-sekali"); err != nil {
		t.Fatal(err)
	}
	run := func(what string, ok func(backup) bool) backup {
		t.Helper()
		turn, stop := context.WithCancel(ctx)
		done := make(chan struct{})
		go func() { defer close(done); o.svc.Watch(turn) }()
		defer func() { stop(); <-done }()
		return wait(what, ok)
	}
	b := run("gagalnya tercatat", func(b backup) bool { return b.Luar_masalah != "" })
	is(t, "tidak pura-pura terkirim", b.Luar == nil, true)
	is(t, "rahasianya tidak ikut", strings.Contains(b.Luar_masalah, "rahasia-sekali") || strings.Contains(b.Luar_masalah, "nomor-kunci"), false)
	is(t, "Beranda bilang belum sampai", strings.HasPrefix(warned(), "Cadangan belum sampai di luar server|Kirimannya ditolak"), true)

	mu.Lock()
	down = false
	mu.Unlock()
	force(t, `UPDATE backoffice.backups SET outside_tried_at = now() - interval '31 minutes'`)
	run("sampai", func(b backup) bool { return b.Luar != nil && b.Luar_masalah == "" })
	is(t, "Beranda tenang lagi", warned(), "")
	mu.Lock()
	is(t, "sekali kirim", puts, 1)
	is(t, "satu berkas", len(files), 1)
	var name string
	for n, raw := range files {
		name = strings.TrimPrefix(n, "/ember-uji/")
		if strings.Contains(string(raw), a.email) {
			t.Error("isinya bisa dibaca tanpa kunci")
		}
	}
	mu.Unlock()

	// Servernya hilang: folder kosong, kunci yang disimpan pemilik, dan embernya saja.
	fresh, err := vault.New(as("bantu_backup"), key, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if err = o.svc.Outside.Fetch(ctx, fresh, name); err != nil {
		t.Fatal(err)
	}
	if r, err := fresh.Check(name); err != nil || r.Rows == 0 {
		t.Error("yang diambil tidak bisa dibuka:", err)
	}
	// Cadangan yang sampai tapi sudah tua tetap diperingatkan.
	force(t, `UPDATE backoffice.backups SET started_at = started_at - interval '3 days'`)
	is(t, "yang tua", strings.HasPrefix(warned(), "Cadangan data telat"), true)
	if left, _ := os.ReadDir(fresh.Dir); len(left) != 1 {
		t.Error("ada sisa berkas:", left)
	}
}
