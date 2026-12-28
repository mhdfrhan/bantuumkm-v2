package api

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	. "bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/live"
	"bantuumkm/api/internal/platform/problem"
)

const (
	liveGather = 200 * time.Millisecond // perubahan yang berdekatan jadi satu tanda
	liveRest   = 800 * time.Millisecond // jarak paling dekat antar tanda ke satu layar
	livePulse  = 25 * time.Second       // supaya perantara jaringan tidak menganggapnya mati
	liveAge    = 30 * time.Minute       // sesudah ini izinnya diperiksa dari awal
)

// held menyimpan yang harus dilepas jalur yang sambungannya lama: tempat antrean dan batas waktunya.
type held struct {
	conn    context.Context
	release func()
}

// stream memegang satu sambungan diam. Tidak ada sambungan database yang ditahan selama menunggu.
func (s server) stream(w http.ResponseWriter, r *http.Request, seat *live.Seat, err error) {
	if err != nil {
		if errors.As(err, new(*problem.Problem)) {
			respond(w, r, err, nil)
		} else {
			unavailable(w, r, err)
		}
		return
	}
	defer seat.Leave()
	h, _ := r.Context().Value(keyHeld).(held)
	h.release()
	c := http.NewResponseController(w)
	// Tanpa ini batas baca dan tulis server memutus sambungannya di detik ke-10 dan ke-20.
	_ = c.SetReadDeadline(time.Time{})
	say := func(text string) bool {
		_ = c.SetWriteDeadline(time.Now().Add(10 * time.Second))
		_, err := w.Write([]byte(text))
		return err == nil && c.Flush() == nil
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)
	if !say(": siap\n\n") {
		return
	}
	pulse, age := time.NewTicker(livePulse), time.NewTimer(liveAge)
	defer pulse.Stop()
	defer age.Stop()
	rest := func(d time.Duration) bool {
		t := time.NewTimer(d)
		defer t.Stop()
		select {
		case <-t.C:
			return true
		case <-h.conn.Done():
		case <-seat.Gone:
		}
		return false
	}
	for {
		select {
		case <-h.conn.Done():
			return
		case <-seat.Gone:
			return
		case <-age.C:
			return
		case <-pulse.C:
			if !say(": ada\n\n") {
				return
			}
		case <-seat.Bell:
			if !rest(liveGather) {
				return
			}
			if areas := seat.Take(); len(areas) > 0 && !say("data: "+strings.Join(areas, ",")+"\n\n") {
				return
			}
			if !rest(liveRest) {
				return
			}
		}
	}
}

func (s server) ListenChanges(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	x := at(tenantId, businessId, outletId)
	wants, err := s.orders.Hears(r.Context(), s.caller(r), x)
	if err != nil {
		respond(w, r, err, nil)
		return
	}
	seat, err := s.live.Join(live.Place{Tenant: x.Tenant, Outlet: x.Outlet}, currentUser(r).ID.String(), wants)
	s.stream(w, r, seat, err)
}

func (s server) ListenKitchenScreen(w http.ResponseWriter, r *http.Request) {
	x, id, err := s.orders.ScreenPlace(r.Context(), token(r, screenCookie), s.screenCaller(r))
	if err != nil {
		respond(w, r, err, nil)
		return
	}
	seat, err := s.live.Join(live.Place{Tenant: x.Tenant, Outlet: x.Outlet}, id.String(), func(area string) bool { return area == "dapur" })
	s.stream(w, r, seat, err)
}
