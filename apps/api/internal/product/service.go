package product

import (
	"context"
	"slices"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

type Service struct{ DB *db.DB }

const (
	pageSize    = 300
	maxProducts = 10_000
)

func (s Service) List(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string, search string) (out contract.ProductPage, err error) {
	out.Items = []contract.Product{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.CatalogRead), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListProductPage(ctx, dbgen.ListProductPageParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Before: page.Before, BeforeID: page.ID, Search: workspace.Tidy(search), Size: pageSize})
		if err != nil || len(rows) == 0 {
			return err
		}
		ids := make([]uuid.UUID, len(rows))
		for i, r := range rows {
			ids[i] = r.ID
		}
		set, err := Load(ctx, p, ids)
		if err != nil {
			return err
		}
		for _, id := range ids {
			out.Items = append(out.Items, set.View(p, set[id]))
		}
		last := rows[len(rows)-1]
		out.Next = workspace.Next(len(rows) == pageSize, last.CreatedAt, last.ID)
		return nil
	})
	return out, err
}

func room(ctx context.Context, p *workspace.Place, more int) error {
	n, err := p.CountProducts(ctx, dbgen.CountProductsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
	if err == nil && int(n)+more > maxProducts {
		return problem.Rule("TOO_MANY", "Satu cabang paling banyak 10.000 barang. Hapus dulu yang udah nggak dijual.")
	}
	return err
}

// openingStock kosong berarti stoknya tidak dihitung. Jasa cuma punya stok di usaha sewa, dan paket memakai stok isinya.
func openingStock(p *workspace.Place, in contract.ProductInput, s *string, f workspace.Form) *money.Qty {
	if s == nil || (in.Kind == "service" && p.Business.Template.Pattern != "rental") || (in.Kind == "bundle" && len(list(in.Contents)) > 0) {
		return nil
	}
	n := f.Count("stock", *s, "Isi angka, misalnya 12 atau 2,5.")
	return &n
}

func insert(ctx context.Context, p *workspace.Place, d draft, opening *money.Qty) error {
	d.row.Tracked = opening != nil
	expires := d.row.ExpiresOn
	if d.row.Tracked {
		d.row.ExpiresOn = nil
	}
	if err := p.InsertProduct(ctx, d.row); err != nil {
		return err
	}
	if err := details(ctx, p, d); err != nil {
		return err
	}
	if opening == nil || *opening == 0 {
		return nil
	}
	it := &stock.Item{ID: d.row.ID, Name: d.row.Name, Unit: d.row.BaseUnit, Tracked: true}
	var use []stock.Batch
	if expires != nil {
		use = []stock.Batch{{ExpiresOn: expires, Quantity: *opening}}
	}
	return stock.Move(ctx, p, stock.Event{ID: d.row.ID, Kind: "opening", Reason: "Stok awal"}, 0, it, *opening, nil, use)
}

func details(ctx context.Context, p *workspace.Place, d draft) error {
	if err := workspace.Run(p.InsertUnits(ctx, d.units).Exec); err != nil {
		return err
	}
	if len(d.parts) > 0 {
		if err := workspace.Run(p.InsertParts(ctx, d.parts).Exec); err != nil {
			return err
		}
	}
	if len(d.costs) > 0 {
		if err := workspace.Run(p.InsertCosts(ctx, d.costs).Exec); err != nil {
			return err
		}
	}
	if len(d.groups) > 0 {
		return workspace.Run(p.InsertGroupPrices(ctx, d.groups).Exec)
	}
	return nil
}

// Add membuat satu barang, atau satu barang untuk tiap pilihan seperti ukuran dan warna.
func (s Service) Add(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.AddProductRequest) (out contract.Product, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CatalogWrite), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "product.add", key, in, func() (uuid.UUID, error) {
			base := workspace.Tidy(in.Product.Name)
			names := []string{base}
			f := workspace.Form{}
			if v := list(in.Variants); len(v) > 0 {
				names = nil
				for _, x := range v {
					x = f.Text("variants", x, 30, "")
					if n := base + ", " + x; x != "" && !slices.ContainsFunc(names, func(o string) bool { return strings.EqualFold(o, n) }) {
						names = append(names, n)
					}
				}
				if len(names) == 0 || len(names) > 50 {
					f.Wrong("variants", "Isi 1 sampai 50 pilihan.")
				}
				if len([]rune(base)) > 60 {
					f.Wrong("name", "Paling panjang 60 huruf.")
				}
				// Tiap pilihan barang sendiri, jadi satu kode tidak bisa dipakai bareng.
				in.Product.Barcode = nil
				if in.Product.OtherUnits != nil {
					units := slices.Clone(*in.Product.OtherUnits)
					for i := range units {
						units[i].Barcode = nil
					}
					in.Product.OtherUnits = &units
				}
			}
			if base == "" {
				f.Wrong("name", "Namanya belum diisi.")
			}
			opening := openingStock(p, in.Product, in.Stock, f)
			if err := f.Err(); err != nil {
				return uuid.Nil, err
			}
			if err := room(ctx, p, len(names)); err != nil {
				return uuid.Nil, err
			}
			ck, err := newChecker(ctx, p, []contract.ProductInput{in.Product}, names)
			if err != nil {
				return uuid.Nil, err
			}
			var first uuid.UUID
			for i, n := range names {
				one := in.Product
				one.Name = n
				d, f := ck.check(one, nil)
				if err := f.Err(); err != nil {
					return uuid.Nil, err
				}
				ck.benchmark(&d)
				if err := insert(ctx, p, d, opening); err != nil {
					return uuid.Nil, err
				}
				if i == 0 {
					first = d.row.ID
				}
			}
			return first, p.Log(ctx, "product.add", first, nil, map[string]any{"names": names, "price": in.Product.Price})
		})
		if err != nil {
			return err
		}
		out, err = View(ctx, p, id)
		return err
	})
	return out, err
}

