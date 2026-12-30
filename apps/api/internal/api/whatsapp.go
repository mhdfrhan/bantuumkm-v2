package api

import (
	"errors"
	"io"
	"log/slog"
	"net/http"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/whatsapp"

	. "bantuumkm/api/internal/contract"
)

const waNoticePath = "/v1/webhooks/whatsapp"

// waNotice datang dari GOWA tanpa sesi dan tanpa Origin. Penjaganya tanda tangan dan waktunya.
func waNotice(r *http.Request) bool {
	return r.Method == http.MethodPost && r.URL.Path == waNoticePath
}

func (s server) ReceiveWhatsapp(w http.ResponseWriter, r *http.Request) {
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBody))
	if err != nil {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Isian tidak bisa dibaca.", nil)
		return
	}
	e, ip := whatsapp.Event{}, ClientIP(r, s.cfg.TrustedProxies)
	if err = whatsapp.ErrBadSignature; s.identity.WA != nil {
		e, err = s.identity.WA.Read(r.Header, raw, s.identity.Now())
	}
	if err == nil && e.Device == whatsapp.ChatDevice {
		err = s.chat.Hear(r.Context(), e, ip)
	} else if err == nil {
		err = s.identity.HearWhatsApp(r.Context(), e, ip)
	}
	if errors.Is(err, whatsapp.ErrBadSignature) {
		slog.WarnContext(r.Context(), "kabar WA palsu ditolak", "request_id", requestID(r))
		fail(w, r, http.StatusForbidden, "BAD_SIGNATURE", "Tanda tangannya tidak cocok.", nil)
		return
	}
	s.done(w, r, err)
}

func (s server) RecoveryOptions(w http.ResponseWriter, r *http.Request) {
	on, err := s.identity.Ways(r.Context())
	respond(w, r, err, RecoveryOptions{Whatsapp: on.WhatsApp, WhatsappPaused: on.Paused, Email: on.Email})
}

func waAsk(a identity.Ask) WhatsappAsk {
	return WhatsappAsk{RequestId: a.ID, To: a.To, Message: a.Message, Minutes: a.Minutes}
}

func (s server) RequestWhatsappRecovery(w http.ResponseWriter, r *http.Request) {
	var in WhatsappRecovery
	if !decode(w, r, &in) {
		return
	}
	a, err := s.identity.RecoverByWhatsApp(r.Context(), in.Phone, s.browser(r, nil))
	respond(w, r, err, waAsk(a))
}

func (s server) ConfirmWhatsappRecovery(w http.ResponseWriter, r *http.Request) {
	var in WhatsappRecoveryConfirm
	if !decode(w, r, &in) {
		return
	}
	g, err := s.identity.ResetPassword(r.Context(), s.identity.ByWhatsApp(in.Phone, in.RequestId, in.Code), in.Password, s.browser(r, nil))
	entered(w, r, g, err)
}

func (s server) AskPhone(w http.ResponseWriter, r *http.Request) {
	a, err := s.identity.AskPhone(r.Context(), currentUser(r).ID, s.browser(r, nil))
	respond(w, r, err, waAsk(a))
}

func (s server) ProvePhone(w http.ResponseWriter, r *http.Request) {
	var in EmailConfirm
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.identity.ProvePhone(r.Context(), currentUser(r).ID, in.RequestId, in.Code, s.browser(r, nil)))
}
