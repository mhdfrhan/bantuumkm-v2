// Package customer mengurus pelanggan, pelunasan utang, dan wadah titipannya.
//
// Nomor WA dan alamat disimpan terkunci dan cuma keluar ke orang yang boleh membuka menu Pelanggan.
package customer

import (
	"context"
	"encoding/json"
	"errors"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

type Service struct {
	DB  *db.DB
	Box *secret.Box
}

const (
	pageSize     = 300
	maxCustomers = 50_000
)

type contact struct{ Phone, Address string }

// purpose mengikat isi yang terkunci ke pemiliknya, jadi tidak bisa ditukar ke baris pelanggan lain.
func purpose(p *workspace.Place, id uuid.UUID) string {
	return "customer.contact:" + p.Tenant.String() + ":" + id.String()
}

// Phone membuka nomor satu pelanggan. Yang memanggil harus sudah memeriksa izinnya.
func Phone(box *secret.Box, p *workspace.Place, id uuid.UUID, sealed []byte) (string, error) {
	raw, err := box.Open(purpose(p, id), sealed)
	if err != nil {
		return "", err
	}
	var c contact
	return c.Phone, json.Unmarshal(raw, &c)
}

func text(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func (s Service) list(ctx context.Context, p *workspace.Place, page workspace.Page, id *uuid.UUID) (out contract.CustomerPage, err error) {
	out.Items = []contract.Customer{}
	rows, err := p.ListCustomers(ctx, dbgen.ListCustomersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id, Before: page.Before, BeforeID: page.ID, Size: pageSize})
	if err != nil || len(rows) == 0 {
		return out, err
	}
	held, err := p.SumContainers(ctx, dbgen.SumContainersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, CustomerID: id})
	if err != nil {
		return out, err
	}
	by := map[uuid.UUID][]contract.HeldContainer{}
	for _, h := range held {
		by[h.CustomerID] = append(by[h.CustomerID], contract.HeldContainer{Name: h.Name, Held: int(h.Held), Deposit: h.Deposit})
	}
	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	debts, err := p.ListOrderDebts(ctx, dbgen.ListOrderDebtsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Customers: ids})
	if err != nil {
		return out, err
	}
	orders := map[uuid.UUID]money.Rupiah{}
	for _, d := range debts {
		orders[*d.CustomerID] = d.Debt
	}
	see := p.Can(access.CustomersRead)
	for _, r := range rows {
		x := contract.Customer{Id: r.ID, Name: r.Name, LastSeenAt: r.LastSeenAt, Debt: r.Debt, DebtDueOn: r.DebtDueOn, OrderDebt: orders[r.ID], Note: r.Note, CreditLimit: r.CreditLimit, PriceGroupId: r.PriceGroupID, Version: r.Version, Containers: by[r.ID], Points: r.Points, PointsUntil: r.PointsUntil}
		if x.Containers == nil {
			x.Containers = []contract.HeldContainer{}
		}
		if !see {
			x.Note = ""
		} else if r.SealedContact != nil {
			raw, err := s.Box.Open(purpose(p, r.ID), r.SealedContact)
			if err != nil {
				return out, err
			}
			var c contact
			if err := json.Unmarshal(raw, &c); err != nil {
				return out, err
			}
			x.Phone, x.Address = text(c.Phone), text(c.Address)
		}
		out.Items = append(out.Items, x)
	}
	last := rows[len(rows)-1]
	out.Next = workspace.Next(len(rows) == pageSize, last.CreatedAt, last.ID)
	return out, nil
}

func (s Service) one(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.Customer, error) {
	first, _ := workspace.ParsePage(nil)
	page, err := s.list(ctx, p, first, &id)
	if err != nil {
		return contract.Customer{}, err
	}
	if len(page.Items) == 0 {
		return contract.Customer{}, access.ErrNotFound
	}
	return page.Items[0], nil
}

func (s Service) read(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, fn func(context.Context, *workspace.Place) error) error {
	return workspace.OpenShared(ctx, s.DB, c, tenant, business, workspace.Read(access.CustomersRead), fn)
}

