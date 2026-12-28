package customer

import (
	"context"
	"strconv"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// SetPoints cuma buat pemilik. Aturan baru berlaku ke nota berikutnya, jadi poin yang sudah didapat tidak berubah.
func (s Service) SetPoints(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in contract.PointRulesRequest) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		f := workspace.Form{}
		spend := f.Money("spend", in.Spend, "Isi kelipatan belanjanya pakai angka.")
		if spend < 1_000 || spend > 10_000_000 {
			f.Wrong("spend", "Isi antara Rp1.000 dan Rp10.000.000.")
		}
		if in.Each < 1 || in.Each > 100_000 {
			f.Wrong("each", "Isi 1 sampai 100.000 poin.")
		}
		if in.Worth < 1 || in.Worth > 10_000 {
			f.Wrong("worth", "Isi antara Rp1 dan Rp10.000.")
		}
		if in.Min < 1 || in.Min > 1_000_000 {
			f.Wrong("min", "Isi 1 sampai 1.000.000 poin.")
		}
		if in.Months < 0 || in.Months > 60 {
			f.Wrong("months", "Paling lama 60 bulan.")
		}
		if err := f.Err(); err != nil {
			return err
		}
		// Kedua angkanya sudah dibatasi di atas, jadi perkaliannya pasti muat.
		if int64(in.Each)*int64(in.Worth)*2 > int64(spend) {
			return problem.Field("each", "Hadiahnya lebih dari separuh belanja. Kecilin poinnya atau nilainya.")
		}
		if in.Worth < int(b.PointsWorth) {
			held, err := w.PointsHeld(ctx, dbgen.PointsHeldParams{TenantID: tenant, BusinessID: business})
			if err != nil {
				return err
			}
			if held > 0 {
				return problem.Field("worth", "Masih ada pelanggan yang punya poin, jadi nilainya cuma bisa dinaikin.")
			}
		}
		if err := workspace.Changed(w.SetPointRules(ctx, dbgen.SetPointRulesParams{TenantID: tenant, ID: business, PointsSpend: spend, PointsEach: int32(in.Each), PointsWorth: int32(in.Worth), PointsMin: int32(in.Min), PointsMonths: int16(in.Months), ExpectedVersion: in.ExpectedVersion})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "business.points", Object: business, Business: &business,
			Before: map[string]any{"spend": b.PointsSpend, "each": b.PointsEach, "worth": b.PointsWorth, "min": b.PointsMin, "months": b.PointsMonths},
			After:  map[string]any{"spend": spend, "each": in.Each, "worth": in.Worth, "min": in.Min, "months": in.Months}})
	})
}

// SetCharges mengatur tambahan di nota. Cuma pemilik, dan nota yang sudah jadi tidak ikut berubah.
func (s Service) SetCharges(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in contract.ChargeRulesRequest) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		f := workspace.Form{}
		if in.ServiceRate < 0 || in.ServiceRate > 2000 {
			f.Wrong("service_rate", "Isi 0 sampai 20 persen.")
		}
		if in.TaxRate < 0 || in.TaxRate > 1500 {
			f.Wrong("tax_rate", "Isi 0 sampai 15 persen.")
		}
		name := f.Text("tax_name", in.TaxName, 30, "Isi nama pajaknya, misalnya PB1.")
		if in.Rounding != 0 && in.Rounding != 100 && in.Rounding != 500 && in.Rounding != 1000 {
			f.Wrong("rounding", "Pilih Rp100, Rp500, atau Rp1.000.")
		}
		if err := f.Err(); err != nil {
			return err
		}
		if err := workspace.Changed(w.SetChargeRules(ctx, dbgen.SetChargeRulesParams{TenantID: tenant, ID: business, ServiceRate: int16(in.ServiceRate), TaxName: name, TaxRate: int16(in.TaxRate), DeliveryOn: in.Delivery, CashRounding: int16(in.Rounding), CashNearest: in.Nearest, ExpectedVersion: in.ExpectedVersion})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "business.charges", Object: business, Business: &business, Before: b.ChargeRules(),
			After: contract.ChargeRules{ServiceRate: in.ServiceRate, TaxName: name, TaxRate: in.TaxRate, Delivery: in.Delivery, Rounding: in.Rounding, Nearest: in.Nearest}})
	})
}

// PointsHeld adalah janji ke pembeli yang belum ditukar. Cuma buat pemilik.
func (s Service) PointsHeld(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out contract.PointsHeld, err error) {
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		if out.Points, err = w.PointsHeld(ctx, dbgen.PointsHeldParams{TenantID: tenant, BusinessID: business}); err != nil {
			return err
		}
		worth, err := money.MulDiv(out.Points, int64(b.PointsWorth), 1)
		out.Worth = money.Rupiah(worth)
		return err
	})
	return out, err
}

func (s Service) Points(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) (out contract.PointEntryList, err error) {
	out.Items = []contract.PointEntry{}
	err = s.read(ctx, c, tenant, business, func(ctx context.Context, p *workspace.Place) error {
		if _, err := s.one(ctx, p, id); err != nil {
			return err
		}
		rows, err := p.ListPoints(ctx, dbgen.ListPointsParams{TenantID: tenant, BusinessID: business, CustomerID: id})
		for _, r := range rows {
			if r.Number == nil {
				r.Number = r.OrderNumber
			}
			out.Items = append(out.Items, contract.PointEntry{Id: strconv.FormatInt(r.ID, 10), At: r.CreatedAt, Kind: contract.PointEntryKind(r.Kind), Points: r.Points, Number: r.Number})
		}
		return err
	})
	return out, err
}
