package orders

import (
	"context"
	"encoding/json"
	"errors"
	"net/netip"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

// Pesan dari meja. Pembelinya nggak punya akun, jadi yang dia kirim cuma permintaan. Harga, stok, dan dapurnya baru
// disentuh waktu staf menyetujui.
const (
	tablePlan     = "pesan_meja"
	tableLink     = "table.link"
	tableCodeSize = 26
	tableAge      = 2 * time.Hour
	perTable      = 5
	perOutlet     = 100
	mostLines     = 30
	mostEach      = 99
)

var (
	noTable     = problem.New(404, "TABLE_NOT_FOUND", "Kode mejanya udah nggak dipakai. Minta tolong pelayannya, ya.")
	tableClosed = problem.Rule("TABLE_CLOSED", "Lagi nggak terima pesanan dari sini. Panggil pelayannya, ya.")
	repriced    = problem.Rule("TOTAL_CHANGED", "Harganya barusan berubah. Cek lagi totalnya, ya.")
)

func (s Service) tableCode(tenant, outlet uuid.UUID, number int, generation int32) string {
	raw, _ := json.Marshal([]any{tenant, outlet, number, generation})
	return s.Box.Derive("table", string(raw), tableCodeSize)
}

// seats adalah meja yang ada di denah sekarang beserta nama areanya.
func (s Service) seats(ctx context.Context, p *workspace.Place) (map[int]string, error) {
	setup, err := (&work{Service: s, p: p}).setup(ctx)
	out := map[int]string{}
	for _, a := range setup.Areas {
		for _, n := range a.Tables {
			out[n] = a.Name
		}
	}
	return out, err
}

func hasTables(p *workspace.Place) bool {
	return p.Outlet.GroupID == "fnb" && p.On(kitchen) && p.On(table)
}

/* Pembeli */

type seat struct {
	dbgen.FindTableLinkRow
	owner uuid.UUID
}

func (s Service) seat(ctx context.Context, code string) (x seat, err error) {
	if code = strings.ToUpper(strings.TrimSpace(code)); len(code) != tableCodeSize {
		return x, noTable
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		x.FindTableLinkRow, err = q.FindTableLink(ctx, s.Box.Fingerprint(tableLink, code))
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return x, noTable
	}
	if err != nil {
		return x, err
	}
	err = s.DB.Public(ctx, x.TenantID, func(q *dbgen.Queries) error {
		id, err := q.FindBusinessOwner(ctx, dbgen.FindBusinessOwnerParams{TenantID: x.TenantID, BusinessID: x.BusinessID})
		if err == nil {
			x.owner = *id
		}
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return x, noTable
	}
	return x, err
}

// at membaca usahanya dengan izin pemiliknya, dan cuma membaca. Semua sebab tutup dijawab sama, jadi pembeli tidak tahu urusan paketnya.
func (s Service) at(ctx context.Context, x seat, c workspace.Caller, fn func(context.Context, *workspace.Place) error) error {
	c.User = x.owner
	err := workspace.OpenOutlet(ctx, s.DB, c, workspace.At{Tenant: x.TenantID, Business: x.BusinessID, Outlet: x.OutletID}, workspace.Read(access.CatalogRead), func(ctx context.Context, p *workspace.Place) error {
		if !hasTables(p) || p.Plan.Locked(tablePlan, p.Business.Template) != nil || p.Writable() != nil {
			return tableClosed
		}
		open, err := p.FindTableSettings(ctx, dbgen.FindTableSettingsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if errors.Is(err, pgx.ErrNoRows) || err == nil && !open {
			return tableClosed
		}
		if err != nil {
			return err
		}
		seats, err := s.seats(ctx, p)
		if closed(err) {
			return tableClosed
		}
		if err != nil {
			return err
		}
		if _, ok := seats[int(x.TableNumber)]; !ok {
			return noTable
		}
		return fn(ctx, p)
	})
	if errors.Is(err, access.ErrNotFound) || errors.Is(err, problem.Forbidden) {
		return noTable
	}
	return err
}

// sellable menjawab apakah satu satuannya masih bisa dibuat sekarang.
func sellable(p *workspace.Place, set product.Set, x *product.Product, u dbgen.LoadUnitsRow) bool {
	if !x.Live() || x.Row.Kind == "ingredient" {
		return false
	}
	needs, err := set.Needs([]product.Part{{ID: x.ID, Qty: u.Factor}}, p.On("resep"))
	return err == nil && stock.Enough(p, needs) == nil
}

func (s Service) TableMenu(ctx context.Context, c workspace.Caller, code string) (out contract.TableMenu, err error) {
	out.Items = []contract.MenuItem{}
	x, err := s.seat(ctx, code)
	if err != nil {
		return out, err
	}
	err = s.at(ctx, x, c, func(ctx context.Context, p *workspace.Place) error {
		out.Business, out.Outlet, out.Table, out.Charges = p.Business.Name, p.Outlet.Name, int32(x.TableNumber), p.Business.ChargeRules()
		ids, err := p.ListMenuIDs(ctx, dbgen.ListMenuIDsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return err
		}
		set, err := product.Load(ctx, p, ids)
		if err != nil {
			return err
		}
		terms := product.Terms{Today: p.Today()}
		for _, id := range ids {
			y := set[id]
			item := contract.MenuItem{Id: id, Name: y.Name, Units: []contract.MenuUnit{}}
			if y.Row.Category != nil {
				item.Category = *y.Row.Category
			}
			for _, u := range y.Units {
				if sellable(p, set, y, u) {
					price, _ := y.Price(u, 1000, terms)
					item.Units = append(item.Units, contract.MenuUnit{Id: u.ID, Name: u.Name, Price: price})
				}
			}
			if len(item.Units) > 0 {
				out.Items = append(out.Items, item)
			}
		}
		return nil
	})
	return out, err
}

func state(r dbgen.FindTableRequestRow, lines []dbgen.LoadTableRequestLinesRow) contract.TableOrderState {
	out := contract.TableOrderState{Id: r.ID, Status: contract.TableOrderStateStatus(r.Status), Reason: r.Reason, Total: r.Total, At: r.CreatedAt, Lines: tableLines(lines)}
	if r.Status == "pending" && time.Since(r.CreatedAt) > tableAge {
		out.Status = "expired"
	}
	return out
}

func tableLines(rows []dbgen.LoadTableRequestLinesRow) []contract.TableOrderLine {
	out := make([]contract.TableOrderLine, len(rows))
	for i, l := range rows {
		out[i] = contract.TableOrderLine{Name: l.Name, Unit: l.Unit, Quantity: int32(l.Quantity), Total: l.Total, Note: l.Note}
	}
	return out
}

func findRequest(ctx context.Context, q *dbgen.Queries, tenant, outlet, id uuid.UUID) (r dbgen.FindTableRequestRow, lines []dbgen.LoadTableRequestLinesRow, err error) {
	if r, err = q.FindTableRequest(ctx, dbgen.FindTableRequestParams{TenantID: tenant, OutletID: outlet, ID: id}); err != nil {
		return r, nil, err
	}
	lines, err = q.LoadTableRequestLines(ctx, dbgen.LoadTableRequestLinesParams{TenantID: tenant, Ids: []uuid.UUID{id}})
	return r, lines, err
}

func (s Service) TableOrder(ctx context.Context, code string, id uuid.UUID) (out contract.TableOrderState, err error) {
	x, err := s.seat(ctx, code)
	if err != nil {
		return out, err
	}
	err = s.DB.Public(ctx, x.TenantID, func(q *dbgen.Queries) error {
		r, lines, err := findRequest(ctx, q, x.TenantID, x.OutletID, id)
		if errors.Is(err, pgx.ErrNoRows) || err == nil && r.TableNumber != x.TableNumber {
			return access.ErrNotFound
		}
		out = state(r, lines)
		return err
	})
	return out, err
}

func cartOf(lines []dbgen.LoadTableRequestLinesRow) contract.Cart {
	out := contract.Cart{Lines: make([]contract.CartLine, len(lines))}
	for i, l := range lines {
		out.Lines[i] = contract.CartLine{ProductId: l.ProductID, UnitId: l.UnitID, Quantity: strconv.Itoa(int(l.Quantity))}
		if l.Note != "" {
			out.Lines[i].Note = &l.Note
		}
	}
	return out
}

// SendTable menyimpan permintaannya tanpa mengunci cabangnya, jadi pembeli yang iseng tidak bisa membuat kasir antre.
func (s Service) SendTable(ctx context.Context, c workspace.Caller, ip netip.Addr, in contract.SendTableOrderRequest) (out contract.TableOrderState, err error) {
	f := workspace.Form{}
	lines := make([]dbgen.LoadTableRequestLinesRow, len(in.Lines))
	if len(lines) == 0 || len(lines) > mostLines {
		f.Wrong("lines", "Pilih menunya dulu, paling banyak 30 macam.")
	}
	for i, l := range in.Lines {
		if l.Quantity < 1 || l.Quantity > mostEach {
			f.Wrong("lines", "Jumlahnya 1 sampai 99.")
			break
		}
		lines[i] = dbgen.LoadTableRequestLinesRow{RequestID: in.Id, ProductID: l.ProductId, UnitID: l.UnitId, Quantity: int16(l.Quantity), Note: f.Text("lines", l.Note, 100, "")}
	}
	if in.Id == uuid.Nil {
		f.Wrong("id", "Muat ulang halamannya, ya.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	x, err := s.seat(ctx, in.Code)
	if err != nil {
		return out, err
	}
	if _, err := s.Guard.Attempt(ctx, "table_order", x.OutletID.String()+"/"+strconv.Itoa(int(x.TableNumber)), ip); err != nil {
		return out, err
	}
	// Kiriman ulang karena sinyal putus dijawab dengan yang sudah tersimpan.
	if had, err := s.TableOrder(ctx, in.Code, in.Id); err == nil || !errors.Is(err, access.ErrNotFound) {
		return had, err
	}
	var total money.Rupiah
	err = s.at(ctx, x, c, func(ctx context.Context, p *workspace.Place) error {
		b, err := sales.Price(ctx, p, cartOf(lines), product.Terms{Today: p.Today()})
		if err != nil {
			return err
		}
		if err := b.Check(p); err != nil {
			return err
		}
		if total, err = dueOf(p, kitchen, b.Total()); err != nil {
			return err
		}
		if total.String() != in.Total {
			return repriced
		}
		parts := []product.Part{}
		for i, r := range b.Rows(in.Id) {
			y, u, ok := b.Set().Unit(lines[i].ProductID, lines[i].UnitID)
			if !ok || !sellable(p, b.Set(), y, u) {
				return problem.Rule("OUT_OF_STOCK", r.Name+" barusan habis. Pilih yang lain, ya.")
			}
			lines[i].Name, lines[i].Unit, lines[i].Total = r.Name, r.Unit, r.Total
			parts = append(parts, product.Part{ID: y.ID, Qty: u.Factor * money.Qty(lines[i].Quantity)})
		}
		needs, err := b.Set().Needs(parts, p.On("resep"))
		if err != nil {
			return err
		}
		if stock.Enough(p, needs) != nil {
			return problem.Rule("OUT_OF_STOCK", "Stoknya nggak cukup buat sebanyak itu. Kurangi dulu, ya.")
		}
		return nil
	})
	if err != nil {
		return out, err
	}
	err = s.DB.Public(ctx, x.TenantID, func(q *dbgen.Queries) error {
		// Kuncinya cuma antar permintaan meja di cabang ini.
		if err := q.LockPlace(ctx, uuid.NewSHA1(x.OutletID, []byte("table_requests"))); err != nil {
			return err
		}
		_, _, err := findRequest(ctx, q, x.TenantID, x.OutletID, in.Id)
		if err == nil || !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		n, err := q.CountTableRequests(ctx, dbgen.CountTableRequestsParams{TenantID: x.TenantID, OutletID: x.OutletID, TableNumber: x.TableNumber, After: time.Now().Add(-tableAge)})
		if err != nil {
			return err
		}
		if n.Here >= perTable || n.Outlet >= perOutlet {
			return problem.Rule("TOO_MANY", "Pesanan dari meja ini masih banyak yang nunggu. Tunggu dijawab dulu, ya.")
		}
		if err := q.InsertTableRequest(ctx, dbgen.InsertTableRequestParams{TenantID: x.TenantID, BusinessID: x.BusinessID, OutletID: x.OutletID, ID: in.Id, TableNumber: x.TableNumber, Total: total}); err != nil {
			return err
		}
		rows := make([]dbgen.InsertTableRequestLinesParams, len(lines))
		for i, l := range lines {
			rows[i] = dbgen.InsertTableRequestLinesParams{TenantID: x.TenantID, RequestID: in.Id, Position: int16(i), ProductID: l.ProductID, UnitID: l.UnitID, Name: l.Name, Unit: l.Unit, Quantity: l.Quantity, Total: l.Total, Note: l.Note}
		}
		return workspace.Run(q.InsertTableRequestLines(ctx, rows).Exec)
	})
	if err != nil {
		return out, err
	}
	return s.TableOrder(ctx, in.Code, in.Id)
}

/* Staf */

func tableOpen(p *workspace.Place) error {
	if !hasTables(p) {
		return problem.Forbidden
	}
	if x := p.Plan.Locked(tablePlan, p.Business.Template); x != nil {
		return plan.NeedsPlan(x)
	}
	return nil
}

func (s Service) TableOrders(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.TableOrders, err error) {
	out.Items = []contract.TableOrderRequestView{}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.SalesCreate, access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := tableOpen(p); err != nil {
			return err
		}
		if out.Open, err = p.FindTableSettings(ctx, dbgen.FindTableSettingsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID}); err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		links, err := p.ListTableLinks(ctx, dbgen.ListTableLinksParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return err
		}
		out.Ready = len(links) > 0
		seats, err := s.seats(ctx, p)
		if err != nil && !closed(err) {
			return err
		}
		rows, err := p.ListTableRequests(ctx, dbgen.ListTableRequestsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, After: time.Now().Add(-tableAge)})
		if err != nil {
			return err
		}
		ids := make([]uuid.UUID, len(rows))
		for i, r := range rows {
			ids[i] = r.ID
		}
		all, err := p.LoadTableRequestLines(ctx, dbgen.LoadTableRequestLinesParams{TenantID: p.Tenant, Ids: ids})
		if err != nil {
			return err
		}
		by := map[uuid.UUID][]dbgen.LoadTableRequestLinesRow{}
		for _, l := range all {
			by[l.RequestID] = append(by[l.RequestID], l)
		}
		for _, r := range rows {
			x := contract.TableOrderRequestView{Id: r.ID, Table: int32(r.TableNumber), Area: seats[int(r.TableNumber)], Status: contract.TableOrderRequestViewStatus(r.Status), At: r.CreatedAt, Total: r.Total, Reason: r.Reason, Decider: r.Decider, Lines: tableLines(by[r.ID])}
			if r.Status == "pending" {
				if b, err := sales.Price(ctx, p, cartOf(by[r.ID]), product.Terms{Today: p.Today()}); err == nil {
					n, err := dueOf(p, kitchen, b.Total())
					if err != nil {
						return err
					}
					x.CurrentTotal = &n
				}
			}
			out.Items = append(out.Items, x)
		}
		return nil
	})
	return out, err
}

func (s Service) OpenTables(ctx context.Context, c workspace.Caller, at workspace.At, open bool) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate, access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		// Menutup selalu boleh, juga sesudah turun paket.
		if err := tableOpen(p); err != nil && open {
			return err
		}
		if err := p.SaveTableSettings(ctx, dbgen.SaveTableSettingsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, IsOpen: open}); err != nil {
			return err
		}
		if open {
			return p.Log(ctx, "table.open", p.Outlet.ID, nil, nil)
		}
		return p.Log(ctx, "table.close", p.Outlet.ID, nil, nil)
	})
}