// View memuat ulang satu barang, termasuk yang sudah di Sampah sejak perintah yang diulang.
func View(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.Product, error) {
	set, err := Load(ctx, p, []uuid.UUID{id})
	if err != nil {
		return contract.Product{}, err
	}
	if set[id] == nil {
		return contract.Product{}, access.ErrNotFound
	}
	return set.View(p, set[id]), nil
}

type importResult struct {
	Added    int
	Rejected []contract.RejectedItem
}

// Import memasukkan yang benar dan menyebut yang salah. Satu baris yang salah tidak menggagalkan yang lain.
func (s Service) Import(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, items []contract.ImportItem) (out contract.ImportResult, err error) {
	if len(items) == 0 {
		return out, problem.Rule("EMPTY_FILE", "Berkasnya kosong.")
	}
	if len(items) > 500 {
		return out, problem.Rule("TOO_MANY", "Paling banyak 500 barang sekali masuk.")
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CatalogWrite), func(ctx context.Context, p *workspace.Place) error {
		done, err := workspace.Once(ctx, p, "product.import", key, items, func() (importResult, error) {
			res := importResult{Rejected: []contract.RejectedItem{}}
			if err := room(ctx, p, len(items)); err != nil {
				return res, err
			}
			all := make([]contract.ProductInput, len(items))
			for i, x := range items {
				all[i] = x.Product
			}
			ck, err := newChecker(ctx, p, all, nil)
			if err != nil {
				return res, err
			}
			for _, x := range items {
				d, f := ck.check(x.Product, nil)
				opening := openingStock(p, x.Product, x.Stock, f)
				if len(f) > 0 {
					name := d.row.Name
					if name == "" {
						name = "Tanpa nama"
					}
					res.Rejected = append(res.Rejected, contract.RejectedItem{Name: name, Reason: firstReason(f)})
					continue
				}
				ck.benchmark(&d)
				if err := insert(ctx, p, d, opening); err != nil {
					return res, err
				}
				res.Added++
				ck.names[strings.ToLower(d.row.Name)] = d.row.ID
				for _, u := range d.units {
					if u.Barcode != nil {
						ck.codes[*u.Barcode] = dbgen.FindBarcodesRow{Barcode: u.Barcode, ID: d.row.ID, Name: d.row.Name}
					}
				}
			}
			return res, p.Log(ctx, "product.import", p.Outlet.ID, nil, map[string]any{"added": res.Added, "rejected": len(res.Rejected)})
		})
		out = contract.ImportResult{Added: done.Added, Rejected: done.Rejected}
		return err
	})
	return out, err
}

// firstReason selalu memilih kalimat yang sama untuk kesalahan yang sama.
func firstReason(f workspace.Form) string {
	for _, k := range []string{"name", "price", "base_unit", "stock", "cost", "barcode"} {
		if m := f[k]; m != "" {
			return m
		}
	}
	keys := make([]string, 0, len(f))
	for k := range f {
		keys = append(keys, k)
	}
	return f[slices.Min(keys)]
}

