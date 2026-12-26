package product

import (
	"context"
	"crypto/rand"
	"fmt"
	"math/big"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const maxCodes = 500

// newCode selalu 12 angka dan diawali 2, awalan yang tidak dipakai kode pabrik.
func newCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(100_000_000_000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("2%011d", n), nil
}

// MakeCodes memberi kode ke satuan yang belum punya. Yang sudah punya dikembalikan apa adanya, jadi aman diulang.
func (s Service) MakeCodes(ctx context.Context, c workspace.Caller, at workspace.At, in contract.MakeCodesRequest) (out contract.MakeCodesResult, err error) {
	out.Codes = []contract.UnitCode{}
	if len(in.UnitIds) == 0 || len(in.UnitIds) > maxCodes {
		return out, problem.Field("unit_ids", "Pilih 1 sampai 500 barang.")
	}
	wanted := map[uuid.UUID]bool{}
	for _, id := range in.UnitIds {
		wanted[id] = true
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.StockWrite), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.LockUnits(ctx, dbgen.LockUnitsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Ids: in.UnitIds})
		if err != nil {
			return err
		}
		if len(rows) != len(wanted) {
			return problem.Field("unit_ids", "Barangnya udah berubah. Muat ulang dulu.")
		}
		changed := []uuid.UUID{}
		made := 0
		for _, r := range rows {
			if r.Barcode == nil {
				code, err := freeCode(ctx, p)
				if err != nil {
					return err
				}
				if _, err := p.SetUnitCode(ctx, dbgen.SetUnitCodeParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: r.ID, Barcode: code}); err != nil {
					return err
				}
				r.Barcode = &code
				made++
				changed = append(changed, r.ProductID)
			}
			out.Codes = append(out.Codes, contract.UnitCode{UnitId: r.ID, Barcode: *r.Barcode})
		}
		if made == 0 {
			return nil
		}
		if err := p.BumpProducts(ctx, dbgen.BumpProductsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Ids: changed}); err != nil {
			return err
		}
		return p.Log(ctx, "product.code", changed[0], nil, map[string]any{"count": made})
	})
	return out, err
}

func freeCode(ctx context.Context, p *workspace.Place) (string, error) {
	for {
		code, err := newCode()
		if err != nil {
			return "", err
		}
		used, err := p.FindBarcodes(ctx, dbgen.FindBarcodesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Codes: []string{code}})
		if err != nil || len(used) == 0 {
			return code, err
		}
	}
}
