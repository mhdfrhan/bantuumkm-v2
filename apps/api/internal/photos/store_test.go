package photos

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// Orang yang menutup halaman bukan tanda R2 mati, dan yang membuka bersamaan tidak boleh menghabiskan memori.
func TestReadersNeverPileUp(t *testing.T) {
	var now, most atomic.Int32
	release := make(chan struct{})
	b := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		for n := now.Add(1); n > most.Load(); {
			most.Store(n)
		}
		defer now.Add(-1)
		<-release
		_, _ = w.Write([]byte("isi"))
	}))
	defer b.Close()
	s, err := NewStore(b.URL, "ember-foto", "id", "rahasia")
	if err != nil {
		t.Fatal(err)
	}
	gone, leave := context.WithCancel(context.Background())
	time.AfterFunc(100*time.Millisecond, leave)
	if _, err = s.Read(gone, "toko/x"); !errors.Is(err, Away) || s.until.Load() != 0 {
		t.Error("orang yang pergi dianggap R2 mati:", err)
	}
	most.Store(0)
	var wg sync.WaitGroup
	for range 40 {
		wg.Go(func() {
			if raw, err := s.Read(context.Background(), "toko/x"); err != nil || string(raw) != "isi" {
				t.Error(string(raw), err)
			}
		})
	}
	time.Sleep(300 * time.Millisecond)
	close(release)
	wg.Wait()
	if most.Load() > atOnce+1 {
		t.Error("yang dibuka bersamaan:", most.Load())
	}
	if raw, err := (*Store)(nil).Read(context.Background(), "x"); raw != nil || !errors.Is(err, Away) {
		t.Error("tanpa R2:", err)
	}
}

func TestProbeNeedsEveryRight(t *testing.T) {
	for what, x := range map[string]struct {
		refuse string
		keep   bool
		ok     bool
	}{"lengkap": {ok: true}, "tidak boleh menulis": {refuse: "PUT"}, "tidak boleh membaca": {refuse: "GET"}, "tidak boleh menghapus": {refuse: "DELETE"}, "hapusnya pura-pura": {keep: true}} {
		var held []byte
		b := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			switch {
			case r.Method == x.refuse:
				w.WriteHeader(403)
			case r.Method == "PUT":
				held = make([]byte, r.ContentLength)
				_, _ = r.Body.Read(held)
			case r.Method == "DELETE":
				if !x.keep {
					held = nil
				}
				w.WriteHeader(204)
			case held == nil:
				w.WriteHeader(404)
			default:
				_, _ = w.Write(held)
			}
		}))
		s, err := NewStore(b.URL, "ember-foto", "id", "rahasia")
		if err != nil {
			t.Fatal(err)
		}
		if err = s.Probe(context.Background()); (err == nil) != x.ok {
			t.Error(what, err)
		}
		b.Close()
	}
}
