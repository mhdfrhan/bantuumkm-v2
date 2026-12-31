// Package orders mengurus kerjaan yang belum selesai di kasir: pesanan dapur, cucian, janji, servis, sewa, kiriman, produksi, proyek, dan pulsa.
//
// Uang, stok, harga, dan jejaknya dikerjakan di sini untuk semua kategori. Aturan yang cuma ada di satu kategori dijalankan di kamarnya
// lewat industry.Desk, di dalam transaksi yang sama, jadi tidak pernah ada uang yang masuk tanpa kerjaannya atau sebaliknya.
package orders

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/commission"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

const pageSize = 50

type Service struct {
	DB    *db.DB
	Rooms *industry.Set
	Sales sales.Service
	Box   *secret.Box
	Guard Guard
}

var (
	cancelled = problem.Rule("ALREADY_DONE", "Kerjaan ini udah dibatalin.")
	unpaid    = "NOT_PAID"
	noCash    = "Peranmu nggak pegang uang. Minta kasir yang terima."
)

// work adalah satu kerjaan yang sedang dibuka untuk diubah. Semuanya ditulis sekali di save.
type work struct {
	Service
	p    *workspace.Place
	o    dbgen.ListOrdersRow
	bill *sales.Bill
	// repaid berarti angka barisnya berubah, replaced berarti barangnya diganti semua.
	repaid, replaced bool
	details          map[string]string
	was              *uuid.UUID // petugas sebelum diubah
	facts            industry.Facts
	flow             industry.Flow
	way              *catalog.Flow // alur waktu kerjaannya dicatat, kosong berarti urutan lengkap kategorinya
	path             []string
	moves            []dbgen.InsertOrderStagesParams
	by               string // yang menekan kalau bukan karyawan: buyer atau auto
	units            product.Set
	skip             bool // orang, jam, dan barangnya tidak berubah, jadi bentroknya tidak dicek ulang
}

func (w *work) last() string    { return w.path[len(w.path)-1] }
func (w *work) at(s string) int { return slices.Index(w.path, s) }

// opened menjawab apakah tahap ini sudah dilewati atau sedang dijalani.
func (w *work) reached(s string) bool { return s != "" && w.at(w.o.Stage) >= w.at(s) }

func (s Service) blank(p *workspace.Place, module string) (*work, error) {
	flow, ok := s.Rooms.Flow(p.Outlet.GroupID, module)
	template, _ := catalog.FindTemplate(p.Business.TemplateID)
	path := template.Stages(module)
	if !ok || len(path) == 0 {
		return nil, problem.Forbidden
	}
	return &work{Service: s, p: p, flow: flow, path: path, details: map[string]string{}}, nil
}

// sees menjawab apakah orang ini boleh membuka satu kerjaan. Yang cuma boleh melihat miliknya tetap melihat yang belum ada petugasnya.
func sees(p *workspace.Place, o dbgen.ListOrdersRow) bool {
	switch p.Level(o.Module) {
	case access.None:
		return o.Module == "dapur" && p.On("dapur") && p.Can(access.SalesCreate)
	case access.Own:
		return o.AssigneeID == nil || *o.AssigneeID == p.Me()
	}
	return true
}

// any membaca satu kerjaan tanpa memeriksa izin. Cuma buat pembeli yang kuncinya sudah dicek dan petugas latar.
func (s Service) any(ctx context.Context, p *workspace.Place, id uuid.UUID) (dbgen.ListOrdersRow, error) {
	first, _ := workspace.ParsePage(nil)
	rows, err := p.ListOrders(ctx, dbgen.ListOrdersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: &id, Before: first.Before, BeforeID: first.ID, Size: 1})
	if err == nil && len(rows) == 0 {
		err = access.ErrNotFound
	}
	if err != nil {
		return dbgen.ListOrdersRow{}, err
	}
	return rows[0], nil
}

func (s Service) row(ctx context.Context, p *workspace.Place, id uuid.UUID) (dbgen.ListOrdersRow, error) {
	o, err := s.any(ctx, p, id)
	if err == nil && !sees(p, o) {
		return dbgen.ListOrdersRow{}, access.ErrNotFound
	}
	return o, err
}

func (s Service) load(ctx context.Context, p *workspace.Place, id uuid.UUID) (*work, error) {
	o, err := s.row(ctx, p, id)
	if err != nil {
		return nil, err
	}
	return s.build(ctx, p, o)
}

