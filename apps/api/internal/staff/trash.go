package staff

import (
	"context"
	"errors"
	"maps"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/attendance"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// TrashItem adalah satu hal yang masih bisa dipulihkan.
type TrashItem struct {
	Kind, Name, DeletedBy string
	// Outlet adalah nama cabang asal barang toko, supaya barang bernama sama di dua cabang tidak tertukar.
	Outlet    *string
	ID        uuid.UUID
	DeletedAt time.Time
}

// keep adalah izin untuk melihat dan memulihkan barang toko di Sampah. Orang yang sama yang boleh menghapusnya.
var keep = map[string]string{"product": access.CatalogWrite, "customer": access.CustomersWrite, "supplier": access.PurchasesWrite, "recurring": access.ExpensesCreate, "held": access.SalesCreate,
	"order": access.OrdersCreate, "class": access.OrdersCreate}

// Trash menampilkan karyawan ke yang boleh mengaturnya, dan barang toko ke yang boleh mengubahnya. Peran dan cabang cuma terlihat oleh pemilik.
// Kode keamanan cuma diminta untuk urusan karyawan, supaya kasir yang salah hapus keranjang tidak ikut ditanya.
func (s Service) Trash(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, team, shop bool) (out []TrashItem, err error) {
	out = []TrashItem{}
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		whole, _ := w.Actor.In(business)
		outlets, err := w.ListOutlets(ctx, tenant)
		if err != nil {
			return err
		}
		staff, can, names, anywhere := whole.Grant.Owner, map[uuid.UUID][]string{}, map[uuid.UUID]*string{}, []string{}
		for _, o := range outlets {
			if o.BusinessID != business {
				continue
			}
			names[o.ID] = &o.Name
			if _, err := at(w, b, o.ID, access.StaffManage); err == nil {
				staff = true
			}
			if a, ok := w.At(b, o.ID); ok {
				can[o.ID] = a.Grant.Permissions()
				anywhere = append(anywhere, can[o.ID]...)
			}
		}
		sells := whole.Grant.Owner || slices.ContainsFunc(slices.Collect(maps.Values(keep)), func(code string) bool { return slices.Contains(anywhere, code) })
		if !(team && staff) && !(shop && sells) {
			return problem.Forbidden
		}
		if staff && team {
			if err := w.NeedMFA(); err != nil {
				return err
			}
		}
		rows, err := w.ListTrash(ctx, tenant)
		if err != nil {
			return err
		}
		for _, r := range rows {
			if r.BusinessID != nil && *r.BusinessID != business {
				continue
			}
			code, goods := keep[r.Kind]
			if goods && !shop || !goods && !team {
				continue
			}
			if goods && !whole.Grant.Owner {
				codes := anywhere
				if r.OutletID != nil {
					codes = can[*r.OutletID]
				}
				if !slices.Contains(codes, code) {
					continue
				}
			} else if !whole.Grant.Owner {
				if r.Kind != "staff" || !staff {
					continue
				}
				if _, _, err := s.trashed(ctx, w, b, r.ID); errors.Is(err, problem.Forbidden) || errors.Is(err, access.ErrNotFound) {
					continue
				} else if err != nil {
					return err
				}
			}
			x := TrashItem{Kind: r.Kind, Name: r.Name, DeletedBy: r.DeletedBy, ID: r.ID, DeletedAt: *r.DeletedAt}
			if goods && r.OutletID != nil {
				x.Outlet = names[*r.OutletID]
			}
			out = append(out, x)
		}
		return nil
	})
	return out, err
}