func (s Service) write(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, fn func(context.Context, *workspace.Place) error) error {
	return workspace.OpenShared(ctx, s.DB, c, tenant, business, workspace.Write(access.CustomersWrite), fn)
}

func (s Service) List(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, cursor *string) (out contract.CustomerPage, err error) {
	out.Items = []contract.Customer{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = s.read(ctx, c, tenant, business, func(ctx context.Context, p *workspace.Place) error {
		out, err = s.list(ctx, p, page, nil)
		return err
	})
	return out, err
}

type draft struct {
	name, note string
	sealed     []byte
	limit      *money.Rupiah
	group      *uuid.UUID
}

func differ[T comparable](a, b *T) bool { return (a == nil) != (b == nil) || (a != nil && *a != *b) }

// check memeriksa isiannya. Kasir boleh membetulkan nama dan nomor, tapi tidak boleh melonggarkan batas utang atau memberi harga khusus.
func (s Service) check(ctx context.Context, p *workspace.Place, id uuid.UUID, in contract.CustomerInput, old *contract.Customer) (d draft, err error) {
	f, c := workspace.Form{}, contact{}
	if old == nil {
		old = &contract.Customer{}
	}
	d.name, d.group = f.Text("name", in.Name, 80, "Namanya belum diisi."), in.PriceGroupId
	d.note = f.Text("note", workspace.Str(in.Note), 200, "")
	c.Address = f.Text("address", workspace.Str(in.Address), 200, "")
	if n := workspace.Str(in.Phone); n != "" {
		if c.Phone, err = identity.NormalizePhone(n); err != nil {
			f.Wrong("phone", "Nomornya belum benar.")
		}
	}
	if n := workspace.Str(in.CreditLimit); n != "" {
		if v := f.Money("credit_limit", n, "Isi pakai angka."); v > 0 {
			d.limit = &v
		}
	}
	if d.group != nil {
		groups, err := p.ListPriceGroups(ctx, p.Tenant)
		if err != nil {
			return d, err
		}
		if !slices.ContainsFunc(groups, func(g dbgen.ListPriceGroupsRow) bool {
			return g.ID == *d.group && g.BusinessID == p.Business.ID && !g.IsChannel
		}) {
			f.Wrong("price_group_id", "Pilih dari daftar kelompok harga.")
		}
	}
	if !p.Special(access.Price) {
		if old.Id != uuid.Nil && differ(old.CreditLimit, d.limit) {
			f.Wrong("credit_limit", "Batas ini cuma bisa diubah yang boleh ganti harga.")
		}
		if differ(old.PriceGroupId, d.group) {
			f.Wrong("price_group_id", "Kelompok harga diatur sama yang boleh ganti harga, ya.")
		}
	}
	if err := f.Err(); err != nil {
		return d, err
	}
	if c != (contact{}) {
		raw, err := json.Marshal(c)
		if err != nil {
			return d, err
		}
		d.sealed = s.Box.Seal(purpose(p, id), raw)
	}
	return d, nil
}

func room(ctx context.Context, p *workspace.Place) error {
	n, err := p.CountCustomers(ctx, dbgen.CountCustomersParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
	if err == nil && n >= maxCustomers {
		err = problem.Rule("TOO_MANY", "Pelanggannya udah 50.000. Hapus dulu yang udah nggak pernah belanja.")
	}
	return err
}

func (s Service) Add(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, in contract.CustomerInput) (out contract.Customer, err error) {
	err = s.write(ctx, c, tenant, business, func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "customer.add", key, in, func() (uuid.UUID, error) {
			id := uuid.New()
			if err := room(ctx, p); err != nil {
				return id, err
			}
			d, err := s.check(ctx, p, id, in, nil)
			if err != nil {
				return id, err
			}
			if err := p.InsertCustomer(ctx, dbgen.InsertCustomerParams{TenantID: tenant, BusinessID: business, ID: id, Name: d.name, SealedContact: d.sealed, CreditLimit: d.limit, PriceGroupID: d.group, Note: d.note}); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "customer.add", id, nil, map[string]any{"credit_limit": d.limit})
		})
		if err != nil {
			return err
		}
		out, err = s.one(ctx, p, id)
		return err
	})
	return out, err
}

