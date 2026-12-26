package purchasing

import (
	"cmp"
	"context"
	"slices"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/workspace"
)

// Rencana beli cuma menyarankan. Belanjanya baru ada sesudah orang yang berhak menyetujuinya.
const (
	planFeature = "stok_lanjutan"
	paceDays    = 30 // penjualan yang dilihat ke belakang
	coverDays   = 7  // stok cadangan sesudah barangnya datang
	youngest    = 7  // barang yang baru dijual belum bisa ditebak
	defaultLead = 2
	maxPending  = 20
)

type pace struct {
	Sold, Low, Stock, Incoming, Factor money.Qty
	Days, Lead                         int64
}

func up(n, by int64) int64 { return (n + by - 1) / by }

// level adalah stok yang dibutuhkan supaya cukup selama sekian hari, di atas batas menipisnya.
func (x pace) level(days int64) money.Qty {
	return x.Low + money.Qty(up(int64(max(x.Sold, 0))*days, x.Days))
}

// quantity mengembalikan jumlah yang disarankan dalam satuan dasar, dibulatkan ke atas ke satuan beli. Nol berarti belum perlu.
func (x pace) quantity() money.Qty {
	if x.Days < youngest || x.Sold <= 0 || x.Stock+x.Incoming > x.level(x.Lead) {
		return 0
	}
	need := x.level(x.Lead+coverDays) - x.Stock - x.Incoming
	if need <= 0 {
		return 0
	}
	return money.Qty(up(int64(need), int64(x.Factor))) * x.Factor
}

func paceOf(r dbgen.ListStockPaceRow) pace {
	x := pace{Sold: r.Sold, Low: r.Low, Stock: r.Stock, Incoming: r.Incoming, Factor: r.Factor, Lead: defaultLead}
	if r.LeadDays != nil {
		x.Lead = int64(*r.LeadDays)
	}
	x.Days = min(max(int64(r.Age), 1), paceDays)
	return x
}

func planOpen(p *workspace.Place) error {
	if !p.On("stok") {
		return problem.Forbidden
	}
	if x := p.Plan.Locked(planFeature, p.Business.Template); x != nil {
		return plan.NeedsPlan(x)
	}
	return nil
}

// Plan membaca stok cabang ini, lalu kelebihan di cabang lain yang boleh dilihat orangnya.
func (s Service) Plan(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.PurchasePlan, err error) {
	out = contract.PurchasePlan{Items: []contract.PurchaseSuggestion{}, Rules: []contract.ReorderRule{}, Requests: []contract.PurchaseRequest{}}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StockRead), func(ctx context.Context, p *workspace.Place) error {
		if err := planOpen(p); err != nil {
			return err
		}
		all, err := p.ListOutlets(ctx, p.Tenant)
		if err != nil {
			return err
		}
		names, ids := map[uuid.UUID]string{}, []uuid.UUID{p.Outlet.ID}
		for _, o := range all {
			duty, ok := p.At(p.Business, o.ID)
			if o.BusinessID == p.Business.ID && o.ID != p.Outlet.ID && ok && slices.Contains(duty.Grant.Permissions(), access.StockWrite) {
				names[o.ID], ids = o.Name, append(ids, o.ID)
			}
		}
		rows, err := p.ListStockPace(ctx, dbgen.ListStockPaceParams{TenantID: p.Tenant, Outlets: ids})
		if err != nil {
			return err
		}
		type match struct{ name, unit string }
		type spare struct {
			outlet uuid.UUID
			n      money.Qty
		}
		most := map[match]spare{}
		for _, r := range rows {
			if r.OutletID == p.Outlet.ID {
				continue
			}
			x := paceOf(r)
			// Yang ditawarkan cuma satuan utuh di atas kebutuhan cabang itu sendiri.
			n, k := (x.Stock-x.level(x.Lead+coverDays))/1000*1000, match{strings.ToLower(r.Name), r.BaseUnit}
			if n > most[k].n {
				most[k] = spare{r.OutletID, n}
			}
		}
		for _, r := range rows {
			if r.OutletID != p.Outlet.ID {
				continue
			}
			if r.LeadDays != nil {
				out.Rules = append(out.Rules, contract.ReorderRule{ProductId: r.ID, UnitId: r.UnitID, LeadDays: int32(*r.LeadDays)})
			}
			x := paceOf(r)
			n := x.quantity()
			if n == 0 {
				continue
			}
			left := (int64(x.Stock) * x.Days) / int64(x.Sold)
			i := contract.PurchaseSuggestion{ProductId: r.ID, Name: r.Name, Unit: r.BaseUnit, Stock: r.Stock, Incoming: r.Incoming, LowStock: r.Low, Daily: money.Qty(up(int64(x.Sold), x.Days)), DaysLeft: &left, LeadDays: int32(x.Lead),
				Quantity: n, BuyUnitId: r.UnitID, BuyUnit: r.Unit, BuyCount: n / r.Factor * 1000, Supplier: r.Supplier}
			if p.Can(access.CostRead) && r.Cost > 0 {
				value, err := r.Cost.Times(n)
				if err != nil {
					return err
				}
				i.Estimate = &value
			}
			if o := most[match{strings.ToLower(r.Name), r.BaseUnit}]; o.n > 0 {
				name, give := names[o.outlet], min(o.n, n)
				i.SpareOutletId, i.SpareOutlet, i.Spare = &o.outlet, &name, &give
			}
			out.Items = append(out.Items, i)
		}
		slices.SortStableFunc(out.Items, func(a, b contract.PurchaseSuggestion) int { return cmp.Compare(*a.DaysLeft, *b.DaysLeft) })
		out.Requests, err = requests(ctx, p, nil)
		return err
	})
	return out, err
}