func (s Service) build(ctx context.Context, p *workspace.Place, o dbgen.ListOrdersRow) (*work, error) {
	w, err := s.blank(p, o.Module)
	if err != nil {
		return nil, err
	}
	w.o = o
	lines, err := p.LoadOrderLines(ctx, dbgen.LoadOrderLinesParams{TenantID: p.Tenant, Ids: []uuid.UUID{o.ID}})
	if err != nil {
		return nil, err
	}
	if w.bill, err = sales.Stored(lines, discountOf(o)); err != nil {
		return nil, err
	}
	w.details, err = s.open(o)
	w.way, w.was = wayOf(o.Flow), o.AssigneeID
	return w, err
}

func discountOf(o dbgen.ListOrdersRow) *contract.Discount {
	if o.DiscountKind == nil {
		return nil
	}
	return &contract.Discount{Kind: contract.DiscountKind(*o.DiscountKind), Value: *o.DiscountValue}
}

// room menjalankan aturan khas kategorinya di dalam transaksi ini.
func (w *work) room(ctx context.Context, fn func(context.Context, industry.Desk, industry.Room, *industry.Job) error) error {
	j, err := w.job(ctx)
	if err != nil {
		return err
	}
	return w.Rooms.Inside(ctx, w.p, func(ctx context.Context, d industry.Desk, r industry.Room) error { return fn(ctx, d, r, j) })
}

// know memuat catatan khas kategorinya: kiriman, yang sudah diambil, absen, jaminan, dan sejenisnya.
func (w *work) know(ctx context.Context) error {
	return w.Rooms.Inside(ctx, w.p, func(ctx context.Context, d industry.Desk, r industry.Room) error {
		all, err := d.Facts(ctx, r, []uuid.UUID{w.o.ID})
		if w.facts = (industry.Facts{}); err == nil && all[w.o.ID] != nil {
			w.facts = *all[w.o.ID]
		}
		return err
	})
}

func (w *work) job(ctx context.Context) (*industry.Job, error) {
	o := w.o
	j := &industry.Job{Facts: w.facts, ID: o.ID, Module: o.Module, Stage: o.Stage, Last: w.last(), Total: o.Total, Paid: o.Paid, Start: o.StartsAt, End: o.EndsAt, Hold: o.HoldUntil, Staff: o.AssigneeID, Details: w.details,
		StockMoved: o.StockOut, Now: time.Now(), Zone: w.p.Zone(), On: w.p.On, Meetings: meetings(w.details), SkipConflict: w.skip, OnSpot: w.skips("Disetujui")}
	if w.pack() {
		j.Package, j.Until = true, money.Day(w.details[until])
		j.Expired = j.Until < w.p.Today()
	}
	rows := w.lines()
	if o.Module == "sewa" {
		if err := w.stockOf(ctx); err != nil {
			return nil, err
		}
	}
	for _, l := range rows {
		x := industry.Line{Position: int(l.Position), Product: l.ProductID, Name: l.Name, Unit: l.Unit, Quantity: l.Quantity, Factor: l.Factor}
		if y := w.units[l.ProductID]; y != nil && y.Tracked {
			n := y.Quantity
			x.Owned = &n
		}
		j.Lines = append(j.Lines, x)
	}
	return j, nil
}

func (w *work) lines() []dbgen.LoadOrderLinesRow {
	if w.bill == nil {
		return nil
	}
	return w.bill.Rows(w.o.ID)
}

// stockOf memuat barang di kerjaan ini beserta bahannya.
func (w *work) stockOf(ctx context.Context) (err error) {
	if w.units != nil {
		return nil
	}
	ids := []uuid.UUID{}
	for _, l := range w.lines() {
		ids = append(ids, l.ProductID)
	}
	w.units, err = product.Load(ctx, w.p, ids)
	return err
}

