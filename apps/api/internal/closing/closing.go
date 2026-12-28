// Package closing menutup akun dan usaha atas permintaan pemiliknya sendiri. Menghapus datanya sendiri dikerjakan database, sesudah 30 hari.
package closing

import (
	"context"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Regret adalah masa berubah pikiran. Database menolak yang lebih pendek.
const Regret = 30 * 24 * time.Hour

type Service struct {
	DB       *db.DB
	Identity identity.Service
	Billing  billing.Service
}

// State mendaftar usaha milik orang ini beserta yang harus beres sebelum ditutup.
func (s Service) State(ctx context.Context, c workspace.Caller) (out contract.ClosingState, err error) {
	out.Businesses = []contract.ClosingBusiness{}
	var tenants []uuid.UUID
	if err = s.DB.AsUser(ctx, c.User, func(q *dbgen.Queries) error {
		rows, err := q.ListMyMemberships(ctx, &c.User)
		for _, r := range rows {
			tenants = append(tenants, r.TenantID)
		}
		return err
	}); err != nil {
		return out, err
	}
	for _, t := range tenants {
		if err = workspace.Open(ctx, s.DB, c, t, func(ctx context.Context, w *workspace.Space) error {
			if !w.Actor.Owner() {
				return nil
			}
			x, err := state(ctx, w)
			out.Businesses = append(out.Businesses, x)
			return err
		}); err != nil {
			return out, err
		}
	}
	return out, nil
}

func state(ctx context.Context, w *workspace.Space) (x contract.ClosingBusiness, err error) {
	r, err := w.FindClosing(ctx, w.Tenant)
	if err != nil {
		return x, err
	}
	owed, err := w.MoneyOwed(ctx, w.Tenant)
	return contract.ClosingBusiness{TenantId: w.Tenant, Name: r.Name, ClosesAt: r.ClosingAt, OpenTills: int(r.OpenTills), MoneyOwed: owed, PaidUntil: w.Plan.EndAt}, err
}

// Close menutup satu usaha, atau akunnya sendiri kalau usahanya tidak disebut.
func (s Service) Close(ctx context.Context, c workspace.Caller, b identity.Browser, in contract.CloseRequest) (out contract.ClosingState, err error) {
	if in.TenantId == nil {
		return out, s.account(ctx, c, b, in.Password)
	}
	tenant := *in.TenantId
	// Haknya diperiksa sebelum sandinya, jadi orang lain tidak bisa mencoba-coba sandi atau nama usaha di sini.
	var pending []dbgen.ListPendingInvoicesRow
	check := func(ctx context.Context, w *workspace.Space) error {
		if !w.Actor.Owner() {
			return problem.Forbidden
		}
		x, err := state(ctx, w)
		if err != nil || x.ClosesAt != nil {
			return err
		}
		if in.Name == nil || !strings.EqualFold(strings.Join(strings.Fields(*in.Name), " "), strings.Join(strings.Fields(x.Name), " ")) {
			return problem.Field("name", "Namanya belum sama. Tulis persis: "+x.Name)
		}
		if x.OpenTills > 0 {
			return problem.Rule("TILL_OPEN", "Kasirnya masih ada yang buka. Tutup dulu, ya.")
		}
		if x.MoneyOwed {
			return problem.Rule("MONEY_OWED", "Masih ada uangmu di kami: saldo, pencairan, atau uang balik yang jalan. Beresin dulu di halaman Paket.")
		}
		pending, err = w.ListPendingInvoices(ctx, tenant)
		return err
	}
	if err = workspace.Open(ctx, s.DB, c, tenant, check); err != nil {
		return out, err
	}
	if _, err = s.Identity.ConfirmPassword(ctx, c.User, in.Password, b); err != nil {
		return out, err
	}
	// Dibatalkan satu-satu lewat jalan biasa, yang memastikan dulu ke penyedianya bahwa uangnya belum masuk.
	for _, i := range pending {
		if _, err = s.Billing.Cancel(ctx, c, tenant, i.BusinessID, i.ID); err != nil {
			return out, err
		}
	}
	if err = workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		if err := check(ctx, w); err != nil {
			return err
		}
		n, err := w.StartClosing(ctx, dbgen.StartClosingParams{ID: tenant, ClosingBy: &c.User})
		if err != nil || n == 0 {
			return err // Nol berarti sudah ditutup lewat ketukan sebelumnya.
		}
		return w.Audit(ctx, workspace.Change{Action: "tenant.closing", Object: tenant})
	}); err != nil {
		return out, err
	}
	return s.State(ctx, c)
}

func (s Service) account(ctx context.Context, c workspace.Caller, b identity.Browser, password string) error {
	now, err := s.State(ctx, c)
	if err != nil {
		return err
	}
	if len(now.Businesses) > 0 {
		return problem.Rule("OWNS_BUSINESS", "Kamu masih punya usaha di sini. Tutup usahanya dulu, nanti akunmu ikut ditutup.")
	}
	if _, err = s.Identity.ConfirmPassword(ctx, c.User, password, b); err != nil {
		return err
	}
	return s.DB.AsUser(ctx, c.User, func(q *dbgen.Queries) error {
		_, err := q.CloseAccount(ctx)
		return err
	})
}

// Cancel membatalkan penutupan. Usahanya langsung jalan lagi seperti sebelumnya.
func (s Service) Cancel(ctx context.Context, c workspace.Caller, tenant uuid.UUID) (out contract.ClosingState, err error) {
	if err = workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		if !w.Actor.Owner() {
			return access.ErrNotFound
		}
		n, err := w.StopClosing(ctx, tenant)
		if err != nil || n == 0 {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "tenant.closing_cancelled", Object: tenant})
	}); err != nil {
		return out, err
	}
	return s.State(ctx, c)
}
