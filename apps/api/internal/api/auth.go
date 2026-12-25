package api

import (
	"net/http"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/tenant"

	. "bantuumkm/api/internal/contract"
)

// entered memasang cookie dan mengirim token CSRF sesi yang baru.
func entered(w http.ResponseWriter, r *http.Request, g identity.Granted, err error) {
	if err == nil {
		setCookies(w, g)
	}
	respond(w, r, err, LoginResult{CsrfToken: g.Session.CSRF()})
}

func (s server) Login(w http.ResponseWriter, r *http.Request) {
	var in LoginRequest
	if !decode(w, r, &in) {
		return
	}
	g, err := s.identity.Login(r.Context(), in.Phone, in.Password, s.browser(r, in.Remember))
	entered(w, r, g, err)
}

func (s server) Register(w http.ResponseWriter, r *http.Request) {
	var in RegisterRequest
	if !decode(w, r, &in) {
		return
	}
	if !in.AcceptTerms {
		respond(w, r, problem.Field("accept_terms", "Setujui syaratnya dulu, ya."), nil)
		return
	}
	b := tenant.Signup{Name: in.Business.Name, Outlets: 1}
	if in.Business.TemplateId != nil {
		b.TemplateID = *in.Business.TemplateId
	}
	if in.Business.Outlets != nil {
		b.Outlets = *in.Business.Outlets
	}
	if in.Business.Modules != nil {
		b.Modules = *in.Business.Modules
	}
	if in.Business.Timezone != nil {
		b.Timezone = string(*in.Business.Timezone)
	}
	if q := in.Business.Request; q != nil {
		b.Request = &tenant.Request{Story: q.Story, Name: q.Name, Pattern: q.Pattern}
	}
	p := identity.Person{Phone: in.Phone, Name: in.Name, Password: in.Password, Email: in.Email}
	g, err := s.tenants.Register(r.Context(), s.identity, p, b, s.browser(r, in.Remember))
	entered(w, r, g, err)
}

func (s server) Logout(w http.ResponseWriter, r *http.Request) {
	err := s.identity.Logout(r.Context(), sessionToken(r))
	if err == nil {
		http.SetCookie(w, cookie(cookieName, "", -1))
	}
	s.done(w, r, err)
}

func (s server) RequestRecovery(w http.ResponseWriter, r *http.Request) {
	var in RecoveryRequest
	if !decode(w, r, &in) {
		return
	}
	id, err := s.identity.Recover(r.Context(), in.Email, s.browser(r, nil))
	respond(w, r, err, CodeSent{RequestId: id})
}

func (s server) ConfirmRecovery(w http.ResponseWriter, r *http.Request) {
	var in RecoveryConfirm
	if !decode(w, r, &in) {
		return
	}
	g, err := s.identity.ResetPassword(r.Context(), in.Email, in.RequestId, in.Code, in.Password, s.browser(r, nil))
	if err == nil {
		setCookies(w, g)
		http.SetCookie(w, cookie(cookieName, "", -1))
	}
	s.done(w, r, err)
}

func (s server) SetupMfa(w http.ResponseWriter, r *http.Request) {
	var in PasswordConfirm
	if !decode(w, r, &in) {
		return
	}
	m, err := s.identity.SetupMFA(r.Context(), currentUser(r).ID, in.Password, s.browser(r, nil))
	respond(w, r, err, MfaSetup{Secret: m.Secret, OtpauthUri: m.URI})
}

func (s server) ActivateMfa(w http.ResponseWriter, r *http.Request) {
	var in CodeRequest
	if !decode(w, r, &in) {
		return
	}
	g, backup, err := s.identity.ActivateMFA(r.Context(), currentUser(r).ID, in.Code, s.browser(r, nil))
	if err == nil {
		setCookies(w, g)
	}
	respond(w, r, err, MfaActivated{CsrfToken: g.Session.CSRF(), BackupCodes: backup})
}

func (s server) VerifyMfa(w http.ResponseWriter, r *http.Request) {
	var in CodeRequest
	if !decode(w, r, &in) {
		return
	}
	g, left, err := s.identity.VerifyMFA(r.Context(), currentUser(r).ID, in.Code, s.browser(r, nil))
	if err == nil {
		setCookies(w, g)
	}
	respond(w, r, err, MfaVerified{CsrfToken: g.Session.CSRF(), BackupCodesLeft: left})
}

func (s server) RequestEmail(w http.ResponseWriter, r *http.Request) {
	var in EmailRequest
	if !decode(w, r, &in) {
		return
	}
	id, err := s.identity.RequestEmail(r.Context(), currentUser(r).ID, in.Email, in.Password, s.browser(r, nil))
	respond(w, r, err, CodeSent{RequestId: id})
}

func (s server) ConfirmEmail(w http.ResponseWriter, r *http.Request) {
	var in EmailConfirm
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.identity.ConfirmEmail(r.Context(), currentUser(r).ID, in.RequestId, in.Code, s.browser(r, nil)))
}

func (s server) GetMe(w http.ResponseWriter, r *http.Request) {
	u := currentUser(r)
	a, err := s.identity.Account(r.Context(), u)
	out := Me{CsrfToken: sessionToken(r).CSRF(), Memberships: []Membership{}}
	out.User.Id, out.User.Name, out.User.Phone = u.ID, a.Name, a.Phone
	out.User.Email, out.User.EmailVerified, out.User.MfaEnabled, out.User.MfaUntil = a.Email, a.EmailVerified, a.MFAEnabled, a.MFAUntil
	if err == nil {
		err = s.db.AsUser(r.Context(), u.ID, func(q *dbgen.Queries) error {
			rows, err := q.ListMyMemberships(r.Context(), &u.ID)
			for _, m := range rows {
				out.Memberships = append(out.Memberships, Membership{TenantId: m.TenantID, TenantName: m.TenantName})
			}
			return err
		})
	}
	respond(w, r, err, out)
}

func (s server) ListTemplates(w http.ResponseWriter, r *http.Request) {
	rows, err := s.tenants.Released(r.Context())
	out := TemplateList{Templates: make([]struct {
		Group string `json:"group"`
		Id    string `json:"id"`
		Name  string `json:"name"`
	}, len(rows))}
	for i, t := range rows {
		out.Templates[i].Id, out.Templates[i].Name, out.Templates[i].Group = t.ID, t.Name, t.GroupID
	}
	respond(w, r, err, out)
}

func (s server) PreviewInvitation(w http.ResponseWriter, r *http.Request) {
	var in InvitationCode
	if !decode(w, r, &in) {
		return
	}
	p, err := s.staff.Preview(r.Context(), in.Code, s.browser(r, nil))
	respond(w, r, err, InvitationPreview{Business: p.Business, Outlet: p.Outlet, Name: p.Name, Title: p.Role, Description: p.Description})
}

func (s server) AcceptInvitation(w http.ResponseWriter, r *http.Request) {
	var in AcceptInvitation
	if !decode(w, r, &in) {
		return
	}
	g, joined, err := s.staff.Accept(r.Context(), in.Code, in.Password, s.browser(r, in.Remember))
	if err == nil {
		setCookies(w, g)
	}
	respond(w, r, err, LoginResult{CsrfToken: g.Session.CSRF(), TenantId: &joined})
}
