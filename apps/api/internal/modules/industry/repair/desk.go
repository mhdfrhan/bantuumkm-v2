package repair

import (
	"context"
	"errors"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/repair/store"
)

const (
	offered  = "Ajukan biaya"
	agreed   = "Disetujui"
	fixing   = "Perbaiki"
	approval = "persetujuan"
)

type desk struct{ industry.Plain }

func last(ctx context.Context, r industry.Room, order uuid.UUID) (e store.LastEstimateRow, err error) {
	e, err = store.New(r.DB).LastEstimate(ctx, store.LastEstimateParams{TenantID: r.Tenant, OrderID: order})
	if errors.Is(err, pgx.ErrNoRows) {
		err = nil
	}
	return e, err
}

// offer menulis versi biaya baru. Klaim garansi boleh gratis, jadi tidak perlu diajukan.
func offer(ctx context.Context, r industry.Room, j *industry.Job) error {
	if j.Total == 0 {
		if j.Origin != nil {
			return nil
		}
		return industry.RefuseField("total", "Isi dulu perkiraan biayanya.")
	}
	e, err := last(ctx, r, j.ID)
	if err != nil || (e.Total == j.Total && e.ApprovedAt == nil) {
		return err
	}
	return store.New(r.DB).AddEstimate(ctx, store.AddEstimateParams{TenantID: r.Tenant, OrderID: j.ID, Version: e.Version + 1, Total: j.Total, ActorID: r.Me})
}

// onSpot mencatat biaya yang langsung disetujui di depan pelanggannya, supaya riwayat biayanya tetap ada.
func onSpot(ctx context.Context, r industry.Room, j *industry.Job) error {
	if j.Total == 0 {
		return nil
	}
	if err := offer(ctx, r, j); err != nil {
		return err
	}
	e, err := last(ctx, r, j.ID)
	if err != nil || e.ApprovedAt != nil {
		return err
	}
	through := "di tempat"
	return industry.Changed(store.New(r.DB).ApproveEstimate(ctx, store.ApproveEstimateParams{TenantID: r.Tenant, OrderID: j.ID, Version: e.Version, ApprovedThrough: &through, ApprovedBy: &r.Me}))
}

func (desk) Save(ctx context.Context, r industry.Room, old, now *industry.Job) (e industry.Effect, err error) {
	if old == nil {
		if now.Origin != nil {
			err = store.New(r.DB).AddClaim(ctx, store.AddClaimParams{TenantID: r.Tenant, OrderID: now.ID, OriginID: *now.Origin})
		}
		return e, err
	}
	if old.Total == now.Total || !slices.Contains([]string{offered, agreed, fixing, "Uji"}, now.Stage) {
		return e, nil
	}
	if now.OnSpot {
		return e, onSpot(ctx, r, now)
	}
	// Biaya yang berubah harus disetujui lagi sebelum lanjut dikerjakan.
	if now.Stage != offered {
		e.Reset, e.Drop = offered, []string{approval}
	}
	return e, offer(ctx, r, now)
}

func (desk) Enter(ctx context.Context, r industry.Room, j *industry.Job, to string) error {
	free := j.Total == 0 && j.Origin != nil
	switch to {
	case offered:
		return offer(ctx, r, j)
	case agreed:
		if free {
			return nil
		}
		through := j.Details[approval]
		if through == "" && j.On(approval) {
			return industry.Refuse("NOT_APPROVED", "Tulis dulu pelanggannya setuju lewat apa.")
		}
		if err := offer(ctx, r, j); err != nil {
			return err
		}
		e, err := last(ctx, r, j.ID)
		if err != nil {
			return err
		}
		return industry.Changed(store.New(r.DB).ApproveEstimate(ctx, store.ApproveEstimateParams{TenantID: r.Tenant, OrderID: j.ID, Version: e.Version, ApprovedThrough: industry.Maybe(through), ApprovedBy: &r.Me}))
	case fixing:
		if free {
			return nil
		}
		if j.OnSpot {
			return onSpot(ctx, r, j)
		}
		e, err := last(ctx, r, j.ID)
		if err != nil {
			return err
		}
		if e.ApprovedAt == nil || e.Total < j.Total {
			return industry.Refuse("NOT_APPROVED", "Biayanya belum disetujui pelanggannya. Ajuin lagi dulu, ya.")
		}
	}
	return nil
}

func (desk) Facts(ctx context.Context, r industry.Room, ids []uuid.UUID) (map[uuid.UUID]*industry.Facts, error) {
	rows, err := store.New(r.DB).ListClaims(ctx, store.ListClaimsParams{TenantID: r.Tenant, Ids: ids})
	out := industry.Blank(ids)
	for _, x := range rows {
		out[x.OrderID].Origin = &x.OriginID
	}
	return out, err
}