// save menulis semua perubahannya sekaligus. Kalau ada yang lebih dulu mengubah, seluruhnya batal.
func (w *work) save(ctx context.Context) error {
	o := &w.o
	if w.replaced {
		if err := w.p.ClearOrderLines(ctx, dbgen.ClearOrderLinesParams{TenantID: w.p.Tenant, OrderID: o.ID}); err != nil {
			return err
		}
		if err := w.bill.Insert(ctx, w.p, o.ID, 0); err != nil {
			return err
		}
	} else if w.repaid {
		if err := w.bill.Save(ctx, w.p, o.ID); err != nil {
			return err
		}
	}
	plain, sealed, err := w.seal(o.ID, w.details)
	if err != nil {
		return err
	}
	if o.Ticks == nil {
		o.Ticks = []string{}
	}
	if err := workspace.Changed(w.p.SaveOrder(ctx, dbgen.SaveOrderParams{TenantID: w.p.Tenant, OutletID: w.p.Outlet.ID, ID: o.ID, Title: o.Title, CustomerID: o.CustomerID, CustomerName: o.CustomerName, Stage: o.Stage, StartsAt: o.StartsAt, EndsAt: o.EndsAt,
		HoldUntil: o.HoldUntil, AssigneeID: o.AssigneeID, InClass: o.InClass, Details: plain, SealedDetails: sealed, Ticks: o.Ticks, Total: o.Total, Extra: o.Extra, Paid: o.Paid, DiscountKind: o.DiscountKind, DiscountValue: o.DiscountValue,
		PriceGroupID: o.PriceGroupID, Approval: o.Approval, ApprovalReason: o.ApprovalReason, ApprovalBy: o.ApprovalBy, DecidedBy: o.DecidedBy, StockIn: o.StockIn, EarnedFrom: o.EarnedFrom, EarnedUntil: o.EarnedUntil, ClosedAt: o.ClosedAt,
		CancelledAt: o.CancelledAt, CancelledBy: o.CancelledBy, CancelReason: o.CancelReason, Charges: o.Charges, Materials: o.Materials, ExpectedVersion: o.Version})); err != nil {
		return err
	}
	if len(w.moves) > 0 {
		if err := workspace.Run(w.p.InsertOrderStages(ctx, w.moves).Exec); err != nil {
			return err
		}
	}
	if err := w.tellWorker(ctx); err != nil {
		return err
	}
	// Nota kasir punya komisi dan poinnya sendiri, dan produksi buat stok tidak ada uangnya.
	if o.SaleID != nil || o.Module == "produksi" {
		return nil
	}
	if err := sales.WorkPoints(ctx, w.p, o.ID); err != nil {
		return err
	}
	return commission.Worked(ctx, w.p, o.ID, o.AssigneeID, o.ClosedAt != nil && o.CancelledAt == nil)
}

/* Membaca */

