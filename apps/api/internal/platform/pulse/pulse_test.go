package pulse

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestMeter(t *testing.T) {
	m := New()
	h := m.Watch(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/bad" {
			w.WriteHeader(http.StatusBadGateway)
		}
	}))
	for _, p := range []string{"/", "/", "/bad"} {
		h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", p, nil))
	}
	s := m.Read(4)
	if s.Requests != 3 || s.Failed != 1 || s.Conns != 4 || s.Cores < 1 || s.Own == 0 {
		t.Error(s)
	}
	if s.RAM != nil && (s.RAM.Total == 0 || s.RAM.Used > s.RAM.Total) || s.Disk != nil && s.Disk.Used > s.Disk.Total {
		t.Error("ukuran komputernya janggal", s.RAM, s.Disk)
	}
	if s = m.Read(0); s.Requests != 0 || s.Slow != 0 {
		t.Error("hitungannya tidak mulai dari nol", s)
	}
	for range 95 {
		m.add(200, 3*time.Millisecond)
	}
	for range 5 {
		m.add(200, 4*time.Second)
	}
	if _, _, slow := m.take(); slow != 3 {
		t.Error("95 dari 100 permintaan harusnya 3 ms:", slow)
	}
	for range 10 {
		m.add(200, time.Hour)
	}
	if _, _, slow := m.take(); slow < 1000 {
		t.Error(slow)
	}
}