// trashed menemukan karyawan di Sampah yang memang boleh diatur orang ini.
func (s Service) trashed(ctx context.Context, w *workspace.Space, b workspace.Business, id uuid.UUID) (p dbgen.FindDeletedStaffRow, own access.Grant, err error) {
	p, err = w.FindDeletedStaff(ctx, dbgen.FindDeletedStaffParams{TenantID: w.Tenant, ID: id, BusinessID: b.ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return p, own, access.ErrNotFound
	}
	if err != nil {
		return p, own, err
	}
	if own, err = at(w, b, *p.OutletID, access.StaffManage); err != nil {
		return p, own, err
	}
	if !own.Covers(access.ParseGrant(p.IsOwner != nil && *p.IsOwner, p.Modules, p.Specials, p.MaxDiscountPct)) {
		return p, own, problem.Forbidden
	}
	return p, own, nil
}

// Restore mengembalikan karyawan dalam keadaan nonaktif. Akses lamanya tidak hidup sendiri.
func (s Service) Restore(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	err := workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		p, _, err := s.trashed(ctx, w, b, id)
		if err != nil {
			return err
		}
		if err := w.NeedMFA(); err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		switch {
		case p.OutletDeleted:
			return problem.Rule("RESTORE_FIRST", "Cabangnya juga ada di Sampah. Pulihin cabangnya dulu, ya.")
		case p.RoleDeleted:
			return problem.Rule("RESTORE_FIRST", "Perannya juga ada di Sampah. Pulihin perannya dulu, ya.")
		}
		if p.PhoneE164 != nil {
			taken, err := w.PhoneInTenant(ctx, dbgen.PhoneInTenantParams{TenantID: tenant, PhoneE164: p.PhoneE164, ExceptID: id})
			if err != nil {
				return err
			}
			if taken {
				return problem.Rule("ALREADY_THERE", phoneTaken)
			}
		}
		if err := workspace.Changed(w.RestoreStaff(ctx, dbgen.RestoreStaffParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "staff.restore", Object: id, Business: &business, Outlet: p.OutletID})
	})
	if pg := new(pgconn.PgError); errors.As(err, &pg) && pg.Code == "23505" {
		return problem.Rule("ALREADY_THERE", "Akunnya udah dipakai karyawan lain di usahamu.")
	}
	return err
}

// Purge membuang data orangnya untuk selamanya. Cuma pemilik.
func (s Service) Purge(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		if _, _, err := s.trashed(ctx, w, b, id); err != nil {
			return err
		}
		if err := w.NeedMFA(); err != nil {
			return err
		}
		if err := workspace.Changed(w.PurgeStaff(ctx, dbgen.PurgeStaffParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		// Jam kerjanya tetap ada, tapi foto muka dan PIN-nya ikut hilang.
		if err := attendance.Forget(ctx, w, id); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "staff.purge", Object: id, Business: &business})
	})
}

func trashedRole(ctx context.Context, w *workspace.Space, business, id uuid.UUID) (r dbgen.FindDeletedRoleRow, roles []dbgen.ListRolesRow, err error) {
	if _, err = w.Owner(ctx, business); err != nil {
		return
	}
	if r, err = w.FindDeletedRole(ctx, dbgen.FindDeletedRoleParams{TenantID: w.Tenant, ID: id}); err != nil {
		return
	}
	if err = w.NeedMFA(); err != nil {
		return
	}
	roles, err = w.ListRoles(ctx, w.Tenant)
	return
}

func (s Service) RestoreRole(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		r, roles, err := trashedRole(ctx, w, business, id)
		if err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		if roleNamed(roles, id, r.Name) {
			return problem.Rule("ALREADY_THERE", "Udah ada peran lain yang namanya "+r.Name+". Ganti dulu nama yang itu, ya.")
		}
		if len(roles) >= maxRoles {
			return tooManyRoles
		}
		if err := workspace.Changed(w.Queries.RestoreRole(ctx, dbgen.RestoreRoleParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "role.restore", Object: id, Business: &business, After: map[string]any{"name": r.Name}})
	})
}

func (s Service) PurgeRole(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		if _, _, err := trashedRole(ctx, w, business, id); err != nil {
			return err
		}
		if n, err := w.CountTrashedStaff(ctx, dbgen.CountTrashedStaffParams{TenantID: tenant, ID: id}); err != nil || n > 0 {
			return errors.Join(err, stillInTrash(n))
		}
		if err := clearRole(ctx, w, id); err != nil {
			return err
		}
		if err := workspace.Changed(w.Queries.PurgeRole(ctx, dbgen.PurgeRoleParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "role.purge", Object: id, Business: &business})
	})
}

func stillInTrash(n int64) error {
	if n == 0 {
		return nil
	}
	return problem.Rule("STILL_USED", "Masih ada karyawan di Sampah yang pakai peran ini. Pulihin atau hapus permanen orangnya dulu.")
}
