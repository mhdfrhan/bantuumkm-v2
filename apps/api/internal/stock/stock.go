// Package stock adalah satu-satunya jalan mengubah jumlah barang. Saldo, riwayat, dan tanggal kedaluwarsanya selalu berubah bersama.
//
// Semua fungsi di sini harus dipanggil dari workspace.OpenOutlet yang menulis, karena cabangnya sudah dikunci di sana.
package stock

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/google/uuid"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

type Batch struct {
	ID        uuid.UUID
	Code      string
	ExpiresOn *money.Day
	Quantity  money.Qty
}

func (b Batch) Expired(today money.Day) bool { return b.ExpiresOn != nil && *b.ExpiresOn < today }

func (b Batch) same(o Batch) bool {
	return b.Code == o.Code && (b.ExpiresOn == nil) == (o.ExpiresOn == nil) && (b.ExpiresOn == nil || *b.ExpiresOn == *o.ExpiresOn)
}

// Item adalah stok satu barang yang sedang dikerjakan. Isinya ikut berubah setiap Move.
type Item struct {
	ID         uuid.UUID
	Name, Unit string
	Tracked    bool
	Quantity   money.Qty
	Batches    []Batch // urut dari tanggal terdekat, yang tanpa tanggal di belakang
}

// Sellable adalah jumlah yang belum lewat tanggalnya.
func (i *Item) Sellable(today money.Day) money.Qty {
	n := i.Quantity
	for _, b := range i.Batches {
		if b.Expired(today) {
			n -= b.Quantity
		}
	}
	return max(n, 0)
}

func sortBatches(b []Batch) {
	slices.SortStableFunc(b, func(x, y Batch) int {
		switch {
		case x.ExpiresOn == nil && y.ExpiresOn == nil:
			return 0
		case x.ExpiresOn == nil:
			return 1
		case y.ExpiresOn == nil:
			return -1
		case *x.ExpiresOn < *y.ExpiresOn:
			return -1
		case *x.ExpiresOn > *y.ExpiresOn:
			return 1
		}
		return 0
	})
}

// Pick mengambil n dari tanggal terdekat.
func Pick(from []Batch, n money.Qty) []Batch { return pick(from, n, nil) }

// pick mengambil n dari tanggal terdekat di antara yang boleh.
func pick(from []Batch, n money.Qty, allowed func(Batch) bool) (out []Batch) {
	for _, b := range from {
		if n <= 0 {
			break
		}
		if b.Quantity <= 0 || (allowed != nil && !allowed(b)) {
			continue
		}
		b.Quantity = min(n, b.Quantity)
		n -= b.Quantity
		out = append(out, b)
	}
	return out
}

func sum(b []Batch) (n money.Qty) {
	for _, x := range b {
		n += x.Quantity
	}
	return n
}

// Event adalah kejadian yang menggerakkan stok. Origin diisi kalau barangnya balik dari kejadian lain.
type Event struct {
	ID        uuid.UUID
	Kind      string
	Reason    string
	Reference *string
	Origin    *uuid.UUID
	Line      int // pembeda kalau satu kejadian menggerakkan barang yang sama lebih dari sekali
}

// Move mengubah stok satu barang. use menentukan tanggal mana yang bergerak, kosong berarti yang paling dekat.
func Move(ctx context.Context, p *workspace.Place, e Event, line int, it *Item, delta money.Qty, value *money.Rupiah, use []Batch) error {
	if delta == 0 {
		return nil
	}
	if len(use) > 0 && sum(use) != max(delta, -delta) {
		return errors.New("jumlah per tanggalnya tidak cocok dengan geraknya")
	}
	if err := p.OpenBalance(ctx, dbgen.OpenBalanceParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ProductID: it.ID}); err != nil {
		return err
	}
	left, err := p.AddBalance(ctx, dbgen.AddBalanceParams{TenantID: p.Tenant, ProductID: it.ID, Delta: delta})
	if err != nil {
		return err
	}
	if left != it.Quantity+delta {
		return fmt.Errorf("saldo stok %s tidak cocok", it.ID)
	}
	id := uuid.New()
	if err := p.InsertMovement(ctx, dbgen.InsertMovementParams{
		TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, ProductID: it.ID, Kind: e.Kind, Quantity: delta, Balance: left,
		Reason: workspace.Cut(e.Reason, 200), Reference: e.Reference, EventID: e.ID, Line: int16(line), OriginID: e.Origin, Value: value, ActorID: p.Me(),
	}); err != nil {
		return err
	}
	moved, err := moveBatches(ctx, p, it, delta, use)
	if err != nil {
		return err
	}
	for _, b := range moved {
		if err := p.InsertMovementBatch(ctx, dbgen.InsertMovementBatchParams{TenantID: p.Tenant, MovementID: id, BatchID: b.ID, Code: b.Code, ExpiresOn: b.ExpiresOn, Quantity: b.Quantity}); err != nil {
			return err
		}
	}
	it.Quantity = left
	return nil
}

