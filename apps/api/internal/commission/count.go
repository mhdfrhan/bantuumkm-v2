// Package commission menghitung komisi karyawan dari kerjaan yang diselesaikan dan nota yang dijual.
//
// Komisi selalu dihitung ulang dari keadaan nota atau kerjaannya sekarang, lalu yang ditulis cuma selisihnya. Jadi retur, batal,
// dan bayar belakangan tidak butuh rumus sendiri, dan memanggilnya berkali-kali tidak pernah menambah komisi dua kali.
package commission

import (
	"bytes"
	"context"
	"errors"
	"math/bits"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

const (
	work = "work" // yang ngerjain
	sale = "sale" // yang jualan
)

// Sold menandai satu nota kasir yang berhak dihitung komisinya. Pemilik tidak pernah dapat komisi dari usahanya sendiri.
func Sold(ctx context.Context, p *workspace.Place, id, seller uuid.UUID, at time.Time) error {
	if ok, err := counts(ctx, p, sale, at); err != nil || !ok {
		return err
	}
	owner, err := p.IsOwnerMember(ctx, dbgen.IsOwnerMemberParams{TenantID: p.Tenant, MembershipID: seller})
	if err != nil || owner {
		return err
	}
	return p.InsertCommissionSource(ctx, dbgen.InsertCommissionSourceParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, SaleID: &id, MemberID: &seller, RulesAt: at})
}

// Worked dipanggil tiap kerjaan disimpan. Aturannya dikunci waktu pertama kali beres, jadi dibuka lalu ditutup lagi tidak memakai aturan baru.
func Worked(ctx context.Context, p *workspace.Place, id uuid.UUID, worker *uuid.UUID, done bool) error {
	if done {
		now := time.Now()
		ok, err := counts(ctx, p, work, now)
		if err != nil {
			return err
		}
		if ok {
			if err := p.InsertCommissionSource(ctx, dbgen.InsertCommissionSourceParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, OrderID: &id, MemberID: worker, RulesAt: now}); err != nil {
				return err
			}
		}
		s, err := lock(ctx, p, id)
		if err != nil || s == nil {
			return err
		}
		// Petugasnya bisa diganti sesudah kerjaannya dibuka lagi. Yang sudah dibagi atasan tidak ikut berubah.
		if !s.Split && !same(s.MemberID, worker) {
			if err := p.SetCommissionSource(ctx, dbgen.SetCommissionSourceParams{TenantID: p.Tenant, ID: id, MemberID: worker}); err != nil {
				return err
			}
		}
	}
	return Sync(ctx, p, id)
}

func same(a, b *uuid.UUID) bool { return (a == nil) == (b == nil) && (a == nil || *a == *b) }

func counts(ctx context.Context, p *workspace.Place, source string, at time.Time) (bool, error) {
	if !p.Runs(workspace.Commission) {
		return false, nil
	}
	return p.HasCommissionRule(ctx, dbgen.HasCommissionRuleParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Source: source, At: at})
}

// lock menahan satu sumber komisi, karena cabang lain bisa menerima pelunasannya di saat yang sama.
func lock(ctx context.Context, p *workspace.Place, id uuid.UUID) (*dbgen.LockCommissionSourceRow, error) {
	s, err := p.LockCommissionSource(ctx, dbgen.LockCommissionSourceParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &s, err
}

// Sync menyamakan komisi satu nota atau kerjaan dengan yang benar-benar sudah dibayar pelanggan.
func Sync(ctx context.Context, p *workspace.Place, id uuid.UUID) error {
	s, err := lock(ctx, p, id)
	if err != nil || s == nil {
		return err
	}
	right, err := owed(ctx, p, id, s)
	if err != nil {
		return err
	}
	given, err := p.CommissionGiven(ctx, dbgen.CommissionGivenParams{TenantID: p.Tenant, SourceID: &id})
	if err != nil {
		return err
	}
	diff := map[uuid.UUID]int64{}
	for _, x := range right {
		diff[x.member] += x.amount
	}
	for _, x := range given {
		diff[x.MemberID] -= x.Amount
	}
	people := make([]uuid.UUID, 0, len(diff))
	for k, n := range diff {
		if n != 0 {
			people = append(people, k)
		}
	}
	// Urutannya selalu sama, supaya dua nota yang disimpan bersamaan tidak saling menunggu.
	slices.SortFunc(people, func(a, b uuid.UUID) int { return bytes.Compare(a[:], b[:]) })
	for _, who := range people {
		kind := "earn"
		if diff[who] < 0 {
			kind = "take"
		}
		if err := add(ctx, p, dbgen.InsertCommissionEntryParams{OutletID: s.OutletID, MemberID: who, SourceID: &id, Kind: kind, Amount: diff[who]}); err != nil {
			return err
		}
	}
	return nil
}

func add(ctx context.Context, p *workspace.Place, e dbgen.InsertCommissionEntryParams) error {
	e.TenantID, e.BusinessID = p.Tenant, p.Business.ID
	if err := p.AddCommission(ctx, dbgen.AddCommissionParams{TenantID: e.TenantID, BusinessID: e.BusinessID, OutletID: e.OutletID, MemberID: e.MemberID, Amount: e.Amount}); err != nil {
		return err
	}
	return p.InsertCommissionEntry(ctx, e)
}

type share struct {
	member  uuid.UUID
	name    string
	percent int
	amount  int64
}

type line struct {
	product *uuid.UUID
	qty     money.Qty
	net     money.Rupiah
}

type rule struct {
	member, product *uuid.UUID
	bp              *int32
	amount          *money.Rupiah
}

// owed menghitung hak tiap orang dari satu sumber. Yang belum lunas atau belum beres haknya nol.
func owed(ctx context.Context, p *workspace.Place, id uuid.UUID, s *dbgen.LockCommissionSourceRow) ([]share, error) {
	people, err := sharing(ctx, p, id, s)
	if err != nil || len(people) == 0 {
		return people, err
	}
	kind, read := work, orderLines
	if s.SaleID != nil {
		kind, read = sale, saleLines
	}
	lines, err := read(ctx, p, id)
	if err != nil || len(lines) == 0 {
		return people, err
	}
	ids := make([]uuid.UUID, len(people))
	for i, x := range people {
		ids[i] = x.member
	}
	rows, err := p.CommissionRulesAt(ctx, dbgen.CommissionRulesAtParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Source: kind, At: s.RulesAt, Members: ids})
	if err != nil {
		return nil, err
	}
	rules := make([]rule, len(rows))
	for i, r := range rows {
		rules[i] = rule{r.MemberID, r.ProductID, r.PercentBp, r.Amount}
	}
	for i := range people {
		owner, err := p.IsOwnerMember(ctx, dbgen.IsOwnerMemberParams{TenantID: p.Tenant, MembershipID: people[i].member})
		if err != nil {
			return nil, err
		}
		if !owner {
			people[i].amount = total(rules, people[i].member, people[i].percent, lines)
		}
	}
	return people, nil
}

