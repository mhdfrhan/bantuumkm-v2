package product

import (
	"cmp"
	"context"
	"slices"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

// checker memegang yang sudah ada di cabang, jadi 500 barang dari berkas cukup sekali membaca database.
type checker struct {
	p       *workspace.Place
	names   map[string]uuid.UUID
	codes   map[string]dbgen.FindBarcodesRow
	groups  map[uuid.UUID]bool
	parts   Set
	seeCost bool
}

func list[T any](s *[]T) []T {
	if s == nil {
		return nil
	}
	return *s
}

func newChecker(ctx context.Context, p *workspace.Place, in []contract.ProductInput, names []string) (*checker, error) {
	c := &checker{p: p, names: map[string]uuid.UUID{}, codes: map[string]dbgen.FindBarcodesRow{}, groups: map[uuid.UUID]bool{}, seeCost: p.Special(access.Cost)}
	var codes []string
	var parts []uuid.UUID
	for _, x := range in {
		names = append(names, workspace.Tidy(x.Name))
		if x.Barcode != nil {
			codes = append(codes, workspace.Tidy(*x.Barcode))
		}
		for _, u := range list(x.OtherUnits) {
			if u.Barcode != nil {
				codes = append(codes, workspace.Tidy(*u.Barcode))
			}
		}
		for _, r := range append(slices.Clone(list(x.Ingredients)), list(x.Contents)...) {
			parts = append(parts, r.ProductId)
		}
	}
	taken, err := p.FindNames(ctx, dbgen.FindNamesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Names: names})
	if err != nil {
		return nil, err
	}
	for _, r := range taken {
		c.names[strings.ToLower(r.Name)] = r.ID
	}
	used, err := p.FindBarcodes(ctx, dbgen.FindBarcodesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Codes: codes})
	if err != nil {
		return nil, err
	}
	for _, r := range used {
		c.codes[*r.Barcode] = r
	}
	groups, err := p.ListPriceGroups(ctx, p.Tenant)
	if err != nil {
		return nil, err
	}
	for _, g := range groups {
		c.groups[g.ID] = g.BusinessID == p.Business.ID
	}
	c.parts, err = Load(ctx, p, parts)
	return c, err
}

// draft adalah isi barang yang sudah benar dan siap ditulis.
type draft struct {
	row    dbgen.InsertProductParams
	units  []dbgen.InsertUnitsParams
	parts  []dbgen.InsertPartsParams
	costs  []dbgen.InsertCostsParams
	groups []dbgen.InsertGroupPricesParams
	// reprice berarti rincian modalnya ikut dikirim oleh orang yang boleh melihat modal.
	reprice, dropRecipe bool
}

const (
	onlyNumbers = "Isi pakai angka."
	badUnits    = "Lengkapi nama, isi, dan harganya."
)

// check memeriksa satu barang. self kosong kalau barangnya baru.
func (c *checker) check(in contract.ProductInput, self *Product) (d draft, f workspace.Form) {
	f = workspace.Form{}
	r := &d.row
	r.TenantID, r.BusinessID, r.OutletID, r.ID, r.Kind = c.p.Tenant, c.p.Business.ID, c.p.Outlet.ID, uuid.New(), string(in.Kind)
	if self != nil {
		r.ID = self.ID
	}
	switch in.Kind {
	case "goods", "service", "bundle", "ingredient":
	default:
		f.Wrong("kind", "Pilih jenis barangnya.")
	}
	r.Name = f.Text("name", in.Name, 92, "Namanya belum diisi.")
	if id, ok := c.names[strings.ToLower(r.Name)]; ok && id != r.ID {
		f.Wrong("name", "Nama ini udah ada.")
	}
	price := f.Price("price", in.Price, "Isi harganya pakai angka.")
	r.BaseUnit = f.Text("base_unit", in.BaseUnit, 20, "Misalnya: bungkus.")
	r.Category = f.Maybe("category", in.Category, 40)
	if workspace.Str(in.MinQuantity) != "" {
		if n := f.Count("min_quantity", *in.MinQuantity, onlyNumbers); n > 0 {
			r.MinQuantity = &n
		}
	}
	if workspace.Str(in.LowStock) != "" {
		n := f.Count("low_stock", *in.LowStock, onlyNumbers)
		r.LowStock = &n
	}
	c.units(in, self, price, &d, f)
	r.Wholesale = tiers(list(in.Wholesale), price, f)
	if x := in.Promo; x != nil {
		at := f.Price("promo", x.Price, "Harga promonya harus lebih murah.")
		if at >= price {
			f.Wrong("promo", "Harga promonya harus lebih murah.")
		}
		from, until := f.Day("promo", &x.From, "Isi tanggal mulai dan selesainya."), f.Day("promo", &x.Until, "Isi tanggal mulai dan selesainya.")
		if from == nil || until == nil || *until < *from {
			f.Wrong("promo", "Isi tanggal mulai dan selesainya.")
		}
		r.PromoPrice, r.PromoFrom, r.PromoUntil = &at, from, until
	}
	if x := in.Gift; x != nil {
		from, until := f.Day("gift", &x.From, "Isi tanggal mulai dan selesainya."), f.Day("gift", &x.Until, "Isi tanggal mulai dan selesainya.")
		if from == nil || until == nil || *until < *from {
			f.Wrong("gift", "Isi tanggal mulai dan selesainya.")
		}
		if x.Buy < 1 || x.Buy > 100 || x.Free < 1 || x.Free > x.Buy {
			f.Wrong("gift", "Gratisnya paling banyak sama dengan yang dibeli, dan belinya sampai 100.")
		} else {
			buy, free := int16(x.Buy), int16(x.Free)
			r.GiftBuy, r.GiftFree, r.GiftFrom, r.GiftUntil = &buy, &free, from, until
		}
	}
	seen := map[uuid.UUID]bool{}
	for _, g := range list(in.GroupPrices) {
		at := f.Price("group_prices", g.Price, "Isi harganya pakai angka.")
		if !c.groups[g.GroupId] || seen[g.GroupId] {
			f.Wrong("group_prices", "Kelompok harganya udah berubah. Muat ulang dulu.")
		}
		seen[g.GroupId] = true
		d.groups = append(d.groups, dbgen.InsertGroupPricesParams{TenantID: r.TenantID, BusinessID: r.BusinessID, OutletID: r.OutletID, ProductID: r.ID, PriceGroupID: g.GroupId, Price: at})
	}
	r.ExpiresOn = f.Day("expires_on", in.ExpiresOn, "Pilih tanggalnya.")
	c.contents(in, self, &d, f)
	c.costs(in, self, &d, f)
	return d, f
}

