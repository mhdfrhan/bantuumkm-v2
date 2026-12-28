// Package product menyimpan daftar barang tiap cabang: harga, satuan, resep, isi paket, dan modalnya.
//
// Aturan harga dan modalnya sama dengan packages/data/src/harga.ts. contracts/hitungan.json menguji keduanya.
package product

import (
	"context"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

type Part struct {
	ID  uuid.UUID
	Qty money.Qty
	// Note adalah catatan pembelinya. "Tanpa gula" membuat gulanya tidak ikut dipotong.
	Note *string
}

type Product struct {
	stock.Item
	Row                   dbgen.LoadProductsRow
	Units                 []dbgen.LoadUnitsRow
	Ingredients, Contents []Part
	Costs                 []dbgen.LoadCostsRow
	GroupPrices           map[uuid.UUID]money.Rupiah
}

func (x *Product) Live() bool { return x.Row.DeletedAt == nil }

func (x *Product) unit(id uuid.UUID) (dbgen.LoadUnitsRow, bool) {
	for _, u := range x.Units {
		if u.ID == id {
			return u, true
		}
	}
	return dbgen.LoadUnitsRow{}, false
}

// Unit cuma menemukan satuan milik barang yang masih dijual.
func (s Set) Unit(product, unit uuid.UUID) (*Product, dbgen.LoadUnitsRow, bool) {
	x := s[product]
	if x == nil || !x.Live() {
		return nil, dbgen.LoadUnitsRow{}, false
	}
	u, ok := x.unit(unit)
	return x, u, ok
}

// Set berisi barang yang diminta beserta semua bahan dan isi paketnya sampai ke bawah.
type Set map[uuid.UUID]*Product

func Load(ctx context.Context, p *workspace.Place, ids []uuid.UUID) (Set, error) {
	return loadAt(ctx, p, p.Outlet.ID, ids)
}

func loadAt(ctx context.Context, p *workspace.Place, outlet uuid.UUID, ids []uuid.UUID) (Set, error) {
	set := Set{}
	if len(ids) == 0 {
		return set, nil
	}
	rows, err := p.LoadProducts(ctx, dbgen.LoadProductsParams{Ids: ids, TenantID: p.Tenant, OutletID: outlet})
	if err != nil {
		return nil, err
	}
	all := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		all[i] = r.ID
		set[r.ID] = &Product{Row: r, Item: stock.Item{ID: r.ID, Name: r.Name, Unit: r.BaseUnit, Tracked: r.Tracked, Quantity: r.Stock}, GroupPrices: map[uuid.UUID]money.Rupiah{}}
	}
	units, err := p.LoadUnits(ctx, dbgen.LoadUnitsParams{TenantID: p.Tenant, Ids: all})
	if err != nil {
		return nil, err
	}
	for _, u := range units {
		set[u.ProductID].Units = append(set[u.ProductID].Units, u)
	}
	parts, err := p.LoadParts(ctx, dbgen.LoadPartsParams{TenantID: p.Tenant, Ids: all})
	if err != nil {
		return nil, err
	}
	for _, r := range parts {
		x, part := set[r.ProductID], Part{ID: r.PartID, Qty: r.Quantity}
		if r.Kind == "recipe" {
			x.Ingredients = append(x.Ingredients, part)
		} else {
			x.Contents = append(x.Contents, part)
		}
	}
	costs, err := p.LoadCosts(ctx, dbgen.LoadCostsParams{TenantID: p.Tenant, Ids: all})
	if err != nil {
		return nil, err
	}
	for _, c := range costs {
		set[c.ProductID].Costs = append(set[c.ProductID].Costs, c)
	}
	groups, err := p.LoadGroupPrices(ctx, dbgen.LoadGroupPricesParams{TenantID: p.Tenant, Ids: all})
	if err != nil {
		return nil, err
	}
	for _, g := range groups {
		set[g.ProductID].GroupPrices[g.PriceGroupID] = g.Price
	}
	batches, err := p.LoadBatches(ctx, dbgen.LoadBatchesParams{TenantID: p.Tenant, Ids: all})
	if err != nil {
		return nil, err
	}
	for _, b := range batches {
		x := set[b.ProductID]
		x.Batches = append(x.Batches, stock.Batch{ID: b.ID, Code: b.Code, ExpiresOn: b.ExpiresOn, Quantity: b.Quantity})
	}
	return set, nil
}

