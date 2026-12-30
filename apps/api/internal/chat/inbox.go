package chat

import (
	"strings"
	"sync"
	"time"
)

// Pause adalah lama menunggu sambungan pesannya, supaya beberapa pesan beruntun dijawab sekali. Cuma diganti waktu uji.
var Pause = 5 * time.Second

const (
	// longest adalah waktu tunggu paling lama buat orang yang terus mengetik.
	longest = 20 * time.Second
	// maxThreads dan maxPieces menjaga ingatan server kalau nomornya dibanjiri.
	maxThreads = 200
	maxPieces  = 10
	remember   = 10 * time.Minute
)

type thread struct {
	pieces      []string
	first, last time.Time
}

// inbox mengumpulkan pesan tiap orang sebentar di ingatan. Tidak ada yang ditulis ke database.
type inbox struct {
	mu   sync.Mutex
	open map[string]*thread
	seen map[string]time.Time
}

// fresh menolak pesan yang sama kalau GOWA mengirim kabarnya dua kali.
func (b *inbox) fresh(id string, now time.Time) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	for k, at := range b.seen {
		if now.Sub(at) > remember {
			delete(b.seen, k)
		}
	}
	if _, twice := b.seen[id]; twice || id == "" {
		return false
	}
	b.seen[id] = now
	return true
}

// add mengembalikan true kalau orang ini belum punya yang mengurus, jadi serve harus dijalankan.
func (b *inbox) add(who, text string, now time.Time) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	t := b.open[who]
	if t == nil {
		if len(b.open) >= maxThreads {
			return false
		}
		b.open[who] = &thread{[]string{text}, now, now}
		return true
	}
	if len(t.pieces) < maxPieces {
		if len(t.pieces) == 0 {
			t.first = now
		}
		t.pieces, t.last = append(t.pieces, text), now
	}
	return false
}

// serve mengurus satu orang sampai pesannya habis. Selama satu jawaban disusun, pesan barunya menunggu.
func (b *inbox) serve(who string, answer func(string)) {
	for {
		time.Sleep(Pause)
		b.mu.Lock()
		t := b.open[who]
		if len(t.pieces) == 0 {
			delete(b.open, who)
			b.mu.Unlock()
			return
		}
		if now := time.Now(); now.Sub(t.last) < Pause && now.Sub(t.first) < longest {
			b.mu.Unlock()
			continue
		}
		text := strings.Join(t.pieces, "\n")
		t.pieces = nil
		b.mu.Unlock()
		answer(text)
	}
}
