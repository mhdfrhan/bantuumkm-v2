package tenant

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/workspace"
)

const maxSignupOutlets = 50

// Request diisi kalau jenis usahanya belum ada di daftar.
type Request struct{ Story, Name, Pattern string }

type Signup struct {
	Name, TemplateID string
	Outlets          int
	Modules          []string
	Flows            []string // alur usahanya, kosong berarti memakai urutan lengkap kategorinya
	Request          *Request
	Timezone         string

	group string
}

// Check dijalankan sebelum akunnya dibuat, supaya isian usaha yang salah tidak menghabiskan apa pun.
func (s Service) Check(ctx context.Context, in Signup) (Signup, catalog.Template, error) {
	name, m := workspace.Text(in.Name, 80, "Data usahanya belum lengkap.", "Nama usahanya paling panjang 80 huruf.")
	if m != "" {
		return in, catalog.Template{}, problem.Field("business", m)
	}
	in.Name = name
	rows, err := s.Released(ctx)
	if err != nil {
		return in, catalog.Template{}, err
	}
	if in.Request != nil {
		if !settings.Now().On("ajukan_jenis") {
			return in, catalog.Template{}, problem.Field("business", "Pengajuan jenis usaha lagi ditutup. Pilih yang paling mirip dulu, ya.")
		}
		r := *in.Request
		var a, b string
		r.Name, a = workspace.Text(r.Name, 80, "Data usahanya belum lengkap.", "Nama jenis usahanya paling panjang 80 huruf.")
		r.Story, b = workspace.Text(r.Story, 500, "", "Ceritanya paling panjang 500 huruf.")
		if m := a + b; m != "" {
			return in, catalog.Template{}, problem.Field("business", m)
		}
		in.Request, in.TemplateID = &r, ""
		for _, x := range rows {
			if t, ok := catalog.FindTemplate(x.ID); ok && t.Pattern == r.Pattern && (in.TemplateID == "" || catalog.Before(x.ID, in.TemplateID)) {
				in.TemplateID = x.ID
			}
		}
	}
	t, ok := catalog.FindTemplate(in.TemplateID)
	i := slices.IndexFunc(rows, func(r dbgen.BusinessTemplate) bool { return r.ID == in.TemplateID })
	if !ok || i < 0 {
		return in, t, problem.Field("business", "Data usahanya belum lengkap.")
	}
	in.group = rows[i].GroupID
	if !slices.Contains(timezones, in.Timezone) {
		in.Timezone = timezones[0]
	}
	in.Outlets = min(max(in.Outlets, 1), maxSignupOutlets)
	modules := slices.Clone(t.Included)
	for _, m := range in.Modules {
		if slices.Contains(t.Optional, m) && !slices.Contains(modules, m) {
			modules = append(modules, m)
		}
	}
	in.Modules = modules
	if len(in.Flows) == 0 {
		in.Flows = nil
	} else if in.Flows, ok = t.PickFlows(in.Flows); !ok || slices.ContainsFunc(in.Flows, addon) {
		return in, t, problem.Field("business", "Pilih lagi cara usahamu jalan, ya.")
	}
	return in, t, nil
}

func outletNames(name string, count int) []string {
	first := []rune(name)
	if len(first) > 60 {
		first = first[:60]
	}
	out := []string{strings.TrimSpace(string(first))}
	for n := 2; len(out) < count; n++ {
		if next := "Cabang " + strconv.Itoa(n); !strings.EqualFold(next, out[0]) {
			out = append(out, next)
		}
	}
	return out
}