func requests(ctx context.Context, p *workspace.Place, id *uuid.UUID) ([]contract.PurchaseRequest, error) {
	rows, err := p.ListPurchaseRequests(ctx, dbgen.ListPurchaseRequestsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
	if err != nil {
		return nil, err
	}
	out, ids, by := make([]contract.PurchaseRequest, len(rows)), make([]uuid.UUID, len(rows)), map[uuid.UUID]int{}
	for i, r := range rows {
		ids[i], by[r.ID] = r.ID, i
		out[i] = contract.PurchaseRequest{Id: r.ID, Status: contract.PurchaseRequestStatus(r.Status), Note: r.Note, Asker: r.Asker, Mine: r.CreatedBy == p.Me(), CreatedAt: r.CreatedAt, Decider: r.Decider, DecidedAt: r.DecidedAt, DecisionNote: r.DecisionNote, PurchaseId: r.PurchaseID, Lines: []contract.PurchaseRequestLine{}}
	}
	lines, err := p.LoadPurchaseRequestLines(ctx, dbgen.LoadPurchaseRequestLinesParams{TenantID: p.Tenant, Ids: ids})
	for _, l := range lines {
		x := &out[by[l.RequestID]]
		x.Lines = append(x.Lines, contract.PurchaseRequestLine{ProductId: l.ProductID, Name: l.Name, Unit: l.Unit, Quantity: l.Quantity})
	}
	return out, err
}

func (s Service) SetReorderRule(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.ReorderRuleRequest) error {
	f := workspace.Form{}
	low := f.Count("low_stock", in.LowStock, "Isi angkanya. 0 berarti nggak pakai batas.")
	if in.LeadDays < 0 || in.LeadDays > 60 {
		f.Wrong("lead_days", "Isi 0 sampai 60 hari.")
	}
	if err := f.Err(); err != nil {
		return err
	}
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.StockWrite, access.PurchasesWrite), func(ctx context.Context, p *workspace.Place) error {
		if err := planOpen(p); err != nil {
			return err
		}
		set, err := product.Load(ctx, p, []uuid.UUID{id})
		if err != nil {
			return err
		}
		x := set[id]
		if x == nil || !x.Live() || !x.Tracked {
			return access.ErrNotFound
		}
		change := dbgen.SetLowStockParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, UnitID: in.UnitId}
		if low > 0 {
			change.Low = &low
		}
		n, err := p.SetLowStock(ctx, change)
		if err != nil {
			return err
		}
		if n == 0 {
			return problem.Field("unit_id", "Satuannya udah nggak ada. Pilih lagi.")
		}
		if err := p.SaveReorderRule(ctx, dbgen.SaveReorderRuleParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ProductID: id, UnitID: in.UnitId, LeadDays: int16(in.LeadDays)}); err != nil {
			return err
		}
		return p.Log(ctx, "plan.rule", id, nil, map[string]any{"name": x.Name, "low_stock": low, "lead_days": in.LeadDays})
	})
}

func (s Service) Ask(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.AskPurchaseRequest) (out contract.PurchaseRequest, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.StockWrite, access.PurchasesWrite), func(ctx context.Context, p *workspace.Place) error {
		if err := planOpen(p); err != nil {
			return err
		}
		id, err := workspace.Once(ctx, p, "plan.ask", key, in, func() (uuid.UUID, error) { return ask(ctx, p, in) })
		if err != nil {
			return err
		}
		got, err := requests(ctx, p, &id)
		if err != nil {
			return err
		}
		out = got[0]
		return nil
	})
	return out, err
}

