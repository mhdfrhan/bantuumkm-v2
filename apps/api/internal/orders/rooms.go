package orders

import (
	"context"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

// special menjalankan satu perintah khas kategori sesudah izin dan keadaannya diperiksa.
func (s Service) special(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, name string, version int32, in any, fn func(context.Context, *work) error) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, name, version, in, workspace.Write(access.OrdersProcess, access.OrdersHandover), func(ctx context.Context, w *work) error {
		if err := w.may(access.Own); err != nil {
			return err
		}
		if w.o.CancelledAt != nil {
			return cancelled
		}
		if err := w.know(ctx); err != nil {
			return err
		}
		return fn(ctx, w)
	})
}

func quantities(in []string, message string) ([]money.Qty, error) {
	out := make([]money.Qty, len(in))
	for i, x := range in {
		if x == "" {
			continue
		}
		n, err := money.ParseQty(x)
		if err != nil {
			return nil, problem.Field("quantities", message)
		}
		out[i] = n
	}
	return out, nil
}

func (s Service) Ship(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.QuantitiesRequest) (contract.Order, error) {
	return s.special(ctx, c, at, id, key, "ship", in.Version, in, func(ctx context.Context, w *work) error {
		n, err := quantities(in.Quantities, "Isi jumlah yang dikirim.")
		if err != nil {
			return err
		}
		return w.act(ctx, industry.Ship{Quantity: n})
	})
}

// Receive menagih yang benar-benar diterima. Kalau pelanggannya jadi kelebihan bayar, uangnya langsung dibalikin di langkah yang sama.
func (s Service) Receive(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.ReceiveOrderRequest) (contract.Order, error) {
	return s.special(ctx, c, at, id, key, "receive", in.Version, in, func(ctx context.Context, w *work) error {
		n, err := quantities(in.Quantities, "Isi yang diterima pakai angka.")
		if err != nil {
			return err
		}
		f := workspace.Form{}
		reason := f.Text("reason", in.Reason, 160, "")
		if err := f.Err(); err != nil {
			return err
		}
		was := w.o.Total
		if err := w.act(ctx, industry.Receive{Quantity: n, Reason: reason}); err != nil {
			return err
		}
		if over := w.o.Paid - w.o.Total; over > 0 {
			if in.RefundMethod == nil {
				return problem.Field("refund_method", "Bayarnya jadi lebih "+over.Text()+". Pilih dulu dibalikin pakai apa.")
			}
			method := f.Method("refund_method", string(*in.RefundMethod))
			if err := f.Err(); err != nil {
				return err
			}
			if err := w.refund(ctx, over, method, reason); err != nil {
				return err
			}
		}
		if w.o.Total == was {
			return nil
		}
		return w.p.Log(ctx, "order.short", id, map[string]any{"total": was}, map[string]any{"number": w.o.Number, "total": w.o.Total, "reason": reason})
	})
}

func (s Service) PickUp(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.QuantitiesRequest) (contract.Order, error) {
	return s.special(ctx, c, at, id, key, "pickup", in.Version, in, func(ctx context.Context, w *work) error {
		n, err := quantities(in.Quantities, "Isi yang diambil, nggak boleh lebih dari sisanya.")
		if err != nil {
			return err
		}
		if w.pending() {
			return waiting
		}
		return w.act(ctx, industry.PickUp{Quantity: n})
	})
}

func (s Service) HandOver(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.HandOverRequest) (contract.Order, error) {
	return s.special(ctx, c, at, id, key, "handover", in.Version, in, func(ctx context.Context, w *work) error {
		f, x, extra := workspace.Form{}, industry.HandOver{}, map[string]string{}
		if in.Deposit != nil && *in.Deposit != "" {
			if x.Deposit = f.Money("deposit", *in.Deposit, "Isi angka aja."); x.Deposit > 0 {
				if in.Method != nil {
					x.Method = string(*in.Method)
				}
				f.Method("method", x.Method)
				if !w.p.Can(access.CashOperate) {
					f.Wrong("deposit", noCash)
				}
				if w.way != nil && w.way.Driver {
					f.Wrong("deposit", "Sewa pakai sopir nggak perlu jaminan.")
				}
				extra["jaminan"] = x.Deposit.String()
			}
		}
		if in.Condition != nil {
			extra["cek_kondisi"] = *in.Condition
		}
		for k, v := range w.readDetails(f, extra) {
			w.details[k] = v
		}
		if err := f.Err(); err != nil {
			return err
		}
		w.o.Ticks = tidy(in.Ticks)
		return w.act(ctx, x)
	})
}

func (s Service) TakeBack(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.ReturnRentalRequest) (contract.Order, error) {
	return s.special(ctx, c, at, id, key, "return", in.Version, in, func(ctx context.Context, w *work) error {
		f, x := workspace.Form{}, industry.TakeBack{Lost: in.Lost, Care: in.Care}
		if in.Quantities != nil {
			n, err := quantities(*in.Quantities, "Isi yang balik, nggak boleh lebih dari yang masih di luar.")
			if err != nil {
				return err
			}
			x.Quantity = n
		}
		if in.Penalty != nil && *in.Penalty != "" {
			x.Penalty = f.Money("penalty", *in.Penalty, "Isi angka aja.")
		}
		if in.Reason != nil {
			x.Reason = f.Text("reason", *in.Reason, 160, "")
		}
		if in.Method != nil {
			x.Method = f.Method("method", string(*in.Method))
		}
		if err := f.Err(); err != nil {
			return err
		}
		w.o.Ticks = tidy(in.Ticks)
		if err := w.act(ctx, x); err != nil {
			return err
		}
		if !x.Lost && x.Penalty == 0 {
			return nil
		}
		return w.p.Log(ctx, "order.penalty", id, nil, map[string]any{"number": w.o.Number, "penalty": x.Penalty, "lost": x.Lost, "reason": x.Reason})
	})
}

func (s Service) Ready(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.OrderVersionRequest) (contract.Order, error) {
	return s.special(ctx, c, at, id, key, "ready", in.Version, in, func(ctx context.Context, w *work) error {
		return w.act(ctx, industry.CareDone{})
	})
}

func (s Service) Attend(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.AttendOrderRequest) (contract.Order, error) {
	return s.special(ctx, c, at, id, key, "attend", in.Version, in, func(ctx context.Context, w *work) error {
		day, err := money.ParseDay(in.Day)
		if err != nil {
			return problem.Field("day", "Absennya cuma bisa buat hari ini atau yang udah lewat.")
		}
		return w.act(ctx, industry.Attend{Day: day, Undo: in.Undo, Today: w.p.Today()})
	})
}

/* Tautan nota */

func (s Service) link(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, fn func(context.Context, *workspace.Place) error) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersProcess, access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		if _, err := s.row(ctx, p, id); err != nil {
			return err
		}
		return fn(ctx, p)
	})
}

func (s Service) Revoke(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) error {
	return s.link(ctx, c, at, id, func(ctx context.Context, p *workspace.Place) error { return sales.RevokeOrder(ctx, p, id) })
}

func (s Service) Share(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) (out contract.ReceiptLink, err error) {
	err = s.link(ctx, c, at, id, func(ctx context.Context, p *workspace.Place) error {
		out.Code, err = s.Sales.ShareOrder(ctx, p, id)
		return err
	})
	return out, err
}