func (s Service) Edit(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, in contract.CustomerInput) (out contract.Customer, err error) {
	err = s.write(ctx, c, tenant, business, func(ctx context.Context, p *workspace.Place) error {
		old, err := s.one(ctx, p, id)
		if err != nil {
			return err
		}
		if in.ExpectedVersion == nil || *in.ExpectedVersion != old.Version {
			return problem.Conflict
		}
		d, err := s.check(ctx, p, id, in, &old)
		if err != nil {
			return err
		}
		if err := workspace.Changed(p.UpdateCustomer(ctx, dbgen.UpdateCustomerParams{TenantID: tenant, BusinessID: business, ID: id, Name: d.name, SealedContact: d.sealed, CreditLimit: d.limit, PriceGroupID: d.group, Note: d.note, ExpectedVersion: old.Version})); err != nil {
			return err
		}
		if err := p.Log(ctx, "customer.edit", id, map[string]any{"credit_limit": old.CreditLimit, "price_group": old.PriceGroupId}, map[string]any{"credit_limit": d.limit, "price_group": d.group}); err != nil {
			return err
		}
		out, err = s.one(ctx, p, id)
		return err
	})
	return out, err
}

func (s Service) Delete(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.write(ctx, c, tenant, business, func(ctx context.Context, p *workspace.Place) error {
		if _, err := p.LockCustomer(ctx, dbgen.LockCustomerParams{TenantID: tenant, BusinessID: business, ID: id}); err != nil {
			return err
		}
		x, err := s.one(ctx, p, id)
		if err != nil {
			return err
		}
		if x.Debt > 0 || x.OrderDebt > 0 {
			return problem.Rule("STILL_USED", "Masih ada yang belum dibayar. Beresin dulu, baru bisa dihapus.")
		}
		if len(x.Containers) > 0 {
			return problem.Rule("STILL_USED", "Masih bawa wadah atau jaminannya belum balik. Beresin dulu, ya.")
		}
		if n, err := p.CountBillPlans(ctx, dbgen.CountBillPlansParams{TenantID: tenant, BusinessID: business, CustomerID: &id}); err != nil {
			return err
		} else if n > 0 {
			return problem.Rule("STILL_USED", "Masih punya langganan bulanan. Berhentiin dulu, ya.")
		}
		if n, err := p.CountCarries(ctx, dbgen.CountCarriesParams{TenantID: tenant, BusinessID: business, CustomerID: &id}); err != nil {
			return err
		} else if n > 0 {
			return problem.Rule("STILL_USED", "Masih ada barang yang dititip di sana. Cek dan beresin dulu, ya.")
		}
		if err := workspace.Changed(p.TrashCustomer(ctx, dbgen.TrashCustomerParams{TenantID: tenant, BusinessID: business, ID: id, DeletedBy: &p.User})); err != nil {
			return err
		}
		return p.Log(ctx, "customer.delete", id, nil, nil)
	})
}

func (s Service) trash(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, purge bool, fn func(context.Context, *workspace.Place) error) error {
	t := workspace.Trashed{Tenant: tenant, Business: business, ID: id, Code: access.CustomersWrite, Purge: purge}
	return workspace.OpenTrash(ctx, s.DB, c, t, func(ctx context.Context, w *workspace.Space) (uuid.UUID, error) {
		_, err := w.FindDeletedCustomer(ctx, dbgen.FindDeletedCustomerParams{TenantID: tenant, BusinessID: business, ID: id})
		return uuid.Nil, err
	}, fn)
}

