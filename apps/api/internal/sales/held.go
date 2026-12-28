package sales

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strconv"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const maxHeld = 30

var gone = problem.Rule("ALREADY_DONE", "Keranjang ini udah dibayar atau dihapus.")

// kept adalah isi keranjang yang disimpan. Harganya tidak ikut disimpan sebagai patokan, cuma pilihan orangnya.
type kept struct {
	Cart    contract.Cart
	Details map[string]string
}

func findHeld(ctx context.Context, p *workspace.Place, id *uuid.UUID) (*dbgen.ListHeldRow, error) {
	if id == nil {
		return nil, nil
	}
	rows, err := p.ListHeld(ctx, dbgen.ListHeldParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, gone
	}
	return &rows[0], nil
}

func heldOut(r dbgen.ListHeldRow) (contract.HeldCart, error) {
	var k kept
	if err := json.Unmarshal(r.Cart, &k); err != nil {
		return contract.HeldCart{}, err
	}
	x := contract.HeldCart{Id: r.ID, Name: r.Name, At: r.CreatedAt, Actor: r.Actor, Cart: k.Cart, Details: k.Details, Summary: r.Summary, Gross: r.Gross, Total: r.Total}
	if r.Approval != nil {
		x.Approval = &contract.HeldApproval{Status: contract.HeldApprovalStatus(*r.Approval), Reason: *r.ApprovalReason, Approver: r.Decider, Note: r.DecisionNote}
	}
	return x, nil
}

func (s Service) Held(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.HeldCartList, err error) {
	out.Items = []contract.HeldCart{}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.CartsRead), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListHeld(ctx, dbgen.ListHeldParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return err
		}
		for _, r := range rows {
			x, err := heldOut(r)
			if err != nil {
				return err
			}
			out.Items = append(out.Items, x)
		}
		return nil
	})
	return out, err
}

func (s Service) Hold(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.HoldCartRequest) (out contract.HeldCart, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "cart.hold", key, in, func() (uuid.UUID, error) { return hold(ctx, p, in) })
		if err != nil {
			return err
		}
		r, err := findHeld(ctx, p, &id)
		if err == nil {
			out, err = heldOut(*r)
		}
		return err
	})
	return out, err
}

// HoldFor menyimpan keranjang atas nama yang sudah memeriksa izinnya sendiri.
func (s Service) HoldFor(ctx context.Context, p *workspace.Place, in contract.HoldCartRequest) (uuid.UUID, error) {
	return hold(ctx, p, in)
}

func hold(ctx context.Context, p *workspace.Place, in contract.HoldCartRequest) (id uuid.UUID, err error) {
	b, err := compose(ctx, p, in.Cart)
	if err != nil {
		return id, err
	}
	f := workspace.Form{}
	name, reason := f.Text("name", in.Name, 40, ""), f.Maybe("reason", in.Reason, 200)
	if err := f.Err(); err != nil {
		return id, err
	}
	details, _, err := readDetails(p, in.Details)
	if err != nil {
		return id, err
	}
	limit := b.check(p)
	if limit != nil && !errors.Is(limit, approvalNeeded) {
		return id, limit
	}
	if in.Reason != nil && limit != nil && reason == nil {
		return id, limit
	}
	rows, err := p.ListHeld(ctx, dbgen.ListHeldParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
	if err != nil {
		return id, err
	}
	if len(rows) >= maxHeld {
		return id, problem.Rule("TOO_MANY", "Keranjang yang disimpan udah 30. Beresin dulu yang lama.")
	}
	if name == "" {
		name = "Keranjang " + strconv.Itoa(len(rows)+1)
	}
	k := kept{Cart: in.Cart}
	if err := json.Unmarshal(details, &k.Details); err != nil {
		return id, err
	}
	raw, err := json.Marshal(k)
	if err != nil {
		return id, err
	}
	id = uuid.New()
	row := dbgen.InsertHeldParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, Name: name, Cart: raw, Summary: b.summary(), Gross: b.gross, Total: b.total, CreatedBy: p.Me()}
	if limit != nil && reason != nil {
		pending := "pending"
		row.Approval, row.ApprovalReason = &pending, reason
		if row.ApprovalHash, err = fingerprint(in.Cart, b.total); err != nil {
			return id, err
		}
	}
	if err := p.InsertHeld(ctx, row); err != nil {
		return id, err
	}
	if row.Approval == nil {
		return id, nil
	}
	return id, p.Log(ctx, "approval.ask", id, nil, map[string]any{"gross": b.gross, "total": b.total, "reason": reason})
}

