package sales

import (
	"context"
	"errors"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

/* Barang yang dibawa sales keliling atau dititip ke warung. Stoknya keluar waktu dibawa, notanya lahir waktu dicek. */

const carryBoard = "pesanan"

var lockedPrice = "Harga waktu dibawa"

func carries(ctx context.Context, p *workspace.Place, id *uuid.UUID) (out contract.CarryList, err error) {
	rows, err := p.ListCarries(ctx, dbgen.ListCarriesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
	out.Items = make([]contract.Carry, len(rows))
	if err != nil || len(rows) == 0 {
		return out, err
	}
	ids, at := make([]uuid.UUID, len(rows)), map[uuid.UUID]int{}
	for i, r := range rows {
		ids[i], at[r.ID] = r.ID, i
		out.Items[i] = contract.Carry{Id: r.ID, Number: r.Number, Flow: r.Flow, MemberId: r.MemberID, CustomerId: r.CustomerID, Holder: r.Holder, Note: r.Note, Actor: r.Actor, CreatedAt: r.CreatedAt, EndedAt: r.EndedAt, Version: r.Version,
			Lines: []contract.CarryLine{}, Checks: []contract.CarryCheck{}}
	}
	lines, err := p.LoadCarryLines(ctx, dbgen.LoadCarryLinesParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return out, err
	}
	for _, l := range lines {
		x := &out.Items[at[l.CarryID]]
		x.Lines = append(x.Lines, contract.CarryLine{ProductId: l.ProductID, Name: l.Name, Unit: l.Unit, Price: l.Price, Quantity: l.Quantity, Sold: l.Sold, Returned: l.Returned, Lost: l.Lost})
	}
	checks, err := p.ListCarryChecks(ctx, dbgen.ListCarryChecksParams{TenantID: p.Tenant, Ids: ids})
	for _, k := range checks {
		x := &out.Items[at[k.CarryID]]
		x.Checks = append(x.Checks, contract.CarryCheck{At: k.CreatedAt, Actor: k.Actor, SaleId: k.SaleID, Number: k.Number, Total: k.Total, Reason: k.Reason})
	}
	return out, err
}

func carry(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.Carry, error) {
	all, err := carries(ctx, p, &id)
	if err != nil {
		return contract.Carry{}, err
	}
	if len(all.Items) == 0 {
		return contract.Carry{}, access.ErrNotFound
	}
	return all.Items[0], nil
}

func (s Service) Carries(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.CarryList, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OrdersRead), func(ctx context.Context, p *workspace.Place) error {
		if p.Level(carryBoard) < access.Edit {
			return problem.Forbidden
		}
		out, err = carries(ctx, p, nil)
		return err
	})
	return out, err
}

// Carry mencatat barang yang dibawa. Harganya dikunci di sini, dan siapa yang boleh menawar memakai batas yang sama dengan kasir.
func (s Service) Carry(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.CarryInput) (out contract.Carry, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if p.Level(carryBoard) < access.Edit {
			return problem.Forbidden
		}
		id, err := workspace.Once(ctx, p, "carry.add", key, in, func() (uuid.UUID, error) { return carryOut(ctx, p, in) })
		if err != nil {
			return err
		}
		out, err = carry(ctx, p, id)
		return err
	})
	return out, err
}