func (it *Item) insertBatch(ctx context.Context, p *workspace.Place, b Batch) (Batch, error) {
	b.ID = uuid.New()
	err := p.InsertBatch(ctx, dbgen.InsertBatchParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ProductID: it.ID, ID: b.ID, Code: b.Code, ExpiresOn: b.ExpiresOn, Quantity: b.Quantity})
	it.Batches = append(it.Batches, b)
	return b, err
}

// moveBatches mengembalikan yang bergerak, bertanda plus atau minus. Barang yang tidak pernah punya tanggal tidak punya daftar ini.
func moveBatches(ctx context.Context, p *workspace.Place, it *Item, delta money.Qty, use []Batch) ([]Batch, error) {
	dated := slices.ContainsFunc(use, func(b Batch) bool { return b.ExpiresOn != nil || b.Code != "" })
	if len(it.Batches) == 0 && !dated {
		return nil, nil
	}
	// Stok yang masuk sebelum tanggalnya dicatat tetap ada, tanpa tanggal.
	if rest := it.Quantity - sum(it.Batches); rest > 0 {
		if _, err := it.insertBatch(ctx, p, Batch{Quantity: rest}); err != nil {
			return nil, err
		}
	}
	sortBatches(it.Batches)
	if len(use) == 0 {
		if delta < 0 {
			use = pick(it.Batches, -delta, nil)
		} else {
			// Tambahan tanpa keterangan ikut tanggal terdekat, supaya paling dulu dicek.
			near := Batch{}
			if len(it.Batches) > 0 {
				near = it.Batches[0]
			}
			near.Quantity = delta
			use = []Batch{near}
		}
	}
	out := make([]Batch, 0, len(use))
	for _, b := range use {
		n := b.Quantity
		if delta < 0 {
			n = -n
		}
		i := slices.IndexFunc(it.Batches, func(x Batch) bool { return x.ID == b.ID })
		if i < 0 && delta > 0 {
			i = slices.IndexFunc(it.Batches, b.same)
		}
		switch {
		case i >= 0:
			b.ID = it.Batches[i].ID
			changed, err := p.AddToBatch(ctx, dbgen.AddToBatchParams{TenantID: p.Tenant, ProductID: it.ID, ID: b.ID, Delta: n})
			if err != nil || changed != 1 {
				return nil, errors.Join(err, errOnce(changed))
			}
			it.Batches[i].Quantity += n
		case delta > 0:
			// Tanggal asalnya sudah habis atau dari cabang lain, jadi dibuatkan baris baru dengan tanggal yang sama.
			fresh, err := it.insertBatch(ctx, p, b)
			if err != nil {
				return nil, err
			}
			b.ID = fresh.ID
		default:
			return nil, errors.New("tanggal yang mau dikurangi tidak ada")
		}
		b.Quantity = n
		out = append(out, b)
	}
	it.Batches = slices.DeleteFunc(it.Batches, func(b Batch) bool { return b.Quantity == 0 })
	sortBatches(it.Batches)
	return out, nil
}

