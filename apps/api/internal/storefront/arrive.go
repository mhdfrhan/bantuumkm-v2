package storefront

import (
	"context"
	"log/slog"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Berapa jam sesudah dikirim pesanannya dianggap sampai kalau pembelinya diam saja. Makanan cepat sampai, ekspedisi bisa berhari-hari.
const (
	quickHours  = 3
	ownHours    = 2 * 24
	parcelHours = 7 * 24
	food        = "fnb"
)

var tooLate = problem.Rule("TOO_LATE", "Pesananmu udah berubah. Muat ulang halamannya, ya.")

// amount adalah uang yang sudah tercatat masuk buat pesanan ini.
func (r *request) amount() money.Rupiah {
	if r.row.OrderID != nil {
		return r.row.OrderReceived
	}
	if r.paid() {
		return r.row.Total
	}
	return 0
}

// can menyebut yang boleh ditekan pembelinya sekarang. Yang diambil sendiri diselesaikan penjualnya waktu barangnya diserahkan.
func (r *request) can() []contract.ShopOrderStateCan {
	out := []contract.ShopOrderStateCan{}
	if r.row.Since == nil || r.row.OrderStage == nil {
		return out
	}
	switch *r.row.OrderStage {
	case "Pesanan masuk":
		if r.row.CancelAskedAt == nil {
			out = append(out, contract.ShopOrderStateCanCancel)
		}
	case "Dikirim":
		out = append(out, contract.ShopOrderStateCanReceived)
		fallthrough
	case "Diterima":
		if r.row.TroubleAt == nil {
			out = append(out, contract.ShopOrderStateCanTrouble)
		}
	}
	return out
}

func (r *request) may(kind contract.ShopTellRequestKind) bool {
	for _, k := range r.can() {
		if string(k) == string(kind) {
			return true
		}
	}
	return false
}

// promise menambahkan jawaban permintaan batalnya, dan kapan pesanannya dianggap sampai sendiri.
func (r *request) promise(out *contract.ShopOrderState, b workspace.Business) {
	if x := r.row; out.Status == "accepted" && x.CancelAskedAt != nil {
		c := contract.ShopOrderStateCancelAsked
		if x.CancelRefusedAt != nil {
			c = contract.ShopOrderStateCancelRefused
		}
		out.Cancel = &c
	}
	if x := r.row; x.Since != nil && x.TroubleAt == nil && x.OrderStage != nil && *x.OrderStage == "Dikirim" {
		hours := ownHours
		if x.Receive == "parcel" {
			hours = parcelHours
		} else if b.Template.Pattern == food {
			hours = quickHours
		}
		at := x.Since.Add(time.Duration(hours) * time.Hour)
		out.DoneAt = &at
	}
}

// Tell menerima kabar dari pembeli. Kuncinya diperiksa dulu, lalu cabangnya dikunci supaya tidak balapan dengan staf yang memajukan tahapnya.
func (s Service) Tell(ctx context.Context, slug string, in contract.ShopTellRequest) (out contract.ShopOrderState, err error) {
	f, text := workspace.Form{}, ""
	switch in.Kind {
	case contract.ShopTellRequestKindTrouble:
		text = f.Text("text", in.Text, 200, "Ceritain dulu masalahnya.")
	case contract.ShopTellRequestKindCancel:
		text = f.Text("text", in.Text, 160, "Tulis dulu alasannya.")
	case contract.ShopTellRequestKindReceived:
	default:
		f.Wrong("kind", "Pilihannya nggak dikenal.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	x, err := s.find(ctx, slug)
	if err != nil {
		return out, err
	}
	err = workspace.Behind(ctx, s.DB, x.tenant, func(ctx context.Context, w *workspace.Space) error {
		r, err := one(ctx, w.Queries, x.tenant, x.business, in.Id)
		if err != nil {
			return err
		}
		if !s.opens(x.tenant, in.Id, in.Key, r.row.KeyHash) {
			return access.ErrNotFound
		}
		if !r.may(in.Kind) {
			// Ditekan dua kali, atau dari layar yang belum berubah.
			if r.told(in.Kind) {
				return nil
			}
			return tooLate
		}
		p, r, err := s.hold(ctx, w, x.business, r)
		if err != nil {
			return err
		}
		if !r.may(in.Kind) {
			if r.told(in.Kind) {
				return nil
			}
			return tooLate
		}
		key := in.Id.String()
		switch in.Kind {
		case contract.ShopTellRequestKindTrouble:
			if err := workspace.Changed(w.TroubleStoreRequest(ctx, dbgen.TroubleStoreRequestParams{TenantID: x.tenant, BusinessID: x.business, ID: in.Id, TroubleNote: &text})); err != nil {
				return err
			}
			return notify.Tell(ctx, p, notify.Event{Kind: notify.StoreOrder, Key: key + ":masalah:" + time.Now().UTC().Format(time.RFC3339), Title: "Pembeli bilang ada masalah", Summary: "Nomor " + r.row.Number + ". Buka buat baca ceritanya", Module: catalog.OnlineStore})
		case contract.ShopTellRequestKindCancel:
			if err := workspace.Changed(w.AskStoreCancel(ctx, dbgen.AskStoreCancelParams{TenantID: x.tenant, BusinessID: x.business, ID: in.Id, CancelReason: &text})); err != nil {
				return err
			}
			return notify.Tell(ctx, p, notify.Event{Kind: notify.StoreOrder, Key: key + ":batal", Title: "Pembeli minta batal", Summary: "Nomor " + r.row.Number + ". Jawab dulu sebelum barangnya disiapin", Module: catalog.OnlineStore})
		}
		if r.row.TroubleAt != nil {
			if _, err := w.SettleStoreTrouble(ctx, dbgen.SettleStoreTroubleParams{TenantID: x.tenant, BusinessID: x.business, ID: in.Id}); err != nil {
				return err
			}
		}
		return s.Orders.Arrived(ctx, p, *r.row.OrderID, "buyer")
	})
	if err != nil {
		return out, err
	}
	return s.state(ctx, x, in.Id, in.Key)
}

// told menjawab apakah kabar yang sama sudah masuk, jadi menekan dua kali tidak dianggap salah.
func (r *request) told(kind contract.ShopTellRequestKind) bool {
	switch kind {
	case contract.ShopTellRequestKindTrouble:
		return r.row.TroubleAt != nil
	case contract.ShopTellRequestKindCancel:
		return r.row.CancelAskedAt != nil
	}
	return r.row.OrderStage != nil && !r.row.OrderCancelled && (*r.row.OrderStage == "Diterima" || *r.row.OrderStage == "Selesai")
}

// hold mengunci cabangnya seperti staf yang mengubah pesanan, lalu membaca ulang pesanannya.
func (s Service) hold(ctx context.Context, w *workspace.Space, business uuid.UUID, r *request) (*workspace.Place, *request, error) {
	if err := w.LockShared(ctx, w.Tenant); err != nil {
		return nil, nil, err
	}
	if err := w.LockPlace(ctx, r.row.OutletID); err != nil {
		return nil, nil, err
	}
	r, err := one(ctx, w.Queries, w.Tenant, business, r.row.ID)
	if err != nil {
		return nil, nil, err
	}
	by := uuid.Nil
	if r.row.DecidedBy != nil {
		by = *r.row.DecidedBy
	}
	p, err := w.Alone(ctx, business, r.row.OutletID, by)
	if err != nil {
		return nil, nil, err
	}
	if p.Writable() != nil {
		return nil, nil, problem.Rule("SHOP_CLOSED", "Tokonya lagi nggak bisa nyatet. Kabari lewat chat atau WA, ya.")
	}
	return p, r, nil
}

// Arrivals dijalankan berkala. Tiap pesanan punya transaksinya sendiri dan dibaca ulang sesudah dikunci, jadi aman dijalankan dua kali.
func (s Service) Arrivals(ctx context.Context, tenant uuid.UUID, now time.Time) error {
	var due []dbgen.ListArrivedOrdersRow
	ask := dbgen.ListArrivedOrdersParams{TenantID: tenant, Now: now, ParcelHours: parcelHours, QuickHours: quickHours, OwnHours: ownHours, Quick: []uuid.UUID{}}
	if err := workspace.Behind(ctx, s.DB, tenant, func(ctx context.Context, w *workspace.Space) error {
		if w.NotEnded() != nil {
			return nil
		}
		rows, err := w.ListBusinesses(ctx, tenant)
		if err != nil {
			return err
		}
		for _, r := range rows {
			if t, ok := catalog.FindTemplate(r.TemplateID); ok && t.Pattern == food {
				ask.Quick = append(ask.Quick, r.ID)
			}
		}
		due, err = w.ListArrivedOrders(ctx, ask)
		return err
	}); err != nil {
		return err
	}
	for _, d := range due {
		if err := workspace.Behind(ctx, s.DB, tenant, func(ctx context.Context, w *workspace.Space) error {
			r, err := one(ctx, w.Queries, tenant, d.BusinessID, d.RequestID)
			if err != nil {
				return err
			}
			p, _, err := s.hold(ctx, w, d.BusinessID, r)
			if err != nil {
				return err
			}
			again := ask
			again.One = &d.RequestID
			if still, err := w.ListArrivedOrders(ctx, again); err != nil || len(still) == 0 {
				return err
			}
			return s.Orders.Arrived(ctx, p, *d.OrderID, "auto")
		}); err != nil && ctx.Err() == nil {
			slog.ErrorContext(ctx, "pesanan toko belum bisa dianggap sampai", "tenant", tenant, "request", d.RequestID, "error", err)
		}
	}
	return ctx.Err()
}

/* Staf */

// AnswerBuyer menjawab permintaan batal, atau menandai masalahnya sudah beres.
func (s Service) AnswerBuyer(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.AnswerStoreBuyerRequest) (contract.StoreOrder, error) {
	return s.answer(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, _ *store, r *request) error {
		x := dbgen.RefuseStoreCancelParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id}
		if in.Answer == contract.AnswerStoreBuyerRequestAnswerSettled {
			if r.row.TroubleAt == nil || r.row.Since == nil {
				return alreadyDone
			}
			if err := workspace.Changed(p.SettleStoreTrouble(ctx, dbgen.SettleStoreTroubleParams(x))); err != nil {
				return err
			}
			return p.Log(ctx, "store.settle", id, nil, map[string]any{"number": r.row.Number})
		}
		if !in.Answer.Valid() || r.row.Need == nil || *r.row.Need != "cancel" {
			return alreadyDone
		}
		if in.Answer == contract.AnswerStoreBuyerRequestAnswerKeep {
			if err := workspace.Changed(p.RefuseStoreCancel(ctx, x)); err != nil {
				return err
			}
			return p.Log(ctx, "store.keep", id, nil, map[string]any{"number": r.row.Number})
		}
		return s.Orders.CancelOnline(ctx, p, *r.row.OrderID, "Pembelinya minta batal: "+workspace.Str(r.row.CancelReason), (*contract.CancelOrderRequestRefundMethod)(in.RefundMethod))
	})
}

// BlockBuyer menolak atau menerima lagi pesanan dari nomor ini, cuma di toko ini.
func (s Service) BlockBuyer(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.BlockStoreBuyerRequest) (contract.StoreOrder, error) {
	return s.answer(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, _ *store, r *request) (err error) {
		if r.row.Blocked == in.Blocked {
			return nil
		}
		if in.Blocked {
			err = p.BlockStoreBuyer(ctx, dbgen.BlockStoreBuyerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id, BlockedBy: p.Me()})
		} else {
			err = p.UnblockStoreBuyer(ctx, dbgen.UnblockStoreBuyerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id})
		}
		if err != nil {
			return err
		}
		return p.Log(ctx, "store.buyer", id, map[string]any{"blocked": !in.Blocked}, map[string]any{"number": r.row.Number, "blocked": in.Blocked})
	})
}
