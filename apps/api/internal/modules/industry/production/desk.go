package production

import (
	"context"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/production/store"
	"bantuumkm/api/internal/money"
)

type desk struct{ industry.Plain }

func (desk) Act(ctx context.Context, r industry.Room, j *industry.Job, act any) (e industry.Effect, err error) {
	q := store.New(r.DB)
	switch x := act.(type) {
	case industry.Issue:
		for i, l := range j.Lines {
			planned, err := l.Base(l.Quantity)
			if err != nil {
				return e, err
			}
			if err := q.IssueBatch(ctx, store.IssueBatchParams{TenantID: r.Tenant, OrderID: j.ID, Position: int16(i), Planned: planned, Cost: x.Cost[i], IssuedBy: r.Me}); err != nil {
				return e, err
			}
		}
		return e, nil
	case industry.Finish:
		rows, err := q.FindBatch(ctx, store.FindBatchParams{TenantID: r.Tenant, OrderID: j.ID})
		if err != nil {
			return e, err
		}
		for i, b := range rows {
			spoiled := money.Qty(0)
			if i == 0 {
				spoiled = x.Spoiled
			}
			if spoiled < 0 || spoiled > b.Planned {
				return e, industry.RefuseField("details.hasil_rusak", "Yang rusak lebih banyak dari yang dibikin.")
			}
			if err := industry.Changed(q.ApproveBatch(ctx, store.ApproveBatchParams{TenantID: r.Tenant, OrderID: j.ID, Position: b.Position, Spoiled: &spoiled, ApprovedBy: &r.Me})); err != nil {
				return e, err
			}
			e.Made = append(e.Made, industry.Made{Position: int(b.Position), Good: b.Planned - spoiled, Cost: b.Cost})
		}
		return e, nil
	}
	return e, industry.NotHere()
}
