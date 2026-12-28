package reporting

import (
	"context"
	"time"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const maxProducts = 500

var longSpans = map[string]int32{"day": 1, "week": 7, "month": 30, "quarter": 90}

// Detail adalah laporan buat paket Maju. Izinnya sama dengan laporan biasa, ditambah kunci paket laporan_detail dan also.
func (s Service) Detail(ctx context.Context, c workspace.Caller, a Ask, also ...string) (out contract.ReportDetail, err error) {
	n, ok := longSpans[a.Period]
	if !ok {
		return out, problem.Field("period", "Pilih hari ini, 7, 30, atau 90 hari.")
	}
	err = open(ctx, s.DB, c, a.Tenant, a.Business, a.Outlet, access.ReportsRead, func(ctx context.Context, w scope) error {
		for _, f := range append([]string{"laporan_detail"}, also...) {
			if p := w.Plan.Locked(f, w.business.Template); p != nil {
				return plan.NeedsPlan(p)
			}
		}
		return w.detail(ctx, &out, n)
	})
	return out, err
}

func (w scope) detail(ctx context.Context, out *contract.ReportDetail, n int32) error {
	at := w.where()
	cost := len(w.where(access.CostRead)) == len(at)
	rows, err := w.ReportDays(ctx, dbgen.ReportDaysParams{TenantID: w.Tenant, Days: 2 * n, Outlets: at})
	if err != nil {
		return err
	}
	zone, err := time.LoadLocation(w.outlets[0].Timezone)
	if err != nil {
		return err
	}
	today := time.Now().In(zone)
	var now, before sums
	out.Days = make([]contract.ReportDay, n)
	for i := range n {
		out.Days[i].Day = money.DayOf(today.AddDate(0, 0, -int(n-1-i)))
		if cost {
			out.Days[i].Cost = new(money.Rupiah)
		}
	}
	for _, r := range rows {
		t, sum := &before, &out.Previous
		if r.Back < n {
			t, sum = &now, &out.Total
			if r.Back >= 0 {
				d := &out.Days[n-1-r.Back]
				d.Sales, d.Notes, d.Spent, d.WithoutCost = r.Sales, int(r.Notes), r.Spent, r.WithoutCost
				if cost {
					*d.Cost = r.Cost
				}
			}
		}
		t.add(dbgen.ReportOutletsRow{Sales: r.Sales, Cost: r.Cost, Labor: r.Labor, WithoutCost: r.WithoutCost, Spent: r.Spent, Wages: r.Wages, Lost: r.Lost})
		sum.Notes += int(r.Notes)
	}
	for _, x := range []struct {
		t   sums
		out *contract.ReportSums
	}{{now, &out.Total}, {before, &out.Previous}} {
		x.out.Sales, x.out.Spent, x.out.WithoutCost = x.t.sales, x.t.spent, x.t.withoutCost
		if cost {
			paid, left := x.t.cost, x.t.left()
			x.out.Cost, x.out.Left = &paid, &left
		}
	}
	if err := w.products(ctx, out, n, cost); err != nil {
		return err
	}
	return w.breakdown(ctx, out, n, cost)
}

func (w scope) products(ctx context.Context, out *contract.ReportDetail, n int32, cost bool) error {
	at := w.where()
	products, err := w.ReportProducts(ctx, dbgen.ReportProductsParams{TenantID: w.Tenant, Days: n, Outlets: at})
	if err != nil {
		return err
	}
	out.ProductsMore = len(products) > maxProducts
	out.Products = []contract.ReportProduct{}
	for _, r := range products[:min(len(products), maxProducts)] {
		x := contract.ReportProduct{Name: r.Name, Unit: r.Unit, Category: r.Category, Quantity: r.Quantity, Total: r.Total, Missing: r.Missing > 0}
		if cost {
			x.Cost = &r.Cost
		}
		out.Products = append(out.Products, x)
	}
	idle, err := w.ReportIdle(ctx, dbgen.ReportIdleParams{TenantID: w.Tenant, Days: n, Outlets: at})
	out.Idle = []contract.ReportIdleItem{}
	for _, r := range idle {
		x := contract.ReportIdleItem{Name: r.Name, Unit: r.Unit, Quantity: r.Quantity}
		if cost && r.Value > 0 {
			x.Value = &r.Value
		}
		out.Idle = append(out.Idle, x)
	}
	return err
}

func (w scope) breakdown(ctx context.Context, out *contract.ReportDetail, n int32, cost bool) error {
	at := w.where()
	out.Methods, out.Expenses, out.Hours = []contract.ReportShare{}, []contract.ReportShare{}, []contract.ReportHour{}
	var err error
	if out.Charges, err = w.charges(ctx, at, n); err != nil {
		return err
	}
	methods, err := w.ReportMethods(ctx, dbgen.ReportMethodsParams{TenantID: w.Tenant, Days: n, Outlets: at})
	if err != nil {
		return err
	}
	for _, r := range methods {
		out.Methods = append(out.Methods, contract.ReportShare{Name: string(r.Method), Amount: r.Amount, Count: int(r.Uses)})
	}
	expenses, err := w.ReportExpenses(ctx, dbgen.ReportExpensesParams{TenantID: w.Tenant, Days: n, Outlets: at})
	if err != nil {
		return err
	}
	for _, r := range expenses {
		out.Expenses = append(out.Expenses, contract.ReportShare{Name: r.Category, Amount: r.Amount, Count: int(r.Uses)})
	}
	hours, err := w.ReportHours(ctx, dbgen.ReportHoursParams{TenantID: w.Tenant, Days: n, Outlets: at})
	if err != nil {
		return err
	}
	for _, r := range hours {
		out.Hours = append(out.Hours, contract.ReportHour{Weekday: int(r.Weekday), Hour: int(r.Hour), Notes: int(r.Notes), Sales: r.Sales})
	}
	if len(w.where(access.CustomersRead)) < len(at) {
		return nil
	}
	customers, err := w.ReportCustomers(ctx, dbgen.ReportCustomersParams{TenantID: w.Tenant, Days: n, Outlets: at})
	list := []contract.ReportShare{}
	for _, r := range customers {
		list = append(list, contract.ReportShare{Name: r.Name, Amount: r.Sales, Count: int(r.Notes)})
	}
	out.Customers = &list
	return err
}
