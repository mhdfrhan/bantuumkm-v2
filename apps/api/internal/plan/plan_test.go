package plan

import (
	"testing"
	"time"

	"bantuumkm/api/internal/catalog"
)

var plans = []Plan{
	{"mulai", "Mulai", "mulai-1", 0, 1, 3, nil}, {"tumbuh", "Tumbuh", "tumbuh-1", 1, 3, 15, []string{"absensi", "resep", "batch"}},
	{"maju", "Maju", "maju-1", 2, 8, 40, []string{CustomRole}}, {"khusus", "Khusus", "khusus-1", 3, 0, 0, nil},
}

func TestStatusAt(t *testing.T) {
	end := time.Date(2026, 12, 24, 10, 0, 0, 0, time.UTC)
	for _, c := range []struct {
		kind  string
		after time.Duration
		want  Status
	}{
		{"trial", -time.Second, Trial}, {"trial", 0, ReadOnly}, {"trial", time.Hour, ReadOnly},
		{"paid", -time.Second, Active}, {"paid", 0, InGrace}, {"paid", Grace - time.Second, InGrace}, {"paid", Grace, ReadOnly},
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
