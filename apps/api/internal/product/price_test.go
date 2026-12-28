package product

import (
	"encoding/json"
	"os"
	"strconv"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
)

func id(s string) uuid.UUID { return uuid.NewSHA1(uuid.Nil, []byte(s)) }

func rp(t *testing.T, s string) money.Rupiah {
	t.Helper()
	n, err := money.ParseRupiah(s)
	if err != nil {
		t.Fatal(s, err)
	}
	return n
}

func cost(t *testing.T, s string) money.Cost {
	t.Helper()
	n, err := money.ParseCost(s)
	if err != nil {
		t.Fatal(s, err)
	}
	return n
}

func qty(t *testing.T, s string) money.Qty {
	t.Helper()
	n, err := money.ParseQty(s)
	if err != nil {
		t.Fatal(s, err)
	}
	return n
}

// Angkanya dibuat oleh mesin hitung tampilan, lihat packages/data/src/uji-hitungan-server.mjs.
func TestSameAsScreens(t *testing.T) {
	raw, err := os.ReadFile("../../../../contracts/hitungan.json")
	if err != nil {
		t.Fatal(err)
	}
	type parts []struct {
		Barang string `json:"barang_id"`
		Jumlah string
	}
	var v struct {
		Harga []struct {
			Satuan   struct{ Harga, Faktor string }
			Grosir   []struct{ Min, Harga string }
			Promo    *struct{ Harga, Mulai, Selesai string }
			Kelompok map[string]string `json:"harga_kelompok"`
			Jumlah   string
			Cara     struct {
				Bertingkat     bool
				Kelompok, Asal *string
				HariIni        string
			}
			Hasil [2]string
		}
		Gratis []struct {
			Satuan   struct{ Harga, Faktor string }
			Promo    *struct{ Harga, Mulai, Selesai string }
			Aplikasi map[string]string `json:"harga_kelompok"`
			Gratis   struct {
				Beli, Gratis   int16
				Mulai, Selesai string
			}
			Jumlah string
			Cara   struct {
				Asal    *string
				HariIni string
			}
			Hasil [3]string
		}
		Modal []struct {
			Barang []struct {
				ID, Modal string
				Stok      *string
				Resep     parts
				Paket     parts `json:"isi_paket"`
				Hpp       *struct {
					Hasil, Susut string
					Biaya        []struct{ Jenis, Biaya string }
				}
			}
			Hasil []struct {
				Modal   *string
				Upah    string
				Putar   bool
				Takaran []string
			}
		}
	}
	if err := json.Unmarshal(raw, &v); err != nil {
		t.Fatal(err)
	}
	if len(v.Harga) < 200 || len(v.Modal) < 150 {
		t.Fatal("contoh hitungannya kurang:", len(v.Harga), len(v.Modal))
	}

	names := map[string]string{"normal": "jual", "wholesale": "grosir", "group": "kelompok", "channel": "aplikasi", "promo": "promo"}
	for i, c := range v.Harga {
		x := &Product{GroupPrices: map[uuid.UUID]money.Rupiah{}}
		for k, h := range c.Kelompok {
			x.GroupPrices[id(k)] = rp(t, h)
		}
		for _, g := range c.Grosir {
			x.Row.Wholesale = append(x.Row.Wholesale, money.Tier{Min: qty(t, g.Min), Price: rp(t, g.Harga)})
		}
		if p := c.Promo; p != nil {
			at, from, until := rp(t, p.Harga), money.Day(p.Mulai), money.Day(p.Selesai)
			x.Row.PromoPrice, x.Row.PromoFrom, x.Row.PromoUntil = &at, &from, &until
		}
		terms := Terms{Tiered: c.Cara.Bertingkat, Today: money.Day(c.Cara.HariIni)}
		if k := c.Cara.Kelompok; k != nil {
			g := id(*k)
			terms.Group = &g
		}
		if k := c.Cara.Asal; k != nil {
			g := id(*k)
			terms.Channel = &g
		}
		got, kind := x.Price(dbgen.LoadUnitsRow{Factor: qty(t, c.Satuan.Faktor), Price: rp(t, c.Satuan.Harga)}, qty(t, c.Jumlah), terms)
		if got.String() != c.Hasil[0] || names[kind] != c.Hasil[1] {
			t.Errorf("harga %d: %s %s, seharusnya %v", i, got, kind, c.Hasil)
		}
	}

	if len(v.Gratis) < 300 {
		t.Fatal("contoh promo gratisnya kurang:", len(v.Gratis))
	}
	for i, c := range v.Gratis {
		x := &Product{GroupPrices: map[uuid.UUID]money.Rupiah{}}
		for k, h := range c.Aplikasi {
			x.GroupPrices[id(k)] = rp(t, h)
		}
		if p := c.Promo; p != nil {
			at, from, until := rp(t, p.Harga), money.Day(p.Mulai), money.Day(p.Selesai)
			x.Row.PromoPrice, x.Row.PromoFrom, x.Row.PromoUntil = &at, &from, &until
		}
		from, until := money.Day(c.Gratis.Mulai), money.Day(c.Gratis.Selesai)
		x.Row.GiftBuy, x.Row.GiftFree, x.Row.GiftFrom, x.Row.GiftUntil = &c.Gratis.Beli, &c.Gratis.Gratis, &from, &until
		terms := Terms{Today: money.Day(c.Cara.HariIni)}
		if k := c.Cara.Asal; k != nil {
			g := id(*k)
			terms.Channel = &g
		}
		u, n := dbgen.LoadUnitsRow{Factor: qty(t, c.Satuan.Faktor), Price: rp(t, c.Satuan.Harga)}, qty(t, c.Jumlah)
		price, kind := x.Price(u, n, terms)
		got := [3]string{price.String(), names[kind], ""}
		if pay, ok := x.Gift(u, n, terms); ok {
			got = [3]string{u.Price.String(), "gratis", pay.String()}
		}
		if got != c.Hasil {
			t.Errorf("gratis %d: %v, seharusnya %v", i, got, c.Hasil)
		}
	}

	kinds := map[string]string{"bahan": "material", "kemasan": "packaging", "upah": "labor", "pihak_lain": "vendor", "lain": "other"}
	for i, c := range v.Modal {
		s := Set{}
		read := func(in parts) (out []Part) {
			for _, r := range in {
				out = append(out, Part{ID: id(r.Barang), Qty: qty(t, r.Jumlah)})
			}
			return
		}
		for _, b := range c.Barang {
			x := &Product{Ingredients: read(b.Resep), Contents: read(b.Paket)}
			x.ID, x.Tracked, x.Row.Cost = id(b.ID), b.Stok != nil, cost(t, b.Modal)
			if h := b.Hpp; h != nil {
				yield, waste := qty(t, h.Hasil), qty(t, h.Susut)
				x.Row.RecipeYield, x.Row.RecipeWaste = &yield, &waste
				for _, y := range h.Biaya {
					x.Costs = append(x.Costs, dbgen.LoadCostsRow{Kind: kinds[y.Jenis], Cost: rp(t, y.Biaya)})
				}
			}
			s[x.ID] = x
		}
		for n, b := range c.Barang {
			x, want := s[id(b.ID)], c.Hasil[n]
			got, ok := s.Cost(x)
			if ok != (want.Modal != nil) || ok && got.String() != *want.Modal {
				t.Errorf("modal %d %s: %s %v, seharusnya %v", i, b.ID, got, ok, want.Modal)
			}
			if got := x.Labor().String(); got != want.Upah {
				t.Errorf("upah %d %s: %s, seharusnya %s", i, b.ID, got, want.Upah)
			}
			var next []uuid.UUID
			for _, r := range append(read(b.Resep), read(b.Paket)...) {
				next = append(next, r.ID)
			}
			if got := s.Loops(x.ID, next); got != want.Putar {
				t.Errorf("putar %d %s: %v", i, b.ID, got)
			}
			// Bahan pertama saja, karena bahan yang sama dijumlahkan jadi satu kebutuhan.
			if len(b.Resep) != 1 || want.Putar || s[id(b.Resep[0].Barang)] == nil || !s[id(b.Resep[0].Barang)].Tracked || len(s[id(b.Resep[0].Barang)].Contents) > 0 {
				continue
			}
			plain := *x
			plain.Tracked = false
			needs, err := Set{x.ID: &plain, id(b.Resep[0].Barang): s[id(b.Resep[0].Barang)]}.Needs([]Part{{ID: x.ID, Qty: 7250}}, true)
			if err != nil || len(needs) != 1 || strconv.FormatInt(int64(needs[0].Qty), 10) != want.Takaran[0] {
				t.Errorf("takaran %d %s: %+v %v, seharusnya %s", i, b.ID, needs, err, want.Takaran[0])
			}
		}
	}
}
