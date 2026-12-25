package product

import (
	"slices"
	"strings"
	"unicode"

	"github.com/google/uuid"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/stock"
)

// Terms menentukan harga mana yang berlaku untuk satu pembeli.
type Terms struct {
	Tiered         bool // fitur harga bertingkat hidup
	Group, Channel *uuid.UUID
	Today          money.Day
	// Surcharge menambah tarif jam ramai di atas harga yang sudah dipilih.
	Surcharge func(money.Rupiah) money.Rupiah
}

// Price memilih yang termurah untuk satuan dasar. Harga aplikasi pesan antar selalu dipakai walau lebih mahal.
func (x *Product) Price(u dbgen.LoadUnitsRow, n money.Qty, t Terms) (money.Rupiah, string) {
	price, kind := x.cheapest(u, n, t)
	if t.Surcharge != nil {
		if more := t.Surcharge(price); more > 0 {
			return price + more, "peak"
		}
	}
	return price, kind
}

func (x *Product) cheapest(u dbgen.LoadUnitsRow, n money.Qty, t Terms) (money.Rupiah, string) {
	best, kind := u.Price, "normal"
	if u.Factor != 1000 {
		return best, kind
	}
	if t.Channel != nil {
		if h, ok := x.GroupPrices[*t.Channel]; ok {
			return h, "channel"
		}
	}
	offer := func(h money.Rupiah, k string) {
		if h < best {
			best, kind = h, k
		}
	}
	if h, ok := x.Row.Wholesale.At(n); ok && t.Tiered {
		offer(h, "wholesale")
	}
	if t.Group != nil {
		if h, ok := x.GroupPrices[*t.Group]; ok {
			offer(h, "group")
		}
	}
	if r := x.Row; r.PromoPrice != nil && *r.PromoFrom <= t.Today && t.Today <= *r.PromoUntil {
		offer(*r.PromoPrice, "promo")
	}
	return best, kind
}

func (x *Product) yield() (yield, waste money.Qty) {
	if x.Row.RecipeYield == nil {
		return 1000, 0
	}
	return *x.Row.RecipeYield, *x.Row.RecipeWaste
}

// Cost adalah modal satu satuan dasar. ok bernilai false kalau ada bahan yang modalnya belum diisi.
func (s Set) Cost(x *Product) (money.Rupiah, bool) { return s.cost(x, nil) }

func (s Set) cost(x *Product, path []uuid.UUID) (money.Rupiah, bool) {
	path = append(slices.Clip(path), x.ID)
	if len(x.Contents) > 0 {
		return s.costOf(x.Contents, path)
	}
	if x.Row.RecipeYield == nil || (x.Tracked && x.Row.Cost > 0) {
		return x.Row.Cost, x.Row.Cost > 0
	}
	return s.recipeCost(x, path)
}

// recipeCost menghitung modal dari rinciannya, tanpa melihat modal rata-rata yang tersimpan.
func (s Set) recipeCost(x *Product, path []uuid.UUID) (money.Rupiah, bool) {
	batch, ok := s.batchCost(x, path)
	if !ok {
		return 0, false
	}
	yield, _ := x.yield()
	n, err := money.MulDiv(int64(batch), 1000, int64(yield))
	return money.Rupiah(n), err == nil
}

// MakingCost adalah biaya membuat sekian barang menurut resepnya sekarang: bahan, susut, upah, dan lainnya.
func (s Set) MakingCost(x *Product, n money.Qty) (money.Rupiah, bool) {
	if x.Row.RecipeYield == nil && len(x.Ingredients) == 0 {
		return 0, false
	}
	batch, ok := s.batchCost(x, []uuid.UUID{x.ID})
	if !ok {
		return 0, false
	}
	yield, _ := x.yield()
	v, err := money.MulDiv(int64(batch), int64(n), int64(yield))
	return money.Rupiah(v), err == nil
}

func (s Set) batchCost(x *Product, path []uuid.UUID) (money.Rupiah, bool) {
	material, ok := s.costOf(x.Ingredients, path)
	if !ok {
		return 0, false
	}
	var spoil, rest money.Rupiah
	for _, c := range x.Costs {
		switch c.Kind {
		case "material", "packaging":
			spoil += c.Cost
		default:
			rest += c.Cost
		}
	}
	_, waste := x.yield()
	lost, err := money.MulDiv(int64(material+spoil), int64(waste), 100_000)
	return material + spoil + rest + money.Rupiah(lost), err == nil
}