func (s Service) DeleteHeld(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := missing(p.TrashHeld(ctx, dbgen.TrashHeldParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, DeletedBy: &p.User})); err != nil {
			return err
		}
		return p.Log(ctx, "cart.delete", id, nil, nil)
	})
}

// missing menjawab tidak ada kalau tidak satu baris pun berubah.
func missing(n int64, err error) error {
	if err == nil && n == 0 {
		err = access.ErrNotFound
	}
	return err
}

func (s Service) trash(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, purge bool, fn func(context.Context, *workspace.Place) error) error {
	t := workspace.Trashed{Tenant: tenant, Business: business, ID: id, Code: access.SalesCreate, Purge: purge}
	return workspace.OpenTrash(ctx, s.DB, c, t, func(ctx context.Context, w *workspace.Space) (uuid.UUID, error) {
		r, err := w.FindDeletedHeld(ctx, dbgen.FindDeletedHeldParams{TenantID: tenant, BusinessID: business, ID: id})
		return r.OutletID, err
	}, fn)
}

func (s Service) RestoreHeld(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, false, func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListHeld(ctx, dbgen.ListHeldParams{TenantID: tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return err
		}
		if len(rows) >= maxHeld {
			return problem.Rule("TOO_MANY", "Keranjang yang disimpan udah 30. Beresin dulu yang lama.")
		}
		if err := missing(p.Queries.RestoreHeld(ctx, dbgen.RestoreHeldParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "cart.restore", id, nil, nil)
	})
}

func (s Service) PurgeHeld(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, true, func(ctx context.Context, p *workspace.Place) error {
		if err := missing(p.Queries.PurgeHeld(ctx, dbgen.PurgeHeldParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "cart.purge", id, nil, nil)
	})
}

/* Persetujuan */

type request struct {
	contract.Approval
	held    *dbgen.ListHeldRow
	refund  *dbgen.ListReturnRequestsRow
	order   *dbgen.ListOrdersRow
	bill    *Bill
	offline bool
}

// requests memberi semuanya ke yang bisa memutuskan, dan cuma miliknya sendiri ke yang meminta.
func requests(ctx context.Context, p *workspace.Place) ([]request, error) {
	carts, err := p.ListHeld(ctx, dbgen.ListHeldParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
	if err != nil {
		return nil, err
	}
	refunds, err := p.ListReturnRequests(ctx, dbgen.ListReturnRequestsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
	if err != nil {
		return nil, err
	}
	var out []request
	for _, r := range carts {
		if r.Approval == nil || *r.Approval != "pending" {
			continue
		}
		x, err := heldOut(r)
		if err != nil {
			return nil, err
		}
		// Keranjang yang tidak bisa dihitung lagi dianggap potongannya paling besar, jadi cuma pemilik yang bisa menyetujuinya.
		bp := 10_000
		b, err := compose(ctx, p, x.Cart)
		var refused *problem.Problem
		if err == nil {
			bp = b.discountBp()
		} else if !errors.As(err, &refused) {
			return nil, err
		}
		can := r.CreatedBy != p.Me() && (p.IsOwner() || (p.Can(access.CartsRead) && p.MaxDiscountPct()*100 >= bp))
		if can || r.CreatedBy == p.Me() {
			out = append(out, request{held: &r, Approval: contract.Approval{Id: r.ID, Kind: "price", At: r.CreatedAt, Actor: r.Actor, Title: r.Summary, Reason: *r.ApprovalReason, Gross: r.Gross, Total: r.Total, DiscountBp: bp, CanDecide: can}})
		}
	}
	for _, r := range refunds {
		can := p.Can(access.RefundsCreate)
		if can || r.CreatedBy == p.Me() {
			out = append(out, request{refund: &r, Approval: contract.Approval{Id: r.ID, Kind: "return", At: r.CreatedAt, Actor: r.Actor, Title: r.Number + " " + r.Summary, Reason: r.Reason, Gross: r.Total, Total: -r.Value, CanDecide: can}})
		}
	}
	priced, err := orderRequests(ctx, p)
	if err != nil {
		return nil, err
	}
	out = append(out, priced...)
	late, err := offlineRequests(ctx, p)
	if err != nil {
		return nil, err
	}
	out = append(out, late...)
	slices.SortFunc(out, func(a, b request) int { return b.At.Compare(a.At) })
	return out, nil
}

// orderRequests adalah potongan harga di kerjaan yang menunggu disetujui.
func orderRequests(ctx context.Context, p *workspace.Place) (out []request, err error) {
	first, _ := workspace.ParsePage(nil)
	pending := "pending"
	rows, err := p.ListOrders(ctx, dbgen.ListOrdersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, Approval: &pending, Before: first.Before, BeforeID: first.ID, Size: 200})
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	lines, err := p.LoadOrderLines(ctx, dbgen.LoadOrderLinesParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	of := map[uuid.UUID][]dbgen.LoadOrderLinesRow{}
	for _, l := range lines {
		of[l.OrderID] = append(of[l.OrderID], l)
	}
	for _, r := range rows {
		b, err := Stored(of[r.ID], joined(r.DiscountKind, r.DiscountValue))
		if err != nil {
			return nil, err
		}
		mine := *r.ApprovalBy == p.Me()
		can := p.IsOwner() || (!mine && p.Level(r.Module) >= access.View && p.MaxDiscountPct()*100 >= b.Bp())
		if can || mine {
			out = append(out, request{order: &r, bill: b, Approval: contract.Approval{Id: r.ID, Kind: "order", At: r.CreatedAt, Actor: workspace.Str(r.Asker), Title: r.Number + " " + r.Title, Reason: *r.ApprovalReason, Gross: b.Gross() + r.Extra, Total: r.Total - r.Charges.Sum(""), DiscountBp: b.Bp(), CanDecide: can}})
		}
	}
	return out, nil
}

// decideOrder mengembalikan harga toko kalau ditolak, supaya tidak ada diskon yang tertinggal.
func (r request) decideOrder(ctx context.Context, p *workspace.Place, to string) error {
	o := r.order
	set := dbgen.DecideOrderParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: o.ID, ExpectedVersion: o.Version, Approval: to, DecidedBy: p.Me(), Total: o.Total, Charges: o.Charges, DiscountKind: o.DiscountKind, DiscountValue: o.DiscountValue}
	if to == "rejected" {
		if err := r.bill.reset(); err != nil {
			return err
		}
		if err := r.bill.Save(ctx, p, o.ID); err != nil {
			return err
		}
		charges, err := o.Charges.Again(r.bill.Total() + o.Extra)
		if err != nil {
			return err
		}
		set.Charges, set.Total, set.DiscountKind, set.DiscountValue = charges, r.bill.Total()+o.Extra+charges.Sum(""), nil, nil
	}
	return missing(p.DecideOrder(ctx, set))
}

func (s Service) Approvals(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.ApprovalList, err error) {
	out.Items = []contract.Approval{}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OverviewRead), func(ctx context.Context, p *workspace.Place) error {
		all, err := requests(ctx, p)
		for _, r := range all {
			out.Items = append(out.Items, r.Approval)
		}
		return err
	})
	return out, err
}