// Create membuat ruang usaha, tujuh peran, usaha, cabang, dan masa coba 14 hari dalam satu transaksi pendaftaran.
func (s Service) Create(ctx context.Context, q *dbgen.Queries, user, tenant uuid.UUID, in Signup, t catalog.Template, requestID string) error {
	person, err := q.FindUser(ctx, user)
	if err != nil {
		return err
	}
	if err := q.InsertTenant(ctx, dbgen.InsertTenantParams{ID: tenant, Name: in.Name}); err != nil {
		return err
	}
	var owner uuid.UUID
	set := settings.Now()
	for _, r := range catalog.DefaultRoles() {
		id := uuid.New()
		switch r.Code {
		case "cashier":
			r.Grant.MaxDiscountPct = set.Int("diskon_kasir")
		case "manager":
			r.Grant.MaxDiscountPct = set.Int("diskon_manajer")
		}
		if r.Grant.Owner {
			owner = id
		}
		if err := q.InsertRole(ctx, dbgen.InsertRoleParams{TenantID: tenant, ID: id, Code: &r.Code, Name: r.Name, Description: r.Description, MaxDiscountPct: int16(r.Grant.MaxDiscountPct)}); err != nil {
			return err
		}
		var modules, levels []string
		for m, l := range r.Grant.Levels {
			modules, levels = append(modules, m), append(levels, l.String())
		}
		if err := q.InsertRoleModules(ctx, dbgen.InsertRoleModulesParams{TenantID: tenant, RoleID: id, Modules: modules, Levels: levels}); err != nil {
			return err
		}
		if err := q.InsertRoleSpecials(ctx, dbgen.InsertRoleSpecialsParams{TenantID: tenant, RoleID: id, Specials: r.Grant.Specials}); err != nil {
			return err
		}
	}
	if owner == uuid.Nil {
		return errors.New("peran pemilik tidak ada di peta usaha")
	}
	business, member, now := uuid.New(), uuid.New(), time.Now()
	if err := q.InsertBusiness(ctx, dbgen.InsertBusinessParams{TenantID: tenant, ID: business, Name: in.Name, TemplateID: t.Key, Flows: in.Flows, ReceiptFooter: set.Text("penutup_nota")}); err != nil {
		return err
	}
	for _, name := range outletNames(in.Name, in.Outlets) {
		if err := q.InsertOutlet(ctx, dbgen.InsertOutletParams{TenantID: tenant, BusinessID: business, ID: uuid.New(), Name: name, Timezone: in.Timezone}); err != nil {
			return err
		}
	}
	for _, m := range in.Modules {
		if err := q.SetModule(ctx, dbgen.SetModuleParams{TenantID: tenant, BusinessID: business, ModuleKey: m, Enabled: true}); err != nil {
			return err
		}
	}
	if in.Request != nil {
		if err := q.InsertTemplateRequest(ctx, dbgen.InsertTemplateRequestParams{TenantID: tenant, BusinessID: business, SuggestedName: in.Request.Name, Story: in.Request.Story, GroupID: in.group}); err != nil {
			return err
		}
	}
	if err := q.InsertMembership(ctx, dbgen.InsertMembershipParams{TenantID: tenant, ID: member, UserID: &user, DisplayName: person.DisplayName, PhoneE164: &person.PhoneE164, Title: "Pemilik", JoinedAt: &now}); err != nil {
		return err
	}
	if err := q.InsertAssignment(ctx, dbgen.InsertAssignmentParams{TenantID: tenant, MembershipID: member, RoleID: owner}); err != nil {
		return err
	}
	plans, err := plan.Plans(ctx, q)
	if err != nil {
		return err
	}
	trial, ok := plan.Smallest(plans, int32(in.Outlets), 0, in.Modules, t)
	if !ok {
		// Cabangnya lebih banyak dari paket mana pun. Selama masa coba memakai Maju, sesudahnya perlu paket Khusus.
		trial = plan.Largest(plans)
	}
	if err := q.InsertTrial(ctx, dbgen.InsertTrialParams{TenantID: tenant, PlanVersionID: trial.ID}); err != nil {
		return err
	}
	return q.InsertAudit(ctx, dbgen.InsertAuditParams{TenantID: tenant, ActorUserID: &user, BusinessID: &business, Action: "tenant.create", ObjectID: business, Changes: []byte(`{"after":{"template_id":"` + t.Key + `","plan":"` + trial.Key + `"}}`), RequestID: requestID})
}

// Register menyambungkan akun baru dengan ruang usahanya.
func (s Service) Register(ctx context.Context, id identity.Service, p identity.Person, in Signup, b identity.Browser) (identity.Granted, error) {
	if !settings.Now().On("daftar_buka") {
		return identity.Granted{}, problem.New(http.StatusForbidden, "SIGNUP_CLOSED", "Pendaftaran lagi ditutup sebentar. Coba lagi nanti, ya.")
	}
	in, t, wrong := s.Check(ctx, in)
	var e *problem.Problem
	if wrong != nil && !errors.As(wrong, &e) {
		return identity.Granted{}, wrong
	}
	if err := p.Check(e); err != nil {
		return identity.Granted{}, err
	}
	return id.Register(ctx, p, b, func(ctx context.Context, q *dbgen.Queries, user, tenant uuid.UUID) error {
		return s.Create(ctx, q, user, tenant, in, t, b.RequestID)
	})
}

// addon berarti alurnya butuh fitur tambahan, yang belum bisa dipunya waktu baru daftar.
func addon(flow string) bool {
	f, _ := catalog.FindFlow(flow)
	return f.Addon != ""
}
