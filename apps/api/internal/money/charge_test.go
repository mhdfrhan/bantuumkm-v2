package money

import (
	"encoding/json"
	"os"
	"testing"
)

// Web dan server wajib dapat angka yang sama, dan retur sedikit-sedikit harus habis pas.
func TestChargesMatchScreens(t *testing.T) {
	raw, err := os.ReadFile("../../../../contracts/hitungan.json")
	if err != nil {
		t.Fatal(err)
	}
	var v struct {
		Tambahan []struct {
			Bagian         []string
			Layanan, Pajak int
			Ongkir, Bulat  string
			Terdekat       bool
			Hasil          [][2]string
			Balik          []string
		}
	}
	if err := json.Unmarshal(raw, &v); err != nil {
		t.Fatal(err)
	}
	if len(v.Tambahan) < 2000 {
		t.Fatal("contohnya kurang:", len(v.Tambahan))
	}
	rp := func(s string) Rupiah {
		n, err := ParseRupiah(s)
		if err != nil {
			t.Fatal(s, err)
		}
		return n
	}
	names := map[string]string{Service: "layanan", Delivery: "ongkir", Tax: "pajak", Rounding: "bulat"}
	for i, c := range v.Tambahan {
		var goods Rupiah
		for _, b := range c.Bagian {
			goods += rp(b)
		}
		rules := ChargeRules{Service: c.Layanan, Tax: c.Pajak, TaxName: "PB1", Round: rp(c.Bulat), Nearest: c.Terdekat}
		all, err := rules.Apply(goods, rp(c.Ongkir))
		if err != nil {
			t.Fatal(err)
		}
		all = all.Round(rules.Rounded(goods + all.Sum(""))).Solid()
		if len(all) != len(c.Hasil) {
			t.Fatalf("tambahan %d: %v, tampilan %v", i, all, c.Hasil)
		}
		for j, x := range all {
			if names[x.Kind] != c.Hasil[j][0] || x.Amount.String() != c.Hasil[j][1] {
				t.Fatalf("tambahan %d.%d: %v, tampilan %v", i, j, x, c.Hasil[j])
			}
		}
		var gone, money Rupiah
		for j, b := range c.Bagian {
			n := rp(b)
			back, err := all.Refund(goods, gone, gone+n, j == len(c.Bagian)-1)
			if err != nil {
				t.Fatal(err)
			}
			got := n + back.Sum("")
			if got.String() != c.Balik[j] || got < 0 {
				t.Fatalf("retur %d.%d: %v, tampilan %s", i, j, got, c.Balik[j])
			}
			gone, money = gone+n, money+got
		}
		if money != goods+all.Sum("") {
			t.Fatalf("retur %d tidak habis pas: %v dari %v", i, money, goods+all.Sum(""))
		}
	}
}

func TestChargesRefuseTooLarge(t *testing.T) {
	if _, err := (ChargeRules{Service: 2000, Tax: 1500, TaxName: "PB1"}).Apply(Max, 0); err == nil {
		t.Error("total raksasa tidak ditolak")
	}
}