func ask(ctx context.Context, p *workspace.Place, in contract.AskPurchaseRequest) (id uuid.UUID, err error) {
	f := workspace.Form{}
	note := f.Text("note", in.Note, 160, "")
	const message = "Pilih barang dan jumlahnya."
	if len(in.Lines) == 0 || len(in.Lines) > 200 {
		f.Wrong("lines", message)
	}
	ids := make([]uuid.UUID, len(in.Lines))
	for i, l := range in.Lines {
		ids[i] = l.ProductId
	}
	set, err := product.Load(ctx, p, ids)
	if err != nil {
		return id, err
	}
	id = uuid.New()
	lines := make([]dbgen.InsertPurchaseRequestLinesParams, 0, len(in.Lines))
	for i, l := range in.Lines {
		n, x := f.Qty("lines", l.Quantity, message), set[l.ProductId]
		if x == nil || !x.Live() || !x.Tracked || slices.Contains(ids[:i], l.ProductId) {
			f.Wrong("lines", message)
			continue
		}
		lines = append(lines, dbgen.InsertPurchaseRequestLinesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, RequestID: id, Position: int16(i), ProductID: x.ID, Name: x.Name, Unit: x.Unit, Quantity: n})
	}
	if err := f.Err(); err != nil {
		return id, err
	}
	have, err := requests(ctx, p, nil)
	if err != nil {
		return id, err
	}
	waiting := 0
	for _, r := range have {
		if r.Status == "pending" {
			waiting++
		}
	}
	if waiting >= maxPending {
		return id, problem.Rule("TOO_MANY", "Udah ada 20 pengajuan yang nunggu. Beresin dulu yang lama.")
	}
	if err := p.InsertPurchaseRequest(ctx, dbgen.InsertPurchaseRequestParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, Note: note, CreatedBy: p.Me()}); err != nil {
		return id, err
	}
	if err := workspace.Run(p.InsertPurchaseRequestLines(ctx, lines).Exec); err != nil {
		return id, err
	}
	return id, p.Log(ctx, "plan.ask", id, nil, map[string]any{"lines": len(lines)})
}

// decide dipanggil sesudah cabangnya dikunci, jadi dua orang yang menekan bersamaan cuma satu yang jadi.
func decide(ctx context.Context, p *workspace.Place, id uuid.UUID, status string, note *string, purchase *uuid.UUID) error {
	me := p.Me()
	n, err := p.DecidePurchaseRequest(ctx, dbgen.DecidePurchaseRequestParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Status: status, DecidedBy: &me, DecisionNote: note, PurchaseID: purchase})
	if err == nil && n == 0 {
		return problem.Rule("ALREADY_DONE", "Pengajuan ini udah diputusin.")
	}
	return err
}

func request(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.PurchaseRequest, error) {
	got, err := requests(ctx, p, &id)
	if err != nil {
		return contract.PurchaseRequest{}, err
	}
	if len(got) == 0 {
		return contract.PurchaseRequest{}, access.ErrNotFound
	}
	if got[0].Status != "pending" {
		return got[0], problem.Rule("ALREADY_DONE", "Pengajuan ini udah diputusin.")
	}
	return got[0], nil
}

// Approve membuat belanjaan biasa. Jumlah dan harganya boleh diubah penyetujunya, tapi barangnya cuma yang diajukan.
func (s Service) Approve(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.AddPurchaseRequest) (out contract.Purchase, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.PurchasesWrite), func(ctx context.Context, p *workspace.Place) error {
		if err := planOpen(p); err != nil {
			return err
		}
		r, err := request(ctx, p, id)
		if err != nil {
			return err
		}
		if r.Mine && !p.IsOwner() {
			return problem.Rule("NOT_ALLOWED", "Pengajuanmu harus disetujui orang lain.")
		}
		for i, l := range in.Lines {
			asked := slices.ContainsFunc(r.Lines, func(x contract.PurchaseRequestLine) bool { return x.ProductId == l.ProductId })
			if !asked || slices.ContainsFunc(in.Lines[:i], func(x contract.PurchaseLineInput) bool { return x.ProductId == l.ProductId }) {
				return problem.Field("lines", "Cuma barang yang diajuin yang bisa dibeli di sini.")
			}
		}
		purchase, err := add(ctx, p, in)
		if err != nil {
			return err
		}
		if err := decide(ctx, p, id, "approved", nil, &purchase); err != nil {
			return err
		}
		if err := p.Log(ctx, "plan.approve", id, nil, map[string]any{"purchase": purchase}); err != nil {
			return err
		}
		o, err := find(ctx, p, purchase)
		if err == nil {
			out = o.view()
		}
		return err
	})
	return out, err
}

// Reject juga dipakai pengaju buat membatalkan pengajuannya sendiri. Tetap boleh sesudah turun paket.
func (s Service) Reject(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.RejectPurchaseRequest) error {
	f := workspace.Form{}
	note := f.Text("note", in.Note, 160, "Kasih tahu alasannya.")
	if err := f.Err(); err != nil {
		return err
	}
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.StockWrite, access.PurchasesWrite), func(ctx context.Context, p *workspace.Place) error {
		r, err := request(ctx, p, id)
		if err != nil {
			return err
		}
		if !r.Mine && !p.Can(access.PurchasesWrite) {
			return problem.Forbidden
		}
		if err := decide(ctx, p, id, "rejected", &note, nil); err != nil {
			return err
		}
		return p.Log(ctx, "plan.reject", id, nil, map[string]any{"reason": note})
	})
}