// tiers mengurutkan tingkat harganya dan memastikan makin banyak belinya makin murah.
func tiers(in []contract.WholesaleInput, price money.Rupiah, f workspace.Form) money.Tiers {
	const key = "wholesale"
	out := money.Tiers{}
	if len(in) > money.MaxTiers {
		f.Wrong(key, "Paling banyak 5 tingkat harga.")
		return out
	}
	for _, w := range in {
		out = append(out, money.Tier{Min: f.Qty(key, w.Min, "Isi jumlah minimal dan harganya."), Price: f.Price(key, w.Price, "Isi jumlah minimal dan harganya.")})
	}
	slices.SortStableFunc(out, func(a, b money.Tier) int { return cmp.Compare(a.Min, b.Min) })
	for i, x := range out {
		switch {
		case i == 0 && x.Price >= price:
			f.Wrong(key, "Harga grosirnya harus lebih murah.")
		case i > 0 && x.Min == out[i-1].Min:
			f.Wrong(key, "Ada jumlah minimal yang sama. Bedain, ya.")
		case i > 0 && x.Price >= out[i-1].Price:
			f.Wrong(key, "Makin banyak belinya, harganya harus makin murah.")
		}
	}
	return out
}

func (c *checker) units(in contract.ProductInput, self *Product, price money.Rupiah, d *draft, f workspace.Form) {
	r := &d.row
	add := func(name string, factor money.Qty, price money.Rupiah, code *string) {
		u := dbgen.InsertUnitsParams{TenantID: r.TenantID, BusinessID: r.BusinessID, OutletID: r.OutletID, ProductID: r.ID, ID: uuid.New(), Name: name, Factor: factor, Price: price, Position: int16(len(d.units))}
		// Satuan lama memakai nomor lamanya, jadi keranjang yang sedang disimpan tetap menunjuk ke satuan yang benar.
		if self != nil {
			if i := slices.IndexFunc(self.Units, func(o dbgen.LoadUnitsRow) bool {
				return (o.Position == 0) == (u.Position == 0) && (u.Position == 0 || strings.EqualFold(o.Name, name)) && !slices.ContainsFunc(d.units, func(x dbgen.InsertUnitsParams) bool { return x.ID == o.ID })
			}); i >= 0 {
				u.ID = self.Units[i].ID
			}
		}
		u.Barcode = f.Maybe("barcode", code, 40)
		if u.Barcode != nil {
			if by, ok := c.codes[*u.Barcode]; ok && by.ID != r.ID {
				f.Wrong("barcode", "Kode ini udah dipakai "+by.Name+".")
			}
			if slices.ContainsFunc(d.units, func(x dbgen.InsertUnitsParams) bool { return x.Barcode != nil && *x.Barcode == *u.Barcode }) {
				f.Wrong("barcode", "Tiap satuan harus beda kodenya.")
			}
		}
		d.units = append(d.units, u)
	}
	add(r.BaseUnit, 1000, price, in.Barcode)
	for _, u := range list(in.OtherUnits) {
		add(f.Text("other_units", u.Name, 30, badUnits), f.Qty("other_units", u.Factor, badUnits), f.Price("other_units", u.Price, badUnits), u.Barcode)
	}
	if len(d.units) > 11 {
		f.Wrong("other_units", "Paling banyak 10 satuan lain.")
	}
}

