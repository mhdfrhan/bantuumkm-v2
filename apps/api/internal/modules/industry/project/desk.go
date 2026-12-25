package project

import (
	"context"
	"errors"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/project/store"
)

const (
	offered = "Penawaran"
	agreed  = "Disepakati"
	scope   = "penawaran"
)

type desk struct{ industry.Plain }

// offer menulis versi penawaran baru kalau isi atau biayanya berubah. Versi lama tetap tersimpan.
func offer(ctx context.Context, r industry.Room, j *industry.Job) (version int16, done bool, err error) {
	q := store.New(r.DB)
	last, err := q.LastOffer(ctx, store.LastOfferParams{TenantID: r.Tenant, OrderID: j.ID})
	found := !errors.Is(err, pgx.ErrNoRows)
	if err != nil && found {
		return 0, false, err
	}
	if found && last.Total == j.Total && last.Scope == j.Details[scope] {
		return last.Version, last.AgreedAt != nil, nil
	}
	return last.Version + 1, false, q.AddOffer(ctx, store.AddOfferParams{TenantID: r.Tenant, OrderID: j.ID, Version: last.Version + 1, Total: j.Total, Scope: j.Details[scope], ActorID: r.Me})
}

func agree(ctx context.Context, r industry.Room, j *industry.Job) error {
	version, done, err := offer(ctx, r, j)
	if err != nil || done {
		return err
	}
	return industry.Changed(store.New(r.DB).AgreeOffer(ctx, store.AgreeOfferParams{TenantID: r.Tenant, OrderID: j.ID, Version: version}))
}

func (desk) Save(ctx context.Context, r industry.Room, old, now *industry.Job) (e industry.Effect, err error) {
	if old == nil || !slices.Equal(old.Terms, now.Terms) {
		q := store.New(r.DB)
		if err := q.ClearTerms(ctx, store.ClearTermsParams{TenantID: r.Tenant, OrderID: now.ID}); err != nil {
			return e, err
		}
		for i, t := range now.Terms {
			if err := q.AddTerm(ctx, store.AddTermParams{TenantID: r.Tenant, OrderID: now.ID, Position: int16(i), Name: t.Name, Amount: t.Amount}); err != nil {
				return e, err
			}
		}
	}
	switch {
	case old == nil || now.Stage == "Permintaan":
		return e, nil
	case now.Stage == offered:
		_, _, err = offer(ctx, r, now)
		return e, err
	}
	return e, agree(ctx, r, now)
}

func (desk) Enter(ctx context.Context, r industry.Room, j *industry.Job, to string) (err error) {
	switch to {
	case offered:
		_, _, err = offer(ctx, r, j)
	case agreed:
		err = agree(ctx, r, j)
	}
	return err
}

func (desk) Act(ctx context.Context, r industry.Room, j *industry.Job, act any) (e industry.Effect, err error) {
	x, ok := act.(industry.Revise)
	if !ok {
		return e, industry.NotHere()
	}
	return e, store.New(r.DB).SetRevisions(ctx, store.SetRevisionsParams{TenantID: r.Tenant, OrderID: j.ID, Used: int16(x.Used)})
}

func (desk) Facts(ctx context.Context, r industry.Room, ids []uuid.UUID) (map[uuid.UUID]*industry.Facts, error) {
	q, out := store.New(r.DB), industry.Blank(ids)
	terms, err := q.ListTerms(ctx, store.ListTermsParams{TenantID: r.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, x := range terms {
		out[x.OrderID].Terms = append(out[x.OrderID].Terms, industry.Term{Name: x.Name, Amount: x.Amount})
	}
	revisions, err := q.ListRevisions(ctx, store.ListRevisionsParams{TenantID: r.Tenant, Ids: ids})
	for _, x := range revisions {
		out[x.OrderID].Revisions = int(x.Used)
	}
	return out, err
}
