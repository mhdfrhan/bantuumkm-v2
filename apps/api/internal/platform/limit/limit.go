// Package limit menahan permintaan yang terlalu rapat. Hitungannya di memori, jadi berlaku untuk tiap server.
// Batas yang harus tepat, misalnya percobaan sandi, tetap dihitung di database.
package limit

import (
	"sync"
	"time"
)

const maxKeys = 100_000

type bucket struct {
	tokens float64
	at     time.Time
}

// Limiter mengisi ulang rate kali per detik, dan menyimpan paling banyak burst.
type Limiter struct {
	rate, burst float64
	mu          sync.Mutex
	buckets     map[string]bucket
	swept       time.Time
	now         func() time.Time
}

func New(rate, burst float64) *Limiter {
	return &Limiter{rate: rate, burst: burst, buckets: map[string]bucket{}, now: time.Now}
}

// Allow mengembalikan lama tunggu kalau jatahnya habis.
func (l *Limiter) Allow(key string) (bool, time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	b, ok := l.buckets[key]
	if !ok {
		if len(l.buckets) >= maxKeys && now.Sub(l.swept) >= time.Second {
			l.sweep(now)
		}
		// Masih penuh berarti serangan dari banyak alamat. Yang baru ditahan, yang sudah dikenal tetap jalan.
		if len(l.buckets) >= maxKeys {
			return false, time.Second
		}
		b = bucket{l.burst, now}
	}
	b.tokens = min(l.burst, b.tokens+now.Sub(b.at).Seconds()*l.rate)
	b.at = now
	if b.tokens < 1 {
		l.buckets[key] = b
		return false, time.Duration((1 - b.tokens) / l.rate * float64(time.Second))
	}
	b.tokens--
	l.buckets[key] = b
	return true, 0
}

// sweep membuang yang jatahnya sudah penuh lagi, karena sama saja dengan belum pernah datang. Paling sering sekali sedetik.
func (l *Limiter) sweep(now time.Time) {
	l.swept = now
	for k, b := range l.buckets {
		if b.tokens+now.Sub(b.at).Seconds()*l.rate >= l.burst {
			delete(l.buckets, k)
		}
	}
}
