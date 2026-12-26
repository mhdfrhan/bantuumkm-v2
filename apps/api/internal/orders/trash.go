package orders

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Delete memindahkan kerjaan yang salah catat ke Sampah. Yang uang atau stoknya sudah jalan cuma bisa dibatalkan.
func (s Service) Delete(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, version int32) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		w, err := s.load(ctx, p, id)
		if err != nil {
			return err
		}
		if err := w.may(access.Edit); err != nil {
			return err
		}
		o := w.o
		if o.Version != version {
			return problem.Conflict
		}
		n, err := p.CountOrderMoney(ctx, dbgen.CountOrderMoneyParams{TenantID: p.Tenant, OrderID: id})
		if err != nil {
			return err
		}
		if n > 0 || o.Paid > 0 || o.StockOut || o.StockIn || o.SaleID != nil {
			return problem.Rule("HAS_HISTORY", "Udah ada uang atau stok yang jalan, jadi cuma bisa dibatalin.")
		}
		if o.EarnedFrom != nil {
			return problem.Rule("HAS_HISTORY", "Udah kehitung terjual, jadi nggak bisa dihapus. Balikin tahapnya dulu kalau salah catat.")
		}
		if o.CancelledAt != nil {
			return problem.Rule("HAS_HISTORY", "Yang udah dibatalin tetap disimpan di riwayat.")
		}
		if err := w.know(ctx); err != nil {
			return err
		}
		if o.ClosedAt == nil {
			if err := w.room(ctx, func(ctx context.Context, d industry.Desk, r industry.Room, j *industry.Job) error {
				return d.Cancel(ctx, r, j)
			}); err != nil {
				return err
			}
		}
		if err := workspace.Changed(p.TrashOrder(ctx, dbgen.TrashOrderParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, DeletedBy: &p.User, ExpectedVersion: version})); err != nil {
			return err
		}
		return p.Log(ctx, "order.delete", id, map[string]any{"number": o.Number, "title": workspace.Cut(o.Title, 60)}, nil)
	})
}

func (s Service) trash(ctx context.Context, c workspace.Caller, t workspace.Trashed, fn func(context.Context, *workspace.Place, dbgen.FindDeletedOrderRow) error) error {
	var o dbgen.FindDeletedOrderRow
	t.Code = access.OrdersCreate
	return workspace.OpenTrash(ctx, s.DB, c, t, func(ctx context.Context, w *workspace.Space) (uuid.UUID, error) {
		var err error
		o, err = w.FindDeletedOrder(ctx, dbgen.FindDeletedOrderParams{TenantID: t.Tenant, BusinessID: t.Business, ID: t.ID})
		if errors.Is(err, pgx.ErrNoRows) {
			err = access.ErrNotFound
		}
		return o.OutletID, err
	}, func(ctx context.Context, p *workspace.Place) error { return fn(ctx, p, o) })
}

// Restore mengambil lagi jam, kursi, dan unitnya. Kalau sudah dipakai orang lain, pemulihannya ditolak.
func (s Service) Restore(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, workspace.Trashed{Tenant: tenant, Business: business, ID: id}, func(ctx context.Context, p *workspace.Place, o dbgen.FindDeletedOrderRow) error {
		if p.Level(o.Module) < access.Edit {
			return problem.Forbidden
		}
		err := workspace.Changed(p.RestoreOrder(ctx, dbgen.RestoreOrderParams{TenantID: tenant, ID: id}))
		if pg := new(pgconn.PgError); errors.As(err, &pg) && pg.ConstraintName == "orders_made_once_idx" {
			return problem.Rule("ALREADY_DONE", "Barang di pesanan ini udah punya rencana produksi yang baru.")
		}
		if err != nil {
			return err
		}
		w, err := s.load(ctx, p, id)
		if err != nil {
			return err
		}
		if w.o.ClosedAt == nil {
			if err := w.unseen(ctx); err != nil {
				return err
			}
		}
		if w.o.ClosedAt == nil && (o.Module == "jadwal" || o.Module == "sewa") {
			if err := w.reserve(ctx); err != nil {
				return err
			}
		}
		return p.Log(ctx, "order.restore", id, nil, map[string]any{"number": o.Number, "title": workspace.Cut(o.Title, 60)})
	})
}

func (w *work) reserve(ctx context.Context) error {
	if err := w.know(ctx); err != nil {
		return err
	}
	o := &w.o
	if err := w.driver(ctx); err != nil {
		return err
	}
	if o.Module == "jadwal" {
		setup, err := w.setup(ctx)
		if err != nil {
			return err
		}
		if w.facts.Class != nil {
			class := setup.Class(*w.facts.Class)
			if class == nil {
				return problem.Rule("RESTORE_FIRST", "Kelasnya udah nggak ada. Pulihin kelasnya dulu, ya.")
			}
			f := workspace.Form{}
			if err := w.member(ctx, f, class); err != nil {
				return err
			}
			if err := f.Err(); err != nil {
				return err
			}
			o.StartsAt, o.EndsAt, o.AssigneeID = class.Start, class.End, class.Teacher
		} else {
			if err := w.clash(ctx, setup); err != nil {
				return err
			}
			if o.HoldUntil != nil {
				until := time.Now().Add(holdFor)
				o.HoldUntil = &until
			}
		}
	}
	if err := w.keep(ctx, nil); err != nil {
		return err
	}
	return w.save(ctx)
}

// Purge menghapus nama, alamat, dan isinya untuk selamanya. Nomornya tetap ada supaya tidak dipakai dua kali.
func (s Service) Purge(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, workspace.Trashed{Tenant: tenant, Business: business, ID: id, Purge: true}, func(ctx context.Context, p *workspace.Place, o dbgen.FindDeletedOrderRow) error {
		if err := workspace.Changed(p.PurgeOrder(ctx, dbgen.PurgeOrderParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		if err := p.ClearOrderLines(ctx, dbgen.ClearOrderLinesParams{TenantID: tenant, OrderID: id}); err != nil {
			return err
		}
		if err := p.ClearDocuments(ctx, dbgen.ClearDocumentsParams{TenantID: tenant, OrderID: id}); err != nil {
			return err
		}
		return p.Log(ctx, "order.purge", id, nil, map[string]any{"number": o.Number})
	})
}
