package purchasing

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

func debts(ctx context.Context, p *workspace.Place, supplier *uuid.UUID) (owed map[uuid.UUID]money.Rupiah, busy bool, err error) {
	rows, err := p.ListSupplierPurchases(ctx, dbgen.ListSupplierPurchasesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, SupplierID: supplier})
	if err != nil {
		return nil, false, err
	}
	in := make([]dbgen.ListPurchasesRow, len(rows))
	for i, r := range rows {
		in[i] = dbgen.ListPurchasesRow{ID: r.ID, SupplierID: r.SupplierID, Status: r.Status}
	}
	all, err := load(ctx, p, in)
	owed = map[uuid.UUID]money.Rupiah{}
	for _, o := range all {
		busy = busy || o.open() || o.owed() != 0
		owed[o.SupplierID] += max(o.owed(), 0)
	}
	return owed, busy, err
}

// Busy menjawab apakah masih ada belanjaan yang belum datang, belum lunas, atau uangnya belum balik.
func Busy(ctx context.Context, w *workspace.Space, b workspace.Business) (bool, error) {
	_, busy, err := debts(ctx, &workspace.Place{Space: w, Business: b}, nil)
	return busy, err
}

func suppliers(ctx context.Context, p *workspace.Place, id *uuid.UUID) (out []contract.Supplier, err error) {
	rows, err := p.ListSuppliers(ctx, dbgen.ListSuppliersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id})
	if err != nil {
		return nil, err
	}
	owed, _, err := debts(ctx, p, id)
	out = []contract.Supplier{}
	for _, r := range rows {
		out = append(out, contract.Supplier{Id: r.ID, Name: r.Name, Phone: r.PhoneE164, Note: r.Note, Owed: owed[r.ID], Version: r.Version})
	}
	return out, err
}

func (s Service) shared(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, write bool, fn func(context.Context, *workspace.Place) error) error {
	need := workspace.Read(access.PurchasesRead)
	if write {
		need = workspace.Write(access.PurchasesWrite)
	}
	return workspace.OpenShared(ctx, s.DB, c, tenant, business, need, fn)
}

func one(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.Supplier, error) {
	all, err := suppliers(ctx, p, &id)
	if err != nil {
		return contract.Supplier{}, err
	}
	if len(all) == 0 {
		return contract.Supplier{}, access.ErrNotFound
	}
	return all[0], nil
}

func (s Service) Suppliers(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out contract.SupplierList, err error) {
	err = s.shared(ctx, c, tenant, business, false, func(ctx context.Context, p *workspace.Place) error {
		out.Items, err = suppliers(ctx, p, nil)
		return err
	})
	return out, err
}

func check(ctx context.Context, p *workspace.Place, id uuid.UUID, in contract.SupplierInput) (name string, phone *string, note string, err error) {
	f := workspace.Form{}
	name, note = f.Text("name", in.Name, 80, "Namanya belum diisi."), f.Text("note", in.Note, 200, "")
	if s := workspace.Str(in.Phone); s != "" {
		if n, err := identity.NormalizePhone(s); err == nil {
			phone = &n
		} else {
			f.Wrong("phone", "Nomornya belum benar.")
		}
	}
	other, err := p.FindSupplierByName(ctx, dbgen.FindSupplierByNameParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Name: name})
	if err == nil && other != id {
		f.Wrong("name", "Nama ini udah ada.")
	} else if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return name, phone, note, err
	}
	return name, phone, note, f.Err()
}

func (s Service) AddSupplier(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, in contract.SupplierInput) (out contract.Supplier, err error) {
	err = s.shared(ctx, c, tenant, business, true, func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "supplier.add", key, in, func() (uuid.UUID, error) {
			id := uuid.New()
			name, phone, note, err := check(ctx, p, id, in)
			if err != nil {
				return id, err
			}
			if err := p.InsertSupplier(ctx, dbgen.InsertSupplierParams{TenantID: tenant, BusinessID: business, ID: id, Name: name, PhoneE164: phone, Note: note}); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "supplier.add", id, nil, map[string]any{"name": name})
		})
		if err != nil {
			return err
		}
		out, err = one(ctx, p, id)
		return err
	})
	return out, err
}

func (s Service) EditSupplier(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, in contract.SupplierInput) (out contract.Supplier, err error) {
	err = s.shared(ctx, c, tenant, business, true, func(ctx context.Context, p *workspace.Place) error {
		old, err := one(ctx, p, id)
		if err != nil {
			return err
		}
		name, phone, note, err := check(ctx, p, id, in)
		if err != nil {
			return err
		}
		if in.ExpectedVersion == nil {
			return problem.Conflict
		}
		if err := workspace.Changed(p.UpdateSupplier(ctx, dbgen.UpdateSupplierParams{TenantID: tenant, BusinessID: business, ID: id, Name: name, PhoneE164: phone, Note: note, ExpectedVersion: *in.ExpectedVersion})); err != nil {
			return err
		}
		if err := p.Log(ctx, "supplier.edit", id, map[string]any{"name": old.Name}, map[string]any{"name": name}); err != nil {
			return err
		}
		out, err = one(ctx, p, id)
		return err
	})
	return out, err
}

func (s Service) DeleteSupplier(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.shared(ctx, c, tenant, business, true, func(ctx context.Context, p *workspace.Place) error {
		x, err := one(ctx, p, id)
		if err != nil {
			return err
		}
		if _, busy, err := debts(ctx, p, &id); err != nil {
			return err
		} else if busy {
			return problem.Rule("STILL_USED", "Masih ada belanja atau tagihan yang jalan. Beresin dulu, ya.")
		}
		if err := workspace.Changed(p.TrashSupplier(ctx, dbgen.TrashSupplierParams{TenantID: tenant, BusinessID: business, ID: id, DeletedBy: &p.User})); err != nil {
			return err
		}
		return p.Log(ctx, "supplier.delete", id, map[string]any{"name": x.Name}, nil)
	})
}

func (s Service) trash(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, purge bool, fn func(context.Context, *workspace.Place, string) error) error {
	var name string
	t := workspace.Trashed{Tenant: tenant, Business: business, ID: id, Code: access.PurchasesWrite, Purge: purge}
	return workspace.OpenTrash(ctx, s.DB, c, t, func(ctx context.Context, w *workspace.Space) (_ uuid.UUID, err error) {
		name, err = w.FindDeletedSupplier(ctx, dbgen.FindDeletedSupplierParams{TenantID: tenant, BusinessID: business, ID: id})
		return uuid.Nil, err
	}, func(ctx context.Context, p *workspace.Place) error { return fn(ctx, p, name) })
}

func (s Service) RestoreSupplier(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, false, func(ctx context.Context, p *workspace.Place, name string) error {
		if _, err := p.FindSupplierByName(ctx, dbgen.FindSupplierByNameParams{TenantID: tenant, BusinessID: business, Name: name}); err == nil {
			return problem.Rule("ALREADY_THERE", "Udah ada pemasok lain yang namanya "+name+". Ganti dulu nama yang itu, ya.")
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if err := workspace.Changed(p.Queries.RestoreSupplier(ctx, dbgen.RestoreSupplierParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "supplier.restore", id, nil, map[string]any{"name": name})
	})
}

func (s Service) PurgeSupplier(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, true, func(ctx context.Context, p *workspace.Place, _ string) error {
		if err := workspace.Changed(p.Queries.PurgeSupplier(ctx, dbgen.PurgeSupplierParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "supplier.purge", id, nil, nil)
	})
}
