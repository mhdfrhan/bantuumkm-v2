package money

import (
	"encoding/json"
	"os"
	"testing"
)

// Modal rata-rata dan pembulatannya sama dengan layar, lihat packages/data/src/uji-hitungan-server.mjs.
func TestUnitCostSameAsScreens(t *testing.T) {
	raw, err := os.ReadFile("../../../../contracts/hitungan.json")
	if err != nil {
		t.Fatal(err)
	}
	var v struct {
		Rata []struct {
			Modal, Lama, Nilai, Tambah, Jumlah string
			Hasil                              [4]string
		}
	}
	if err := json.Unmarshal(raw, &v); err != nil {
		t.Fatal(err)
	}
	if len(v.Rata) < 150 {
		t.Fatal("contoh hitungannya kurang:", len(v.Rata))
	}
	for i, c := range v.Rata {
		cost, err1 := ParseCost(c.Modal)
		old, err2 := thousandths(c.Lama)
		value, err3 := ParseRupiah(c.Nilai)
		n, err4 := ParseQty(c.Tambah)
		q, err5 := ParseQty(c.Jumlah)
		up, err6 := Average(cost, old, value, n)
		back, err7 := Average(up, old+n, -value, -n)
		all, err8 := up.Times(q)
		unit, err9 := cost.Scale(n + 1)
		for _, err := range []error{err1, err2, err3, err4, err5, err6, err7, err8, err9} {
			if err != nil {
				t.Fatal(i, err)
			}
		}
		if got := [4]string{up.String(), back.String(), all.String(), unit.String()}; got != c.Hasil {
			t.Errorf("rata %d %+v: %v", i, c, got)
		}
	}
}

func TestUnitCostText(t *testing.T) {
	for _, s := range []string{"-1", "1.2345", "1,5", "", ".5", "1e3", "1234567890123"} {
		if _, err := ParseCost(s); err == nil {
			t.Error("harusnya ditolak:", s)
		}
	}
	for s, want := range map[string]string{"12.5": "12.5", "12.500": "12.5", "0.001": "0.001", "999999999999.999": "999999999999.999"} {
		if n, err := ParseCost(s); err != nil || n.String() != want {
			t.Error(s, n, err)
		}
	}
}