func seatName(n int16) string { return "Meja " + strconv.Itoa(int(n)) }

func undecided(ctx context.Context, p *workspace.Place, id uuid.UUID) (dbgen.FindTableRequestRow, []dbgen.LoadTableRequestLinesRow, error) {
	r, lines, err := findRequest(ctx, p.Queries, p.Tenant, p.Outlet.ID, id)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		err = access.ErrNotFound
	case err == nil && r.Status != "pending":
		err = problem.Rule("ALREADY_DONE", "Permintaan ini udah dijawab.")
	}
	return r, lines, err
}

func (s Service) ApproveTable(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.ApproveTableOrderRequest) (out contract.TableOrderResult, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate, access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := tableOpen(p); err != nil {
			return err
		}
		r, lines, err := undecided(ctx, p, id)
		if err != nil {
			return err
		}
		if time.Since(r.CreatedAt) > tableAge {
			return problem.Rule("TOO_LATE", "Udah lewat 2 jam, jadi nggak bisa disetujui. Tanya lagi pembelinya, ya.")
		}
		cart := cartOf(lines)
		b, err := sales.Price(ctx, p, cart, product.Terms{Today: p.Today()})
		if err != nil {
			return err
		}
		if err := b.Check(p); err != nil {
			return err
		}
		total, err := dueOf(p, kitchen, b.Total())
		if err != nil {
			return err
		}
		if total.String() != in.Total {
			return repriced
		}
		details := map[string]string{table: seatName(r.TableNumber)}
		way, err := p.LaterFlow(nil)
		if err != nil {
			var x *problem.Problem
			if !errors.As(err, &x) || x.Code != "NOT_PAID" {
				return err
			}
			held, err := s.Sales.HoldFor(ctx, p, contract.HoldCartRequest{Name: seatName(r.TableNumber), Cart: cart, Details: &details})
			if err != nil {
				return err
			}
			out.HeldId = &held
		} else if out.OrderId, err = s.toKitchen(ctx, p, int(r.TableNumber), b, cart, &details, way); err != nil {
			return err
		}
		me := p.Me()
		n, err := p.DecideTableRequest(ctx, dbgen.DecideTableRequestParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Status: "approved", DecidedBy: &me, OrderID: out.OrderId, HeldID: out.HeldId})
		if err := workspace.Changed(n, err); err != nil {
			return err
		}
		return p.Log(ctx, "table.approve", id, nil, map[string]any{"name": seatName(r.TableNumber), "total": total})
	})
	return out, err
}