func (s Service) Decide(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.DecideRequest) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OverviewRead), func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "approval.decide", key, []any{id, in}, func() (uuid.UUID, error) { return id, s.decide(ctx, p, id, in) })
		return err
	})
}

func (s Service) decide(ctx context.Context, p *workspace.Place, id uuid.UUID, in contract.DecideRequest) error {
	all, err := requests(ctx, p)
	if err != nil {
		return err
	}
	i := slices.IndexFunc(all, func(r request) bool { return r.Id == id })
	if i < 0 {
		return access.ErrNotFound
	}
	r := all[i]
	if !r.CanDecide {
		return problem.Forbidden
	}
	f := workspace.Form{}
	note := f.Maybe("note", &in.Note, 160)
	if !in.Approve && note == nil {
		f.Wrong("note", "Tulis kenapa ditolak, biar yang minta tahu.")
	}
	if err := f.Err(); err != nil {
		return err
	}
	to, me := "rejected", p.Me()
	if in.Approve {
		to = "approved"
	}
	if r.offline {
		err = s.decideOffline(ctx, p, id, in.Approve, note)
	} else if r.order != nil {
		err = r.decideOrder(ctx, p, to)
	} else if r.held != nil {
		err = missing(p.DecideHeld(ctx, dbgen.DecideHeldParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Approval: &to, DecidedBy: &me, DecisionNote: note}))
	} else {
		// Ditutup dulu, baru uangnya keluar. Kalau uangnya gagal keluar, permintaannya ikut kembali seperti semula.
		err = missing(p.DecideReturnRequest(ctx, dbgen.DecideReturnRequestParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Status: to, DecidedBy: &me, DecisionNote: note}))
		if err == nil && in.Approve {
			var ask contract.ReturnRequest
			if err = json.Unmarshal(r.refund.Request, &ask); err == nil {
				_, err = s.refund(ctx, p, r.refund.SaleID, ask, r.refund)
			}
		}
	}
	if err != nil {
		return err
	}
	return p.Log(ctx, "approval."+to, id, map[string]any{"kind": r.Kind, "total": r.Total}, map[string]any{"note": note})
}
