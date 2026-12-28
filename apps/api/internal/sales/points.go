package sales

import (
	"context"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/commission"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Points adalah nama fiturnya di menu Fitur.
const Points = "poin"

// readPoints membaca poin yang mau dipakai. Poin yang sudah dijanjikan tetap bisa dipakai walau programnya dimatikan.
func readPoints(p *workspace.Place, in *string, customer *uuid.UUID) (int64, error) {
	if in == nil || *in == "" || *in == "0" {
		return 0, nil
	}
	f := workspace.Form{}
	n := f.Money("points", *in, "Isi poinnya pakai angka.")
	if err := f.Err(); err != nil {
		return 0, err
	}
	if customer == nil {
		return 0, problem.Field("customer_id", "Pilih dulu poin siapa yang dipakai.")
	}
	if least := money.Rupiah(p.Business.PointsMin); n < least {
		return 0, problem.Field("points", "Paling sedikit pakai "+least.Text()+".")
	}
	// Dibatasi dulu supaya perkaliannya dengan nilai poin tidak pernah lewat batas angka.
	if n > mostPoints {
		return 0, problem.Field("points", "Poinnya kebanyakan.")
	}
	return int64(n), nil
}

const mostPoints = 1_000_000_000_000

// redeem mengurangi totalnya dengan poin. Batas diskon kasir dihitung sebelum ini, karena poin adalah hak pembeli, bukan diskon dari kasir.
func (b *bill) redeem(n money.Rupiah) error {
	if n == 0 {
		return nil
	}
	if n > b.total {
		return problem.Field("points", "Poinnya lebih dari totalnya.")
	}
	weights := make([]money.Rupiah, len(b.lines))
	for i, l := range b.lines {
		weights[i] = l.Total
	}
	parts, err := money.Split(n, weights)
	if err != nil {
		return err
	}
	for i, x := range parts {
		b.lines[i].Points, b.lines[i].Total = x, b.lines[i].Total-x
	}
	b.points, b.total = n, b.total-n
	return nil
}

// source adalah nota atau kerjaan yang membuat poinnya bergerak. Selalu salah satu.
type source struct{ sale, order *uuid.UUID }

// movePoints mengubah saldo sambil barisnya dikunci, jadi dua cabang tidak bisa memakai poin yang sama.
func movePoints(ctx context.Context, p *workspace.Place, customer uuid.UUID, from source, kind string, n int64) error {
	if n == 0 {
		return nil
	}
	if err := p.OpenPoints(ctx, dbgen.OpenPointsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, CustomerID: customer}); err != nil {
		return err
	}
	a, err := p.LockPoints(ctx, dbgen.LockPointsParams{TenantID: p.Tenant, CustomerID: customer})
	if err != nil {
		return err
	}
	row := dbgen.InsertPointsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, CustomerID: customer}
	// Poin yang ditarik karena retur diambil dari yang ada dulu, supaya yang sudah hangus tidak membuat saldonya minus.
	if a.Expired && a.Balance > 0 && kind != "take" {
		row.Kind, row.Points = "expire", -a.Balance
		if err := p.InsertPoints(ctx, row); err != nil {
			return err
		}
		a.Balance = 0
	}
	if a.Balance <= 0 {
		a.ExpiresAt = nil
	}
	if kind == "use" && a.Balance+n < 0 {
		return problem.RuleField("NOT_ENOUGH_POINTS", "Poinnya nggak cukup. Sisanya "+money.Rupiah(max(a.Balance, 0)).Text()+".", "points", "Poinnya nggak cukup.")
	}
	// Belanja lagi memperpanjang masa pakainya. Aturan baru tidak pernah memendekkan yang sudah dijanjikan.
	never := a.Balance > 0 && a.ExpiresAt == nil
	if months := int(p.Business.PointsMonths); kind != "take" && months == 0 {
		a.ExpiresAt = nil
	} else if next := time.Now().AddDate(0, months, 0); kind != "take" && !never && (a.ExpiresAt == nil || next.After(*a.ExpiresAt)) {
		a.ExpiresAt = &next
	}
	row.Kind, row.Points, row.SaleID, row.OrderID = kind, n, from.sale, from.order
	if err := p.InsertPoints(ctx, row); err != nil {
		return err
	}
	return p.SavePoints(ctx, dbgen.SavePointsParams{TenantID: p.Tenant, CustomerID: customer, Balance: a.Balance + n, ExpiresAt: a.ExpiresAt})
}

// award menyamakan poin satu nota dengan yang benar-benar sudah dibayar. Aman dipanggil berkali-kali.
func award(ctx context.Context, p *workspace.Place, sale uuid.UUID) error {
	x, err := p.FindPointsOfSale(ctx, dbgen.FindPointsOfSaleParams{TenantID: p.Tenant, ID: sale})
	if err != nil || x.CustomerID == nil || x.PointsEach == 0 {
		return err
	}
	var right int64
	if x.Debt == 0 {
		// Belanja yang tidak genap satu kelipatan tidak dihitung.
		right = int64(x.Net/x.PointsSpend) * int64(x.PointsEach)
	}
	kind := "earn"
	if right < x.Earned {
		kind = "take"
	}
	return movePoints(ctx, p, *x.CustomerID, source{sale: &sale}, kind, right-x.Earned)
}

// WorkPoints menyamakan poin satu kerjaan dengan uang yang benar-benar masuk. Baru dapat sesudah beres dan lunas. Aman dipanggil berkali-kali.
func WorkPoints(ctx context.Context, p *workspace.Place, order uuid.UUID) error {
	x, err := p.FindPointsOfOrder(ctx, dbgen.FindPointsOfOrderParams{TenantID: p.Tenant, ID: order})
	if err != nil || x.PointsEach == 0 {
		return err
	}
	given, err := p.ListPointsOfOrder(ctx, dbgen.ListPointsOfOrderParams{TenantID: p.Tenant, OrderID: order})
	if err != nil {
		return err
	}
	var right int64
	if x.CustomerID != nil && x.Settled {
		right = int64(x.Paid/x.PointsSpend) * int64(x.PointsEach)
	}
	from := source{order: &order}
	for _, g := range given {
		if x.CustomerID != nil && g.CustomerID == *x.CustomerID {
			right -= g.Earned
		} else if g.Earned > 0 {
			// Pelanggannya diganti sesudah beres. Poinnya pindah ke yang benar.
			if err := movePoints(ctx, p, g.CustomerID, from, "take", -g.Earned); err != nil {
				return err
			}
		}
	}
	if right == 0 {
		return nil
	}
	kind := "earn"
	if right < 0 {
		kind = "take"
	}
	return movePoints(ctx, p, *x.CustomerID, from, kind, right)
}

// paidUp dipanggil tiap uang atau isi satu nota berubah: waktu dijual, dilunasi, dan dikembalikan.
func paidUp(ctx context.Context, p *workspace.Place, sale uuid.UUID) error {
	if err := award(ctx, p, sale); err != nil {
		return err
	}
	return commission.Sync(ctx, p, sale)
}

// giveBack mengembalikan poin yang dulu dipakai, sebanyak rupiahnya yang sudah balik. Sisa pembagiannya ikut di retur terakhir, jadi jumlahnya selalu pas.
func giveBack(ctx context.Context, p *workspace.Place, customer, sale, by uuid.UUID) error {
	x, err := p.PointsBack(ctx, dbgen.PointsBackParams{TenantID: p.Tenant, ID: sale})
	if err != nil {
		return err
	}
	return movePoints(ctx, p, customer, source{sale: &by}, "back", int64(x.Worth)/int64(x.PointsWorth)-x.Given)
}
