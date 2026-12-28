// Package plan menjawab paket apa yang berlaku, jatahnya, dan fitur apa yang belum terbuka.
package plan

import (
	"context"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
)

const (
	CustomRole = "peran_sendiri"
	// Custom adalah Paket Khusus. Harga dan jatahnya dari kesepakatan, bukan dari katalog.
	Custom = "khusus"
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
	// Prices per 1, 6, dan 12 bulan. Kosong berarti tidak bisa dibeli sendiri.
	Prices map[int]money.Rupiah
	// OnSale false berarti cuma yang sudah memakainya yang bisa memperpanjang.
	OnSale bool
}

// Grace adalah masa tenggang paket berbayar, diatur dari admin.
func Grace() time.Duration { return settings.Now().Days("tenggang_hari") }

// Period adalah satu masa yang sudah dibayar, atau masa coba.
type Period = dbgen.ListPeriodsRow

// Addon adalah satu hak fitur tambahan yang masanya sedang berjalan.
type Addon struct {
	SKU, Needs       string
	Business, Outlet *uuid.UUID
	// Quota berisi staff atau outlet kalau fitur ini menambah jatah sebanyak Pack. Isinya sebesar waktu dibayar.
	Quota string
	Pack  int32
}

type Current struct {
	// Closing adalah tanggal datanya dihapus. Kosong berarti usahanya tidak sedang ditutup.
	Closing *time.Time
	Plan
	Status       Status
	Start, EndAt time.Time
	// Periods dimulai dari masa yang berlaku sekarang, lalu yang sudah dibayar untuk nanti.
	Periods []Period
	Addons  []Addon
	// Own kosong berarti jatahnya ikut paket.
	Own   *Limits
	plans []Plan
}

func (c Current) Plans() []Plan { return c.plans }

// Extra adalah tambahan jatah yang masih jalan, dihitung sama buat paket mana pun.
func (c Current) Extra() Limits { return Extra(c.Addons) }

func Extra(addons []Addon) (out Limits) {
	for _, a := range addons {
		switch a.Quota {
		case "staff":
			out.Staff += a.Pack
		case "outlet":
			out.Outlets += a.Pack
		}
	}
	return out
}

// Next adalah paket lain yang sudah dibayar dan jalan setelah yang sekarang habis.
func (c Current) Next() (first, last *Period) {
	for i := range c.Periods {
		if c.Periods[i].Plan != c.Key && first == nil {
			first = &c.Periods[i]
		}
	}
	if first != nil {
		last = &c.Periods[len(c.Periods)-1]
	}
	return first, last
}

// StatusAt: masa coba yang habis langsung baca saja, yang berbayar punya masa tenggang.
func StatusAt(kind string, end, now time.Time) Status {
	switch {
	case now.Before(end) && kind == "trial":
		return Trial
	case now.Before(end):
		return Active
	case kind == "paid" && now.Before(end.Add(Grace())):
		return InGrace
	}
	return ReadOnly
}

func Plans(ctx context.Context, q *dbgen.Queries) ([]Plan, error) {
	rows, err := q.ListPlans(ctx)
	out := make([]Plan, 0, len(rows))
	for _, r := range rows {
		p := Plan{Key: r.Plan, Name: r.Name, ID: r.ID, Rank: r.Rank, OutletLimit: r.OutletLimit, StaffLimit: r.StaffLimit, Features: r.Features, OnSale: r.OnSale, Prices: map[int]money.Rupiah{}}
		for months, price := range map[int]*money.Rupiah{1: r.Price1, 6: r.Price6, 12: r.Price12} {
			if price != nil {
				p.Prices[months] = *price
			}
		}
		out = append(out, p)
	}
	return out, err
}

