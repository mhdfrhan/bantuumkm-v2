package orders

import (
	"context"

	"github.com/google/uuid"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/stock"
)

func base(l dbgen.LoadOrderLinesRow) (money.Qty, error) {
	n, err := money.MulDiv(int64(l.Quantity), int64(l.Factor), 1000)
	return money.Qty(n), err
}

// parts adalah barang yang stoknya belum keluar. from adalah urutan baris pertamanya.
func (w *work) parts() (parts []product.Part, from int, err error) {
	from = -1
	for i, l := range w.lines() {
		if l.StockOut {
			continue
		}
		n, err := base(l)
		if err != nil {
			return nil, 0, err
		}
		if from < 0 {
			from = i
		}
		parts = append(parts, product.Part{ID: l.ProductID, Qty: n, Note: l.Note})
	}
	return parts, max(from, 0), nil
}

func (w *work) needs(parts []product.Part) ([]stock.Need, error) {
	switch {
	case !w.p.On("stok") || len(parts) == 0:
		return nil, nil
	case w.o.Module != "produksi":
		return w.units.Needs(parts, w.p.On("resep"))
	case w.p.On("resep"):
		return w.units.Materials(parts)
	}
	return nil, nil
}

// take mengeluarkan stok atau bahannya. Tiap baris cuma sekali, walau tahapnya dimasuki lagi.
func (w *work) take(ctx context.Context) error {
	o := &w.o
	parts, from, err := w.parts()
	if err != nil || len(parts) == 0 {
		return err
	}
	w.units = nil
	if err := w.stockOf(ctx); err != nil {
		return err
	}
	reason := "Dipakai kerjaan"
	switch o.Module {
	case "produksi":
		reason = "Dipakai produksi"
		// Modalnya dihitung sebelum bahannya keluar, supaya sama dengan yang dipakai di resep saat itu.
		costs := make([]*money.Rupiah, len(parts))
		for i, x := range parts {
			if c, ok := w.units.MakingCost(w.units[x.ID], x.Qty); ok && w.p.On("resep") {
				costs[i] = &c
			}
		}
		if err := w.act(ctx, industry.Issue{Cost: costs}); err != nil {
			return err
		}
	case "dapur":
		reason = "Dipesan"
	}
	needs, err := w.needs(parts)
	if err != nil {
		return err
	}
	if err := stock.Take(ctx, w.p, stock.Event{ID: o.ID, Kind: "order", Reason: reason, Reference: &o.Number, Line: from}, needs, false); err != nil {
		return err
	}
	// Jasa yang tidak memakai stok tidak ditandai, jadi rinciannya masih bisa dibetulkan.
	if len(needs) > 0 || o.Module == "produksi" {
		w.bill.Out()
		w.repaid, o.StockOut = true, true
	}
	return nil
}

// enough memeriksa stoknya cukup tanpa mengeluarkannya. Dipakai waktu pesanan dicatat, sebelum dapur mulai membuatnya.
func (w *work) enough(ctx context.Context) error {
	parts, _, err := w.parts()
	if err != nil {
		return err
	}
	w.units = nil
	if err := w.stockOf(ctx); err != nil {
		return err
	}
	needs, err := w.needs(parts)
	if err != nil {
		return err
	}
	return stock.Enough(w.p, needs)
}

// untake mengembalikan yang benar-benar pernah keluar. Yang sudah dimasak atau dipasang modalnya dicatat hilang, stoknya tidak dipotong lagi.
func (w *work) untake(ctx context.Context, used bool) error {
	o := w.o
	taken, err := w.p.ListTaken(ctx, dbgen.ListTakenParams{TenantID: w.p.Tenant, Origin: o.ID})
	if err != nil || len(taken) == 0 {
		return err
	}
	ids := make([]uuid.UUID, len(taken))
	for i, t := range taken {
		ids[i] = t.ProductID
	}
	set, err := product.Load(ctx, w.p, ids)
	if err != nil {
		return err
	}
	var lost money.Rupiah
	for _, t := range taken {
		x := set[t.ProductID]
		if used || x == nil || x.Row.PurgedAt != nil {
			if x != nil {
				v, err := set.Of(x, t.Quantity)
				if err != nil {
					return err
				}
				lost += v
			}
			continue
		}
		if err := stock.GiveBack(ctx, w.p, stock.Event{ID: o.ID, Kind: "order_return", Reason: "Kerjaan dibatalin", Reference: &o.Number, Origin: &o.ID}, &x.Item, t.Quantity); err != nil {
			return err
		}
	}
	return stock.Lose(ctx, w.p, o.ID, lost)
}