// view menyusun kerjaan untuk layar. Modal tidak pernah ikut, dan alamat orang cuma untuk yang mengerjakannya.
func (s Service) view(ctx context.Context, p *workspace.Place, rows []dbgen.ListOrdersRow, strict bool) ([]contract.Order, error) {
	out, ids, at := make([]contract.Order, len(rows)), make([]uuid.UUID, len(rows)), map[uuid.UUID]int{}
	if len(rows) == 0 {
		return out, nil
	}
	for i, r := range rows {
		ids[i], at[r.ID] = r.ID, i
		x, err := s.head(p, r)
		if err != nil {
			return nil, err
		}
		out[i] = x
	}
	lines, err := p.LoadOrderLines(ctx, dbgen.LoadOrderLinesParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, l := range lines {
		x := &out[at[l.OrderID]]
		x.Lines = append(x.Lines, sales.LineOut(l))
	}
	trail, err := p.ListOrderStages(ctx, dbgen.ListOrderStagesParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, t := range trail {
		x := &out[at[t.OrderID]]
		x.Trail = append(x.Trail, contract.StageTime{Stage: t.Stage, At: t.CreatedAt})
	}
	if err := ingredients(ctx, p, rows, out, at); err != nil {
		return nil, err
	}
	var facts map[uuid.UUID]*industry.Facts
	err = s.Rooms.Inside(ctx, p, func(ctx context.Context, d industry.Desk, r industry.Room) error {
		facts, err = d.Facts(ctx, r, ids)
		return err
	})
	if err != nil && (strict || !(errors.Is(err, industry.ErrPaused) || errors.Is(err, industry.ErrUpdating))) {
		return nil, err
	}
	names, err := s.names(ctx, p, facts)
	if err != nil {
		return nil, err
	}
	for id, f := range facts {
		if i, ok := at[id]; ok && f != nil {
			own(&out[i], f, names)
		}
	}
	return out, nil
}

// ingredients menyebut bahan tiap produksi, jadi dari nomor produksinya ketahuan dibuat dari apa.
func ingredients(ctx context.Context, p *workspace.Place, rows []dbgen.ListOrdersRow, out []contract.Order, at map[uuid.UUID]int) error {
	ids := []uuid.UUID{}
	for _, r := range rows {
		if r.Module == "produksi" && r.StockOut {
			ids = append(ids, r.ID)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	used, err := p.ListOrderIngredients(ctx, dbgen.ListOrderIngredientsParams{TenantID: p.Tenant, Ids: ids})
	for _, u := range used {
		x := &out[at[u.OrderID]]
		if x.Ingredients == nil {
			x.Ingredients = &[]contract.OrderIngredient{}
		}
		*x.Ingredients = append(*x.Ingredients, contract.OrderIngredient{Name: u.Name, Unit: u.BaseUnit, Quantity: u.Quantity})
	}
	return err
}

func (s Service) names(ctx context.Context, p *workspace.Place, facts map[uuid.UUID]*industry.Facts) (map[uuid.UUID]string, error) {
	names, ids := map[uuid.UUID]string{}, []uuid.UUID{}
	for _, f := range facts {
		if f == nil {
			continue
		}
		for _, m := range slices.Concat(f.Shipments, f.Pickups, f.Returns) {
			if !slices.Contains(ids, m.Actor) {
				ids = append(ids, m.Actor)
			}
		}
	}
	if len(ids) == 0 {
		return names, nil
	}
	rows, err := p.ListMemberNames(ctx, dbgen.ListMemberNamesParams{TenantID: p.Tenant, Ids: ids})
	for _, r := range rows {
		names[r.ID] = r.DisplayName
	}
	return names, err
}

func (s Service) head(p *workspace.Place, r dbgen.ListOrdersRow) (contract.Order, error) {
	details, err := s.open(r)
	if err != nil {
		return contract.Order{}, err
	}
	template, _ := catalog.FindTemplate(p.Business.TemplateID)
	stages := walk(template.Stages(r.Module), wayOf(r.Flow), details)
	conceal(p, r, details)
	x := contract.Order{Id: r.ID, Module: r.Module, Number: r.Number, Title: r.Title, Stage: r.Stage, StartsAt: r.StartsAt, EndsAt: r.EndsAt, AssigneeId: r.AssigneeID, Assignee: r.Assignee, CustomerId: r.CustomerID, GroupId: r.PriceGroupID,
		Details: details, Ticks: r.Ticks, Total: r.Total, Extra: r.Extra, Charges: sales.Listed(r.Charges), Paid: r.Paid, Discount: discountOf(r), StockOut: r.StockOut, StockIn: r.StockIn, CreatedAt: r.CreatedAt, Version: r.Version, Flow: r.Flow, Stages: stages, Lines: []contract.SaleLine{}, Trail: []contract.StageTime{}}
	if x.Ticks == nil {
		x.Ticks = []string{}
	}
	if r.Customer != "" {
		x.Customer = &r.Customer
	}
	if r.HoldUntil != nil && r.HoldUntil.After(time.Now()) {
		x.HoldUntil = r.HoldUntil
	}
	if r.DepositDue > 0 {
		x.DepositDue = &r.DepositDue
	}
	if len(r.Planned) > 0 {
		x.Planned = &r.Planned
	}
	if x.SubscriptionId = r.SubscriptionID; len(r.Materials) > 0 {
		x.Materials = &r.Materials
	}
	if r.SaleID != nil {
		yes := true
		x.FromTill = &yes
	}
	if r.Approval != nil {
		x.Approval = &contract.OrderApproval{Status: contract.OrderApprovalStatus(*r.Approval), Reason: *r.ApprovalReason, Actor: workspace.Str(r.Asker), Approver: r.Decider}
	}
	if r.CancelledAt != nil {
		x.Cancelled = &contract.OrderCancelled{At: *r.CancelledAt, Actor: workspace.Str(r.Canceller), Reason: *r.CancelReason}
	}
	return x, nil
}

func moved(all []industry.Move, names map[uuid.UUID]string) *[]contract.OrderMove {
	if len(all) == 0 {
		return nil
	}
	out := make([]contract.OrderMove, len(all))
	for i, m := range all {
		out[i] = contract.OrderMove{At: m.At, Actor: names[m.Actor], Quantities: m.Quantity, Care: m.Care, Lost: m.Lost}
	}
	return &out
}

// own menambahkan catatan khas kategorinya.
func own(x *contract.Order, f *industry.Facts, names map[uuid.UUID]string) {
	x.Shipments, x.Pickups, x.Returns, x.ClassId, x.OriginId = moved(f.Shipments, names), moved(f.Pickups, names), moved(f.Returns, names), f.Class, f.Origin
	if f.Class != nil || f.Attended != nil {
		days := append([]money.Day{}, f.Attended...)
		x.Attended = &days
	}
	if len(f.Terms) > 0 {
		terms := make([]contract.Term, len(f.Terms))
		for i, t := range f.Terms {
			terms[i] = contract.Term{Name: t.Name, Amount: t.Amount}
		}
		x.Terms = &terms
	}
	if f.Revisions > 0 {
		x.Revisions = &f.Revisions
	}
	if f.Deposit != nil {
		x.Deposit = &contract.OrderDeposit{Amount: f.Deposit.Amount, Method: contract.OrderDepositMethod(f.Deposit.Method), Returned: f.Deposit.Returned}
	}
	if len(f.Rounds) > 0 {
		rounds := make([]contract.OrderRound, len(f.Rounds))
		for i, r := range f.Rounds {
			rounds[i] = contract.OrderRound{At: r.At, First: r.First, Lines: r.Lines}
		}
		x.Rounds = &rounds
	}
}

func (s Service) one(ctx context.Context, p *workspace.Place, id uuid.UUID, strict bool) (contract.Order, error) {
	r, err := s.row(ctx, p, id)
	if err != nil {
		return contract.Order{}, err
	}
	all, err := s.view(ctx, p, []dbgen.ListOrdersRow{r}, strict)
	if err != nil {
		return contract.Order{}, err
	}
	return all[0], nil
}

func (s Service) List(ctx context.Context, c workspace.Caller, at workspace.At, module string, open bool, cursor *string) (out contract.OrderPage, err error) {
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OrdersRead), func(ctx context.Context, p *workspace.Place) error {
		level := p.Level(module)
		if level == access.None {
			return problem.Forbidden
		}
		if _, err := s.blank(p, module); err != nil {
			return err
		}
		q := dbgen.ListOrdersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, Module: &module, Open: &open, Before: page.Before, BeforeID: page.ID, Size: pageSize}
		if me := p.Me(); level == access.Own {
			q.OnlyBy = &me
		}
		rows, err := p.ListOrders(ctx, q)
		if err != nil {
			return err
		}
		if n := len(rows); n > 0 {
			out.Next = workspace.Next(n == pageSize, rows[n-1].CreatedAt, rows[n-1].ID)
		}
		out.Items, err = s.view(ctx, p, rows, true)
		return err
	})
	return out, err
}

func (s Service) Get(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) (out contract.Order, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OrdersRead, access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		out, err = s.one(ctx, p, id, false)
		return err
	})
	return out, err
}

