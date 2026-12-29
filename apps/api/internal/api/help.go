package api

import (
	"net/http"

	. "bantuumkm/api/internal/contract"
)

func (s server) ConfirmRecoveryHelp(w http.ResponseWriter, r *http.Request) {
	var in RecoveryHelpConfirm
	if !decode(w, r, &in) {
		return
	}
	g, err := s.identity.ResetPassword(r.Context(), s.identity.ByHelp(in.Phone, in.Code), in.Password, s.browser(r, nil))
	entered(w, r, g, err)
}

func (s server) GetRecoveryHelp(w http.ResponseWriter, r *http.Request) {
	x, err := s.identity.OpenHelp(r.Context(), currentUser(r).ID)
	out := RecoveryHelp{}
	if x != nil {
		out = RecoveryHelp{Open: true, AskedAt: &x.AskedAt, ReadyAt: x.ReadyAt, Coded: x.Coded}
	}
	respond(w, r, err, out)
}

func (s server) RefuseRecoveryHelp(w http.ResponseWriter, r *http.Request) {
	s.done(w, r, s.identity.RefuseHelp(r.Context(), currentUser(r).ID, s.browser(r, nil)))
}
