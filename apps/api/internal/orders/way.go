package orders

import (
	"context"
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const (
	queue    = "antrean"
	ship     = "kirim"
	making   = "produksi"
	unpriced = "NOT_PRICED"
	nothing  = "NO_DEPOSIT"
)

func wayOf(key *string) *catalog.Flow {
	if f, ok := catalog.FindFlow(workspace.Str(key)); ok {
		return &f
	}
	return nil
}

// walk adalah tahap yang benar-benar dilewati satu kerjaan, urut. Tanpa alur berarti semua tahap kategorinya.
func walk(path []string, way *catalog.Flow, details map[string]string) []string {
	return catalog.Path(path, way, details[ship] == "")
}

func (w *work) skips(stage string) bool {
	return !slices.Contains(walk(w.path, w.way, w.details), stage)
}

// near adalah tahap sebelum dan sesudahnya. Dihitung dari urutan lengkap, jadi tetap benar kalau tahapnya sekarang sudah tidak dipakai.
func (w *work) near() (before, after string) {
	now := w.at(w.o.Stage)
	for _, s := range walk(w.path, w.way, w.details) {
		if n := w.at(s); n < now {
			before = s
		} else if n > now && after == "" {
			after = s
		}
	}
	return before, after
}

// pack berarti paket beberapa kali datang: jatah dan masa berlakunya di kerjaan ini, janjinya diisi tiap mau datang.
func (w *work) pack() bool { return w.way != nil && w.way.Package }

func (w *work) use(way *catalog.Flow) {
	if w.way, w.o.Flow = way, nil; way != nil {
		w.o.Flow = &way.Key
	}
}

// pick memilih alur kerjaan baru dari alur cabangnya. Kerjaan yang sudah ada tidak pernah lewat sini.
func (w *work) pick(key *string, class, queued bool) error {
	all := slices.DeleteFunc(w.p.Flows(), func(f catalog.Flow) bool { return f.Board != w.o.Module || f.Class != class || !f.OnBoard() })
	// Nomor antrean di cabang yang tidak memakai antrean tidak boleh jadi jalan memutar dari syarat bayarnya.
	queued = queued && slices.ContainsFunc(all, func(f catalog.Flow) bool { return f.WalkIn })
	want := workspace.Str(key)
	for _, f := range all {
		if f.WalkIn == queued && (want == "" || want == f.Key) {
			if err := w.p.Sells(f); err != nil {
				return err
			}
			w.use(&f)
			return nil
		}
	}
	if want != "" {
		return workspace.NotOurFlow
	}
	return nil
}

// demand memeriksa isian yang wajib di alurnya.
func (w *work) demand(f workspace.Form) {
	if w.way == nil {
		return
	}
	for k, message := range w.way.Must {
		if k == "petugas" {
			if w.o.AssigneeID == nil {
				f.Wrong("assignee_id", message)
			}
		} else if w.details[k] == "" {
			f.Wrong("details."+k, message)
		}
	}
	if w.way.When == "mulai" && w.o.StartsAt == nil {
		f.Wrong("starts_at", "Pilih tanggalnya dulu.")
	}
	if w.way.When == "tenggat" && w.o.EndsAt == nil {
		f.Wrong("ends_at", "Pilih tanggalnya dulu.")
	}
}

// gate adalah syarat uang dari alurnya sebelum masuk satu tahap. Aturan uang papannya tetap diperiksa terpisah.
func (w *work) gate(to string) error {
	if due := min(w.o.DepositDue, w.o.Total); w.at(to) > 0 && w.o.Paid < due {
		return problem.Rule(nothing, "Uang mukanya belum masuk. Terima dulu "+(due-w.o.Paid).Text()+", baru disiapin.")
	}
	// Klaim garansi memang gratis, jadi tidak ditanya harganya.
	if w.way == nil || (w.facts.Origin != nil && w.o.Total == 0) {
		return nil
	}
	o, a := w.o, w.way
	if err := w.accounted(to); err != nil {
		return err
	}
	// Barangnya ada tapi totalnya nol berarti memang didiskon habis.
	if (to == a.Priced || to == a.Deposit || to == a.Paid) && o.Total == 0 && len(w.lines()) == 0 {
		return problem.Rule(unpriced, "Isi dulu harganya, biar pelanggannya tahu dari awal.")
	}
	if to == a.Deposit && o.Total > 0 && o.Paid == 0 {
		return problem.Rule(nothing, "Terima uang mukanya dulu.")
	}
	// Harga yang dinaikkan sesudahnya juga harus dilunasi sebelum lanjut.
	if a.Paid != "" && w.at(to) >= w.at(a.Paid) && o.Paid < o.Total {
		return problem.Rule(unpaid, "Di cara ini harus lunas dulu. Terima bayarannya, ya.")
	}
	return nil
}

// driver menolak sopir yang sama di waktu yang sama.
func (w *work) driver(ctx context.Context) error {
	o := w.o
	if w.way == nil || !w.way.Driver || o.AssigneeID == nil || o.StartsAt == nil || o.EndsAt == nil {
		return nil
	}
	n, err := w.p.FindDriverClash(ctx, dbgen.FindDriverClashParams{TenantID: w.p.Tenant, OutletID: w.p.Outlet.ID, Flows: catalog.DriverFlows(), AssigneeID: *o.AssigneeID, ID: o.ID, Until: *o.EndsAt, Since: *o.StartsAt})
	if err != nil || n == 0 {
		return err
	}
	who, err := w.staff(ctx, *o.AssigneeID)
	if err != nil {
		return problem.Field("assignee_id", "Pilih dari daftar karyawan.")
	}
	return problem.Field("assignee_id", who.DisplayName+" udah nyopir di waktu itu.")
}

/* Rencana produksi */

// keepsPlan menolak mengganti barang yang rencananya sudah jalan, supaya yang dibikin tetap sama dengan yang dipesan.
func (w *work) keepsPlan(old []industry.Line) error {
	rows := w.lines()
	for _, n := range w.o.Planned {
		i := int(n)
		if i >= len(old) || i >= len(rows) || rows[i].ProductID != old[i].Product || rows[i].Quantity != old[i].Quantity || rows[i].Factor != old[i].Factor {
			return problem.Rule("ALREADY_DONE", "Barangnya udah masuk rencana produksi. Batalin dulu rencananya kalau mau diganti.")
		}
	}
	return nil
}

// Plan memasukkan isi pesanan ke rencana produksi. Rencana dan penandanya satu catatan, jadi dua orang yang menekan bersamaan tidak membuatnya dobel.
func (s Service) Plan(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.PlanOrderRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "plan", in.Version, in, workspace.Write(access.OrdersCreate), func(ctx context.Context, w *work) error {
		o := w.o
		if err := w.may(access.Own); err != nil {
			return err
		}
		if w.way == nil || o.Module == making || !slices.Contains(w.way.Modules, making) || w.p.Level(making) < access.Edit {
			return problem.Forbidden
		}
		if o.CancelledAt != nil {
			return cancelled
		}
		if o.ClosedAt != nil || o.StockOut {
			return problem.Rule("ALREADY_DONE", "Barangnya udah disiapin, jadi nggak perlu dibikin lagi.")
		}
		// Bahannya baru boleh jalan kalau syarat uangnya sudah terpenuhi, sama seperti menyiapkan barangnya.
		for _, t := range walk(w.path, w.way, w.details) {
			if n := w.at(t); n > w.at(o.Stage) && n <= w.at(w.flow.Taken) {
				if err := w.gate(t); err != nil {
					return err
				}
			}
		}
		if err := w.stockOf(ctx); err != nil {
			return err
		}
		made := []string{}
		for _, l := range w.lines() {
			if slices.Contains(o.Planned, l.Position) {
				continue
			}
			x := w.units[l.ProductID]
			if x == nil || !x.Live() || len(x.Units) == 0 {
				continue
			}
			number, err := s.batch(ctx, w, l, x.Units[0].ID)
			if err != nil {
				return err
			}
			made = append(made, number)
		}
		if len(made) == 0 {
			return problem.Rule("ALREADY_DONE", "Nggak ada barang yang perlu direncanain lagi.")
		}
		return w.p.Log(ctx, "order.plan", o.ID, nil, map[string]any{"number": o.Number, "batches": made})
	})
}

func (s Service) batch(ctx context.Context, from *work, l dbgen.LoadOrderLinesRow, unit uuid.UUID) (string, error) {
	n, err := base(l)
	if err != nil {
		return "", err
	}
	w, err := s.blank(from.p, making)
	if err != nil {
		return "", err
	}
	w.o = dbgen.ListOrdersRow{ID: uuid.New(), Module: making, Stage: w.path[0], CreatedAt: time.Now(), MadeFor: &from.o.ID, MadeForLine: &l.Position}
	if err := w.pick(nil, false, false); err != nil {
		return "", err
	}
	title := workspace.Cut(l.Name, 80) + " buat " + from.o.Number
	if err := w.fill(ctx, input{Title: title, Details: &map[string]string{"batch": from.o.Number}, End: from.o.EndsAt, Lines: &[]contract.CartLine{{ProductId: l.ProductID, UnitId: unit, Quantity: money.Qty(n).String()}}}, true); err != nil {
		return "", err
	}
	if err := w.insert(ctx, dayPrefix(from.p)); err != nil {
		return "", err
	}
	if err := w.keep(ctx, nil); err != nil {
		return "", err
	}
	return w.o.Number, w.save(ctx)
}
