package product

import (
	"context"
	"errors"
	"slices"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

func noRows(err error) bool { return errors.Is(err, pgx.ErrNoRows) }

// SetPricing menyimpan kelompok harga dan hak sales. Kelompok yang dihapus ikut lepas dari pelanggan, dan harganya tidak dipakai lagi.
func (s Service) SetPricing(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in contract.PricingRequest) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		if _, err := w.Owner(ctx, business); err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		f, names := workspace.Form{}, map[string]bool{}
		for i := range in.Groups {
			g := &in.Groups[i]
			g.Name = f.Text("groups", g.Name, 30, "Namanya nggak boleh kosong atau sama.")
			if k := strings.ToLower(g.Name); names[k] {
				f.Wrong("groups", "Namanya nggak boleh kosong atau sama.")
			} else {
				names[k] = true
			}
		}
		if len(in.Groups) > 20 {
			f.Wrong("groups", "Paling banyak 20 kelompok.")
		}
		switch in.Sales.Mode {
		case "shop", "sales", "split":
		default:
			f.Wrong("pct", "Pilih siapa yang dapat selisihnya.")
		}
		if in.Sales.Pct < 0 || in.Sales.Pct > 100 {
			f.Wrong("pct", "Isi 0 sampai 100.")
		}
		if err := f.Err(); err != nil {
			return err
		}
		if err := workspace.Changed(w.SetSalesRule(ctx, dbgen.SetSalesRuleParams{TenantID: tenant, ID: business, SalesMode: string(in.Sales.Mode), SalesPct: int16(in.Sales.Pct), ExpectedVersion: in.ExpectedVersion})); err != nil {
			return err
		}
		rows, err := w.ListPriceGroups(ctx, tenant)
		if err != nil {
			return err
		}
		keep := []uuid.UUID{}
		for _, g := range in.Groups {
			if g.Id != nil && !slices.Contains(keep, *g.Id) && slices.ContainsFunc(rows, func(r dbgen.ListPriceGroupsRow) bool { return r.BusinessID == business && r.ID == *g.Id }) {
				keep = append(keep, *g.Id)
			}
		}
		if err := w.RemovePriceGroups(ctx, dbgen.RemovePriceGroupsParams{TenantID: tenant, BusinessID: business, Keep: keep}); err != nil {
			return err
		}
		if err := w.ReleasePriceGroups(ctx, dbgen.ReleasePriceGroupsParams{TenantID: tenant, BusinessID: business}); err != nil {
			return err
		}
		// Diberi nama sementara dulu, supaya dua kelompok yang bertukar nama tidak dianggap kembar.
		for i, id := range keep {
			if err := w.UpdatePriceGroup(ctx, dbgen.UpdatePriceGroupParams{TenantID: tenant, BusinessID: business, ID: id, Name: id.String()[:30], Position: int16(i)}); err != nil {
				return err
			}
		}
		for i, g := range in.Groups {
			if g.Id != nil && slices.Contains(keep, *g.Id) {
				keep = slices.DeleteFunc(keep, func(x uuid.UUID) bool { return x == *g.Id })
				if err := w.UpdatePriceGroup(ctx, dbgen.UpdatePriceGroupParams{TenantID: tenant, BusinessID: business, ID: *g.Id, Name: g.Name, IsChannel: g.IsChannel, Position: int16(i)}); err != nil {
					return err
				}
				continue
			}
			if err := w.InsertPriceGroup(ctx, dbgen.InsertPriceGroupParams{TenantID: tenant, BusinessID: business, ID: uuid.New(), Name: g.Name, IsChannel: g.IsChannel, Position: int16(i)}); err != nil {
				return err
			}
		}
		return w.Audit(ctx, workspace.Change{Action: "business.pricing", Object: business, Business: &business, After: map[string]any{"groups": len(in.Groups), "sales": in.Sales}})
	})
}
