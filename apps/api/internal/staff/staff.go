// Package staff mengurus karyawan, perannya, dan undangannya. Tidak ada yang bisa memberi akses melebihi miliknya.
package staff

import (
	"context"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

type Service struct {
	DB       *db.DB
	Identity identity.Service
}

type Schedule struct {
	Days       []int
	Start, End string
}

type Person struct {
	ID, OutletID, RoleID uuid.UUID
	Name, Phone, Title   string
	Active               bool
	JoinedAt             *time.Time
	InvitedUntil         *time.Time
	Schedule             *Schedule
	Version              int32
}

type Input struct {
	Name, Phone, Title string
	OutletID, RoleID   uuid.UUID
}

type Update struct {
	Name, Phone     string
	OutletID        uuid.UUID
	Active          bool
	Schedule        *Schedule
	ExpectedVersion int32
}

const phoneTaken = "Nomor ini udah dipakai orang lain di usahamu."

func quotaFull(name string, limit int32) error {
	return problem.Rule("QUOTA_REACHED", "Paket "+name+" cuma buat "+itoa(limit)+" karyawan. Ganti paketnya dulu di menu Paket dan tagihan.")
}

func grantOf(r dbgen.ListRolesRow) access.Grant {
	return access.ParseGrant(r.IsOwner != nil && *r.IsOwner, r.Modules, r.Specials, r.MaxDiscountPct)
}

func (s Service) find(ctx context.Context, w *workspace.Space, business, person uuid.UUID) (p dbgen.ListStaffRow, err error) {
	rows, err := w.ListStaff(ctx, dbgen.ListStaffParams{TenantID: w.Tenant, BusinessID: business})
	if err != nil {
		return p, err
	}
	i := slices.IndexFunc(rows, func(r dbgen.ListStaffRow) bool { return r.ID == person && r.OutletID != nil })
	if i < 0 {
		return p, access.ErrNotFound
	}
	return rows[i], nil
}

func findRole(roles []dbgen.ListRolesRow, id uuid.UUID) *dbgen.ListRolesRow {
	if i := slices.IndexFunc(roles, func(r dbgen.ListRolesRow) bool { return r.ID == id }); i >= 0 {
		return &roles[i]
	}
	return nil
}

// at memastikan orang ini boleh mengatur karyawan di cabang itu. Yang dikembalikan akses aslinya, dipakai membandingkan peran.
func at(w *workspace.Space, b workspace.Business, outlet uuid.UUID, permission string) (access.Grant, error) {
	a, ok := w.At(b, outlet)
	if !ok {
		return access.Grant{}, access.ErrNotFound
	}
	if !slices.Contains(a.Grant.Permissions(), permission) {
		return access.Grant{}, problem.Forbidden
	}
	own, _ := w.Actor.At(b.ID, outlet)
	return own.Grant, nil
}

func (s Service) List(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out []Person, err error) {
	out = []Person{}
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		rows, err := w.ListStaff(ctx, dbgen.ListStaffParams{TenantID: tenant, BusinessID: business})
		if err != nil {
			return err
		}
		outlets, err := w.ListOutlets(ctx, tenant)
		if err != nil {
			return err
		}
		// Yang tidak punya izin di cabang mana pun ditolak, bukan diberi daftar kosong.
		allowed := map[uuid.UUID]bool{}
		for _, o := range outlets {
			if _, err := at(w, b, o.ID, access.StaffRead); o.BusinessID == business && err == nil {
				allowed[o.ID] = true
			}
		}
		if len(allowed) == 0 {
			return problem.Forbidden
		}
		if err := w.NeedMFA(); err != nil {
			return err
		}
		open, err := w.ListOpenInvitations(ctx, tenant)
		if err != nil {
			return err
		}
		until := map[uuid.UUID]time.Time{}
		for _, i := range open {
			until[i.MembershipID] = i.ExpiresAt
		}
		for _, r := range rows {
			if r.OutletID != nil && allowed[*r.OutletID] {
				out = append(out, person(r, until))
			}
		}
		return nil
	})
	return out, err
}