func (s Service) Edit(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.UpdateProductRequest) (out contract.Product, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CatalogWrite), func(ctx context.Context, p *workspace.Place) error {
		_, old, err := Find(ctx, p, id)
		if err != nil {
			return err
		}
		if old.Row.Version != in.ExpectedVersion {
			return problem.Conflict
		}
		ck, err := newChecker(ctx, p, []contract.ProductInput{in.Product}, nil)
		if err != nil {
			return err
		}
		d, f := ck.check(in.Product, old)
		if err := f.Err(); err != nil {
			return err
		}
		ck.benchmark(&d)
		if old.Tracked {
			if err := redate(ctx, p, old, d.row.ExpiresOn); err != nil {
				return err
			}
			d.row.ExpiresOn = nil
		}
		if err := rewrite(ctx, p, d, in.ExpectedVersion); err != nil {
			return err
		}
		if err := p.Log(ctx, "product.edit", id, prices(old.Row.Name, old.Units[0].Price, old.Row.Cost != d.row.Cost), prices(d.row.Name, d.units[0].Price, old.Row.Cost != d.row.Cost)); err != nil {
			return err
		}
		out, err = View(ctx, p, id)
		return err
	})
	return out, err
}

func prices(name string, price money.Rupiah, cost bool) map[string]any {
	return map[string]any{"name": name, "price": price, "cost_changed": cost}
}

// redate mengganti tanggal barang yang tanggalnya cuma satu. Yang lebih dari satu diatur dari menu Stok, supaya tidak tertimpa.
func redate(ctx context.Context, p *workspace.Place, x *Product, day *money.Day) error {
	if len(x.Batches) > 1 || x.Quantity == 0 {
		return nil
	}
	next := stock.Batch{ExpiresOn: day, Quantity: x.Quantity}
	if len(x.Batches) == 1 {
		if b := x.Batches[0]; b.Quantity != x.Quantity {
			return nil
		}
		next.ID, next.Code = x.Batches[0].ID, x.Batches[0].Code
	}
	return stock.SetBatches(ctx, p, stock.Event{ID: uuid.New(), Kind: "batches"}, &x.Item, []stock.Batch{next})
}

func rewrite(ctx context.Context, p *workspace.Place, d draft, version int32) error {
	r := d.row
	if err := workspace.Changed(p.UpdateProduct(ctx, dbgen.UpdateProductParams{
		TenantID: r.TenantID, OutletID: r.OutletID, ID: r.ID, Kind: r.Kind, Name: r.Name, Category: r.Category, BaseUnit: r.BaseUnit, LowStock: r.LowStock, MinQuantity: r.MinQuantity,
		Wholesale: r.Wholesale, PromoPrice: r.PromoPrice, PromoFrom: r.PromoFrom, PromoUntil: r.PromoUntil, GiftBuy: r.GiftBuy, GiftFree: r.GiftFree, GiftFrom: r.GiftFrom, GiftUntil: r.GiftUntil, ExpiresOn: r.ExpiresOn, Cost: r.Cost,
		RecipeYield: r.RecipeYield, RecipeWaste: r.RecipeWaste, RecipeVersion: r.RecipeVersion, RecipeBenchmark: r.RecipeBenchmark, ExpectedVersion: version,
	})); err != nil {
		return err
	}
	if err := p.ClearUnits(ctx, dbgen.ClearUnitsParams{TenantID: r.TenantID, ProductID: r.ID}); err != nil {
		return err
	}
	if err := p.ClearParts(ctx, dbgen.ClearPartsParams{TenantID: r.TenantID, ProductID: r.ID}); err != nil {
		return err
	}
	if err := p.ClearGroupPrices(ctx, dbgen.ClearGroupPricesParams{TenantID: r.TenantID, ProductID: r.ID}); err != nil {
		return err
	}
	if d.reprice || d.dropRecipe {
		if err := p.ClearCosts(ctx, dbgen.ClearCostsParams{TenantID: r.TenantID, ProductID: r.ID}); err != nil {
			return err
		}
	}
	return details(ctx, p, d)
}

func (s Service) Delete(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CatalogWrite), func(ctx context.Context, p *workspace.Place) error {
		_, x, err := Find(ctx, p, id)
		if err != nil {
			return err
		}
		if by, err := p.FindProductUser(ctx, dbgen.FindProductUserParams{TenantID: p.Tenant, ID: id}); err == nil {
			return problem.Rule("STILL_USED", "Masih dipakai di resep "+by+". Ganti dulu resepnya.")
		} else if !noRows(err) {
			return err
		}
		if n, err := p.CountCarries(ctx, dbgen.CountCarriesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ProductID: &id}); err != nil {
			return err
		} else if n > 0 {
			return problem.Rule("STILL_USED", "Masih ada yang dibawa sales atau dititip. Beresin dulu, ya.")
		}
		if err := workspace.Changed(p.TrashProduct(ctx, dbgen.TrashProductParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, DeletedBy: &p.User})); err != nil {
			return err
		}
		if err := p.SetUnitsLive(ctx, dbgen.SetUnitsLiveParams{TenantID: p.Tenant, ProductID: id, Live: false}); err != nil {
			return err
		}
		return p.Log(ctx, "product.delete", id, map[string]any{"name": x.Name, "stock": x.Quantity}, nil)
	})
}

