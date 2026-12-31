package sales

import (
	"context"
	"encoding/json"
	"slices"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

const pageSize = 100

// Listed adalah tambahannya buat layar. Kosong berarti tidak ada.
func Listed(c money.Charges) *[]money.Charge {
	list := []money.Charge(c.Solid())
	if len(list) == 0 {
		return nil
	}
	return &list
}

// load melengkapi nota dengan baris dan pembayarannya. Modal tidak pernah ikut keluar.
func load(ctx context.Context, p *workspace.Place, rows []dbgen.ListSalesRow) ([]contract.Sale, error) {
	out, ids := make([]contract.Sale, len(rows)), make([]uuid.UUID, len(rows))
	if len(rows) == 0 {
		return out, nil
	}
	for i, r := range rows {
		ids[i] = r.ID
	}
	lines, err := p.LoadSaleLines(ctx, dbgen.LoadSaleLinesParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	payments, err := p.LoadPayments(ctx, dbgen.LoadPaymentsParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	at := map[uuid.UUID]int{}
	for i, r := range rows {
		at[r.ID] = i
		x := contract.Sale{Id: r.ID, Number: r.Number, At: r.CreatedAt, Actor: r.Actor, Kind: contract.SaleKind(r.Kind), Summary: r.Summary, Total: r.Total, Charges: Listed(r.Charges), Debt: r.Debt, DueOn: r.DueOn, Method: "cash", Customer: r.Customer, CustomerId: r.CustomerID,
			GroupId: r.PriceGroupID, Note: r.Note, Origin: r.Origin, Approver: r.Approver, OrderId: r.OrderID, Lines: []contract.SaleLine{}, Payments: []contract.Payment{}, Details: map[string]string{}, Refunded: r.Kind == "sale" && r.HasReturns}
		if r.Points > 0 {
			x.Points = &r.Points
		}
		if r.Earned > 0 {
			x.PointsEarned = &r.Earned
		}
		if r.DiscountKind != nil {
			x.Discount = &contract.Discount{Kind: contract.DiscountKind(*r.DiscountKind), Value: *r.DiscountValue}
		}
		if r.Salesperson != nil {
			x.Salesperson = &contract.SalesShare{Name: *r.Salesperson, Difference: *r.SalesDifference, Share: *r.SalesShare}
		}
		// Nama orang tidak ikut disimpan di notanya, jadi yang datanya dihapus permanen tidak tertinggal di sini.
		if r.Customer != nil && (r.Kind == "debt_payment" || (r.Kind == "deposit" && r.OrderID == nil)) {
			x.Summary += " " + *r.Customer
		}
		if err := json.Unmarshal(r.Details, &x.Details); err != nil {
			return nil, err
		}
		out[i] = x
	}
	for _, l := range lines {
		x := &out[at[l.SaleID]]
		x.Lines = append(x.Lines, lineOut(l))
		x.Refunded = x.Refunded && l.Returned == l.Quantity
	}
	for _, y := range payments {
		x := &out[at[y.SaleID]]
		if len(x.Payments) == 0 {
			x.Method = contract.SaleMethod(y.Method)
		}
		x.Payments = append(x.Payments, contract.Payment{Method: contract.PaymentMethod(y.Method), Amount: y.Amount})
	}
	return out, nil
}

func find(ctx context.Context, p *workspace.Place, id uuid.UUID) (dbgen.ListSalesRow, error) {
	first, _ := workspace.ParsePage(nil)
	rows, err := p.ListSales(ctx, dbgen.ListSalesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: &p.Outlet.ID, ID: &id, Before: first.Before, BeforeID: first.ID, Size: 1})
	if err != nil {
		return dbgen.ListSalesRow{}, err
	}
	if len(rows) == 0 {
		return dbgen.ListSalesRow{}, access.ErrNotFound
	}
	return rows[0], nil
}

func one(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.Sale, error) {
	row, err := find(ctx, p, id)
	if err != nil {
		return contract.Sale{}, err
	}
	all, err := load(ctx, p, []dbgen.ListSalesRow{row})
	if err != nil {
		return contract.Sale{}, err
	}
	return all[0], nil
}

// onlyMine diisi kalau orangnya cuma boleh melihat nota yang dibuatnya sendiri.
func onlyMine(p *workspace.Place) *uuid.UUID {
	if p.Can(access.SalesReadAll) {
		return nil
	}
	me := p.Me()
	return &me
}

func (s Service) List(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string) (out contract.SalePage, err error) {
	out.Items = []contract.Sale{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.SalesReadAll, access.SalesReadOwn), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListSales(ctx, dbgen.ListSalesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: &p.Outlet.ID, OnlyBy: onlyMine(p), Before: page.Before, BeforeID: page.ID, Size: pageSize})
		if err != nil || len(rows) == 0 {
			return err
		}
		last := rows[len(rows)-1]
		out.Next = workspace.Next(len(rows) == pageSize, last.CreatedAt, last.ID)
		out.Items, err = load(ctx, p, rows)
		return err
	})
	return out, err
}

const historySize = 500

// OfCustomer adalah nota satu pelanggan, cuma dari cabang dan orang yang boleh dilihat peminta.
func OfCustomer(ctx context.Context, p *workspace.Place, customer uuid.UUID) (out contract.CustomerHistory, err error) {
	first, _ := workspace.ParsePage(nil)
	views, err := p.Views(ctx, access.SalesReadAll, access.SalesReadOwn)
	if err != nil {
		return out, err
	}
	var rows []dbgen.ListSalesRow
	for _, v := range views {
		sum, err := p.SumCustomerSales(ctx, dbgen.SumCustomerSalesParams{TenantID: p.Tenant, CustomerID: customer, OnlyBy: v.OnlyBy, OutletID: v.Outlet})
		if err != nil {
			return out, err
		}
		out.Visits, out.Total = out.Visits+int(sum.Visits), out.Total+sum.Total
		more, err := p.ListSales(ctx, dbgen.ListSalesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: v.Outlet, CustomerID: &customer, OnlyBy: v.OnlyBy, Before: first.Before, BeforeID: first.ID, Size: historySize})
		if err != nil {
			return out, err
		}
		rows = append(rows, more...)
	}
	slices.SortFunc(rows, func(a, b dbgen.ListSalesRow) int { return b.CreatedAt.Compare(a.CreatedAt) })
	out.Sales, err = load(ctx, p, rows[:min(len(rows), historySize)])
	return out, err
}