func person(r dbgen.ListStaffRow, until map[uuid.UUID]time.Time) Person {
	p := Person{ID: r.ID, OutletID: *r.OutletID, RoleID: r.RoleID, Name: r.DisplayName, Title: r.Title, Active: r.Status == "active", JoinedAt: r.JoinedAt, Version: r.Version}
	if r.PhoneE164 != nil {
		p.Phone = *r.PhoneE164
	}
	if t, ok := until[r.ID]; ok && r.JoinedAt == nil && p.Active {
		p.InvitedUntil = &t
	}
	if r.WorkDays != nil {
		p.Schedule = &Schedule{Start: workspace.ClockText(r.WorkStart), End: workspace.ClockText(r.WorkEnd)}
		for _, d := range r.WorkDays {
			p.Schedule.Days = append(p.Schedule.Days, int(d))
		}
	}
	return p
}

func checkPerson(name, phone string) (string, string, map[string]string) {
	fields := map[string]string{}
	name, m := workspace.Text(name, 80, "Namanya belum diisi.", "Paling panjang 80 huruf.")
	if m != "" {
		fields["name"] = m
	}
	phone, err := identity.NormalizePhone(phone)
	if err != nil {
		fields["phone"] = "Nomornya belum benar."
	}
	return name, phone, fields
}

func (s Service) freePhone(ctx context.Context, w *workspace.Space, phone string, except uuid.UUID) error {
	taken, err := w.PhoneInTenant(ctx, dbgen.PhoneInTenantParams{TenantID: w.Tenant, PhoneE164: &phone, ExceptID: except})
	if err == nil && taken {
		return problem.Field("phone", phoneTaken)
	}
	return err
}

func (s Service) room(ctx context.Context, w *workspace.Space) error {
	n, err := w.CountActiveStaff(ctx, w.Tenant)
	if err == nil && n >= int64(w.Plan.StaffLimit) {
		return quotaFull(w.Plan.Name, w.Plan.StaffLimit)
	}
	return err
}

func (s Service) Add(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, in Input) (id uuid.UUID, err error) {
	err = workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		own, err := at(w, b, in.OutletID, access.StaffManage)
		if err != nil {
			return err
		}
		roles, err := w.ListRoles(ctx, tenant)
		if err != nil {
			return err
		}
		role := findRole(roles, in.RoleID)
		if role == nil || !own.Covers(grantOf(*role)) {
			return problem.Forbidden
		}
		if err := w.NeedMFA(); err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Outlet: in.OutletID, Operation: "staff.add", Key: key}
		id, _, err = idempotency.Do(ctx, w.Queries, cmd, in, func() (uuid.UUID, error) {
			name, phone, fields := checkPerson(in.Name, in.Phone)
			title := workspace.Tidy(in.Title)
			if title == "" {
				title = role.Name
			}
			if len([]rune(title)) > 60 {
				fields["title"] = "Paling panjang 60 huruf."
			}
			if err := problem.Input(fields); err != nil {
				return id, err
			}
			if err := s.outletOpen(ctx, w, business, in.OutletID); err != nil {
				return id, err
			}
			if err := s.freePhone(ctx, w, phone, uuid.Nil); err != nil {
				return id, err
			}
			if err := s.room(ctx, w); err != nil {
				return id, err
			}
			id := uuid.New()
			if err := w.InsertMembership(ctx, dbgen.InsertMembershipParams{TenantID: tenant, ID: id, DisplayName: name, PhoneE164: &phone, Title: title}); err != nil {
				return id, err
			}
			if err := w.InsertAssignment(ctx, dbgen.InsertAssignmentParams{TenantID: tenant, MembershipID: id, RoleID: role.ID, BusinessID: &business, OutletID: &in.OutletID}); err != nil {
				return id, err
			}
			return id, w.Audit(ctx, workspace.Change{Action: "staff.add", Object: id, Business: &business, Outlet: &in.OutletID, After: map[string]any{"role": role.Name}})
		})
		return err
	})
	return id, err
}

