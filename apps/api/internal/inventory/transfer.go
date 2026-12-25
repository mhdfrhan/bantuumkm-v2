package inventory

import (
	"context"
	"errors"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

// transfers menulis kiriman tanpa modalnya, karena cabang tujuan belum tentu boleh melihatnya.
func transfers(ctx context.Context, p *workspace.Place, page workspace.Page, id *uuid.UUID) (out contract.TransferPage, err error) {
	out.Items = []contract.Transfer{}
	rows, err := p.ListTransfers(ctx, dbgen.ListTransfersParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Before: page.Before, BeforeID: page.ID, Size: pageSize})
	if err != nil || len(rows) == 0 {
		return out, err
	}
	ids, lines := make([]uuid.UUID, len(rows)), map[uuid.UUID][]contract.TransferLine{}
	for i, r := range rows {
		ids[i] = r.ID
	}
	all, err := p.LoadTransferLines(ctx, dbgen.LoadTransferLinesParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return out, err
	}
	for _, l := range all {
		lines[l.TransferID] = append(lines[l.TransferID], contract.TransferLine{ProductId: l.ProductID, Name: l.Name, Unit: l.Unit, Quantity: l.Quantity, Received: l.Received})
	}
	for _, r := range rows {
		out.Items = append(out.Items, contract.Transfer{Id: r.ID, Number: r.Number, At: r.CreatedAt, Actor: r.Actor, FromOutletId: r.FromOutlet, ToOutletId: r.ToOutlet, FromName: r.FromName, ToName: r.ToName, Status: contract.TransferStatus(r.Status), Note: r.Note, Difference: r.Difference, Lines: lines[r.ID]})
	}
	last := rows[len(rows)-1]
	out.Next = workspace.Next(len(rows) == pageSize, last.CreatedAt, last.ID)
	return out, nil
}

func (s Service) Transfers(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string) (out contract.TransferPage, err error) {
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StockRead), func(ctx context.Context, p *workspace.Place) error {
		out, err = transfers(ctx, p, page, nil)
		return err
	})
	return out, err
}

func one(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.Transfer, error) {
	first, _ := workspace.ParsePage(nil)
	page, err := transfers(ctx, p, first, &id)
	if err != nil {
		return contract.Transfer{}, err
	}
	if len(page.Items) == 0 {
		return contract.Transfer{}, access.ErrNotFound
	}
	return page.Items[0], nil
}

func (s Service) Send(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.SendStockRequest) (out contract.Transfer, err error) {
	err = s.write(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "stock.send", key, in, func() (id uuid.UUID, err error) {
			to, err := p.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: in.ToOutletId})
			if errors.Is(err, pgx.ErrNoRows) || to.ID == p.Outlet.ID {
				return id, problem.Field("to_outlet_id", "Pilih cabang tujuannya.")
			}
			if err != nil {
				return id, err
			}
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
			needs := make([]stock.Need, 0, len(in.Lines))
			for i, l := range in.Lines {
				n, x := f.Qty("lines", l.Quantity, message), set[l.ProductId]
				if x == nil || !x.Live() || !x.Tracked || slices.Contains(ids[:i], l.ProductId) {
					f.Wrong("lines", message)
					continue
				}
				needs = append(needs, stock.Need{Item: &x.Item, Qty: n})
			}
			if err := f.Err(); err != nil {
				return id, err
			}
			number, err := workspace.Number(ctx, p, "K")
			if err != nil {
				return id, err
			}
			id = uuid.New()
			if err := p.InsertTransfer(ctx, dbgen.InsertTransferParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id, Number: number, FromOutlet: p.Outlet.ID, ToOutlet: to.ID, Note: note, CreatedBy: p.Me()}); err != nil {
				return id, err
			}
			lines := make([]dbgen.InsertTransferLinesParams, len(needs))
			for i, n := range needs {
				cost, _ := set.Cost(set[n.Item.ID])
				lines[i] = dbgen.InsertTransferLinesParams{TenantID: p.Tenant, TransferID: id, Position: int16(i), ProductID: n.Item.ID, Name: n.Item.Name, Unit: n.Item.Unit, Quantity: n.Qty, Cost: cost}
			}
			if err := workspace.Run(p.InsertTransferLines(ctx, lines).Exec); err != nil {
				return id, err
			}
			if err := stock.Take(ctx, p, stock.Event{ID: id, Kind: "transfer_out", Reason: "Dikirim ke " + to.Name, Reference: &number}, needs, false); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "stock.send", id, nil, map[string]any{"number": number, "to": to.Name, "lines": len(lines)})
		})
		if err != nil {
			return err
		}
		out, err = one(ctx, p, id)
		return err
	})
	return out, err
}

func lockTransfer(ctx context.Context, p *workspace.Place, id uuid.UUID, done string, here func(dbgen.LockTransferRow) uuid.UUID) (t dbgen.LockTransferRow, lines []dbgen.LoadTransferLinesRow, err error) {
	if t, err = p.LockTransfer(ctx, dbgen.LockTransferParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id}); err != nil {
		return
	}
	if here(t) != p.Outlet.ID {
		return t, nil, access.ErrNotFound
	}
	if t.Status != "sent" {
		return t, nil, problem.Rule("ALREADY_DONE", done)
	}
	lines, err = p.LoadTransferLines(ctx, dbgen.LoadTransferLinesParams{TenantID: p.Tenant, Ids: []uuid.UUID{id}})
	return
}

