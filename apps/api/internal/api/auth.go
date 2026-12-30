package api

import (
	"net/http"

	"github.com/google/uuid"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/tenant"

	. "bantuumkm/api/internal/contract"
)

// entered memasang cookie dan mengirim token CSRF sesi yang baru.
func entered(w http.ResponseWriter, r *http.Request, g identity.Granted, err error) {
	respond(w, r, err, granted(w, g))
}

// granted memilih jalannya: browser dapat cookie, aplikasi HP dapat token di badan jawaban. Tidak pernah dua-duanya.
func granted(w http.ResponseWriter, g identity.Granted) (out LoginResult) {
	if g.App != nil {
		device := string(g.Device)
		out.App, out.DeviceToken = ptr(appTokens(g.App)), &device
		return out
	}
	if g.Session != "" {
		setCookies(w, g)
		out.CsrfToken = g.Session.CSRF()
	}
	return out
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
	if in.Business.Flows != nil {
		b.Flows = *in.Business.Flows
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
	if u := currentUser(r); u.App != uuid.Nil {
		s.done(w, r, s.identity.LogoutApp(r.Context(), u))
		return
	}
	if d := token(r, deviceCookie); d != "" {
		// Browser ini berhenti dikirimi sebelum sesinya mati.
		if err := s.notify.Unregister(r.Context(), currentUser(r).ID, d.Hash()); err != nil {
			unavailable(w, r, err)
			return
		}
	}
	err := s.identity.Logout(r.Context(), sessionToken(r))
	if err == nil {
		http.SetCookie(w, cookie(cookieName, "", -1))
	}
	s.done(w, r, err)
}

// AssistOnboarding terbuka tanpa sesi, jadi batasnya per alamat internet dan per hari.
func (s server) AssistOnboarding(w http.ResponseWriter, r *http.Request) {
	var in StoryRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.ai.Story(r.Context(), ClientIP(r, s.cfg.TrustedProxies).String(), in)
	respond(w, r, err, out)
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
	g, err := s.identity.ResetPassword(r.Context(), s.identity.ByEmail(in.Email, in.RequestId, in.Code), in.Password, s.browser(r, nil))
	entered(w, r, g, err)
}

func (s server) CheckRecoveryCode(w http.ResponseWriter, r *http.Request) {
	var in RecoveryCodeCheck
	if !decode(w, r, &in) {
		return
	}
	var id uuid.UUID
	if in.RequestId != nil {
		id = *in.RequestId
	}
	prove := s.identity.ByHelp(in.Account, in.Code)
	switch in.Via {
	case ViaEmail:
		prove = s.identity.ByEmail(in.Account, id, in.Code)
	case ViaWhatsapp:
		prove = s.identity.ByWhatsApp(in.Account, id, in.Code)
	case ViaHelp:
	default:
		respond(w, r, problem.Field("via", "Cara ini nggak dikenal."), nil)
		return
	}
	s.done(w, r, s.identity.CheckCode(r.Context(), prove, s.browser(r, nil)))
}

func (s server) RequestEmail(w http.ResponseWriter, r *http.Request) {
	var in EmailRequest
	if !decode(w, r, &in) {
		return
	}
	password := ""
	if in.Password != nil {
		password = *in.Password
	}
	id, err := s.identity.RequestEmail(r.Context(), currentUser(r).ID, in.Email, password, s.browser(r, nil))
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
	out := Me{Memberships: []Membership{}}
	if u.App == uuid.Nil {
		out.CsrfToken = sessionToken(r).CSRF()
	}
	out.User.Id, out.User.Name, out.User.Phone = u.ID, a.Name, a.Phone
	out.User.Email, out.User.EmailVerified, out.User.PhoneVerified = a.Email, a.EmailVerified, a.PhoneVerified
	if err == nil {
		err = s.db.AsUser(r.Context(), u.ID, func(q *dbgen.Queries) error {
			rows, err := q.ListMyMemberships(r.Context(), &u.ID)
			for _, m := range rows {
				out.Memberships = append(out.Memberships, Membership{TenantId: m.TenantID, TenantName: m.TenantName, ClosesAt: m.ClosingAt})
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
	out := granted(w, g)
	out.TenantId = &joined
	respond(w, r, err, out)
}
