// Package live menyampaikan tanda "ada yang berubah" ke layar yang lagi terbuka. Server punya satu sambungan pendengar ke database, berapa pun layarnya.
// Tandanya tidak pernah berisi data. Layarnya mengambil lewat jalur biasa, jadi izinnya tetap diperiksa di sana.
package live

import (
	"context"
	"errors"
	"log/slog"
	"math/rand/v2"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/problem"
)

const (
	channel = "outlet_changes"
	// Satu orang boleh membuka di beberapa HP dan tab, tapi tidak bisa menghabiskan jatah semua orang.
	perPerson = 6
	perServer = 2000
	// Pembeli tidak punya akun, jadi jatahnya terpisah dan tidak bisa menghabiskan jatah staf.
	perGuest   = 3
	perAddress = 20
	allGuests  = 800
)

type Place struct{ Tenant, Outlet uuid.UUID }

// Seat adalah satu layar yang lagi mendengar.
type Seat struct {
	hub    *Hub
	at     Place
	who    string
	wants  func(area string) bool
	areas  []string
	closed bool
	guest  string
	Bell   chan struct{}
	Gone   chan struct{}
}

type Hub struct {
	mu     sync.Mutex
	up     bool
	closed bool
	total  int
	people map[string]int
	guests int
	rooms  map[Place]map[*Seat]struct{}
}

func New() *Hub { return &Hub{people: map[string]int{}, rooms: map[Place]map[*Seat]struct{}{}} }

var errDown = errors.New("pendengar perubahan belum siap")

// Join menolak kalau pendengarnya lagi putus, supaya layarnya tahu dia tidak akan dikabari dan memakai cadangannya.
func (h *Hub) Join(at Place, who string, wants func(area string) bool) (*Seat, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if !h.up || h.closed {
		return nil, errDown
	}
	if h.total >= perServer || h.people[who] >= perPerson {
		return nil, problem.TooFast(time.Minute)
	}
	s := &Seat{hub: h, at: at, who: who, wants: wants, Bell: make(chan struct{}, 1), Gone: make(chan struct{})}
	if h.rooms[at] == nil {
		h.rooms[at] = map[*Seat]struct{}{}
	}
	h.rooms[at][s] = struct{}{}
	h.people[who]++
	h.total++
	return s, nil
}

// JoinGuest sama dengan Join, buat yang tidak punya akun. address adalah alamat internetnya.
func (h *Hub) JoinGuest(at Place, who, address string, wants func(area string) bool) (*Seat, error) {
	who, address = "tamu:"+who, "alamat:"+address
	h.mu.Lock()
	if h.guests >= allGuests || h.people[who] >= perGuest || h.people[address] >= perAddress {
		h.mu.Unlock()
		return nil, problem.TooFast(time.Minute)
	}
	h.guests++
	h.people[address]++
	h.mu.Unlock()
	s, err := h.Join(at, who, wants)
	h.mu.Lock()
	defer h.mu.Unlock()
	if err != nil {
		h.guest(address)
		return nil, err
	}
	if s.closed {
		h.guest(address)
	} else {
		s.guest = address
	}
	return s, nil
}

func (h *Hub) guest(address string) {
	h.guests--
	if h.people[address]--; h.people[address] == 0 {
		delete(h.people, address)
	}
}

func (s *Seat) Leave() {
	s.hub.mu.Lock()
	defer s.hub.mu.Unlock()
	s.hub.drop(s)
}

func (h *Hub) drop(s *Seat) {
	if s.closed {
		return
	}
	s.closed = true
	close(s.Gone)
	h.total--
	if s.guest != "" {
		h.guest(s.guest)
	}
	if h.people[s.who]--; h.people[s.who] == 0 {
		delete(h.people, s.who)
	}
	if delete(h.rooms[s.at], s); len(h.rooms[s.at]) == 0 {
		delete(h.rooms, s.at)
	}
}

// Take mengambil semua bagian yang berubah sejak terakhir diambil.
func (s *Seat) Take() []string {
	s.hub.mu.Lock()
	defer s.hub.mu.Unlock()
	out := s.areas
	s.areas = nil
	return out
}

// Tell tidak pernah menunggu layarnya. Yang lambat cuma dapat tanda gabungan.
func (h *Hub) Tell(at Place, area string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for s := range h.rooms[at] {
		if !s.wants(area) || slices.Contains(s.areas, area) {
			continue
		}
		s.areas = append(s.areas, area)
		select {
		case s.Bell <- struct{}{}:
		default:
		}
	}
}

func (h *Hub) Seats() int { h.mu.Lock(); defer h.mu.Unlock(); return h.total }

// Close dipanggil waktu servernya mau berhenti, supaya sambungan yang diam tidak ditunggu.
func (h *Hub) Close() { h.set(false, true) }

func (h *Hub) set(up, closed bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.up, h.closed = up, h.closed || closed
	if up {
		return
	}
	// Selama putus ada tanda yang bisa lewat. Semua layar disuruh menyambung lagi, dan tiap menyambung isinya diambil sekali.
	for _, room := range h.rooms {
		for s := range room {
			h.drop(s)
		}
	}
}

// Run mendengarkan sampai ctx selesai, dan menyambung lagi sendiri kalau putus.
func (h *Hub) Run(ctx context.Context, d *db.DB) {
	for wait := time.Second; ctx.Err() == nil; wait = min(wait*2, 30*time.Second) {
		err := d.Listen(ctx, channel, time.Minute, func() { wait = time.Second; h.set(true, false) }, h.hear)
		h.set(false, false)
		if ctx.Err() != nil {
			return
		}
		slog.WarnContext(ctx, "pendengar perubahan putus", "error", err)
		select {
		case <-ctx.Done():
		case <-time.After(wait/2 + rand.N(wait)):
		}
	}
}

func (h *Hub) hear(payload string) {
	x := strings.SplitN(payload, "|", 3)
	if len(x) != 3 {
		return
	}
	tenant, err := uuid.Parse(x[0])
	outlet, err2 := uuid.Parse(x[1])
	if err == nil && err2 == nil {
		h.Tell(Place{tenant, outlet}, x[2])
	}
}
