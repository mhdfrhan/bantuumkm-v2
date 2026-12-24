package tenant

import (
	"slices"
	"strings"
	"testing"
)

func TestOutletNames(t *testing.T) {
	for name, want := range map[string][]string{"Toko Sari": {"Toko Sari", "Cabang 2", "Cabang 3"}, "cabang 2": {"cabang 2", "Cabang 3", "Cabang 4"}} {
		if got := outletNames(name, 3); !slices.Equal(got, want) {
			t.Errorf("%s: %v", name, got)
		}
	}
	if got := outletNames(strings.Repeat("é", 80), 1); len(got) != 1 || len([]rune(got[0])) != 60 {
		t.Error("nama cabang pertama terlalu panjang:", got)
	}
}