func (s Service) trash(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, purge bool, fn func(context.Context, *workspace.Place, dbgen.FindDeletedProductRow) error) error {
	var row dbgen.FindDeletedProductRow
	t := workspace.Trashed{Tenant: tenant, Business: business, ID: id, Code: access.CatalogWrite, Purge: purge}
	return workspace.OpenTrash(ctx, s.DB, c, t, func(ctx context.Context, w *workspace.Space) (uuid.UUID, error) {
		var err error
		row, err = w.FindDeletedProduct(ctx, dbgen.FindDeletedProductParams{TenantID: tenant, BusinessID: business, ID: id})
		return row.OutletID, err
	}, func(ctx context.Context, p *workspace.Place) error { return fn(ctx, p, row) })
}

func (s Service) Restore(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, false, func(ctx context.Context, p *workspace.Place, row dbgen.FindDeletedProductRow) error {
		names, err := p.FindNames(ctx, dbgen.FindNamesParams{TenantID: tenant, OutletID: row.OutletID, Names: []string{row.Name}})
		if err != nil {
			return err
		}
		if len(names) > 0 {
			return problem.Rule("ALREADY_THERE", "Udah ada barang lain yang namanya "+row.Name+". Ganti dulu nama yang itu, ya.")
		}
		if err := room(ctx, p, 1); err != nil {
			return err
		}
		lost, err := p.CountDeletedParts(ctx, dbgen.CountDeletedPartsParams{TenantID: tenant, ProductID: id})
		if err != nil {
			return err
		}
		if lost > 0 {
			return problem.Rule("RESTORE_FIRST", "Bahan atau isi paketnya juga ada di Sampah. Pulihin itu dulu, ya.")
		}
		set, err := Load(ctx, p, []uuid.UUID{id})
		if err != nil {
			return err
		}
		var codes []string
		for _, u := range set[id].Units {
			if u.Barcode != nil {
				codes = append(codes, *u.Barcode)
			}
		}
		used, err := p.FindBarcodes(ctx, dbgen.FindBarcodesParams{TenantID: tenant, OutletID: row.OutletID, Codes: codes})
		if err != nil {
			return err
		}
		if len(used) > 0 {
			return problem.Rule("ALREADY_THERE", "Kode barangnya sekarang dipakai "+used[0].Name+". Ganti dulu kode yang itu, ya.")
		}
		if err := workspace.Changed(p.RestoreProduct(ctx, dbgen.RestoreProductParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		if err := p.SetUnitsLive(ctx, dbgen.SetUnitsLiveParams{TenantID: tenant, ProductID: id, Live: true}); err != nil {
			return err
		}
		return p.Log(ctx, "product.restore", id, nil, map[string]any{"name": row.Name})
	})
}

func (s Service) Purge(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trash(ctx, c, tenant, business, id, true, func(ctx context.Context, p *workspace.Place, row dbgen.FindDeletedProductRow) error {
		set, err := Load(ctx, p, []uuid.UUID{id})
		if err != nil {
			return err
		}
		// Stok yang ikut lenyap berarti modalnya hilang tanpa catatan.
		if n := set[id].Quantity; n > 0 {
			return problem.Rule("STILL_USED", "Stoknya masih "+n.Text()+" "+row.BaseUnit+". Pulihin dulu, terus catat stoknya ke mana.")
		}
		if err := workspace.Changed(p.PurgeProduct(ctx, dbgen.PurgeProductParams{TenantID: tenant, ID: id})); err != nil {
			return err
		}
		return p.Log(ctx, "product.purge", id, nil, nil)
	})
}

// Copy menyalin daftar barang ke cabang baru dengan stok nol. Dipanggil dari dalam pembuatan cabang.
func Copy(ctx context.Context, w *workspace.Space, from, to uuid.UUID) (int64, error) {
	n, err := w.CopyProducts(ctx, dbgen.CopyProductsParams{TenantID: w.Tenant, ToOutlet: to, FromOutlet: from})
	if err != nil {
		return 0, err
	}
	if err := w.CopyUnits(ctx, dbgen.CopyUnitsParams{TenantID: w.Tenant, ToOutlet: to, FromOutlet: from}); err != nil {
		return 0, err
	}
	if err := w.CopyParts(ctx, dbgen.CopyPartsParams{TenantID: w.Tenant, ToOutlet: to, FromOutlet: from}); err != nil {
		return 0, err
	}
	if err := w.CopyCosts(ctx, dbgen.CopyCostsParams{TenantID: w.Tenant, ToOutlet: to, FromOutlet: from}); err != nil {
		return 0, err
	}
	return n, w.CopyGroupPrices(ctx, dbgen.CopyGroupPricesParams{TenantID: w.Tenant, ToOutlet: to, FromOutlet: from})
}

// Receive menambah stok dan meratakan modalnya. Barang yang tadinya tidak dihitung mulai dihitung dari sini.
func Receive(ctx context.Context, p *workspace.Place, e stock.Event, line int, x *Product, n money.Qty, value money.Rupiah, use []stock.Batch) error {
	if n == 0 {
		return nil
	}
	cost := x.Row.Cost
	if value > 0 {
		var err error
		if cost, err = money.Average(cost, x.Quantity, value, n); err != nil {
			return err
		}
	}
	if err := p.SetProductCost(ctx, dbgen.SetProductCostParams{TenantID: p.Tenant, ID: x.ID, Cost: cost, Track: true}); err != nil {
		return err
	}
	x.Row.Cost, x.Tracked = cost, true
	return stock.Move(ctx, p, e, line, &x.Item, n, &value, use)
}

// Twin menemukan barang yang sama di cabang penerima, atau membuatnya dari barang di cabang asal dengan stok nol.
func Twin(ctx context.Context, p *workspace.Place, from, id uuid.UUID, name, unit string) (*Product, error) {
	twin, err := p.FindProductByNameAndUnit(ctx, dbgen.FindProductByNameAndUnitParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Name: name, BaseUnit: unit})
	if noRows(err) {
		if twin, err = clone(ctx, p, from, id, name, unit); err != nil {
			return nil, err
		}
	} else if err != nil {
		return nil, err
	}
	_, x, err := Find(ctx, p, twin)
	return x, err
}