// SetBatches mengganti seluruh pembagian tanggal. Jumlahnya yang berubah tetap masuk riwayat.
func SetBatches(ctx context.Context, p *workspace.Place, e Event, it *Item, next []Batch) error {
	total, plain := sum(next), true
	for _, b := range next {
		plain = plain && b.ExpiresOn == nil && b.Code == ""
	}
	if plain {
		next = nil
	}
	old := it.Batches
	it.Batches = nil
	if err := Move(ctx, p, e, 0, it, total-it.Quantity, nil, nil); err != nil {
		return err
	}
	for _, b := range old {
		i := slices.IndexFunc(next, func(x Batch) bool { return x.ID == b.ID })
		now := Batch{ID: b.ID, Code: b.Code, ExpiresOn: b.ExpiresOn}
		if i >= 0 {
			now = next[i]
		}
		n, err := p.SetBatch(ctx, dbgen.SetBatchParams{TenantID: p.Tenant, ProductID: it.ID, ID: b.ID, Code: now.Code, ExpiresOn: now.ExpiresOn, Quantity: now.Quantity})
		if err != nil || n != 1 {
			return errors.Join(err, errOnce(n))
		}
		if i >= 0 && now.Quantity > 0 {
			it.Batches = append(it.Batches, now)
		}
	}
	for _, b := range next {
		if b.ID == uuid.Nil && b.Quantity > 0 {
			if _, err := it.insertBatch(ctx, p, b); err != nil {
				return err
			}
		}
	}
	sortBatches(it.Batches)
	return nil
}

func errOnce(n int64) error {
	if n == 1 {
		return nil
	}
	return errors.New("baris tanggalnya tidak berubah")
}

type Need struct {
	Item *Item
	Qty  money.Qty
}

// Enough menolak kalau stoknya kurang, tanpa menguranginya.
func Enough(p *workspace.Place, needs []Need) error {
	return enough(needs, p.On("kedaluwarsa"), p.Today())
}

func enough(needs []Need, dated bool, today money.Day) error {
	for _, n := range needs {
		if n.Item.Quantity < n.Qty {
			return problem.Rule("OUT_OF_STOCK", fmt.Sprintf("Stok %s tinggal %s %s.", n.Item.Name, n.Item.Quantity.Text(), n.Item.Unit))
		}
		if ok := n.Item.Sellable(today); dated && ok < n.Qty {
			return problem.Rule("EXPIRED", fmt.Sprintf("%s yang masih layak tinggal %s %s. Sisanya udah lewat tanggal.", n.Item.Name, ok.Text(), n.Item.Unit))
		}
	}
	return nil
}

// Take mengurangi beberapa barang sekaligus. anyDate dipakai waktu dibalikin ke pemasok, karena yang lewat tanggal pun boleh keluar.
func Take(ctx context.Context, p *workspace.Place, e Event, needs []Need, anyDate bool) error {
	dated, today := !anyDate && p.On("kedaluwarsa"), p.Today()
	if err := enough(needs, dated, today); err != nil {
		return err
	}
	for _, n := range needs {
		var use []Batch
		if dated && len(n.Item.Batches) > 0 {
			sortBatches(n.Item.Batches)
			use = pick(n.Item.Batches, n.Qty, func(b Batch) bool { return !b.Expired(today) })
			// Sebagian bisa datang dari stok lama yang belum punya tanggal.
			if rest := n.Qty - sum(use); rest > 0 {
				if _, err := n.Item.insertBatch(ctx, p, Batch{Quantity: n.Item.Quantity - sum(n.Item.Batches)}); err != nil {
					return err
				}
				use = pick(n.Item.Batches, n.Qty, func(b Batch) bool { return !b.Expired(today) })
			}
		}
		if err := Move(ctx, p, e, e.Line, n.Item, -n.Qty, nil, use); err != nil {
			return err
		}
	}
	return nil
}

// GiveBack mengembalikan barang ke tanggal asalnya, bukan ke tanggal lain yang lebih panjang. e.Origin wajib diisi.
func GiveBack(ctx context.Context, p *workspace.Place, e Event, it *Item, n money.Qty) error {
	rows, err := p.ListOriginBatches(ctx, dbgen.ListOriginBatchesParams{TenantID: p.Tenant, ProductID: it.ID, Origin: *e.Origin})
	if err != nil {
		return err
	}
	from := make([]Batch, len(rows))
	for i, r := range rows {
		from[i] = Batch{r.BatchID, r.Code, r.ExpiresOn, r.Quantity}
	}
	use := pick(from, n, nil)
	if sum(use) != n {
		use = nil
	}
	return Move(ctx, p, e, e.Line, it, n, nil, use)
}

// Lose mencatat modal yang hilang, supaya untung di laporan tidak kelihatan lebih besar.
func Lose(ctx context.Context, p *workspace.Place, event uuid.UUID, value money.Rupiah) error {
	if value == 0 {
		return nil
	}
	return p.InsertLoss(ctx, dbgen.InsertLossParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, EventID: event, Value: value})
}
