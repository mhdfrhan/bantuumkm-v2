package api

import (
	"errors"
	"net/http"
	"net/url"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/identity"

	. "bantuumkm/api/internal/contract"
)

/*
Pintu aplikasi HP. Syaratnya tiga sekaligus: kepala X-Bantu-App, tanpa Origin, dan tanpa cookie.
Halaman web orang lain tidak bisa memenuhinya. Browser selalu mengirim Origin waktu menulis, dan kepala buatan sendiri
harus diizinkan CORS dulu, sedangkan X-Bantu-App sengaja tidak pernah kami izinkan. Karena itu jalur ini tidak butuh CSRF.
*/
const (
	appHeader    = "X-Bantu-App"
	deviceHeader = "X-Bantu-Device"
	nameHeader   = "X-Bantu-Device-Name"
)

func fromApp(r *http.Request) bool {
	p := r.Header.Get(appHeader)
	return (p == "android" || p == "ios") && len(r.Header.Values("Origin")) == 0 && len(r.Header.Values("Cookie")) == 0
}

func (s server) authenticateApp(next http.Handler, w http.ResponseWriter, r *http.Request) {
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok || token == "" {
		unauthorized(w, r)
		return
	}
	u, err := s.identity.AuthenticateApp(r.Context(), token)
	if errors.Is(err, identity.ErrNoSession) {
		unauthorized(w, r)
		return
	}
	if err != nil {
		unavailable(w, r, err)
		return
	}
	s.admit(next, w, r, u)
}

func (s server) phone(r *http.Request, remember *bool) identity.Browser {
	name, _ := url.PathUnescape(r.Header.Get(nameHeader))
	b := identity.Browser{IP: ClientIP(r, s.cfg.TrustedProxies), RequestID: requestID(r), Remember: remember == nil || *remember, App: &identity.App{Platform: r.Header.Get(appHeader), Name: identity.DeviceName(name)}}
	if d := r.Header.Get(deviceHeader); len(d) == 43 {
		b.Device = identity.Token(d)
	}
	return b
}

func appTokens(t *identity.AppTokens) AppTokens {
	return AppTokens{SessionId: t.Session, AccessToken: t.Access, RefreshToken: t.Refresh, AccessUntil: t.Until}
}

// inApp menolak jalur khusus HP yang dipanggil dari browser.
func inApp(w http.ResponseWriter, r *http.Request) bool {
	if fromApp(r) {
		return true
	}
	fail(w, r, http.StatusForbidden, "APP_ONLY", "Ini cuma bisa dari aplikasi HP.", nil)
	return false
}

func (s server) RefreshAppSession(w http.ResponseWriter, r *http.Request) {
	var in RefreshRequest
	if !inApp(w, r) || !decode(w, r, &in) {
		return
	}
	pin := ""
	if in.Pin != nil {
		pin = *in.Pin
	}
	t, err := s.identity.Refresh(r.Context(), in.RefreshToken, pin, s.browser(r, nil))
	if err != nil {
		respond(w, r, err, nil)
		return
	}
	respond(w, r, nil, appTokens(t))
}

func (s server) LockAppSession(w http.ResponseWriter, r *http.Request) {
	if inApp(w, r) {
		s.done(w, r, s.identity.Lock(r.Context(), currentUser(r)))
	}
}

func (s server) SetAppPin(w http.ResponseWriter, r *http.Request) {
	var in AppPinRequest
	if !inApp(w, r) || !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.identity.SetPIN(r.Context(), currentUser(r), in.Pin, in.Password, s.browser(r, nil)))
}

func (s server) AddAppKey(w http.ResponseWriter, r *http.Request) {
	var in AppKeyRequest
	if !inApp(w, r) || !decode(w, r, &in) {
		return
	}
	id, err := s.identity.AddKey(r.Context(), currentUser(r), in.PublicKey, in.Password, s.browser(r, nil))
	respond(w, r, err, Created{Id: id})
}

func (s server) RemoveAppKey(w http.ResponseWriter, r *http.Request) {
	if inApp(w, r) {
		s.done(w, r, s.identity.RemoveKey(r.Context(), currentUser(r), s.browser(r, nil)))
	}
}

func (s server) ChallengeAppKey(w http.ResponseWriter, r *http.Request) {
	var in AppChallengeRequest
	if !inApp(w, r) || !decode(w, r, &in) {
		return
	}
	c, err := s.identity.Challenge(r.Context(), in.KeyId, s.browser(r, nil))
	respond(w, r, err, AppChallenge{ChallengeId: c.ID, Nonce: c.Nonce})
}

func (s server) LoginWithAppKey(w http.ResponseWriter, r *http.Request) {
	var in AppKeyLogin
	if !inApp(w, r) || !decode(w, r, &in) {
		return
	}
	g, err := s.identity.LoginKey(r.Context(), in.KeyId, in.ChallengeId, in.Signature, s.browser(r, nil))
	entered(w, r, g, err)
}

// Daftar HP bisa dilihat dari web juga, supaya HP yang hilang bisa dikeluarkan dari mana saja.
func (s server) ListAppDevices(w http.ResponseWriter, r *http.Request) {
	rows, err := s.identity.Devices(r.Context(), currentUser(r))
	out := AppDeviceList{Items: make([]AppDevice, len(rows))}
	for i, d := range rows {
		out.Items[i] = AppDevice{Id: d.ID, Platform: AppDevicePlatform(d.Platform), Name: d.Name, LastSeenAt: d.SeenAt, SignedIn: d.SignedIn, Fingerprint: d.Fingerprint, Current: d.Current}
	}
	respond(w, r, err, out)
}

func (s server) RemoveAppDevice(w http.ResponseWriter, r *http.Request, deviceId uuid.UUID) {
	s.done(w, r, s.identity.RemoveDevice(r.Context(), currentUser(r), deviceId, s.browser(r, nil)))
}

/* Tutup akun */

func (s server) GetClosing(w http.ResponseWriter, r *http.Request) {
	out, err := s.closing.State(r.Context(), s.caller(r))
	respond(w, r, err, out)
}

func (s server) CloseAccount(w http.ResponseWriter, r *http.Request) {
	var in CloseRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.closing.Close(r.Context(), s.caller(r), s.browser(r, nil), in)
	if in.TenantId == nil {
		s.done(w, r, err)
		return
	}
	respond(w, r, err, out)
}

func (s server) CancelClosing(w http.ResponseWriter, r *http.Request, tenant uuid.UUID) {
	out, err := s.closing.Cancel(r.Context(), s.caller(r), tenant)
	respond(w, r, err, out)
}

func ptr[T any](v T) *T { return &v }
