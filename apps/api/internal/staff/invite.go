package staff

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/workspace"
)

const (
	inviteAge    = 3 * 24 * time.Hour
	inviteLength = 10
)

// Dead sama untuk kode yang salah, lewat waktu, dan sudah dipakai.
var Dead = problem.New(404, "INVITATION_DEAD", "Undangannya udah dipakai atau lewat waktunya. Minta yang baru ke pemilik usaha, ya.")

func (s Service) fingerprint(code string) []byte {
	return s.Identity.Box.Fingerprint("invitation", strings.ToUpper(strings.TrimSpace(code)))
}

type Invitation struct {
	Code      string
	ExpiresAt time.Time
}

// Invite membuat kode baru dan mematikan yang lama. Kodenya cuma terlihat sekali di jawaban ini.
func (s Service) Invite(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) (out Invitation, err error) {
	err = workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		p, _, _, _, err := s.manage(ctx, w, business, id)
		if err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		if p.Status != "active" {
			return problem.Rule("NOT_ALLOWED", "Dia lagi dinonaktifkan. Aktifin dulu, baru diundang.")
		}
		if p.JoinedAt != nil {
			return problem.Rule("NOT_ALLOWED", p.DisplayName+" udah gabung.")
		}
		out = Invitation{secret.Code(inviteLength), time.Now().Add(inviteAge)}
		if err := w.SaveInvitation(ctx, dbgen.SaveInvitationParams{TenantID: tenant, MembershipID: id, CodeHash: s.fingerprint(out.Code), ExpiresAt: out.ExpiresAt}); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "staff.invite", Object: id, Business: &business, Outlet: p.OutletID})
	})
	return out, err
}

type Preview struct{ Business, Outlet, Name, Role, Description string }

func (s Service) invitation(ctx context.Context, code string) (i dbgen.FindInvitationRow, err error) {
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error { i, err = q.FindInvitation(ctx, s.fingerprint(code)); return err })
	if errors.Is(err, pgx.ErrNoRows) {
		err = Dead
	}
	return i, err
}

func (s Service) Preview(ctx context.Context, code string, b identity.Browser) (out Preview, err error) {
	succeed, err := s.Identity.Attempt(ctx, "invitation", string(s.fingerprint(code)), b.IP)
	if err != nil {
		return out, err
	}
	i, err := s.invitation(ctx, code)
	if err != nil {
		return out, err
	}
	err = s.DB.InTenant(ctx, uuid.Nil, i.TenantID, func(q *dbgen.Queries) error {
		m, err := q.FindInvitedStaff(ctx, dbgen.FindInvitedStaffParams{TenantID: i.TenantID, ID: i.MembershipID})
		if errors.Is(err, pgx.ErrNoRows) {
			return Dead
		}
		if err != nil {
			return err
		}
		out = Preview{m.BusinessName, m.OutletName, m.DisplayName, m.Title, m.RoleDescription}
		return succeed(ctx, q)
	})
	return out, err
}

// Accept membuat atau memakai akun dengan nomor yang didaftarkan pemilik, lalu menyambungkannya. Kodenya hangus di transaksi yang sama.
func (s Service) Accept(ctx context.Context, code, password string, b identity.Browser) (g identity.Granted, tenant uuid.UUID, err error) {
	succeed, err := s.Identity.Attempt(ctx, "invitation", string(s.fingerprint(code)), b.IP)
	if err != nil {
		return g, tenant, err
	}
	i, err := s.invitation(ctx, code)
	if err != nil {
		return g, tenant, err
	}
	at := dbgen.FindInvitedStaffParams{TenantID: i.TenantID, ID: i.MembershipID}
	var m dbgen.FindInvitedStaffRow
	err = s.DB.InTenant(ctx, uuid.Nil, i.TenantID, func(q *dbgen.Queries) error { m, err = q.FindInvitedStaff(ctx, at); return err })
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && m.PhoneE164 == nil) {
		return g, tenant, Dead
	}
	if err != nil {
		return g, tenant, err
	}
	g, err = s.Identity.Join(ctx, identity.Person{Phone: *m.PhoneE164, Name: m.DisplayName, Password: password}, i.TenantID, b, func(ctx context.Context, q *dbgen.Queries, user uuid.UUID) error {
		if err := q.LockTenant(ctx, i.TenantID); err != nil {
			return err
		}
		// Dibaca lagi sesudah antre: orangnya bisa saja baru dinonaktifkan atau diganti nomornya.
		now, err := q.FindInvitedStaff(ctx, at)
		if errors.Is(err, pgx.ErrNoRows) || (err == nil && (now.PhoneE164 == nil || *now.PhoneE164 != *m.PhoneE164)) {
			return Dead
		}
		if err != nil {
			return err
		}
		if n, err := q.UseInvitation(ctx, s.fingerprint(code)); err != nil || n != 1 {
			return errors.Join(err, deadIf(n != 1))
		}
		if n, err := q.JoinStaff(ctx, dbgen.JoinStaffParams{TenantID: i.TenantID, ID: i.MembershipID, UserID: user}); err != nil || n != 1 {
			return errors.Join(err, deadIf(err == nil))
		}
		if err := succeed(ctx, q); err != nil {
			return err
		}
		return q.InsertAudit(ctx, dbgen.InsertAuditParams{TenantID: i.TenantID, ActorUserID: &user, BusinessID: now.BusinessID, OutletID: now.OutletID, Action: "staff.join", ObjectID: i.MembershipID, Changes: []byte(`{}`), RequestID: b.RequestID})
	})
	if pg := new(pgconn.PgError); errors.As(err, &pg) && pg.Code == "23505" {
		err = problem.Rule("NOT_ALLOWED", "Akun ini udah terdaftar di usaha itu.")
	}
	return g, i.TenantID, err
}

func deadIf(dead bool) error {
	if dead {
		return Dead
	}
	return nil
}