func (s Service) Restore(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, false, func(ctx context.Context, p *workspace.Place) error {
		if err := room(ctx, p); err != nil {
			return err
		}
		if err := workspace.Changed(p.RestoreCustomer(ctx, dbgen.RestoreCustomerParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "customer.restore", id, nil, nil)
	})
}

// Purge menghapus nama dan kontaknya. Nota lamanya tetap ada tanpa nama orangnya.
func (s Service) Purge(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, true, func(ctx context.Context, p *workspace.Place) error {
		if err := workspace.Changed(p.PurgeCustomer(ctx, dbgen.PurgeCustomerParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "customer.purge", id, nil, nil)
	})
}

func (s Service) History(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) (out contract.CustomerHistory, err error) {
	err = s.read(ctx, c, tenant, business, func(ctx context.Context, p *workspace.Place) error {
		x, err := s.one(ctx, p, id)
		if err != nil {
			return err
		}
		if out, err = sales.OfCustomer(ctx, p, id); err != nil {
			return err
		}
		out.Customer = x
		out.Orders, err = s.orders(ctx, p, id)
		return err
	})
	return out, err
}

// orders adalah kerjaan pelanggan ini dari papan yang boleh dilihat, cabang demi cabang.
func (s Service) orders(ctx context.Context, p *workspace.Place, id uuid.UUID) ([]contract.CustomerOrder, error) {
	const most = 100
	out := []contract.CustomerOrder{}
	outlets, err := p.ListOutlets(ctx, p.Tenant)
	if err != nil {
		return out, err
	}
	for _, o := range outlets {
		if o.BusinessID != p.Business.ID {
			continue
		}
		duty, ok := p.At(p.Business, o.ID)
		all, own := p.Business.Boards(duty.Grant)
		if !ok || len(all) == 0 {
			continue
		}
		rows, err := p.ListCustomerOrders(ctx, dbgen.ListCustomerOrdersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: o.ID, CustomerID: id, Modules: all, OwnModules: own, Me: p.Me()})
		if err != nil {
			return out, err
		}
		for _, r := range rows {
			out = append(out, contract.CustomerOrder{Id: r.ID, OutletId: r.OutletID, Module: r.Module, Number: r.Number, Title: r.Title, Stage: r.Stage, Total: r.Total, Paid: r.Paid, CreatedAt: r.CreatedAt, EndsAt: r.EndsAt, Cancelled: r.Cancelled})
		}
	}
	slices.SortFunc(out, func(a, b contract.CustomerOrder) int { return b.CreatedAt.Compare(a.CreatedAt) })
	return out[:min(len(out), most)], nil
}

// Pay menerima pelunasan. Pelanggannya dikunci, jadi dua cabang tidak bisa menerima bayaran untuk utang yang sama.
func (s Service) Pay(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.PayRequest) (out contract.Customer, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CashOperate), func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "customer.pay", key, []any{id, in}, func() (uuid.UUID, error) {
			if _, err := p.LockCustomer(ctx, dbgen.LockCustomerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id}); errors.Is(err, pgx.ErrNoRows) {
				return id, access.ErrNotFound
			} else if err != nil {
				return id, err
			}
			owed, err := p.SumDebt(ctx, dbgen.SumDebtParams{TenantID: p.Tenant, CustomerID: id})
			if err != nil {
				return id, err
			}
			f := workspace.Form{}
			n, method := f.Price("amount", in.Amount, "Isi jumlahnya pakai angka."), f.Method("method", string(in.Method))
			if n > owed {
				f.Wrong("amount", "Lebih dari yang belum dibayar.")
			}
			if err := f.Err(); err != nil {
				return id, err
			}
			note, err := sales.PayDebts(ctx, p, id, n, method)
			if err != nil {
				return id, err
			}
			if err := p.TouchCustomer(ctx, dbgen.TouchCustomerParams{TenantID: p.Tenant, ID: id}); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "customer.pay", note, nil, map[string]any{"customer": id, "amount": n, "method": method})
		})
		if err != nil {
			return err
		}
		out, err = s.one(ctx, p, id)
		return err
	})
	return out, err
}