func clone(ctx context.Context, p *workspace.Place, from, id uuid.UUID, name, unit string) (uuid.UUID, error) {
	set, err := loadAt(ctx, p, from, []uuid.UUID{id})
	if err != nil {
		return id, err
	}
	src := set[id]
	if src == nil {
		return id, access.ErrNotFound
	}
	same, err := p.FindNames(ctx, dbgen.FindNamesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Names: []string{name}})
	if err != nil {
		return id, err
	}
	if len(same) > 0 {
		return id, problem.Rule("UNIT_DIFFERS", "Di cabang ini "+name+" pakai satuan lain, bukan "+unit+". Samain dulu satuannya, ya.")
	}
	if err := room(ctx, p, 1); err != nil {
		return id, err
	}
	var codes []string
	for _, u := range src.Units {
		if u.Barcode != nil {
			codes = append(codes, *u.Barcode)
		}
	}
	used, err := p.FindBarcodes(ctx, dbgen.FindBarcodesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Codes: codes})
	if err != nil {
		return id, err
	}
	r := src.Row
	var d draft
	d.row = dbgen.InsertProductParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: uuid.New(), Kind: r.Kind, Name: name, Category: r.Category, BaseUnit: unit, LowStock: r.LowStock, MinQuantity: r.MinQuantity,
		Wholesale: r.Wholesale, PromoPrice: r.PromoPrice, PromoFrom: r.PromoFrom, PromoUntil: r.PromoUntil, GiftBuy: r.GiftBuy, GiftFree: r.GiftFree, GiftFrom: r.GiftFrom, GiftUntil: r.GiftUntil}
	for _, u := range src.Units {
		if slices.ContainsFunc(used, func(x dbgen.FindBarcodesRow) bool { return u.Barcode != nil && *x.Barcode == *u.Barcode }) {
			u.Barcode = nil
		}
		d.units = append(d.units, dbgen.InsertUnitsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ProductID: d.row.ID, ID: uuid.New(), Name: u.Name, Factor: u.Factor, Price: u.Price, Barcode: u.Barcode, Position: u.Position})
	}
	for g, price := range src.GroupPrices {
		d.groups = append(d.groups, dbgen.InsertGroupPricesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ProductID: d.row.ID, PriceGroupID: g, Price: price})
	}
	zero := money.Qty(0)
	return d.row.ID, insert(ctx, p, d, &zero)
}