func (s Service) outletOpen(ctx context.Context, w *workspace.Space, business, outlet uuid.UUID) error {
	o, err := w.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: w.Tenant, BusinessID: business, ID: outlet})
	if err != nil {
		return err
	}
	if o.RestingAt != nil {
		return problem.Rule("OUTLET_RESTING", "Cabang ini lagi diistirahatin. Buka lagi dulu di menu Cabang.")
	}
	return nil
}

// manage menemukan karyawannya dan memastikan yang memanggil memang boleh mengaturnya.
func (s Service) manage(ctx context.Context, w *workspace.Space, business, id uuid.UUID) (p dbgen.ListStaffRow, b workspace.Business, own access.Grant, roles []dbgen.ListRolesRow, err error) {
	if b, err = w.Business(ctx, business); err != nil {
		return
	}
	if p, err = s.find(ctx, w, business, id); err != nil {
		return
	}
	if own, err = at(w, b, *p.OutletID, access.StaffManage); err != nil {
		return
	}
	if roles, err = w.ListRoles(ctx, w.Tenant); err != nil {
		return
	}
	role := findRole(roles, p.RoleID)
	switch {
	case p.ID == w.Actor.MembershipID:
		err = problem.New(403, "FORBIDDEN", "Data dan aksesmu sendiri diatur pemilik.")
	case role == nil || !own.Covers(grantOf(*role)):
		err = problem.Forbidden
	default:
		err = w.NeedMFA()
	}
	return
}

// endAccess mematikan undangan dan semua sesi orangnya, jadi tidak ada layar yang masih terbuka.
func (s Service) endAccess(ctx context.Context, w *workspace.Space, p dbgen.ListStaffRow) error {
	if err := w.CloseInvitation(ctx, dbgen.CloseInvitationParams{TenantID: w.Tenant, MembershipID: p.ID}); err != nil {
		return err
	}
	if p.UserID == nil {
		return nil
	}
	return w.RevokeUserSessions(ctx, *p.UserID)
}

func (s Service) Edit(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, in Update) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		p, b, own, roles, err := s.manage(ctx, w, business, id)
		if err != nil {
			return err
		}
		wasActive := p.Status == "active"
		// Menonaktifkan orang tetap boleh walau masa paket habis, karena itu mengurangi akses.
		if !(wasActive && !in.Active) {
			if err := w.NotEnded(); err != nil {
				return err
			}
		}
		if in.OutletID != *p.OutletID {
			there, err := at(w, b, in.OutletID, access.StaffManage)
			if err != nil {
				return err
			}
			if role := findRole(roles, p.RoleID); !there.Covers(grantOf(*role)) || !own.Covers(grantOf(*role)) {
				return problem.Forbidden
			}
		}
		name, phone, fields := checkPerson(in.Name, in.Phone)
		row := dbgen.UpdateStaffParams{TenantID: tenant, ID: id, DisplayName: name, PhoneE164: &phone, Status: "inactive", ExpectedVersion: in.ExpectedVersion}
		if in.Active {
			row.Status = "active"
		}
		if in.Schedule != nil {
			var ok bool
			if row.WorkDays, row.WorkStart, row.WorkEnd, ok = readSchedule(*in.Schedule); !ok {
				fields["schedule"] = "Pilih harinya, terus isi jam mulai dan selesai."
			}
		}
		if err := problem.Input(fields); err != nil {
			return err
		}
		if in.Active && (!wasActive || in.OutletID != *p.OutletID) {
			if err := s.outletOpen(ctx, w, business, in.OutletID); err != nil {
				return err
			}
		}
		if err := s.freePhone(ctx, w, phone, id); err != nil {
			return err
		}
		if in.Active && !wasActive {
			if err := s.room(ctx, w); err != nil {
				return err
			}
		}
		if err := workspace.Changed(w.UpdateStaff(ctx, row)); err != nil {
			return err
		}
		if in.OutletID != *p.OutletID {
			if err := workspace.Changed(w.MoveStaff(ctx, dbgen.MoveStaffParams{TenantID: tenant, MembershipID: id, BusinessID: &business, OutletID: &in.OutletID})); err != nil {
				return err
			}
		}
		if (wasActive && !in.Active) || (p.PhoneE164 != nil && *p.PhoneE164 != phone) {
			// Undangan lama terikat ke nomor lama, jadi ikut dimatikan saat nomornya diganti.
			if err := w.CloseInvitation(ctx, dbgen.CloseInvitationParams{TenantID: tenant, MembershipID: id}); err != nil {
				return err
			}
		}
		if wasActive && !in.Active {
			if err := s.endAccess(ctx, w, p); err != nil {
				return err
			}
		}
		return w.Audit(ctx, workspace.Change{Action: "staff.edit", Object: id, Business: &business, Outlet: &in.OutletID,
			Before: map[string]any{"outlet_id": p.OutletID, "active": wasActive}, After: map[string]any{"outlet_id": in.OutletID, "active": in.Active, "profile_changed": name != p.DisplayName || p.PhoneE164 == nil || *p.PhoneE164 != phone}})
	})
}