func (s Service) RejectTable(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.RejectPurchaseRequest) error {
	f := workspace.Form{}
	reason := f.Text("note", in.Note, 160, "Kasih tahu alasannya, pembelinya bakal baca.")
	if err := f.Err(); err != nil {
		return err
	}
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate, access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if !hasTables(p) {
			return problem.Forbidden
		}
		r, _, err := undecided(ctx, p, id)
		if err != nil {
			return err
		}
		me := p.Me()
		n, err := p.DecideTableRequest(ctx, dbgen.DecideTableRequestParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Status: "rejected", DecidedBy: &me, Reason: &reason})
		if err := workspace.Changed(n, err); err != nil {
			return err
		}
		return p.Log(ctx, "table.reject", id, nil, map[string]any{"name": seatName(r.TableNumber), "reason": reason})
	})
}

/* Kode meja */

func (s Service) codes(ctx context.Context, p *workspace.Place) (contract.TableCodes, error) {
	out := contract.TableCodes{Items: []contract.TableCode{}}
	seats, err := s.seats(ctx, p)
	if err != nil {
		return out, err
	}
	links, err := p.ListTableLinks(ctx, dbgen.ListTableLinksParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
	live := map[int]int32{}
	for _, l := range links {
		live[int(l.TableNumber)] = l.Live
	}
	for n, area := range seats {
		x := contract.TableCode{Table: int32(n), Area: area}
		if live[n] > 0 {
			code := s.tableCode(p.Tenant, p.Outlet.ID, n, live[n])
			x.Code = &code
		}
		out.Items = append(out.Items, x)
	}
	slices.SortFunc(out.Items, func(a, b contract.TableCode) int { return int(a.Table - b.Table) })
	return out, err
}

func arranges(p *workspace.Place) error {
	if p.Level("kasir") < access.Edit {
		return problem.Forbidden
	}
	return tableOpen(p)
}

func (s Service) TableCodes(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.TableCodes, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := arranges(p); err != nil {
			return err
		}
		out, err = s.codes(ctx, p)
		return err
	})
	return out, err
}

