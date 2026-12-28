// Package reporting menghitung angka Beranda dan Laporan, dan membacakan jejak perubahan.
//
// Semua angka dijumlahkan dari nota, kas, dan stok yang tercatat. Tidak ada angka yang disimpan sendiri, jadi tidak bisa beda dengan notanya.
package reporting

import (
	"context"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

type Service struct{ DB *db.DB }

// Ask adalah laporan yang diminta. Outlet kosong berarti semua cabang yang boleh dilihat.
type Ask struct {
	Tenant, Business uuid.UUID
	Outlet           *uuid.UUID
	Period           string
}

var spans = map[string]int32{"day": 1, "week": 7, "month": 30}

// scope berisi cabang yang boleh dilihat orang ini, masing-masing dengan izinnya sendiri.
type scope struct {
	*workspace.Space
	business workspace.Business
	outlets  []place
}

type place struct {
	dbgen.ListOutletsRow
	grant access.Grant
	codes []string
}

// where memilih cabang yang izinnya lengkap. Satu izin saja yang kurang, cabangnya tidak ikut dihitung.
func (s scope) where(codes ...string) []uuid.UUID {
	out := []uuid.UUID{}
	for _, o := range s.outlets {
		if !slices.ContainsFunc(codes, func(c string) bool { return !slices.Contains(o.codes, c) }) {
			out = append(out, o.ID)
		}
	}
	return out
}

func open(ctx context.Context, d *db.DB, c workspace.Caller, tenant, business uuid.UUID, outlet *uuid.UUID, code string, fn func(context.Context, scope) error) error {
	return workspace.Open(ctx, d.Snapshot(), c, tenant, func(ctx context.Context, w *workspace.Space) error {
		s := scope{Space: w}
		var err error
		if s.business, err = w.Business(ctx, business); err != nil {
			return err
		}
		rows, err := w.ListOutlets(ctx, tenant)
		if err != nil {
			return err
		}
		found := false
		for _, o := range rows {
			if o.BusinessID != business || (outlet != nil && *outlet != o.ID) {
				continue
			}
			if a, ok := w.At(s.business, o.ID); ok {
				found = true
				if codes := a.Grant.Permissions(); slices.Contains(codes, code) {
					s.outlets = append(s.outlets, place{o, a.Grant, codes})
				}
			}
		}
		if !found {
			return access.ErrNotFound
		}
		if len(s.outlets) == 0 {
			return problem.Forbidden
		}
		return fn(ctx, s)
	})
}

func days(period string) (int32, error) {
	n, ok := spans[period]
	if !ok {
		return 0, problem.Field("period", "Pilih hari ini, 7 hari, atau 30 hari.")
	}
	return n, nil
}

/* Beranda */

// Satu slot tiga jam, dihitung dari awal hari ini di cabangnya.
const slotsPerDay, slotHours = 8, 3

type income map[int32]money.Rupiah

func (m income) between(from, until int32) (n money.Rupiah) {
	for slot, v := range m {
		if slot >= from && slot < until {
			n += v
		}
	}
	return n
}

// trend tidak pernah minus, karena yang digambar adalah tinggi batangnya.
func (m income) trend(period string, today money.Day) []contract.OverviewTrend {
	out := []contract.OverviewTrend{}
	day := func(back int32) money.Day {
		t, _ := time.Parse(time.DateOnly, string(today))
		return money.DayOf(t.AddDate(0, 0, -int(back)))
	}
	switch period {
	case "day":
		for i := range int32(slotsPerDay) {
			hour := int(i) * slotHours
			out = append(out, contract.OverviewTrend{Day: today, Hour: &hour, Amount: max(m.between(i, i+1), 0)})
		}
	case "week":
		for back := int32(6); back >= 0; back-- {
			out = append(out, contract.OverviewTrend{Day: day(back), Amount: max(m.between(-back*slotsPerDay, (1-back)*slotsPerDay), 0)})
		}
	default:
		for n := int32(4); n >= 0; n-- {
			out = append(out, contract.OverviewTrend{Day: day(n*6 + 5), Amount: max(m.between(-(n*6+5)*slotsPerDay, (1-n*6)*slotsPerDay), 0)})
		}
	}
	return out
}

func (s Service) Overview(ctx context.Context, c workspace.Caller, a Ask) (out contract.Overview, err error) {
	out = contract.Overview{UpdatedAt: time.Now(), Late: []contract.LateOrder{}, Trend: []contract.OverviewTrend{}, LowStock: []contract.LowStockItem{}, Expiring: []contract.ExpiringItem{}, Awaited: []contract.AwaitedPurchase{}}
	n, err := days(a.Period)
	if err != nil {
		return out, err
	}
	err = open(ctx, s.DB, c, a.Tenant, a.Business, a.Outlet, access.OverviewRead, func(ctx context.Context, w scope) error {
		if at := w.where(access.RevenueRead); len(at) > 0 {
			if err := w.income(ctx, &out, at, a.Period, n); err != nil {
				return err
			}
		}
		if len(w.outlets) == 1 && w.outlets[0].grant.Levels["kas"] == access.Own {
			if err := w.drawer(ctx, &out); err != nil {
				return err
			}
		}
		return w.attention(ctx, &out)
	})
	return out, err
}

func (w scope) income(ctx context.Context, out *contract.Overview, at []uuid.UUID, period string, n int32) error {
	rows, err := w.SumIncome(ctx, dbgen.SumIncomeParams{TenantID: w.Tenant, Outlets: at, Days: 2 * n})
	if err != nil {
		return err
	}
	m := income{}
	for _, r := range rows {
		m[r.Slot] = r.Amount
	}
	start := (1 - n) * slotsPerDay
	zone, err := time.LoadLocation(w.outlets[0].Timezone)
	if err != nil {
		return err
	}
	out.Income = &contract.OverviewIncome{Amount: m.between(start, slotsPerDay), Previous: m.between(start-n*slotsPerDay, start)}
	out.Trend = m.trend(period, money.DayOf(time.Now().In(zone)))
	sales, err := w.CountSalesToday(ctx, dbgen.CountSalesTodayParams{TenantID: w.Tenant, Outlets: at})
	if err != nil {
		return err
	}
	today := int(sales)
	out.SalesToday = &today
	if len(w.where(access.RevenueRead, access.CustomersRead)) > 0 {
		debt, err := w.SumAllDebt(ctx, dbgen.SumAllDebtParams{TenantID: w.Tenant, BusinessID: w.business.ID})
		if err != nil {
			return err
		}
		if debt > 0 {
			out.Debt = &debt
		}
	}
	return nil
}

func (w scope) drawer(ctx context.Context, out *contract.Overview) error {
	d, err := w.FindOpenShift(ctx, dbgen.FindOpenShiftParams{TenantID: w.Tenant, OutletID: w.outlets[0].ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	sum, err := w.SumShift(ctx, dbgen.SumShiftParams{TenantID: w.Tenant, ShiftID: d.ID})
	cash := d.OpeningCash + sum.Total
	out.Drawer = &cash
	return err
}

// attention mengumpulkan yang perlu dicek. Fitur yang mati tidak pernah lolos, karena izinnya sudah disaring per fitur.
func (w scope) attention(ctx context.Context, out *contract.Overview) error {
	if at := w.where(access.StockRead); len(at) > 0 {
		low, err := w.ListLowStock(ctx, dbgen.ListLowStockParams{TenantID: w.Tenant, Outlets: at})
		if err != nil {
			return err
		}
		count := 0
		for _, x := range low {
			count = int(x.Total)
			out.LowStock = append(out.LowStock, contract.LowStockItem{Id: x.ID, Name: x.Name, Quantity: x.Quantity, Unit: x.BaseUnit})
		}
		out.LowStockCount = &count
		if slices.Contains(w.business.Active, "kedaluwarsa") {
			old, err := w.ListExpiring(ctx, dbgen.ListExpiringParams{TenantID: w.Tenant, Outlets: at})
			if err != nil {
				return err
			}
			for _, x := range old {
				out.Expiring = append(out.Expiring, contract.ExpiringItem{Id: x.ID, Name: x.Name, ExpiresOn: x.ExpiresOn})
			}
		}
	}
	if err := w.board(ctx, out); err != nil {
		return err
	}
	if at := w.where(access.PurchasesRead); len(at) > 0 {
		wait, err := w.ListAwaitedPurchases(ctx, dbgen.ListAwaitedPurchasesParams{TenantID: w.Tenant, Outlets: at})
		if err != nil {
			return err
		}
		for _, x := range wait {
			out.Awaited = append(out.Awaited, contract.AwaitedPurchase{Id: x.ID, Supplier: x.Supplier})
		}
	}
	return nil
}

// board menghitung kerjaan yang masih jalan dan yang lewat waktunya, cuma dari papan yang boleh dilihat orang ini.
func (w scope) board(ctx context.Context, out *contract.Overview) error {
	const most = 2
	var late []dbgen.ListLateOrdersRow
	for _, o := range w.outlets {
		all, own := w.business.Boards(o.grant)
		if len(all) == 0 {
			continue
		}
		n, err := w.CountOrdersOpen(ctx, dbgen.CountOrdersOpenParams{TenantID: w.Tenant, OutletID: o.ID, Modules: all, OwnModules: own, Me: w.Actor.MembershipID})
		if err != nil {
			return err
		}
		if out.OpenOrders == nil {
			out.OpenOrders = new(int)
		}
		*out.OpenOrders += int(n)
		rows, err := w.ListLateOrders(ctx, dbgen.ListLateOrdersParams{TenantID: w.Tenant, OutletID: o.ID, Modules: all, OwnModules: own, Me: w.Actor.MembershipID, Size: most})
		if err != nil {
			return err
		}
		late = append(late, rows...)
	}
	slices.SortFunc(late, func(a, b dbgen.ListLateOrdersRow) int { return a.EndsAt.Compare(*b.EndsAt) })
	for _, r := range late[:min(len(late), most)] {
		x := contract.LateOrder{Id: r.ID, Module: r.Module, Title: r.Title, EndsAt: *r.EndsAt}
		if r.Customer != "" {
			x.Customer = &r.Customer
		}
		out.Late = append(out.Late, x)
	}
	return nil
}

/* Laporan */

// sums menjumlahkan cabang satu per satu. Sisa tiap cabang adalah tambahannya ke sisa keseluruhan, jadi jumlahnya selalu pas.
type sums struct{ sales, cost, labor, withoutCost, spent, wages, lost money.Rupiah }

// overlap adalah upah yang sudah masuk modal barang dan juga dicatat sebagai gaji. Tidak dipotong dua kali.
func (t sums) overlap() money.Rupiah { return min(max(t.labor, 0), t.wages) }

func (t sums) left() money.Rupiah {
	return t.sales - t.withoutCost - t.cost - t.spent - max(t.lost, 0) + t.overlap()
}

func (t *sums) add(r dbgen.ReportOutletsRow) {
	t.sales, t.cost, t.labor, t.withoutCost = t.sales+r.Sales, t.cost+r.Cost, t.labor+r.Labor, t.withoutCost+r.WithoutCost
	t.spent, t.wages, t.lost = t.spent+r.Spent, t.wages+r.Wages, t.lost+r.Lost
}

func (s Service) Report(ctx context.Context, c workspace.Caller, a Ask) (out contract.Report, err error) {
	out = contract.Report{Outlets: []contract.ReportOutlet{}, People: []contract.ReportPerson{}, Salespeople: []contract.ReportSalesperson{}, Top: []contract.ReportTopItem{}}
	n, err := days(a.Period)
	if err != nil {
		return out, err
	}
	err = open(ctx, s.DB, c, a.Tenant, a.Business, a.Outlet, access.ReportsRead, func(ctx context.Context, w scope) error {
		at := w.where()
		// Modalnya disembunyikan semua kalau satu cabang saja tidak boleh dilihat, supaya selisihnya tidak bisa ditebak.
		cost, compare := len(w.where(access.CostRead)) == len(at), w.Plan.Locked("banding_cabang", w.business.Template) == nil
		rows, err := w.ReportOutlets(ctx, dbgen.ReportOutletsParams{TenantID: w.Tenant, Days: n, Outlets: at})
		if err != nil {
			return err
		}
		var t sums
		for _, r := range rows {
			before := t.left()
			t.add(r)
			x := contract.ReportOutlet{Id: r.ID, Name: r.Name, Sales: r.Sales, Spent: r.Spent}
			if compare {
				notes := int(r.Notes)
				x.Notes = &notes
				if cost {
					left := t.left() - before
					x.Left = &left
				}
			}
			out.Outlets = append(out.Outlets, x)
			out.MissingCost += int(r.Missing)
			out.CashIn, out.CashOut = out.CashIn+r.Income, out.CashOut+r.Outgoing
		}
		out.Sales, out.Spent, out.WithoutCost = t.sales, t.spent, t.withoutCost
		if cost {
			lost, overlap := max(t.lost, 0), t.overlap()
			out.Cost, out.Lost, out.WagesInCost = &t.cost, &lost, &overlap
		}
		if out.Charges, err = w.charges(ctx, at, n); err != nil {
			return err
		}
		return w.people(ctx, &out, at, n)
	})
	return out, err
}

// charges adalah rincian layanan, ongkir, pajak, dan pembulatan yang sudah jadi penjualan.
func (w scope) charges(ctx context.Context, at []uuid.UUID, n int32) ([]contract.ReportCharge, error) {
	rows, err := w.ReportCharges(ctx, dbgen.ReportChargesParams{TenantID: w.Tenant, Days: n, Outlets: at})
	out := make([]contract.ReportCharge, len(rows))
	for i, r := range rows {
		out[i] = contract.ReportCharge{Kind: contract.ReportChargeKind(r.Kind), Name: r.Name, Amount: r.Amount}
	}
	return out, err
}

func (w scope) people(ctx context.Context, out *contract.Report, at []uuid.UUID, n int32) error {
	people, err := w.ReportPeople(ctx, dbgen.ReportPeopleParams{TenantID: w.Tenant, Days: n, Outlets: at})
	if err != nil {
		return err
	}
	for _, r := range people {
		out.Discount += r.Discount
		out.People = append(out.People, contract.ReportPerson{Id: r.ID, Name: r.Name, Notes: int(r.Notes), Sales: r.Sales, Discount: r.Discount})
	}
	sellers, err := w.ReportSalespeople(ctx, dbgen.ReportSalespeopleParams{TenantID: w.Tenant, Days: n, Outlets: at})
	if err != nil {
		return err
	}
	for _, r := range sellers {
		out.Salespeople = append(out.Salespeople, contract.ReportSalesperson{Id: *r.ID, Name: r.Name, Difference: r.Difference, Paid: r.Paid, Waiting: r.Waiting})
	}
	top, err := w.ReportTop(ctx, dbgen.ReportTopParams{TenantID: w.Tenant, Days: n, Outlets: at})
	for _, r := range top {
		out.Top = append(out.Top, contract.ReportTopItem{Name: r.Name, Unit: r.Unit, Quantity: r.Quantity, Total: r.Total})
	}
	return err
}