func (s Service) Receive(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.ReceiveStockRequest) (out contract.Transfer, err error) {
	err = s.write(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "stock.receive", key, []any{id, in}, func() (uuid.UUID, error) {
			t, lines, err := lockTransfer(ctx, p, id, "Kiriman ini udah beres.", func(t dbgen.LockTransferRow) uuid.UUID { return t.ToOutlet })
			if err != nil {
				return id, err
			}
			return id, receive(ctx, p, t, lines, in)
		})
		if err != nil {
			return err
		}
		out, err = one(ctx, p, id)
		return err
	})
	return out, err
}

func receive(ctx context.Context, p *workspace.Place, t dbgen.LockTransferRow, lines []dbgen.LoadTransferLinesRow, in contract.ReceiveStockRequest) error {
	f, got, differs := workspace.Form{}, make([]money.Qty, len(lines)), false
	reason := f.Text("reason", in.Reason, 160, "")
	const message = "Nggak boleh lebih dari yang dikirim."
	if len(in.Received) != len(lines) {
		return problem.Field("received", message)
	}
	for i, l := range lines {
		if got[i] = f.Count("received", in.Received[i], message); got[i] > l.Quantity {
			f.Wrong("received", message)
		}
		differs = differs || got[i] != l.Quantity
	}
	if differs && reason == "" {
		f.Wrong("reason", "Jumlahnya beda. Tulis kenapa.")
	}
	if err := f.Err(); err != nil {
		return err
	}
	dates, err := p.ListTransferBatches(ctx, dbgen.ListTransferBatchesParams{TenantID: p.Tenant, TransferID: t.ID})
	if err != nil {
		return err
	}
	from := t.FromOutlet
	source, err := p.FindOutletName(ctx, dbgen.FindOutletNameParams{TenantID: p.Tenant, ID: from})
	if err != nil {
		return err
	}
	event := stock.Event{ID: t.ID, Kind: "transfer_in", Reason: "Kiriman dari " + source, Reference: &t.Number}
	var lost money.Rupiah
	marks := make([]dbgen.SetTransferReceivedParams, len(lines))
	for i, l := range lines {
		marks[i] = dbgen.SetTransferReceivedParams{TenantID: p.Tenant, TransferID: t.ID, Position: l.Position, Received: &got[i]}
		sent, err := l.Cost.Times(l.Quantity)
		if err != nil {
			return err
		}
		value, err := l.Cost.Times(got[i])
		if err != nil {
			return err
		}
		lost += sent - value
		if got[i] == 0 {
			continue
		}
		x, err := product.Twin(ctx, p, from, l.ProductID, l.Name, l.Unit)
		if err != nil {
			return err
		}
		var moved []stock.Batch
		for _, b := range dates {
			if b.ProductID == l.ProductID {
				moved = append(moved, stock.Batch{Code: b.Code, ExpiresOn: b.ExpiresOn, Quantity: b.Quantity})
			}
		}
		if err := product.Receive(ctx, p, event, i, x, got[i], value, stock.Pick(moved, got[i])); err != nil {
			return err
		}
	}
	if err := workspace.Run(p.SetTransferReceived(ctx, marks).Exec); err != nil {
		return err
	}
	if err := stock.Lose(ctx, p, t.ID, lost); err != nil {
		return err
	}
	var why *string
	if differs {
		why = &reason
	}
	me := p.Me()
	if err := p.CloseTransfer(ctx, dbgen.CloseTransferParams{TenantID: p.Tenant, ID: t.ID, Status: "received", Difference: why, ClosedBy: &me}); err != nil {
		return err
	}
	return p.Log(ctx, "stock.receive", t.ID, nil, map[string]any{"number": t.Number, "difference": why})
}

func (s Service) Cancel(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID) (out contract.Transfer, err error) {
	err = s.write(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "stock.cancel", key, id, func() (uuid.UUID, error) {
			t, lines, err := lockTransfer(ctx, p, id, "Kiriman ini udah beres.", func(t dbgen.LockTransferRow) uuid.UUID { return t.FromOutlet })
			if err != nil {
				return id, err
			}
			ids := make([]uuid.UUID, len(lines))
			for i, l := range lines {
				ids[i] = l.ProductID
			}
			set, err := product.Load(ctx, p, ids)
			if err != nil {
				return id, err
			}
			for _, l := range lines {
				if err := stock.GiveBack(ctx, p, stock.Event{ID: id, Kind: "transfer_cancel", Reason: "Batal dikirim", Reference: &t.Number, Origin: &id}, &set[l.ProductID].Item, l.Quantity); err != nil {
					return id, err
				}
			}
			me := p.Me()
			if err := p.CloseTransfer(ctx, dbgen.CloseTransferParams{TenantID: p.Tenant, ID: id, Status: "cancelled", ClosedBy: &me}); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "stock.cancel", id, nil, map[string]any{"number": t.Number})
		})
		if err != nil {
			return err
		}
		out, err = one(ctx, p, id)
		return err
	})
	return out, err
}
