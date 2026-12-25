package wholesale

import (
	"context"
	"slices"

	"github.com/google/uuid"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/wholesale/store"
)

const (
	sending  = "Kirim"
	received = "Terima"
)

type desk struct{ industry.Plain }

func unsent(j *industry.Job) error {
	if len(j.Shipments) > 0 && !industry.None(j.Left(j.Shipments, nil)) {
		return industry.Refuse("NOT_SHIPPED", "Masih ada yang belum dikirim. Kirim dulu sisanya, baru ditandain sampai.")
	}
	return nil
}

func (desk) Enter(_ context.Context, _ industry.Room, j *industry.Job, to string) error {
	if to == received {
		return unsent(j)
	}
	return nil
}

// checked menjawab apakah jumlah yang diterima sudah dihitung beda dari kirimannya. Sesudah itu stok dan tagihannya tidak bisa diputar balik utuh.
func checked(ctx context.Context, r industry.Room, j *industry.Job, refuse error) error {
	n, err := store.New(r.DB).CountReceipts(ctx, store.CountReceiptsParams{TenantID: r.Tenant, OrderID: j.ID})
	if err == nil && n > 0 {
		err = refuse
	}
	return err
}

func (desk) Back(ctx context.Context, r industry.Room, j *industry.Job, _ string) error {
	return checked(ctx, r, j, industry.GivenBack)
}

func (desk) Cancel(ctx context.Context, r industry.Room, j *industry.Job) error {
	return checked(ctx, r, j, industry.GivenCancel)
}

func (desk) Act(ctx context.Context, r industry.Room, j *industry.Job, act any) (e industry.Effect, err error) {
	q := store.New(r.DB)
	switch x := act.(type) {
	case industry.Ship:
		if !slices.Contains([]string{"Alokasikan stok", sending}, j.Stage) {
			return e, industry.Refuse("ALREADY_DONE", "Siapin barangnya dulu, baru dikirim.")
		}
		left := j.Left(j.Shipments, nil)
		over, some := industry.Moved(x.Quantity, left)
		if over >= 0 {
			return e, industry.RefuseField("quantities", "Sisa "+j.Lines[over].Name+" tinggal "+left[over].Text()+".")
		}
		if !some {
			return e, industry.RefuseField("quantities", "Isi jumlah yang dikirim.")
		}
		if !j.On("kirim_sebagian") && !slices.Equal(x.Quantity, left) {
			return e, industry.RefuseField("quantities", "Kirim sebagian belum dinyalain di menu Fitur.")
		}
		for i, n := range x.Quantity {
			if err := q.AddShipment(ctx, store.AddShipmentParams{TenantID: r.Tenant, OrderID: j.ID, Seq: int16(len(j.Shipments) + 1), Position: int16(i), Quantity: n, ActorID: r.Me}); err != nil {
				return e, err
			}
		}
		e.To = sending
		return e, nil
	case industry.Receive:
		if j.Stage != sending {
			return e, industry.Refuse("ALREADY_DONE", "Barangnya belum dikirim atau udah ditandain sampai.")
		}
		if err := unsent(j); err != nil {
			return e, err
		}
		sent, short := j.Left(nil, nil), false
		if over, _ := industry.Moved(x.Quantity, sent); over >= 0 || len(x.Quantity) != len(sent) {
			return e, industry.RefuseField("quantities", "Isi yang diterima, nggak boleh lebih dari yang dikirim.")
		}
		for i, n := range x.Quantity {
			if n == sent[i] {
				continue
			}
			if short = true; x.Reason == "" {
				return e, industry.RefuseField("reason", "Tulis kenapa yang diterima kurang.")
			}
			if err := q.AddReceipt(ctx, store.AddReceiptParams{TenantID: r.Tenant, OrderID: j.ID, Position: int16(i), Sent: sent[i], Received: n, Reason: x.Reason, ActorID: r.Me}); err != nil {
				return e, err
			}
		}
		if short {
			e.Received = x.Quantity
		}
		e.To = received
		return e, nil
	}
	return e, industry.NotHere()
}

func (desk) Facts(ctx context.Context, r industry.Room, ids []uuid.UUID) (map[uuid.UUID]*industry.Facts, error) {
	rows, err := store.New(r.DB).ListShipments(ctx, store.ListShipmentsParams{TenantID: r.Tenant, Ids: ids})
	out, moves := industry.Blank(ids), map[uuid.UUID]*industry.Moves{}
	for _, x := range rows {
		if moves[x.OrderID] == nil {
			moves[x.OrderID] = &industry.Moves{}
		}
		moves[x.OrderID].Add(x.Seq, x.CreatedAt, x.ActorID, x.Quantity, false, false)
	}
	for id, m := range moves {
		out[id].Shipments = m.All
	}
	return out, err
}