/* Isian pribadi */

func purpose(p uuid.UUID, id uuid.UUID) string {
	return sales.OrderPurpose(p, id)
}

// private adalah isian yang disimpan terenkripsi: alamat orang dan nomor tujuannya.
func private(t catalog.Template, key string) bool {
	switch key {
	case "kirim", "tujuan", "khas.alamat", "khas.tempat", "khas.tujuan":
		return true
	case "khas.acara":
		return t.Own(key) == "teks"
	}
	return false
}

func (w *work) seal(id uuid.UUID, all map[string]string) (plain, sealed []byte, err error) {
	template, _ := catalog.FindTemplate(w.p.Business.TemplateID)
	open, hidden := map[string]string{}, map[string]string{}
	for k, v := range all {
		if private(template, k) {
			hidden[k] = v
		} else {
			open[k] = v
		}
	}
	if plain, err = json.Marshal(open); err != nil || len(hidden) == 0 {
		return plain, nil, err
	}
	raw, err := json.Marshal(hidden)
	return plain, w.Box.Seal(purpose(w.p.Tenant, id), raw), err
}

func (s Service) open(o dbgen.ListOrdersRow) (map[string]string, error) {
	out := map[string]string{}
	if err := json.Unmarshal(o.Details, &out); err != nil {
		return nil, err
	}
	if o.SealedDetails == nil {
		return out, nil
	}
	raw, err := s.Box.Open(purpose(o.TenantID, o.ID), o.SealedDetails)
	if err != nil {
		return nil, err
	}
	return out, json.Unmarshal(raw, &out)
}

// conceal menyembunyikan alamat dari yang tidak mengerjakannya, dan nomor tujuan sesudah tidak diperlukan lagi.
func conceal(p *workspace.Place, o dbgen.ListOrdersRow, details map[string]string) {
	template, _ := catalog.FindTemplate(p.Business.TemplateID)
	level := p.Level(o.Module)
	mine := o.AssigneeID != nil && *o.AssigneeID == p.Me()
	trusted := level >= access.Edit || (level == access.Own && mine)
	for k, v := range details {
		if !private(template, k) {
			continue
		}
		if k == "tujuan" {
			if !trusted || o.ClosedAt != nil {
				details[k] = masked(v)
			}
		} else if !trusted {
			delete(details, k)
		}
	}
}

func masked(s string) string {
	r := []rune(s)
	keep := min(4, len(r)/3)
	for i := range r[:len(r)-keep] {
		if r[i] != ' ' {
			r[i] = '•'
		}
	}
	return string(r)
}
