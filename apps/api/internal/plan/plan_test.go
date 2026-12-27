package plan

import (
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/platform/dbgen"
)

var plans = []Plan{
	{"mulai", "Mulai", "mulai-1", 0, 1, 3, nil, nil, true}, {"tumbuh", "Tumbuh", "tumbuh-1", 1, 3, 15, []string{"absensi", "resep", "batch"}, nil, true},
	{"maju", "Maju", "maju-1", 2, 8, 40, []string{CustomRole}, nil, true}, {"khusus", "Khusus", "khusus-1", 3, 0, 0, nil, nil, true},
}

func TestStatusAt(t *testing.T) {
	end := time.Date(2026, 12, 24, 10, 0, 0, 0, time.UTC)
	for _, c := range []struct {
		kind  string
		after time.Duration
		want  Status
	}{
		{"trial", -time.Second, Trial}, {"trial", 0, ReadOnly}, {"trial", time.Hour, ReadOnly},
		{"paid", -time.Second, Active}, {"paid", 0, InGrace}, {"paid", Grace() - time.Second, InGrace}, {"paid", Grace(), ReadOnly},
	} {
		if got := StatusAt(c.kind, end, end.Add(c.after)); got != c.want {
			t.Errorf("%s %s: %s", c.kind, c.after, got)
		}
	}
}

func TestLocks(t *testing.T) {
	toko, _ := catalog.FindTemplate("kelontong")
	bread, _ := catalog.FindTemplate("bread")
	at := func(rank int32) Current { return Current{Plan: Plan{Rank: rank}, plans: plans} }
	if p := at(0).Locked("absensi", toko); p == nil || p.Key != "tumbuh" {
		t.Error("absensi harusnya terkunci di Mulai")
	}
	for _, ok := range []bool{at(1).Locked("absensi", toko) == nil, at(3).Locked(CustomRole, toko) == nil, at(1).Locked(CustomRole, toko) != nil, at(0).Locked("kasir", toko) == nil} {
		if !ok {
			t.Error("kunci paket salah")
		}
	}
	if bread.BuiltIn("batch") && at(0).Locked("batch", bread) != nil {
		t.Error("bawaan jenis usaha ikut terkunci")
	}
	if got := at(0).Active(toko, []string{"absensi"}); len(got) != len(toko.Active(nil)) {
		t.Error("fitur terkunci tetap hidup:", got)
	}
}

func TestSmallest(t *testing.T) {
	toko, _ := catalog.FindTemplate("kelontong")
	for _, c := range []struct {
		outlets, staff int32
		features       []string
		want           string
	}{{1, 0, nil, "mulai"}, {0, 0, nil, "mulai"}, {2, 0, nil, "tumbuh"}, {1, 4, nil, "tumbuh"}, {1, 0, []string{"absensi"}, "tumbuh"}, {1, 0, []string{CustomRole}, "maju"}, {8, 40, nil, "maju"}, {9, 0, nil, ""}} {
		if got, ok := Smallest(plans, c.outlets, c.staff, c.features, toko); got.Key != c.want || ok != (c.want != "") {
			t.Errorf("%+v: %q %v", c, got.Key, ok)
		}
	}
}

// V03 dan V04: hak cuma berlaku di tempat yang dibeli, selama paketnya jalan, dan selama syaratnya masih ada.
func TestOwns(t *testing.T) {
	kafe, _ := catalog.FindTemplate("kafe")
	toko, _ := catalog.FindTemplate("kelontong")
	mine, other, a, b := uuid.New(), uuid.New(), uuid.New(), uuid.New()
	c := Current{Status: Active, Addons: []Addon{{SKU: "kds", Needs: "kitchen", Business: &mine, Outlet: &a}, {SKU: "brand_receipt", Needs: "receipt", Business: &mine}, {SKU: "wa_credits", Needs: "wa_auto", Business: &mine}}}
	check := func(what string, got, want bool) {
		t.Helper()
		if got != want {
			t.Error(what, got)
		}
	}
	check("cabang yang dibeli", c.Owns("kds", mine, &a, kafe), true)
	check("cabang lain", c.Owns("kds", mine, &b, kafe), false)
	check("tanpa cabang", c.Owns("kds", mine, nil, kafe), false)
	check("usaha lain", c.Owns("kds", other, &a, kafe), false)
	check("jenis usaha tanpa dapur", c.Owns("kds", mine, &a, toko), false)
	check("syaratnya tidak punya", c.Owns("wa_credits", mine, nil, kafe), false)
	c.Addons = append(c.Addons, Addon{SKU: "wa_auto", Needs: "online", Business: &mine})
	check("syaratnya ada", c.Owns("wa_credits", mine, nil, kafe), true)
	for s, want := range map[Status]bool{Trial: true, Active: true, InGrace: true, ReadOnly: false} {
		c.Status = s
		check("lisensi waktu "+string(s), c.Owns("brand_receipt", mine, nil, kafe), want)
	}
}

func TestAssemble(t *testing.T) {
	at := time.Date(2026, 12, 25, 0, 0, 0, 0, time.UTC)
	row := func(plan string, from, to int) Period {
		return Period{Kind: "paid", Plan: plan, Name: plan, StaffLimit: 3, StartAt: at.AddDate(0, 0, from), EndAt: at.AddDate(0, 0, to)}
	}
	c := Assemble([]Period{row("mulai", -10, 20), row("mulai", 20, 50), row("tumbuh", 50, 80), row("tumbuh", 80, 110)}, []dbgen.ListActiveAddonsRow{{Sku: "staff5", Quota: "staff", Pack: 5}, {Sku: "staff5", Quota: "staff", Pack: 5}}, plans, at)
	first, last := c.Next()
	if !c.EndAt.Equal(at.AddDate(0, 0, 50)) || c.StaffLimit != 13 || first == nil || !first.StartAt.Equal(c.EndAt) || !last.EndAt.Equal(at.AddDate(0, 0, 110)) {
		t.Error(c.EndAt, c.StaffLimit, first, last)
	}
}