// produce mengesahkan hasilnya. Yang rusak tidak masuk stok, dan modalnya ditanggung yang lolos.
func (w *work) produce(ctx context.Context) error {
	var spoiled money.Qty
	if text := w.details["hasil_rusak"]; text != "" {
		n, err := money.ParseQty(text)
		if err != nil {
			return err
		}
		spoiled = n
	}
	if err := w.act(ctx, industry.Finish{Spoiled: spoiled}); err != nil {
		return err
	}
	w.o.StockIn = true
	return nil
}

func (w *work) shelve(ctx context.Context, made []industry.Made) error {
	o := w.o
	w.units = nil
	if err := w.stockOf(ctx); err != nil {
		return err
	}
	rows := w.lines()
	var lost money.Rupiah
	for _, m := range made {
		cost := money.Rupiah(0)
		if m.Cost != nil {
			cost = *m.Cost
		}
		if m.Good == 0 {
			// Rusak semua: tidak ada stok yang menanggung modalnya, jadi bahannya langsung dihitung hilang.
			lost += cost
			continue
		}
		e := stock.Event{ID: o.ID, Kind: "produce", Reason: "Hasil produksi", Reference: &o.Number}
		if err := product.Receive(ctx, w.p, e, m.Position, w.units[rows[m.Position].ProductID], m.Good, cost, nil); err != nil {
			return err
		}
	}
	return stock.Lose(ctx, w.p, uuid.NewSHA1(o.ID, []byte("rusak")), lost)
}

// lose mengurangi unit sewa yang tidak pernah balik.
func (w *work) lose(ctx context.Context, missing []money.Qty, reason string) error {
	o := w.o
	w.units = nil
	if err := w.stockOf(ctx); err != nil {
		return err
	}
	var lost money.Rupiah
	for i, l := range w.lines() {
		x := w.units[l.ProductID]
		if missing[i] == 0 || x == nil || !x.Tracked {
			continue
		}
		l.Quantity = missing[i]
		n, err := base(l)
		if err != nil {
			return err
		}
		n = min(n, x.Quantity)
		v, err := w.units.Of(x, n)
		if err != nil {
			return err
		}
		lost += v
		if err := stock.Move(ctx, w.p, stock.Event{ID: o.ID, Kind: "rental_loss", Reason: "Hilang waktu disewa: " + reason, Reference: &o.Number}, i, &x.Item, -n, nil, nil); err != nil {
			return err
		}
	}
	w.units = nil
	return stock.Lose(ctx, w.p, uuid.NewSHA1(o.ID, []byte("hilang")), lost)
}

// received menagih sebanyak yang diterima pelanggan. Selisihnya di jalan dicatat hilang, bukan dijual.
func (w *work) received(ctx context.Context, n []money.Qty) error {
	var lost money.Rupiah
	for i, l := range w.lines() {
		if l.Cost == nil || n[i] >= l.Quantity {
			continue
		}
		v, err := l.Cost.Times(l.Quantity - n[i])
		if err != nil {
			return err
		}
		lost += v
	}
	if err := w.bill.SetReceived(n); err != nil {
		return err
	}
	if err := w.recount(); err != nil {
		return err
	}
	return stock.Lose(ctx, w.p, uuid.NewSHA1(w.o.ID, []byte("kurang")), lost)
}