func (s Set) costOf(parts []Part, path []uuid.UUID) (total money.Rupiah, ok bool) {
	for _, r := range parts {
		y := s[r.ID]
		if y == nil || slices.Contains(path, r.ID) {
			return 0, false
		}
		c, known := s.cost(y, path)
		n, err := c.Times(r.Qty)
		if !known || err != nil {
			return 0, false
		}
		total += n
	}
	return total, true
}

// Of adalah modal sekian barang. Yang modalnya belum diisi dihitung nol.
func (s Set) Of(x *Product, n money.Qty) (money.Rupiah, error) {
	c, _ := s.Cost(x)
	return c.Times(n)
}

// Labor adalah upah di dalam modalnya, supaya tidak dihitung dua kali dengan gaji.
func (x *Product) Labor() money.Rupiah {
	var all money.Rupiah
	for _, c := range x.Costs {
		if c.Kind == "labor" {
			all += c.Cost
		}
	}
	yield, _ := x.yield()
	n, _ := money.MulDiv(int64(all), 1000, int64(yield))
	return money.Rupiah(n)
}

// Loops menjawab apakah bahan atau isi paketnya akhirnya kembali ke barang itu sendiri.
func (s Set) Loops(id uuid.UUID, parts []uuid.UUID) bool {
	seen := map[uuid.UUID]bool{}
	var walk func([]uuid.UUID) bool
	walk = func(ids []uuid.UUID) bool {
		for _, i := range ids {
			if i == id {
				return true
			}
			if seen[i] || s[i] == nil {
				continue
			}
			seen[i] = true
			var next []uuid.UUID
			for _, r := range append(slices.Clone(s[i].Ingredients), s[i].Contents...) {
				next = append(next, r.ID)
			}
			if walk(next) {
				return true
			}
		}
		return false
	}
	return walk(parts)
}

// Needs menghitung stok yang berkurang: barangnya sendiri, isi paketnya, atau bahan di resepnya sampai ke bawah.
func (s Set) Needs(lines []Part, recipes bool) ([]stock.Need, error) {
	return s.needs(lines, recipes, false)
}

// Materials menghitung bahan untuk membuat barangnya. Barang jadinya sendiri tidak ikut berkurang walau stoknya dihitung.
func (s Set) Materials(lines []Part) ([]stock.Need, error) { return s.needs(lines, true, true) }

// skipped adalah bahan yang tidak dipakai menurut catatan pembelinya, misalnya "Tanpa gula".
func skipped(note *string) (out []string) {
	if note == nil {
		return nil
	}
	w := words(*note)
	for i := 1; i < len(w); i++ {
		if w[i-1] == "tanpa" {
			out = append(out, w[i])
		}
	}
	return out
}

func words(s string) []string {
	return strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
}

func (s Set) needs(lines []Part, recipes, making bool) ([]stock.Need, error) {
	var out []stock.Need
	var skip []string
	var take func(id uuid.UUID, n money.Qty, path []uuid.UUID) error
	take = func(id uuid.UUID, n money.Qty, path []uuid.UUID) error {
		x := s[id]
		if x == nil || n <= 0 || slices.Contains(path, id) {
			return nil
		}
		path = append(slices.Clip(path), id)
		if len(x.Contents) > 0 {
			for _, r := range x.Contents {
				m, err := money.MulDiv(int64(r.Qty), int64(n), 1000)
				if err == nil {
					err = take(r.ID, money.Qty(m), path)
				}
				if err != nil {
					return err
				}
			}
			return nil
		}
		if x.Tracked && !(making && len(path) == 1) {
			if i := slices.IndexFunc(out, func(y stock.Need) bool { return y.Item.ID == id }); i >= 0 {
				out[i].Qty += n
			} else {
				out = append(out, stock.Need{Item: &x.Item, Qty: n})
			}
			return nil
		}
		if !recipes {
			return nil
		}
		yield, waste := x.yield()
		for _, r := range x.Ingredients {
			if part := s[r.ID]; part != nil && len(skip) > 0 && slices.ContainsFunc(words(part.Row.Name), func(w string) bool { return slices.Contains(skip, w) }) {
				continue
			}
			m, err := money.Ratio(int64(r.Qty), int64(n), int64(100_000+waste), int64(yield), 100_000)
			if err == nil {
				err = take(r.ID, money.Qty(m), path)
			}
			if err != nil {
				return err
			}
		}
		return nil
	}
	for _, l := range lines {
		skip = skipped(l.Note)
		if err := take(l.ID, l.Qty, nil); err != nil {
			return nil, err
		}
	}
	return out, nil
}