func carryOut(ctx context.Context, p *workspace.Place, in contract.CarryInput) (id uuid.UUID, err error) {
	i := slices.IndexFunc(p.Flows(), func(f catalog.Flow) bool { return f.Key == in.Flow && f.Carry != "" })
	if i < 0 {
		return id, workspace.NotOurFlow
	}
	way := p.Flows()[i]
	if err := p.Sells(way); err != nil {
		return id, err
	}
	f, holder := workspace.Form{}, ""
	note := f.Text("note", in.Note, 160, "")
	if way.Carry == "sales" {
		in.CustomerId = nil
		if in.MemberId == nil {
			f.Wrong("member_id", "Pilih dulu siapa yang bawa.")
		} else if m, err := p.FindAssignee(ctx, dbgen.FindAssigneeParams{TenantID: p.Tenant, ID: *in.MemberId, BusinessID: p.Business.ID, OutletID: p.Outlet.ID}); errors.Is(err, pgx.ErrNoRows) {
			f.Wrong("member_id", "Pilih dari daftar karyawan.")
		} else if err != nil {
			return id, err
		} else {
			holder = m.DisplayName
		}
	} else {
		in.MemberId = nil
		if in.CustomerId == nil {
			f.Wrong("customer_id", "Pilih dulu warungnya.")
		} else if c, err := p.LockCustomer(ctx, dbgen.LockCustomerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: *in.CustomerId}); errors.Is(err, pgx.ErrNoRows) {
			f.Wrong("customer_id", "Pilih dari daftar pelanggan.")
		} else if err != nil {
			return id, err
		} else {
			holder = c.Name
		}
	}
	const message = "Pilih barang dan jumlahnya."
	if len(in.Lines) == 0 || len(in.Lines) > 200 {
		f.Wrong("lines", message)
	}
	if err := f.Err(); err != nil {
		return id, err
	}
	ids := make([]uuid.UUID, len(in.Lines))
	for i, l := range in.Lines {
		ids[i] = l.ProductId
	}
	set, err := product.Load(ctx, p, ids)
	if err != nil {
		return id, err
	}
	cart := contract.Cart{CustomerId: in.CustomerId, Lines: make([]contract.CartLine, len(in.Lines))}
	for i, l := range in.Lines {
		x := set[l.ProductId]
		if x == nil || !x.Live() || !x.Tracked || len(x.Units) == 0 || slices.Contains(ids[:i], l.ProductId) {
			return id, badLine(message)
		}
		cart.Lines[i] = contract.CartLine{ProductId: l.ProductId, UnitId: x.Units[0].ID, Quantity: l.Quantity}
		if l.Price != nil && *l.Price != "" {
			cart.Lines[i].Price, cart.Lines[i].Reason = l.Price, &lockedPrice
		}
	}
	b, err := compose(ctx, p, cart)
	if err != nil {
		return id, err
	}
	// Beli minimal dan bonus barang berlaku per nota, jadi tidak ikut dikunci. Yang dikunci cuma harga satuannya.
	for i := range b.lines {
		l := &b.lines[i]
		l.BilledQuantity = nil
		if l.PriceKind == "gift" {
			l.PriceKind = "normal"
		}
		if l.Price == 0 {
			return id, badLine("Harga " + l.Name + " masih kosong.")
		}
		if err := l.reprice(); err != nil {
			return id, err
		}
	}
	if err := b.recount(nil); err != nil {
		return id, err
	}
	if err := b.check(p); errors.Is(err, approvalNeeded) {
		return id, problem.RuleField("APPROVAL_NEEDED", "Harganya kelewat murah buat peranmu. Minta pemilik yang catat, ya.", "lines", "Kelewat murah.")
	} else if err != nil {
		return id, err
	}
	number, err := workspace.Number(ctx, p, "B")
	if err != nil {
		return id, err
	}
	id = uuid.New()
	if err := p.InsertCarry(ctx, dbgen.InsertCarryParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, Number: number, Flow: way.Key, MemberID: in.MemberId, CustomerID: in.CustomerId, Note: note, CreatedBy: p.Me()}); err != nil {
		return id, err
	}
	rows, needs := make([]dbgen.InsertCarryLinesParams, len(b.lines)), make([]stock.Need, len(b.lines))
	for i, l := range b.lines {
		rows[i] = dbgen.InsertCarryLinesParams{TenantID: p.Tenant, CarryID: id, Position: int16(i), ProductID: l.ProductID, Name: l.Name, Unit: l.Unit, Price: l.Price, ListPrice: l.ListPrice, Quantity: l.Quantity}
		needs[i] = stock.Need{Item: &b.set[l.ProductID].Item, Qty: l.Quantity}
	}
	if err := workspace.Run(p.InsertCarryLines(ctx, rows).Exec); err != nil {
		return id, err
	}
	why := "Dibawa " + holder
	if way.Carry == "warung" {
		why = "Dititip di " + holder
	}
	if err := stock.Take(ctx, p, stock.Event{ID: id, Kind: "carry_out", Reason: why, Reference: &number}, needs, false); err != nil {
		return id, err
	}
	return id, p.Log(ctx, "carry.add", id, nil, map[string]any{"number": number, "lines": len(rows), "total": b.total})
}

