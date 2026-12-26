package purchasing

import (
	"testing"

	"bantuumkm/api/internal/money"
)

func TestSuggestion(t *testing.T) {
	q := func(n int64) money.Qty { return money.Qty(n * 1000) }
	for _, x := range []struct {
		name string
		in   pace
		want money.Qty
	}{
		// 90 dalam 30 hari = 3 sehari. Butuh 3 x (2 + 7) + 5 - 4 = 28.
		{"hitungan biasa", pace{Sold: q(90), Low: q(5), Stock: q(4), Factor: q(1), Days: 30, Lead: 2}, q(28)},
		{"dibulatkan ke dus isi 12", pace{Sold: q(90), Low: q(5), Stock: q(4), Factor: q(12), Days: 30, Lead: 2}, q(36)},
		{"yang lagi dipesan dihitung", pace{Sold: q(90), Low: q(5), Stock: q(4), Incoming: q(3), Factor: q(1), Days: 30, Lead: 2}, q(25)},
		{"pesanannya udah cukup", pace{Sold: q(90), Low: q(5), Stock: q(4), Incoming: q(28), Factor: q(1), Days: 30, Lead: 2}, 0},
		{"stok pas di batas pesan", pace{Sold: q(90), Low: q(5), Stock: q(11), Factor: q(1), Days: 30, Lead: 2}, q(21)},
		{"stok sedikit di atas batas pesan", pace{Sold: q(90), Low: q(5), Stock: q(12), Factor: q(1), Days: 30, Lead: 2}, 0},
		{"barang baru 6 hari", pace{Sold: q(90), Stock: 0, Factor: q(1), Days: 6, Lead: 2}, 0},
		{"barang 7 hari", pace{Sold: q(7), Stock: 0, Factor: q(1), Days: 7, Lead: 0}, q(7)},
		{"nggak laku", pace{Sold: 0, Low: q(5), Stock: 0, Factor: q(1), Days: 30, Lead: 2}, 0},
		{"lebih banyak yang balik", pace{Sold: q(-3), Low: q(5), Stock: 0, Factor: q(1), Days: 30, Lead: 2}, 0},
		{"stok minus", pace{Sold: q(30), Stock: q(-2), Factor: q(1), Days: 30, Lead: 0}, q(9)},
		{"pecahan kilo", pace{Sold: 4500, Stock: 0, Factor: 500, Days: 30, Lead: 1}, 1500},
		{"angka paling besar nggak luber", pace{Sold: q(999_999_999_999), Factor: q(1), Days: 30, Lead: 60}, q(2_233_333_333_332)},
	} {
		if got := x.in.quantity(); got != x.want {
			t.Errorf("%s: dapat %s, harusnya %s", x.name, got, x.want)
		}
	}
}
