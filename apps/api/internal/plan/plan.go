// Package plan menjawab paket apa yang berlaku, jatahnya, dan fitur apa yang belum terbuka.
package plan

import (
	"context"
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
)

const (
	Grace      = 3 * 24 * time.Hour
	CustomRole = "peran_sendiri"
)

type Status string

const (
	Trial    Status = "trial"
	Active   Status = "active"
	InGrace  Status = "grace"
	ReadOnly Status = "read_only"
)

type Plan struct {
	Key, Name               string
	ID                      string
	Rank                    int32
	OutletLimit, StaffLimit int32
	Features                []string
}

type Current struct {
	Plan
	Status       Status
	Start, EndAt time.Time
	plans        []Plan
}

// StatusAt: masa coba yang habis langsung baca saja, yang berbayar punya tenggang tiga hari.
func StatusAt(kind string, end, now time.Time) Status {
	switch {
	case now.Before(end) && kind == "trial":
		return Trial
	case now.Before(end):
		return Active
	case kind == "paid" && now.Before(end.Add(Grace)):
		return InGrace
	}
	return ReadOnly
}

func Plans(ctx context.Context, q *dbgen.Queries) ([]Plan, error) {
	rows, err := q.ListPlans(ctx)
	out := make([]Plan, 0, len(rows))
	for _, r := range rows {
		out = append(out, Plan{r.Plan, r.Name, r.ID, r.Rank, r.OutletLimit, r.StaffLimit, r.Features})
	}
	return out, err
}

func Load(ctx context.Context, q *dbgen.Queries, tenant uuid.UUID, now time.Time) (Current, error) {
	s, err := q.FindSubscription(ctx, tenant)
	if err != nil {
		return Current{}, err
	}
	plans, err := Plans(ctx, q)
	return Current{Plan{Key: s.Plan, Name: s.Name, Rank: s.Rank, OutletLimit: s.OutletLimit, StaffLimit: s.StaffLimit}, StatusAt(s.Kind, s.EndAt, now), s.StartAt, s.EndAt, plans}, err
}

// Locked mengembalikan paket terkecil yang membuka fitur itu, atau nil kalau sudah boleh dipakai.
func Locked(plans []Plan, rank int32, feature string, t catalog.Template) *Plan {
	i := slices.IndexFunc(plans, func(p Plan) bool { return slices.Contains(p.Features, feature) })
	if i < 0 || rank >= plans[i].Rank || t.BuiltIn(feature) {
		return nil
	}
	return &plans[i]
}

func (c Current) Locked(feature string, t catalog.Template) *Plan {
	return Locked(c.plans, c.Rank, feature, t)
}

// Active adalah menu yang benar-benar hidup. Yang nyala tapi terkunci paket dianggap mati, catatannya tetap ada.
func (c Current) Active(t catalog.Template, chosen []string) []string {
	open := []string{}
	for _, m := range chosen {
		if c.Locked(m, t) == nil {
			open = append(open, m)
		}
	}
	return t.Active(open)
}

func NeedsPlan(p *Plan) error {
	e := problem.New(403, "PLAN_REQUIRED", "Bagian ini ada di paket "+p.Name+". Naik paket dulu buat pakai ini.")
	e.Fields = map[string]string{"plan": p.Key}
	return e
}

// Smallest memilih paket terkecil yang muat cabang, karyawan, dan fitur yang diminta. Paket Khusus tidak pernah dipilih sendiri.
func Smallest(plans []Plan, outlets, staff int32, features []string, t catalog.Template) (Plan, bool) {
	for _, p := range plans {
		if p.OutletLimit < max(outlets, 1) || p.StaffLimit < staff {
			continue
		}
		if !slices.ContainsFunc(features, func(f string) bool { return Locked(plans, p.Rank, f, t) != nil }) {
			return p, true
		}
	}
	return Plan{}, false
}

// Largest adalah paket biasa yang paling besar. Paket Khusus jatahnya nol, jadi tidak ikut.
func Largest(plans []Plan) (out Plan) {
	for _, p := range plans {
		if p.OutletLimit > out.OutletLimit {
			out = p
		}
	}
	return out
}
