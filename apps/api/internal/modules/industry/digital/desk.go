package digital

import (
	"context"
	"slices"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/digital/store"
)

const (
	sent      = "Proses"
	checking  = "Cek hasil"
	reference = "referensi"
)

type desk struct{ industry.Plain }

func settle(ctx context.Context, r industry.Room, j *industry.Job, state string, ref *string) (int64, error) {
	return store.New(r.DB).Settle(ctx, store.SettleParams{TenantID: r.Tenant, OrderID: j.ID, State: state, Reference: ref})
}

func (desk) Enter(ctx context.Context, r industry.Room, j *industry.Job, to string) error {
	q := store.New(r.DB)
	switch to {
	case sent:
		n, err := q.Send(ctx, store.SendParams{TenantID: r.Tenant, BusinessID: r.Business, OrderID: j.ID, ActorID: r.Me})
		if err == nil && n == 0 {
			err = industry.Refuse("ALREADY_DONE", "Yang ini udah pernah dikirim. Cek hasilnya dulu, jangan dikirim ulang.")
		}
		return err
	case checking:
		return industry.Changed(settle(ctx, r, j, "uncertain", nil))
	case j.Last:
		ref := j.Details[reference]
		if ref != "" {
			n, err := q.FindReference(ctx, store.FindReferenceParams{TenantID: r.Tenant, BusinessID: r.Business, Reference: ref, OrderID: j.ID})
			if err != nil {
				return err
			}
			if n > 0 {
				return industry.RefuseField("details."+reference, "Nomor referensi ini udah dipakai pesanan lain.")
			}
		}
		return industry.Changed(settle(ctx, r, j, "done", industry.Maybe(ref)))
	}
	return nil
}

// Back menolak mundur sesudah dikirim, supaya satu pesanan tidak pernah dikirim dua kali.
func (desk) Back(_ context.Context, _ industry.Room, j *industry.Job, _ string) error {
	if slices.Contains([]string{sent, checking, j.Last}, j.Stage) {
		return industry.Refuse("ALREADY_DONE", "Udah dikirim ke pemasok, jadi nggak bisa mundur. Batalin aja kalau gagal.")
	}
	return nil
}

func (desk) Cancel(ctx context.Context, r industry.Room, j *industry.Job) error {
	_, err := settle(ctx, r, j, "failed", nil)
	return err
}