func readSchedule(in Schedule) (days []int16, start, end pgtype.Time, ok bool) {
	seen := map[int]bool{}
	for _, d := range in.Days {
		if d < 0 || d > 6 || seen[d] {
			return nil, start, end, false
		}
		seen[d] = true
		days = append(days, int16(d))
	}
	slices.Sort(days)
	start, a := workspace.Clock(in.Start)
	end, z := workspace.Clock(in.End)
	return days, start, end, len(days) > 0 && a && z && end.Microseconds > start.Microseconds
}

func (s Service) SetRole(ctx context.Context, c workspace.Caller, tenant, business, id, roleID uuid.UUID, version int32) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		p, _, own, roles, err := s.manage(ctx, w, business, id)
		if err != nil {
			return err
		}
		next := findRole(roles, roleID)
		if next == nil || !own.Covers(grantOf(*next)) {
			return problem.Forbidden
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		if err := workspace.Changed(w.SetStaffTitle(ctx, dbgen.SetStaffTitleParams{TenantID: tenant, ID: id, Title: next.Name, ExpectedVersion: version})); err != nil {
			return err
		}
		if err := workspace.Changed(w.SetStaffRole(ctx, dbgen.SetStaffRoleParams{TenantID: tenant, MembershipID: id, BusinessID: &business, RoleID: next.ID})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "staff.role", Object: id, Business: &business, Outlet: p.OutletID, Before: map[string]any{"role": findRole(roles, p.RoleID).Name}, After: map[string]any{"role": next.Name}})
	})
}

// Remove memindahkan karyawan ke Sampah dan langsung menghentikan aksesnya. Boleh walau masa paket habis.
func (s Service) Remove(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		p, _, _, _, err := s.manage(ctx, w, business, id)
		if err != nil {
			return err
		}
		if err := workspace.Changed(w.RevokeStaff(ctx, dbgen.RevokeStaffParams{TenantID: tenant, ID: id, DeletedBy: &c.User})); err != nil {
			return err
		}
		if err := s.endAccess(ctx, w, p); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "staff.delete", Object: id, Business: &business, Outlet: p.OutletID})
	})
}

type Assignee struct {
	ID   uuid.UUID
	Name string
}

// Assignees mengembalikan nama saja, untuk memilih petugas di layar kerja.
func (s Service) Assignees(ctx context.Context, c workspace.Caller, tenant, business, outlet uuid.UUID) (out []Assignee, err error) {
	out = []Assignee{}
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		if _, err := at(w, b, outlet, "overview.read"); err != nil {
			return err
		}
		// Pemilik berhak di semua cabang, jadi cabangnya harus dipastikan memang ada di usaha ini.
		if _, err := w.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: tenant, BusinessID: business, ID: outlet}); err != nil {
			return err
		}
		rows, err := w.ListAssignees(ctx, dbgen.ListAssigneesParams{TenantID: tenant, BusinessID: business, OutletID: outlet})
		for _, r := range rows {
			out = append(out, Assignee{r.ID, r.DisplayName})
		}
		return err
	})
	return out, err
}