func sharing(ctx context.Context, p *workspace.Place, id uuid.UUID, s *dbgen.LockCommissionSourceRow) ([]share, error) {
	if !s.Split {
		if s.MemberID == nil {
			return nil, nil
		}
		m, err := p.FindCommissionMember(ctx, dbgen.FindCommissionMemberParams{TenantID: p.Tenant, ID: *s.MemberID})
		return []share{{member: m.ID, name: m.DisplayName, percent: 100}}, err
	}
	rows, err := p.ListCommissionShares(ctx, dbgen.ListCommissionSharesParams{TenantID: p.Tenant, SourceID: id})
	out := make([]share, len(rows))
	for i, r := range rows {
		out[i] = share{member: r.MemberID, name: r.Member, percent: int(r.Percent)}
	}
	return out, err
}

func saleLines(ctx context.Context, p *workspace.Place, id uuid.UUID) ([]line, error) {
	debt, err := p.CommissionOfSale(ctx, dbgen.CommissionOfSaleParams{TenantID: p.Tenant, ID: id})
	if err != nil || debt > 0 {
		return nil, err
	}
	rows, err := p.CommissionSaleLines(ctx, dbgen.CommissionSaleLinesParams{TenantID: p.Tenant, SaleID: id})
	if err != nil {
		return nil, err
	}
	var out []line
	for _, r := range rows {
		x := line{&r.ProductID, r.Quantity - r.Returned, r.Total}
		if r.Returned > 0 {
			back, err := money.Refund(r.Total, r.Quantity, 0, r.Returned)
			if err != nil {
				return nil, err
			}
			x.net -= back
		}
		out = append(out, x)
	}
	return out, nil
}

func orderLines(ctx context.Context, p *workspace.Place, id uuid.UUID) ([]line, error) {
	o, err := p.CommissionOfOrder(ctx, dbgen.CommissionOfOrderParams{TenantID: p.Tenant, ID: id})
	if err != nil || !o.Done || o.Paid < o.Total {
		return nil, err
	}
	rows, err := p.CommissionOrderLines(ctx, dbgen.CommissionOrderLinesParams{TenantID: p.Tenant, OrderID: id})
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return []line{{nil, 1000, o.Total}}, nil // cuma totalnya yang diisi
	}
	out := make([]line, len(rows))
	for i, r := range rows {
		out[i] = line{&r.ProductID, r.Quantity, r.Total}
	}
	return out, nil
}

// total menjumlahkan komisi satu orang. Semua pembagiannya dibulatkan ke bawah, jadi jumlah semua orang tidak pernah lebih dari uangnya.
func total(rules []rule, who uuid.UUID, percent int, lines []line) (sum int64) {
	for _, l := range lines {
		r := pick(rules, who, l.product)
		if r == nil || l.net <= 0 || l.qty <= 0 {
			continue
		}
		var n int64
		if r.bp != nil {
			n = floor(int64(l.net), int64(*r.bp), 10_000)
		} else {
			n = min(floor(int64(*r.amount), int64(l.qty), 1000), int64(l.net))
		}
		sum += floor(n, int64(percent), 100)
	}
	return sum
}

// pick memilih satu aturan yang paling khusus: orang dan barangnya, barangnya, orangnya, lalu yang buat semua. Komisi tidak pernah menumpuk.
func pick(rules []rule, who uuid.UUID, product *uuid.UUID) (best *rule) {
	top := -1
	for i, r := range rules {
		rank := 0
		if r.member != nil {
			if *r.member != who {
				continue
			}
			rank++
		}
		if r.product != nil {
			if product == nil || *r.product != *product {
				continue
			}
			rank += 2
		}
		if rank > top {
			top, best = rank, &rules[i]
		}
	}
	return best
}

// floor menghitung a x b / c dibulatkan ke bawah. Semua angkanya tidak pernah minus, dan b tidak pernah lebih dari c kecuali jumlah barang.
func floor(a, b, c int64) int64 {
	hi, lo := bits.Mul64(uint64(a), uint64(b))
	if hi >= uint64(c) {
		return money.Max
	}
	n, _ := bits.Div64(hi, lo, uint64(c))
	return int64(min(n, money.Max))
}
