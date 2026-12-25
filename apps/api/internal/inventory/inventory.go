// Package inventory mengurus stok di luar jual beli: betulin jumlah, barang rusak, hitung fisik, tanggal kedaluwarsa, dan pindah antar cabang.
package inventory

import (
	"context"
	"slices"
	"strconv"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

type Service struct{ DB *db.DB }

const (
	needNumber = "Isi angka, misalnya 12 atau 2,5."
	needReason = "Tulis alasannya biar gampang dicek nanti."
)

// moved dipakai waktu stoknya sudah bergerak sejak layarnya dibuka, supaya hitungan lama tidak menimpa penjualan baru.
var moved = problem.New(409, "STOCK_MOVED", "Stoknya baru aja berubah. Cek lagi angkanya, ya.")

func (s Service) write(ctx context.Context, c workspace.Caller, at workspace.At, fn func(context.Context, *workspace.Place) error) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.StockWrite), fn)
}

// tracked menemukan barang yang stoknya memang dihitung.
func tracked(ctx context.Context, p *workspace.Place, id uuid.UUID) (product.Set, *product.Product, error) {
	set, x, err := product.Find(ctx, p, id)
	if err == nil && !x.Tracked {
		err = problem.Rule("NOT_TRACKED", "Stok barang ini nggak dihitung.")
	}
	return set, x, err
}

// lose mencatat modal dari barang yang hilang atau rusak.
func lose(ctx context.Context, p *workspace.Place, event uuid.UUID, set product.Set, x *product.Product, n money.Qty) error {
	if n <= 0 {
		return nil
	}
	v, err := set.Of(x, n)
	if err != nil {
		return err
	}
	return stock.Lose(ctx, p, event, v)
}

func (s Service) SetStock(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.SetStockRequest) (out contract.Product, err error) {
	err = s.write(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		f := workspace.Form{}
		n, seen, reason := f.Count("quantity", in.Quantity, needNumber), f.Count("expected_quantity", in.ExpectedQuantity, needNumber), f.Text("reason", in.Reason, 160, needReason)
		if err := f.Err(); err != nil {
			return err
		}
		set, x, err := tracked(ctx, p, id)
		if err != nil {
			return err
		}
		if x.Quantity != seen {
			return moved
		}
		event, before := uuid.New(), x.Quantity
		if err := lose(ctx, p, event, set, x, before-n); err != nil {
			return err
		}
		if err := stock.Move(ctx, p, stock.Event{ID: event, Kind: "adjust", Reason: reason}, 0, &x.Item, n-before, nil, nil); err != nil {
			return err
		}
		if err := p.Log(ctx, "stock.set", id, map[string]any{"name": x.Name, "stock": before}, map[string]any{"stock": n, "reason": reason}); err != nil {
			return err
		}
		out = set.View(p, x)
		return nil
	})
	return out, err
}

func (s Service) Damage(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.DamageRequest) (out contract.Product, err error) {
	err = s.write(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "stock.damage", key, []any{id, in}, func() (uuid.UUID, error) {
			f := workspace.Form{}
			n, reason := f.Qty("quantity", in.Quantity, "Isi angka, misalnya 2 atau 0,5."), f.Text("reason", in.Reason, 160, "Kenapa rusak?")
			if err := f.Err(); err != nil {
				return id, err
			}
			set, x, err := tracked(ctx, p, id)
			if err != nil {
				return id, err
			}
			have := x.Quantity
			var use []stock.Batch
			if in.BatchId != nil {
				have = 0
				if i := slices.IndexFunc(x.Batches, func(b stock.Batch) bool { return b.ID == *in.BatchId }); i >= 0 {
					one := x.Batches[i]
					have, one.Quantity = one.Quantity, n
					use = []stock.Batch{one}
				}
			}
			if n > have {
				return id, problem.Field("quantity", "Lebih dari stoknya.")
			}
			event := uuid.New()
			if err := lose(ctx, p, event, set, x, n); err != nil {
				return id, err
			}
			if err := stock.Move(ctx, p, stock.Event{ID: event, Kind: "damage", Reason: "Rusak: " + reason}, 0, &x.Item, -n, nil, use); err != nil {
				return id, err
			}
			return id, p.Log(ctx, "stock.damage", id, nil, map[string]any{"name": x.Name, "quantity": n, "reason": reason})
		})
		if err != nil {
			return err
		}
		out, err = product.View(ctx, p, id)
		return err
	})
	return out, err
}