func Load(ctx context.Context, q *dbgen.Queries, tenant uuid.UUID, now time.Time) (Current, error) {
	periods, err := q.ListPeriods(ctx, tenant)
	if err == nil && len(periods) == 0 {
		err = pgx.ErrNoRows
	}
	if err != nil {
		return Current{}, err
	}
	addons, err := q.ListActiveAddons(ctx, tenant)
	if err != nil {
		return Current{}, err
	}
	plans, err := Plans(ctx, q)
	if err != nil {
		return Current{}, err
	}
	c := Assemble(periods, addons, plans, now)
	own, err := q.FindOwnLimits(ctx, tenant)
	if errors.Is(err, pgx.ErrNoRows) {
		return c, nil
	}
	if own.ClosingAt != nil {
		c.Closing, c.Status = own.ClosingAt, ReadOnly
	}
	if own.OutletLimit != nil && own.StaffLimit != nil {
		c.Own = &Limits{*own.OutletLimit, *own.StaffLimit}
		// Jatah khusus cuma menambah. Tambahan yang dibeli tetap dihitung di atasnya.
		more := c.Extra()
		c.OutletLimit, c.StaffLimit = max(periods[0].OutletLimit, c.Own.Outlets)+more.Outlets, max(periods[0].StaffLimit, c.Own.Staff)+more.Staff
	}
	return c, err
}

// Limits adalah jatah khusus dari tim, di luar paketnya.
type Limits struct{ Outlets, Staff int32 }

// Assemble menyusun keadaan paket dari masa yang tersimpan. Masa pertama adalah yang berlaku sekarang.
func Assemble(periods []Period, addons []dbgen.ListActiveAddonsRow, plans []Plan, now time.Time) Current {
	s := periods[0]
	c := Current{Plan: Plan{Key: s.Plan, Name: s.Name, Rank: s.Rank, Features: s.Features, OutletLimit: s.OutletLimit, StaffLimit: s.StaffLimit}, Start: s.StartAt, EndAt: s.EndAt, Periods: periods, plans: plans}
	// Urutan paket ikut yang terbaru, jadi paket baru dari admin tidak menggeser yang sudah dibayar.
	if i := slices.IndexFunc(plans, func(p Plan) bool { return p.Key == s.Plan }); i >= 0 {
		c.Rank = plans[i].Rank
	}
	// Perpanjangan paket yang sama dibaca sebagai satu masa yang panjang.
	for _, p := range periods[1:] {
		if p.Plan != s.Plan {
			break
		}
		c.EndAt = p.EndAt
	}
	c.Status = StatusAt(s.Kind, c.EndAt, now)
	for _, a := range addons {
		c.Addons = append(c.Addons, Addon{a.Sku, a.Needs, a.BusinessID, a.OutletID, a.Quota, a.Pack})
	}
	more := c.Extra()
	c.OutletLimit, c.StaffLimit = c.OutletLimit+more.Outlets, c.StaffLimit+more.Staff
	return c
}

// Owns menjawab apakah satu fitur tambahan boleh dipakai di sini sekarang: dibeli, masih berlaku, paketnya jalan, dan syaratnya terpenuhi.
// Lisensi sekali beli tetap tercatat waktu paketnya habis, tapi baru bisa dipakai lagi setelah paketnya jalan.
func (c Current) Owns(sku string, business uuid.UUID, outlet *uuid.UUID, t catalog.Template) bool {
	return c.owns(sku, business, outlet, t, 0)
}

func (c Current) owns(sku string, business uuid.UUID, outlet *uuid.UUID, t catalog.Template, depth int) bool {
	if c.Status == ReadOnly || depth > 5 {
		return false
	}
	return slices.ContainsFunc(c.Addons, func(a Addon) bool {
		return a.SKU == sku && (a.Business == nil || *a.Business == business) && (a.Outlet == nil || (outlet != nil && *a.Outlet == *outlet)) &&
			(t.Able(a.Needs) || (!catalog.IsAbility(a.Needs) && c.owns(a.Needs, business, outlet, t, depth+1)))
	})
}

// Locked mengembalikan paket terkecil yang membuka fitur itu, atau nil kalau sudah boleh dipakai.
func Locked(plans []Plan, rank int32, feature string, t catalog.Template) *Plan {
	i := slices.IndexFunc(plans, func(p Plan) bool { return slices.Contains(p.Features, feature) })
	if i < 0 || rank >= plans[i].Rank || t.BuiltIn(feature) {
		return nil
	}
	return &plans[i]
}

// Locked: fitur yang ada di paket waktu dibayar tetap terbuka, walau tim sudah memindahkannya ke paket lain.
func (c Current) Locked(feature string, t catalog.Template) *Plan {
	if slices.Contains(c.Features, feature) {
		return nil
	}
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
