package tenant

import (
	"context"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// RestoreOutlet mengembalikan cabang dalam keadaan istirahat, jadi jatah paketnya baru dihitung waktu dibuka lagi.
func (s Service) RestoreOutlet(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		o, err := w.FindDeletedOutlet(ctx, dbgen.FindDeletedOutletParams{TenantID: tenant, BusinessID: business, ID: id})
		if err != nil {
			return err
		}
		rows, err := w.ListOutlets(ctx, tenant)
		if err != nil {
			return err
		}
		if _, err := outletName(rows, business, id, o.Name); err != nil {
			return problem.Rule("ALREADY_THERE", "Udah ada cabang lain yang namanya "+o.Name+". Ganti dulu nama yang itu, ya.")
		}
		if err := workspace.Changed(w.Queries.RestoreOutlet(ctx, dbgen.RestoreOutletParams{TenantID: tenant, BusinessID: business, ID: id})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "outlet.restore", Object: id, Business: &business, Outlet: &id, After: map[string]any{"name": o.Name}})
	})
}

// PurgeOutlet hanya menghapus yang memang belum punya catatan, karena yang punya catatan tidak pernah bisa masuk Sampah.
func (s Service) PurgeOutlet(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.change(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		if _, err := w.FindDeletedOutlet(ctx, dbgen.FindDeletedOutletParams{TenantID: tenant, BusinessID: business, ID: id}); err != nil {
			return err
		}
		if err := w.NeedMFA(); err != nil {
			return err
		}
		n, err := w.CountTrashedStaff(ctx, dbgen.CountTrashedStaffParams{TenantID: tenant, ID: id})
		if err != nil {
			return err
		}
		if n > 0 {
			return problem.Rule("STILL_USED", "Masih ada karyawan di Sampah dari cabang ini. Pulihin atau hapus permanen orangnya dulu.")
		}
		if err := w.RemoveDevicesExcept(ctx, dbgen.RemoveDevicesExceptParams{TenantID: tenant, BusinessID: business, OutletID: id, Keep: []uuid.UUID{}}); err != nil {
			return err
		}
		if err := workspace.Changed(w.Queries.PurgeOutlet(ctx, dbgen.PurgeOutletParams{TenantID: tenant, BusinessID: business, ID: id})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "outlet.purge", Object: id, Business: &business, Outlet: &id})
	})
}