func (s Service) SetBatches(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.SetBatchesRequest) (out contract.Product, err error) {
	err = s.write(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		f := workspace.Form{}
		seen, reason := f.Count("expected_quantity", in.ExpectedQuantity, needNumber), f.Text("reason", in.Reason, 140, needReason)
		if len(in.Batches) > 60 {
			f.Wrong("batches", "Paling banyak 60 tanggal.")
		}
		set, x, err := tracked(ctx, p, id)
		if err != nil {
			return err
		}
		next, total := []stock.Batch{}, money.Qty(0)
		for i, b := range in.Batches {
			key := "batches." + strconv.Itoa(i)
			const message = "Cek lagi tanggal sama jumlahnya."
			y := stock.Batch{Code: f.Text(key, b.Code, 40, ""), ExpiresOn: f.Day(key, b.ExpiresOn, message), Quantity: f.Count(key, b.Quantity, message)}
			if b.Id != nil {
				if !slices.ContainsFunc(x.Batches, func(o stock.Batch) bool { return o.ID == *b.Id }) || slices.ContainsFunc(next, func(o stock.Batch) bool { return o.ID == *b.Id }) {
					f.Wrong(key, message)
				}
				y.ID = *b.Id
			}
			total += y.Quantity
			next = append(next, y)
		}
		if err := f.Err(); err != nil {
			return err
		}
		if total > money.Max {
			return money.ErrTooLarge
		}
		if x.Quantity != seen {
			return moved
		}
		event, before := uuid.New(), x.Quantity
		if err := lose(ctx, p, event, set, x, before-total); err != nil {
			return err
		}
		if err := stock.SetBatches(ctx, p, stock.Event{ID: event, Kind: "batches", Reason: "Atur tanggal: " + reason}, &x.Item, next); err != nil {
			return err
		}
		if err := p.Log(ctx, "stock.batches", id, map[string]any{"name": x.Name, "stock": before}, map[string]any{"stock": total, "dates": len(next), "reason": reason}); err != nil {
			return err
		}
		out = set.View(p, x)
		return nil
	})
	return out, err
}

func (s Service) Count(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.CountRequest) (out contract.CountResult, err error) {
	if len(in.Items) == 0 || len(in.Items) > 500 {
		return out, problem.Field("items", "Hitung 1 sampai 500 barang sekali simpan.")
	}
	err = s.write(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		out.Changed, err = workspace.Once(ctx, p, "stock.count", key, in, func() (int, error) {
			ids := make([]uuid.UUID, len(in.Items))
			for i, x := range in.Items {
				ids[i] = x.ProductId
			}
			set, err := product.Load(ctx, p, ids)
			if err != nil {
				return 0, err
			}
			f, counted, seen := workspace.Form{}, make([]money.Qty, len(in.Items)), map[uuid.UUID]bool{}
			for i, x := range in.Items {
				counted[i] = f.Count(x.ProductId.String(), x.Quantity, needNumber)
				if y := set[x.ProductId]; y == nil || !y.Live() || !y.Tracked || seen[x.ProductId] {
					f.Wrong(x.ProductId.String(), "Barangnya udah berubah. Muat ulang dulu.")
				}
				seen[x.ProductId] = true
			}
			if err := f.Err(); err != nil {
				return 0, err
			}
			event := stock.Event{ID: uuid.New(), Kind: "count", Reason: "Hitungan fisik"}
			var lost money.Rupiah
			changed := 0
			for i, x := range in.Items {
				y := set[x.ProductId]
				diff := counted[i] - y.Quantity
				if diff == 0 {
					continue
				}
				v, err := set.Of(y, max(diff, -diff))
				if err != nil {
					return 0, err
				}
				if diff > 0 {
					v = -v
				}
				lost += v
				changed++
				if err := stock.Move(ctx, p, event, 0, &y.Item, diff, nil, nil); err != nil {
					return 0, err
				}
			}
			if err := stock.Lose(ctx, p, event.ID, lost); err != nil {
				return 0, err
			}
			return changed, p.Log(ctx, "stock.count", event.ID, nil, map[string]any{"counted": len(in.Items), "changed": changed})
		})
		return err
	})
	return out, err
}

const pageSize = 200

func (s Service) Movements(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string, item *uuid.UUID) (out contract.MovementPage, err error) {
	out.Items = []contract.Movement{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StockRead), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListMovements(ctx, dbgen.ListMovementsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ProductID: item, Before: page.Before, BeforeID: page.ID, Size: pageSize})
		if err != nil {
			return err
		}
		see := p.Special(access.Cost)
		for _, r := range rows {
			if !see {
				r.Value = nil
			}
			out.Items = append(out.Items, contract.Movement{Id: r.ID, At: r.CreatedAt, ProductId: r.ProductID, Name: r.Name, Unit: r.BaseUnit, Quantity: r.Quantity, Balance: r.Balance, Reason: r.Reason, Actor: r.Actor, Reference: r.Reference, Value: r.Value})
			out.Next = workspace.Next(len(rows) == pageSize, r.CreatedAt, r.ID)
		}
		return nil
	})
	return out, err
}
