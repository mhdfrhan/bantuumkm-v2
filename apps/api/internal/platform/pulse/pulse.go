// Package pulse mencatat keadaan komputer dan program yang sedang jalan, buat dibaca di admin. Isinya cuma angka, tanpa data siapa pun.
package pulse

import (
	"context"
	"encoding/json"
	"log/slog"
	"math"
	"net/http"
	"runtime"
	"sync"
	"time"
)

// Use adalah yang terpakai dari seluruhnya, dalam byte.
type Use struct {
	Used  uint64 `json:"pakai"`
	Total uint64 `json:"total"`
}

// Sample adalah keadaan selama satu menit terakhir. Yang tidak bisa diukur di komputer ini dibiarkan kosong, tidak pernah dikarang.
type Sample struct {
	Since    time.Time `json:"nyala_sejak"`
	System   string    `json:"sistem"`
	Cores    int       `json:"inti"`
	CPU      *float64  `json:"cpu"`
	RAM      *Use      `json:"ram"`
	Disk     *Use      `json:"disk"`
	Own      uint64    `json:"ram_program"`
	Requests int       `json:"permintaan"`
	Failed   int       `json:"gagal"`
	// Slow adalah waktu jawab 95 dari 100 permintaan, dalam milidetik.
	Slow  int `json:"lambat"`
	Conns int `json:"sambungan"`
}

const buckets = 24

// Meter menghitung permintaan sejak terakhir dibaca.
type Meter struct {
	mu            sync.Mutex
	since         time.Time
	total, failed int
	// Tiap kotak 1,5 kali kotak sebelumnya, jadi ingatannya tetap walau permintaannya jutaan.
	times      [buckets]int
	busy, idle uint64
}

func New() *Meter {
	m := &Meter{since: time.Now()}
	m.busy, m.idle, _ = cpuTimes()
	return m
}

func edge(i int) float64 { return 2 * math.Pow(1.5, float64(i)) }

func (m *Meter) add(status int, took time.Duration) {
	i, ms := 0, float64(took.Milliseconds())
	for i < buckets-1 && ms > edge(i) {
		i++
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	m.total++
	m.times[i]++
	if status >= 500 {
		m.failed++
	}
}

func (m *Meter) take() (total, failed, slow int) {
	m.mu.Lock()
	defer m.mu.Unlock()
	total, failed = m.total, m.failed
	seen := 0
	for i, n := range m.times {
		if seen += n; n > 0 && seen*100 >= total*95 {
			slow = int(math.Ceil(edge(i)))
			break
		}
	}
	m.total, m.failed, m.times = 0, 0, [buckets]int{}
	return total, failed, slow
}

type recorder struct {
	http.ResponseWriter
	status int
}

func (r *recorder) WriteHeader(code int) {
	if r.status == 0 {
		r.status = code
	}
	r.ResponseWriter.WriteHeader(code)
}

func (r *recorder) Unwrap() http.ResponseWriter { return r.ResponseWriter }

func (m *Meter) Watch(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start, rec := time.Now(), &recorder{ResponseWriter: w}
		defer func() {
			// Sambungan diam memang lama, jadi tidak dihitung sebagai permintaan yang lambat.
			if rec.Header().Get("Content-Type") != "text/event-stream" {
				m.add(rec.status, time.Since(start))
			}
		}()
		next.ServeHTTP(rec, r)
	})
}

// Read mengukur sekarang, dan mulai menghitung permintaan dari nol lagi.
func (m *Meter) Read(conns int) Sample {
	s := Sample{Since: m.since, System: runtime.GOOS + "/" + runtime.GOARCH, Cores: runtime.NumCPU(), RAM: ram(), Disk: disk(), Conns: conns}
	var mem runtime.MemStats
	runtime.ReadMemStats(&mem)
	s.Own = mem.Sys
	s.Requests, s.Failed, s.Slow = m.take()
	if busy, idle, ok := cpuTimes(); ok {
		m.mu.Lock()
		if all := (busy - m.busy) + (idle - m.idle); all > 0 && busy >= m.busy && idle >= m.idle {
			x := math.Round(float64(busy-m.busy)/float64(all)*1000) / 10
			s.CPU = &x
		}
		m.busy, m.idle = busy, idle
		m.mu.Unlock()
	}
	return s
}

// Run menyimpan keadaannya tiap menit sampai ctx selesai.
func (m *Meter) Run(ctx context.Context, conns func() int, save func(context.Context, []byte) error) {
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for {
		raw, err := json.Marshal(m.Read(conns()))
		if err == nil {
			err = save(ctx, raw)
		}
		if err != nil && ctx.Err() == nil {
			slog.WarnContext(ctx, "keadaan server tidak tercatat", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}