func (s Service) RenewTableCodes(ctx context.Context, c workspace.Caller, at workspace.At, tables []int32) (out contract.TableCodes, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := arranges(p); err != nil {
			return err
		}
		seats, err := s.seats(ctx, p)
		if err != nil {
			return err
		}
		links, err := p.ListTableLinks(ctx, dbgen.ListTableLinksParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return err
		}
		last := map[int]int32{}
		for _, l := range links {
			last[int(l.TableNumber)] = l.Last
		}
		slices.Sort(tables)
		tables = slices.Compact(tables)
		if len(tables) == 0 || len(tables) > maxTables || slices.ContainsFunc(tables, func(n int32) bool { _, ok := seats[int(n)]; return !ok }) {
			return problem.Field("tables", "Pilih meja yang ada di denahmu.")
		}
		if err := p.RevokeTableLinks(ctx, dbgen.RevokeTableLinksParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Tables: tables}); err != nil {
			return err
		}
		for _, n := range tables {
			next := last[int(n)] + 1
			code := s.tableCode(p.Tenant, p.Outlet.ID, int(n), next)
			if err := p.InsertTableLink(ctx, dbgen.InsertTableLinkParams{CodeHash: s.Box.Fingerprint(tableLink, code), TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, TableNumber: int16(n), Generation: next}); err != nil {
				return err
			}
		}
		if err := p.Log(ctx, "table.codes", p.Outlet.ID, nil, map[string]any{"tables": len(tables)}); err != nil {
			return err
		}
		out, err = s.codes(ctx, p)
		return err
	})
	return out, err
}