type checked struct {
	Sale   *uuid.UUID
	Change money.Rupiah
}

// CheckCarry menghitung yang laku, balik, dan hilang. Yang laku jadi nota biasa, jadi uang, utang, dan komisinya lewat jalan yang sama dengan kasir.
func (s Service) CheckCarry(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.CheckCarryRequest) (out contract.CarryResult, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if p.Level(carryBoard) < access.Edit {
			return problem.Forbidden
		}
		done, err := workspace.Once(ctx, p, "carry.check", key, []any{id, in}, func() (checked, error) { return carryIn(ctx, p, id, in) })
		if err != nil {
			return err
		}
		if out.Change = done.Change; done.Sale != nil {
			x, err := one(ctx, p, *done.Sale)
			if err != nil {
				return err
			}
			out.Sale = &x
		}
		out.Carry, err = carry(ctx, p, id)
		return err
	})
	return out, err
}

func carryIn(ctx context.Context, p *workspace.Place, id uuid.UUID, in contract.CheckCarryRequest) (out checked, err error) {
	k, err := p.LockCarry(ctx, dbgen.LockCarryParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
	if errors.Is(err, pgx.ErrNoRows) {
		return out, access.ErrNotFound
	}
	if err != nil {
		return out, err
	}
	if k.EndedAt != nil {
		return out, problem.Rule("ALREADY_DONE", "Yang ini udah beres.")
	}
	if k.Version != in.Version {
		return out, problem.Conflict
	}
	lines, err := p.LoadCarryLines(ctx, dbgen.LoadCarryLinesParams{TenantID: p.Tenant, Ids: []uuid.UUID{id}})
	if err != nil {
		return out, err
	}
	const message = "Isi jumlahnya pakai angka."
	f, ended := workspace.Form{}, true
	reason := f.Text("reason", in.Reason, 160, "")
	if len(in.Lines) != len(lines) {
		return out, badLine("Barangnya berubah. Muat ulang dulu, ya.")
	}
	marks, ids := make([]dbgen.AddCarryResultParams, len(lines)), make([]uuid.UUID, len(lines))
	var sum, lost money.Qty
	for i, l := range lines {
		x := in.Lines[i]
		m := dbgen.AddCarryResultParams{TenantID: p.Tenant, CarryID: id, Position: l.Position, Sold: f.Count("lines", x.Sold, message), Returned: f.Count("lines", x.Returned, message), Lost: f.Count("lines", x.Lost, message)}
		marks[i], ids[i] = m, l.ProductID
		left := l.Quantity - l.Sold - l.Returned - l.Lost
		now := m.Sold + m.Returned + m.Lost
		if now > left {
			f.Wrong("lines", l.Name+" yang belum dihitung tinggal "+left.Text()+" "+l.Unit+".")
		} else if k.MemberID != nil && now != left {
			f.Wrong("lines", "Laku, balik, dan hilang buat "+l.Name+" harus pas "+left.Text()+" "+l.Unit+".")
		}
		ended = ended && now == left
		sum += now
		lost += m.Lost
	}
	if sum == 0 {
		f.Wrong("lines", "Isi dulu yang laku, balik, atau hilang.")
	}
	if lost > 0 && reason == "" {
		f.Wrong("reason", "Tulis kenapa hilang atau rusak.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	set, err := product.Load(ctx, p, ids)
	if err != nil {
		return out, err
	}
	// Semuanya dihitung balik dulu. Yang laku lalu keluar lagi lewat notanya, jadi retur dan laporannya sama dengan jualan biasa.
	event := uuid.New()
	var gone money.Rupiah
	var broken []stock.Need
	for i, m := range marks {
		x := set[ids[i]]
		if n := m.Sold + m.Returned + m.Lost; n > 0 {
			if err := stock.GiveBack(ctx, p, stock.Event{ID: event, Kind: "carry_in", Reason: "Dihitung balik dari " + k.Number, Reference: &k.Number, Origin: &id}, &x.Item, n); err != nil {
				return out, err
			}
		}
		if m.Lost > 0 {
			v, err := set.Of(x, m.Lost)
			if err != nil {
				return out, err
			}
			gone += v
			broken = append(broken, stock.Need{Item: &x.Item, Qty: m.Lost})
		}
	}
	if err := stock.Take(ctx, p, stock.Event{ID: event, Kind: "damage", Reason: "Hilang atau rusak waktu dibawa: " + reason, Reference: &k.Number, Line: 1}, broken, true); err != nil {
		return out, err
	}
	if err := stock.Lose(ctx, p, event, gone); err != nil {
		return out, err
	}
	if err := workspace.Run(p.AddCarryResult(ctx, marks).Exec); err != nil {
		return out, err
	}
	if out.Sale, out.Change, err = sellCarried(ctx, p, k, lines, marks, set, in); err != nil {
		return out, err
	}
	if err := p.InsertCarryCheck(ctx, dbgen.InsertCarryCheckParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, CarryID: id, ID: event, SaleID: out.Sale, Reason: reason, ActorID: p.Me()}); err != nil {
		return out, err
	}
	if err := workspace.Changed(p.CloseCarry(ctx, dbgen.CloseCarryParams{TenantID: p.Tenant, ID: id, Ended: ended, ExpectedVersion: k.Version})); err != nil {
		return out, err
	}
	return out, p.Log(ctx, "carry.check", id, nil, map[string]any{"number": k.Number, "sale": out.Sale, "lost": lost, "reason": reason})
}

// sellCarried membuat nota dari yang laku memakai harga yang dikunci waktu dibawa.
func sellCarried(ctx context.Context, p *workspace.Place, k dbgen.Carry, lines []dbgen.CarryLine, marks []dbgen.AddCarryResultParams, set product.Set, in contract.CheckCarryRequest) (*uuid.UUID, money.Rupiah, error) {
	cart := contract.Cart{CustomerId: in.CustomerId}
	if k.CustomerID != nil {
		cart.CustomerId = k.CustomerID
	}
	var fixed []dbgen.CarryLine
	for i, m := range marks {
		if m.Sold > 0 {
			cart.Lines = append(cart.Lines, contract.CartLine{ProductId: lines[i].ProductID, UnitId: set[lines[i].ProductID].Units[0].ID, Quantity: m.Sold.String()})
			fixed = append(fixed, lines[i])
		}
	}
	if len(cart.Lines) == 0 {
		return nil, 0, nil
	}
	// Sama dengan menerima bayaran kerjaan. Izin jualan di kasir belum tentu ada, karena usaha ini tidak selalu punya kasir.
	if !p.Can(access.CashOperate) {
		return nil, 0, problem.Forbidden
	}
	sell := contract.SellRequest{Cart: cart, Method: contract.SellRequestMethod(in.Method), Payments: in.Payments, Received: in.Received, Billed: in.Billed, DueOn: in.DueOn}
	if k.MemberID != nil {
		// Yang bawa tercatat sebagai penjualnya, selama masih kerja di sini.
		if _, err := p.FindActiveMember(ctx, dbgen.FindActiveMemberParams{TenantID: p.Tenant, ID: *k.MemberID, BusinessID: p.Business.ID}); err == nil {
			sell.SalespersonId = k.MemberID
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return nil, 0, err
		}
	}
	out, _, err := settleCart(ctx, p, sell, nil, func(b *bill) error {
		for i := range b.lines {
			l := &b.lines[i]
			l.Price, l.ListPrice, l.PriceKind, l.BilledQuantity, l.Reason = fixed[i].Price, fixed[i].ListPrice, "normal", nil, nil
			if l.ListPrice != nil {
				l.Reason = &lockedPrice
			}
			if err := l.reprice(); err != nil {
				return err
			}
		}
		return b.recount(nil)
	})
	if err != nil {
		return nil, 0, err
	}
	return &out.ID, out.Change, nil
}
