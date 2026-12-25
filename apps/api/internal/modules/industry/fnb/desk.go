package fnb

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/fnb/store"
)

// usualTables dipakai selama pemilik belum mengatur mejanya.
var usualTables = []int{1, 2, 3, 4, 5, 6, 7, 8}

type desk struct{ industry.Plain }

// Save mencatat putaran pertama. Tiap putaran jadi satu tiket dapur.
func (desk) Save(ctx context.Context, r industry.Room, old, now *industry.Job) (e industry.Effect, err error) {
	if old != nil || now.Module != "dapur" || len(now.Lines) == 0 {
		return e, nil
	}
	return e, round(ctx, r, now.ID, 0, len(now.Lines))
}

func round(ctx context.Context, r industry.Room, order uuid.UUID, first, lines int) error {
	q := store.New(r.DB)
	last, err := q.LastRound(ctx, store.LastRoundParams{TenantID: r.Tenant, OrderID: order})
	if err != nil {
		return err
	}
	if last.Round == 0 && first > 0 {
		// Pesanan yang masuk waktu kategorinya dijeda belum punya putaran pertama.
		last.Round = 1
		if err := q.AddRound(ctx, store.AddRoundParams{TenantID: r.Tenant, OrderID: order, Round: 1, FirstLine: 0, Lines: int16(first), ActorID: r.Me}); err != nil {
			return err
		}
	}
	return q.AddRound(ctx, store.AddRoundParams{TenantID: r.Tenant, OrderID: order, Round: int16(last.Round + 1), FirstLine: int16(first), Lines: int16(lines), ActorID: r.Me})
}

func (desk) Act(ctx context.Context, r industry.Room, j *industry.Job, act any) (e industry.Effect, err error) {
	x, ok := act.(industry.AddLines)
	if !ok || j.Module != "dapur" {
		return e, industry.NotHere()
	}
	return e, round(ctx, r, j.ID, x.First, x.Lines)
}

func (desk) Facts(ctx context.Context, r industry.Room, ids []uuid.UUID) (map[uuid.UUID]*industry.Facts, error) {
	rows, err := store.New(r.DB).ListRounds(ctx, store.ListRoundsParams{TenantID: r.Tenant, Ids: ids})
	out := industry.Blank(ids)
	for _, x := range rows {
		f := out[x.OrderID]
		f.Rounds = append(f.Rounds, industry.Round{At: x.CreatedAt, First: int(x.FirstLine), Lines: int(x.Lines)})
	}
	return out, err
}

func (desk) Setup(ctx context.Context, r industry.Room) (out industry.Setup, err error) {
	saved, err := store.New(r.DB).Areas(ctx, store.AreasParams{TenantID: r.Tenant, OutletID: r.Outlet})
	if errors.Is(err, pgx.ErrNoRows) {
		return industry.Setup{Areas: []industry.Area{{Tables: usualTables}}}, nil
	}
	if err != nil {
		return out, err
	}
	return out, json.Unmarshal(saved, &out.Areas)
}

func (desk) Change(ctx context.Context, r industry.Room, change any) error {
	x, ok := change.(industry.SetAreas)
	if !ok {
		return industry.NotHere()
	}
	areas, err := json.Marshal(x.Areas)
	if err != nil {
		return err
	}
	return store.New(r.DB).SetAreas(ctx, store.SetAreasParams{TenantID: r.Tenant, BusinessID: r.Business, OutletID: r.Outlet, Areas: areas})
}
