package work

import (
	"context"
	"slices"

	"github.com/google/uuid"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/work/store"
	"bantuumkm/api/internal/money"
)

type desk struct{ industry.Plain }

func add(ctx context.Context, r industry.Room, j *industry.Job, n []money.Qty) error {
	q := store.New(r.DB)
	for i, x := range n {
		if err := q.AddPickup(ctx, store.AddPickupParams{TenantID: r.Tenant, OrderID: j.ID, Seq: int16(len(j.Pickups) + 1), Position: int16(i), Quantity: x, ActorID: r.Me}); err != nil {
			return err
		}
	}
	return nil
}

// Enter mencatat sisa yang belum diambil waktu semuanya diserahkan.
func (desk) Enter(ctx context.Context, r industry.Room, j *industry.Job, to string) error {
	if to != j.Last || len(j.Pickups) == 0 {
		return nil
	}
	if left := j.Left(j.Pickups, nil); !industry.None(left) {
		return add(ctx, r, j, left)
	}
	return nil
}

func (desk) Back(_ context.Context, _ industry.Room, j *industry.Job, _ string) error {
	if len(j.Pickups) > 0 {
		return industry.GivenBack
	}
	return nil
}

func (desk) Cancel(_ context.Context, _ industry.Room, j *industry.Job) error {
	if len(j.Pickups) > 0 {
		return industry.GivenCancel
	}
	return nil
}

func (desk) Act(ctx context.Context, r industry.Room, j *industry.Job, act any) (e industry.Effect, err error) {
	x, ok := act.(industry.PickUp)
	if !ok || j.Module != "pekerjaan" {
		return e, industry.NotHere()
	}
	if !slices.Contains([]string{"Kerjakan", "Periksa", "Siap diambil"}, j.Stage) {
		return e, industry.Refuse("ALREADY_DONE", "Belum ada yang bisa diambil, atau udah diambil semua.")
	}
	if len(j.Lines) == 0 {
		return e, industry.RefuseField("quantities", "Catatan ini nggak punya rincian barang, jadi cuma bisa diserahin semua.")
	}
	left := j.Left(j.Pickups, nil)
	if over, some := industry.Moved(x.Quantity, left); !some || over >= 0 {
		return e, industry.RefuseField("quantities", "Isi yang diambil, nggak boleh lebih dari sisanya.")
	}
	if j.Total > j.Paid {
		return e, industry.Refuse("NOT_PAID", "Belum lunas. Terima bayarannya dulu, baru boleh dibawa.")
	}
	if err := add(ctx, r, j, x.Quantity); err != nil {
		return e, err
	}
	for i := range left {
		left[i] -= x.Quantity[i]
	}
	if industry.None(left) {
		e.To = j.Last
	}
	return e, nil
}

func (desk) Facts(ctx context.Context, r industry.Room, ids []uuid.UUID) (map[uuid.UUID]*industry.Facts, error) {
	rows, err := store.New(r.DB).ListPickups(ctx, store.ListPickupsParams{TenantID: r.Tenant, Ids: ids})
	out, moves := industry.Blank(ids), map[uuid.UUID]*industry.Moves{}
	for _, x := range rows {
		if moves[x.OrderID] == nil {
			moves[x.OrderID] = &industry.Moves{}
		}
		moves[x.OrderID].Add(x.Seq, x.CreatedAt, x.ActorID, x.Quantity, false, false)
	}
	for id, m := range moves {
		out[id].Pickups = m.All
	}
	return out, err
}