// Find memuat satu barang yang masih ada di daftar.
func Find(ctx context.Context, p *workspace.Place, id uuid.UUID) (Set, *Product, error) {
	set, err := Load(ctx, p, []uuid.UUID{id})
	if err != nil {
		return nil, nil, err
	}
	x := set[id]
	if x == nil || !x.Live() {
		return nil, nil, access.ErrNotFound
	}
	return set, x, nil
}

func partsOut(in []Part) []contract.ProductPart {
	out := make([]contract.ProductPart, len(in))
	for i, x := range in {
		out[i] = contract.ProductPart{ProductId: x.ID, Quantity: x.Qty}
	}
	return out
}

// View menulis barang untuk layar. Modalnya cuma ikut kalau perannya boleh melihat.
func (s Set) View(p *workspace.Place, x *Product) contract.Product {
	r := x.Row
	out := contract.Product{
		Id: r.ID, Kind: contract.ProductKind(r.Kind), Name: r.Name, Category: r.Category, BaseUnit: r.BaseUnit, Units: make([]contract.ProductUnit, len(x.Units)), LowStock: r.LowStock, MinQuantity: r.MinQuantity,
		GroupPrices: []contract.GroupPrice{}, Batches: make([]contract.ProductBatch, len(x.Batches)), Ingredients: partsOut(x.Ingredients), Contents: partsOut(x.Contents), ExpiresOn: r.ExpiresOn, Version: r.Version,
	}
	for i, u := range x.Units {
		out.Units[i] = contract.ProductUnit{Id: u.ID, Name: u.Name, Factor: u.Factor, Price: u.Price, Barcode: u.Barcode}
	}
	for i, b := range x.Batches {
		out.Batches[i] = contract.ProductBatch{Id: b.ID, Code: b.Code, ExpiresOn: b.ExpiresOn, Quantity: b.Quantity}
	}
	if x.Tracked {
		out.Stock, out.ExpiresOn = &x.Quantity, nil
		if len(x.Batches) > 0 {
			out.ExpiresOn = x.Batches[0].ExpiresOn
		}
	}
	out.Wholesale = make([]contract.Wholesale, len(r.Wholesale))
	for i, w := range r.Wholesale {
		out.Wholesale[i] = contract.Wholesale(w)
	}
	if r.GiftBuy != nil {
		out.Gift = &contract.Gift{Buy: int(*r.GiftBuy), Free: int(*r.GiftFree), From: *r.GiftFrom, Until: *r.GiftUntil}
	}
	if r.PromoPrice != nil {
		out.Promo = &contract.Promo{Price: *r.PromoPrice, From: *r.PromoFrom, Until: *r.PromoUntil}
	}
	for id, price := range x.GroupPrices {
		out.GroupPrices = append(out.GroupPrices, contract.GroupPrice{GroupId: id, Price: price})
	}
	see := p.Special(access.Cost)
	if r.RecipeYield != nil {
		out.Recipe = &contract.Recipe{Yield: *r.RecipeYield, Waste: *r.RecipeWaste}
		if see {
			c := &contract.Costing{Version: *r.RecipeVersion, Benchmark: r.RecipeBenchmark, Items: make([]contract.CostItem, len(x.Costs))}
			for i, y := range x.Costs {
				c.Items[i] = contract.CostItem{Kind: contract.CostItemKind(y.Kind), Name: y.Name, Quantity: y.Quantity, Unit: y.Unit, Cost: y.Cost}
			}
			out.Recipe.Costing = c
		}
	}
	if see {
		cost, _ := s.Cost(x)
		out.Cost = &cost
	}
	return out
}