func (c *checker) contents(in contract.ProductInput, self *Product, d *draft, f workspace.Form) {
	r := &d.row
	add := func(key, kind, message string, parts []contract.PartInput, allowed func(*Product) bool) (ids []uuid.UUID) {
		if len(parts) > 60 {
			f.Wrong(key, "Paling banyak 60.")
		}
		for i, x := range parts {
			n, y := f.Qty(key, x.Quantity, message), c.parts[x.ProductId]
			if y == nil || !y.Live() || !allowed(y) {
				f.Wrong(key, message)
			}
			ids = append(ids, x.ProductId)
			d.parts = append(d.parts, dbgen.InsertPartsParams{TenantID: r.TenantID, BusinessID: r.BusinessID, OutletID: r.OutletID, ProductID: r.ID, Kind: kind, Position: int16(i), PartID: x.ProductId, Quantity: n})
		}
		if self != nil && c.parts.Loops(self.ID, ids) {
			f.Wrong(key, "Bahannya muter ke barang ini sendiri. Coba cek lagi.")
		}
		return ids
	}
	add("ingredients", "recipe", "Lengkapi bahan dan takarannya.", list(in.Ingredients), func(y *Product) bool { return y.Row.Kind == "ingredient" })
	if in.Contents != nil && in.Kind == "bundle" {
		if n := add("contents", "bundle", "Lengkapi isi paketnya.", *in.Contents, func(*Product) bool { return true }); len(n) == 0 {
			f.Wrong("contents", "Pilih dulu isi paketnya.")
		}
		if self != nil && self.Quantity > 0 {
			f.Wrong("contents", "Barang ini masih punya stok sendiri. Kosongin dulu stoknya.")
		}
	}
}

// costs membaca modal cuma dari orang yang boleh melihatnya. Kiriman dari yang lain diabaikan, dan modal lamanya tetap.
func (c *checker) costs(in contract.ProductInput, self *Product, d *draft, f workspace.Form) {
	r := &d.row
	if self != nil {
		r.Cost, r.RecipeYield, r.RecipeWaste, r.RecipeVersion, r.RecipeBenchmark = self.Row.Cost, self.Row.RecipeYield, self.Row.RecipeWaste, self.Row.RecipeVersion, self.Row.RecipeBenchmark
	}
	if !c.seeCost {
		return
	}
	if in.Cost != nil {
		r.Cost = 0
		if *in.Cost != "" {
			r.Cost = f.Cost("cost", *in.Cost, "Isi modalnya pakai angka.")
		}
	}
	if in.Recipe == nil {
		if in.RemoveRecipe != nil && *in.RemoveRecipe {
			d.dropRecipe = true
			r.RecipeYield, r.RecipeWaste, r.RecipeVersion, r.RecipeBenchmark = nil, nil, nil, nil
		}
		return
	}
	d.reprice = true
	yield, waste, version := f.Qty("yield", in.Recipe.Yield, "Jadi berapa sekali bikin?"), f.Count("waste", in.Recipe.Waste, "Isi 0 sampai 99."), int32(1)
	if waste >= 100_000 {
		f.Wrong("waste", "Isi 0 sampai 99.")
	}
	if self != nil && self.Row.RecipeVersion != nil {
		version = *self.Row.RecipeVersion + 1
	}
	r.RecipeYield, r.RecipeWaste, r.RecipeVersion = &yield, &waste, &version
	if len(in.Recipe.Items) > 60 {
		f.Wrong("recipe", "Paling banyak 60 biaya.")
	}
	const message = "Lengkapi nama dan biayanya."
	for i, x := range in.Recipe.Items {
		switch x.Kind {
		case "material", "packaging", "labor", "vendor", "other":
		default:
			f.Wrong("recipe", message)
		}
		n := money.Qty(1000)
		if x.Quantity != "" {
			n = f.Qty("recipe", x.Quantity, message)
		}
		d.costs = append(d.costs, dbgen.InsertCostsParams{TenantID: r.TenantID, ProductID: r.ID, Position: int16(i), Kind: string(x.Kind), Name: f.Text("recipe", x.Name, 60, message), Quantity: n, Unit: f.Text("recipe", x.Unit, 20, ""), Cost: f.Money("recipe", x.Cost, message)})
	}
}

// benchmark adalah modal menurut rincian saat ini, disimpan supaya kelihatan kalau nanti bahannya naik.
func (c *checker) benchmark(d *draft) {
	if !d.reprice {
		return
	}
	set := Set{}
	for id, x := range c.parts {
		set[id] = x
	}
	x := &Product{Row: dbgen.LoadProductsRow{RecipeYield: d.row.RecipeYield, RecipeWaste: d.row.RecipeWaste}}
	x.ID = d.row.ID
	for _, r := range d.parts {
		if r.Kind == "recipe" {
			x.Ingredients = append(x.Ingredients, Part{ID: r.PartID, Qty: r.Quantity})
		}
	}
	for _, y := range d.costs {
		x.Costs = append(x.Costs, dbgen.LoadCostsRow{Kind: y.Kind, Cost: y.Cost})
	}
	set[x.ID] = x
	d.row.RecipeBenchmark = nil
	if n, ok := set.recipeCost(x, []uuid.UUID{x.ID}); ok {
		d.row.RecipeBenchmark = &n
	}
}
