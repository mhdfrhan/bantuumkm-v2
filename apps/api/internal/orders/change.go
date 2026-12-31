package orders

import (
	"context"
	"fmt"
	"slices"
	"strconv"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

// change membuka satu kerjaan, menjalankan satu perubahan sekali saja, lalu mengembalikan kerjaannya utuh.
// Versi yang dikirim layar harus sama, jadi dua orang yang mengubah bersamaan tidak saling menimpa.
func (s Service) change(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, name string, version int32, in any, need workspace.Need, fn func(context.Context, *work) error) (out contract.Order, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, need, func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "order."+name, key, []any{id, in}, func() (uuid.UUID, error) {
			w, err := s.load(ctx, p, id)
			if err != nil {
				return id, err
			}
			if w.o.Version != version {
				return id, problem.Conflict
			}
			if err := fn(ctx, w); err != nil {
				return id, err
			}
			return id, w.save(ctx)
		})
		if err != nil {
			return err
		}
		out, err = s.one(ctx, p, id, name != "pay")
		return err
	})
	return out, err
}

/* Tahap */

func (w *work) pending() bool { return w.o.Approval != nil && *w.o.Approval == "pending" }

func (w *work) sold() string {
	if w.flow.Sold != "" {
		return w.flow.Sold
	}
	return w.last()
}

// step maju atau mundur satu tahap. Uang, stok, dan aturan khasnya diperiksa di sini, jadi tidak ada jalan memutar.
func (w *work) step(ctx context.Context, to string) error {
	o := &w.o
	if o.SubscriptionID != nil {
		return problem.Rule("ALREADY_DONE", "Ini tagihan bulanan, jadi nggak punya tahap. Tinggal terima bayarannya.")
	}
	from, next := w.at(o.Stage), w.at(to)
	if before, after := w.near(); next < 0 || from < 0 || (to != before && to != after) {
		return problem.Field("to", "Tahapnya harus urut, satu-satu.")
	}
	if o.CancelledAt != nil {
		return cancelled
	}
	// Petugasnya ditaruh dulu, supaya jamnya ikut dicek bentrok atau tidak.
	if w.p.Level(o.Module) == access.Own && next > from {
		me := w.p.Me()
		o.AssigneeID = &me
	}
	if next > from {
		if err := w.forward(ctx, to); err != nil {
			return err
		}
	} else if err := w.back(ctx, to); err != nil {
		return err
	}
	w.note(to)
	return nil
}

func (w *work) note(to string) {
	from := w.o.Stage
	m := dbgen.InsertOrderStagesParams{TenantID: w.p.Tenant, OrderID: w.o.ID, FromStage: &from, Stage: to}
	if w.by != "" {
		m.ByWhom = &w.by
	} else {
		me := w.p.Me()
		m.ActorID = &me
	}
	w.moves = append(w.moves, m)
	w.o.Stage = to
}

func (w *work) forward(ctx context.Context, to string) error {
	o, now := &w.o, time.Now()
	if to == w.flow.Paid && o.Paid < o.Total {
		return problem.Rule(unpaid, "Belum lunas. Terima bayarannya dulu sebelum ke "+to+".")
	}
	if err := w.gate(to); err != nil {
		return err
	}
	if o.Module == OnlineBoard && w.at(o.Stage) == 0 {
		// Barangnya jangan sampai disiapkan padahal pembelinya lagi minta batal.
		if asked, err := w.p.IsCancelAsked(ctx, dbgen.IsCancelAskedParams{TenantID: w.p.Tenant, OrderID: &o.ID}); err != nil {
			return err
		} else if asked {
			return problem.Rule("CANCEL_ASKED", "Pembelinya minta batal. Jawab dulu di menu Toko online, baru lanjut.")
		}
	}
	if w.pending() && (to == w.flow.Paid || to == w.sold() || to == w.last()) {
		return waiting
	}
	if w.flow.Credit != "" && o.Stage == w.flow.Credit {
		if err := w.credit(ctx); err != nil {
			return err
		}
	}
	if o.Module == "jadwal" && to == confirm {
		// Yang ditahan dicek ulang di sini. Kalau waktunya sudah lewat dan jamnya diambil orang, yang ini kalah.
		setup, err := w.setup(ctx)
		if err != nil {
			return err
		}
		if err := w.clash(ctx, setup); err != nil {
			return err
		}
		o.HoldUntil = nil
	}
	if err := w.room(ctx, func(ctx context.Context, d industry.Desk, r industry.Room, j *industry.Job) error {
		return d.Enter(ctx, r, j, to)
	}); err != nil {
		return err
	}
	if to == w.flow.Taken {
		if err := w.take(ctx); err != nil {
			return err
		}
	}
	if to == w.flow.Made && !o.StockIn {
		if err := w.produce(ctx); err != nil {
			return err
		}
	}
	if to == w.sold() && o.EarnedFrom == nil && o.SaleID == nil && o.Module != "produksi" {
		until := now
		if o.Module == "sewa" && o.EndsAt != nil && o.EndsAt.After(now) {
			until = *o.EndsAt
		}
		o.EarnedFrom, o.EarnedUntil = &now, &until
	}
	if to == w.last() {
		o.ClosedAt, o.HoldUntil = &now, nil
		// Yang disewa balik lebih cepat, jadi seluruh uang sewanya sudah jadi haknya.
		if o.EarnedUntil != nil && o.EarnedUntil.After(now) {
			o.EarnedUntil = &now
		}
	}
	return nil
}

func (w *work) back(ctx context.Context, to string) error {
	o := &w.o
	if (o.Stage == w.flow.Taken && o.StockOut && !w.flow.Loose) || (o.StockIn && o.Stage == w.flow.Made) {
		return problem.Rule("ALREADY_DONE", "Stoknya udah bergerak, jadi nggak bisa dibalikin. Batalin aja kalau salah.")
	}
	if o.Module == "jadwal" && o.Stage == w.last() {
		// Jamnya mungkin sudah diisi orang lain sejak yang ini ditutup.
		setup, err := w.setup(ctx)
		if err != nil {
			return err
		}
		if err := w.clash(ctx, setup); err != nil {
			return err
		}
	}
	if err := w.room(ctx, func(ctx context.Context, d industry.Desk, r industry.Room, j *industry.Job) error {
		return d.Back(ctx, r, j, to)
	}); err != nil {
		return err
	}
	w.reopen(to)
	return nil
}

func (w *work) reopen(to string) {
	o := &w.o
	if o.Stage == w.last() {
		o.ClosedAt = nil
	}
	if w.at(to) < w.at(w.sold()) {
		o.EarnedFrom, o.EarnedUntil = nil, nil
	}
}

// jump maju langkah demi langkah sampai tujuannya, jadi tidak ada pemeriksaan yang terlewati.
func (w *work) jump(ctx context.Context, to string) error {
	from, next := w.at(w.o.Stage), w.at(to)
	if next < 0 {
		return problem.Field("to", "Tahapnya harus urut, satu-satu.")
	}
	if next < from {
		return problem.Field("to", "Tahapnya udah lewat.")
	}
	if w.skips(to) {
		return problem.Field("to", "Tahap "+to+" nggak dipakai di cara ini.")
	}
	for _, s := range w.path[from+1 : next+1] {
		if w.skips(s) {
			continue
		}
		if w.way != nil && s == w.way.Agreed && s != to {
			return problem.Rule("NOT_APPROVED", "Pelanggannya harus setuju dulu, baru dikerjain.")
		}
		if err := w.step(ctx, s); err != nil {
			return err
		}
		if s == to {
			break
		}
		// Kamarnya bisa mencatat sesuatu di tiap tahap, misalnya barang yang balik. Tahap berikutnya harus tahu, supaya tidak tercatat dua kali.
		if err := w.know(ctx); err != nil {
			return err
		}
	}
	return nil
}

// act menjalankan satu perintah khas kategori, lalu mengerjakan akibatnya di uang dan stok.
func (w *work) act(ctx context.Context, command any) error {
	var e industry.Effect
	err := w.room(ctx, func(ctx context.Context, d industry.Desk, r industry.Room, j *industry.Job) (err error) {
		e, err = d.Act(ctx, r, j, command)
		return err
	})
	if err != nil {
		return err
	}
	return w.apply(ctx, e)
}

func (w *work) apply(ctx context.Context, e industry.Effect) error {
	o := &w.o
	for _, k := range e.Drop {
		delete(w.details, k)
	}
	if err := w.deposit(ctx, e); err != nil {
		return err
	}
	if e.Lost != nil {
		if err := w.lose(ctx, e.Lost, e.Reason); err != nil {
			return err
		}
	}
	if e.Received != nil {
		if err := w.received(ctx, e.Received); err != nil {
			return err
		}
	}
	if e.Made != nil {
		if err := w.shelve(ctx, e.Made); err != nil {
			return err
		}
	}
	if err := w.know(ctx); err != nil {
		return err
	}
	if e.Reset != "" && e.Reset != o.Stage {
		w.reopen(e.Reset)
		w.note(e.Reset)
	}
	if e.Unschedule {
		// Dikosongkan sebelum tahapnya maju, supaya ruangannya tidak terpegang lagi di jalan.
		o.StartsAt, o.EndsAt = nil, nil
	}
	if e.To != "" && w.at(e.To) > w.at(o.Stage) {
		if err := w.jump(ctx, e.To); err != nil {
			return err
		}
	}
	if e.Start != nil {
		o.StartsAt, o.EndsAt = e.Start, e.End
	}
	return nil
}

/* Perintah */

func (s Service) Add(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.AddOrderRequest) (out contract.Order, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "order.add", key, in, func() (uuid.UUID, error) { return s.add(ctx, p, in, false) })
		if err != nil {
			return err
		}
		out, err = s.one(ctx, p, id, true)
		return err
	})
	return out, err
}

func (s Service) add(ctx context.Context, p *workspace.Place, in contract.AddOrderRequest, stranger bool) (id uuid.UUID, err error) {
	if in.Module == "dapur" || p.Level(in.Module) < access.Edit {
		return id, problem.Forbidden
	}
	w, err := s.blank(p, in.Module)
	if err != nil {
		return id, err
	}
	w.o = dbgen.ListOrdersRow{ID: uuid.New(), Module: in.Module, Stage: w.path[0], CreatedAt: time.Now()}
	if w.o.Charges, err = starting(p, in.Module, in.Delivery); err != nil {
		return id, err
	}
	if stranger && in.Module == OnlineBoard {
		// Caranya dipilih server, dan boleh yang tidak ada di daftar cabangnya.
		w.use(wayOf(in.Flow))
	} else if err := w.pick(in.Flow, in.ClassId != nil, in.Details != nil && (*in.Details)[queue] != ""); err != nil {
		return id, err
	}
	if err := w.fill(ctx, input{Assignee: in.AssigneeId, Class: in.ClassId, Customer: in.CustomerId, Name: in.Customer, Title: in.Title, Details: in.Details, Discount: in.Discount, Start: in.StartsAt, End: in.EndsAt, Lines: in.Lines,
		Reason: in.Reason, Terms: in.Terms, Total: in.Total, Stranger: stranger, Agreed: stranger && in.Module == OnlineBoard}, true); err != nil {
		return id, err
	}
	f := workspace.Form{}
	if w.way != nil && w.way.Entrusted {
		var given []contract.MaterialInput
		if in.Materials != nil {
			given = *in.Materials
		}
		w.o.Materials = titipan(f, given)
	}
	paid, method := money.Rupiah(0), ""
	if in.Paid != nil && *in.Paid != "" {
		if paid = f.Money("paid", *in.Paid, needNumber); paid > w.o.Total {
			f.Wrong("paid", "Nggak boleh lebih dari totalnya.")
		}
	}
	if paid > 0 {
		if in.Method != nil {
			method = string(*in.Method)
		}
		f.Method("method", method)
		if !p.Can(access.CashOperate) {
			f.Wrong("paid", "Peranmu nggak pegang uang. Kosongin dulu, nanti kasir yang terima.")
		}
	}
	if err := f.Err(); err != nil {
		return id, err
	}
	if in.OriginId != nil {
		if err := w.claim(ctx, *in.OriginId); err != nil {
			return id, err
		}
	}
	if err := w.insert(ctx, dayPrefix(p)); err != nil {
		return id, err
	}
	if err := w.keep(ctx, nil); err != nil {
		return id, err
	}
	if paid > 0 {
		if err := w.receive(ctx, paid, method); err != nil {
			return id, err
		}
	}
	if w.o.CustomerID != nil {
		if err := p.TouchCustomer(ctx, dbgen.TouchCustomerParams{TenantID: p.Tenant, ID: *w.o.CustomerID}); err != nil {
			return id, err
		}
	}
	return w.o.ID, w.save(ctx)
}

func dayPrefix(p *workspace.Place) string {
	return fmt.Sprintf("%02d-", time.Now().In(p.Zone()).Day())
}

// claim menautkan garansi ke servis asalnya. Servisnya harus dari cabang ini dan sudah diserahkan.
func (w *work) claim(ctx context.Context, id uuid.UUID) error {
	wrong := problem.Field("origin_id", "Pilih servis yang udah diserahin.")
	if w.o.Module != "servis" {
		return wrong
	}
	from, err := w.row(ctx, w.p, id)
	if err != nil || from.Module != "servis" || from.ClosedAt == nil || from.CancelledAt != nil {
		return wrong
	}
	w.facts.Origin = &id
	return nil
}

// line memastikan dua orang tidak memegang nomor antrean yang sama. Nomor dari layar bisa kedaluwarsa kalau dua karyawan mencatat bersamaan, jadi yang belakangan dapat nomor berikutnya.
func (w *work) line(ctx context.Context) error {
	p, o := w.p, &w.o
	n, err := strconv.Atoi(w.details[queue])
	if o.Module != "jadwal" || err != nil {
		return nil
	}
	day := time.Now()
	if o.StartsAt != nil {
		day = *o.StartsAt
	}
	day = day.In(p.Zone())
	day = time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, day.Location())
	given, err := p.ListQueueNumbers(ctx, dbgen.ListQueueNumbersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, Since: day, Until: day.AddDate(0, 0, 1)})
	if err != nil || !slices.Contains(given, int32(n)) {
		return err
	}
	w.details[queue] = strconv.Itoa(int(slices.Max(given)) + 1)
	return nil
}

// insert menulis kerjaan barunya. Uang mukanya masuk sesudah ini lewat receive, jadi catatannya selalu ada.
func (w *work) insert(ctx context.Context, prefix string) (err error) {
	p, o := w.p, &w.o
	if o.Number == "" {
		if o.Number, err = workspace.Number(ctx, p, prefix); err != nil {
			return err
		}
	}
	if err := w.unseen(ctx); err != nil {
		return err
	}
	if err := w.line(ctx); err != nil {
		return err
	}
	if o.Module == "jadwal" && o.EndsAt != nil && !o.InClass && w.at(confirm) > w.at(o.Stage) && !w.skips("Tahan sementara") {
		until := time.Now().Add(holdFor)
		o.HoldUntil = &until
	}
	plain, sealed, err := w.seal(o.ID, w.details)
	if err != nil {
		return err
	}
	if o.Materials == nil {
		o.Materials = []contract.OrderMaterial{}
	}
	o.TenantID, o.BusinessID, o.OutletID, o.CreatedBy, o.Version = p.Tenant, p.Business.ID, p.Outlet.ID, p.Me(), 1
	spend, each := money.Rupiah(0), int32(0)
	if p.On(sales.Points) && o.SaleID == nil && o.Module != "produksi" {
		spend, each = p.Business.PointsSpend, p.Business.PointsEach
	}
	if err := p.InsertOrder(ctx, dbgen.InsertOrderParams{PointsSpend: spend, PointsEach: each, TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: o.ID, Module: o.Module, Number: o.Number, Title: o.Title, CustomerID: o.CustomerID, CustomerName: o.CustomerName, Stage: o.Stage,
		StartsAt: o.StartsAt, EndsAt: o.EndsAt, HoldUntil: o.HoldUntil, AssigneeID: o.AssigneeID, InClass: o.InClass, Details: plain, SealedDetails: sealed, Total: o.Total, Extra: o.Extra, Charges: o.Charges, Paid: o.Paid, DiscountKind: o.DiscountKind,
		DiscountValue: o.DiscountValue, PriceGroupID: o.PriceGroupID, Approval: o.Approval, ApprovalReason: o.ApprovalReason, ApprovalBy: o.ApprovalBy, SaleID: o.SaleID, CreatedBy: p.Me(), Flow: o.Flow, MadeFor: o.MadeFor, MadeForLine: o.MadeForLine, SubscriptionID: o.SubscriptionID, BilledMonth: o.BilledMonth, Materials: o.Materials}); err != nil {
		return err
	}
	if err := w.bill.Insert(ctx, p, o.ID, 0); err != nil {
		return err
	}
	w.repaid = false
	me := p.Me()
	w.moves = append(w.moves, dbgen.InsertOrderStagesParams{TenantID: p.Tenant, OrderID: o.ID, Stage: o.Stage, ActorID: &me})
	if o.MadeFor != nil {
		return nil // Bikinan buat pesanan yang sudah dikabari.
	}
	title := "Pesanan baru"
	if o.Customer != "" {
		title += " dari " + o.Customer
	}
	if o.SubscriptionID != nil {
		title = "Tagihan bulanan buat " + o.Customer
	}
	return notify.Tell(ctx, p, notify.Event{Kind: notify.NewOrder, Key: o.ID.String(), Title: title, Summary: "Nomor " + o.Number + ", dicatat " + p.Actor.Name, Module: o.Module, Details: w.told()})
}

func (w *work) told() []notify.Detail {
	o, until := &w.o, ""
	if o.EndsAt != nil {
		until = o.EndsAt.In(w.p.Zone()).Format("02/01/2006, jam 15.04")
	}
	return []notify.Detail{{Label: "Nomornya", Value: o.Number}, {Label: "Pelanggan", Value: o.Customer}, {Label: "Isinya", Value: o.Title}, {Label: "Selesai sebelum", Value: until}, {Label: "Dicatat oleh", Value: w.p.Actor.Name}}
}

// tellWorker mengabari petugas yang baru ditunjuk. Yang mengambil kerjaannya sendiri tidak perlu dikabari.
func (w *work) tellWorker(ctx context.Context) error {
	o := &w.o
	if o.AssigneeID == nil || (w.was != nil && *w.was == *o.AssigneeID) || o.ClosedAt != nil || o.CancelledAt != nil {
		return nil
	}
	return notify.Tell(ctx, w.p, notify.Event{Kind: notify.YourOrder, Key: fmt.Sprintf("%s:%s:%d", o.ID, *o.AssigneeID, o.Version), Member: o.AssigneeID, Title: "Ada tugas baru buatmu", Summary: "Nomor " + o.Number + ", dikasih " + w.p.Actor.Name, Module: o.Module, Details: w.told()})
}

// keep menyimpan bagian kategorinya: kursi kelas, ruangan, unit yang dipesan, tahap bayar, atau versi biayanya.
func (w *work) keep(ctx context.Context, old *industry.Job) error {
	var e industry.Effect
	err := w.room(ctx, func(ctx context.Context, d industry.Desk, r industry.Room, j *industry.Job) (err error) {
		e, err = d.Save(ctx, r, old, j)
		return err
	})
	if err != nil {
		return err
	}
	return w.apply(ctx, e)
}

func (s Service) Update(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.UpdateOrderRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "edit", in.Version, in, workspace.Write(access.OrdersCreate), func(ctx context.Context, w *work) error {
		o := &w.o
		if err := w.may(access.Edit); err != nil {
			return err
		}
		if o.ClosedAt != nil || o.Module == "dapur" {
			return problem.Rule("ALREADY_DONE", "Yang ini udah nggak bisa diubah.")
		}
		if err := w.know(ctx); err != nil {
			return err
		}
		before, err := w.job(ctx)
		if err != nil {
			return err
		}
		was, app := o.Total, w.details[appNumber]
		if in.Delivery != nil {
			n, err := w.p.Delivery(in.Delivery, o.Charges.Sum(money.Delivery))
			if err != nil {
				return err
			}
			o.Charges = o.Charges.Deliver(n)
		}
		if err := w.fill(ctx, input{Assignee: in.AssigneeId, Class: in.ClassId, Customer: in.CustomerId, Name: in.Customer, Title: in.Title, Details: in.Details, Discount: in.Discount, Start: in.StartsAt, End: in.EndsAt, Lines: in.Lines,
			Reason: in.Reason, Terms: in.Terms, Total: in.Total}, false); err != nil {
			return err
		}
		if o.Total < o.Paid {
			return problem.Field("total", "Udah dibayar lebih dari ini.")
		}
		if w.replaced && len(o.Planned) > 0 {
			if err := w.keepsPlan(before.Lines); err != nil {
				return err
			}
		}
		if w.details[appNumber] != app {
			if err := w.unseen(ctx); err != nil {
				return err
			}
		}
		if w.lapsed() && o.EndsAt != nil && w.at(o.Stage) < w.at(confirm) {
			until := time.Now().Add(holdFor)
			o.HoldUntil = &until
		}
		if err := w.keep(ctx, before); err != nil {
			return err
		}
		// Tagihan yang dinaikin sesudah batas kreditnya dicek harus lolos lagi.
		if o.Total > was && w.flow.Credit != "" && !w.skips(w.flow.Credit) && w.at(o.Stage) > w.at(w.flow.Credit) {
			if err := w.credit(ctx); err != nil {
				return err
			}
		}
		return w.p.Log(ctx, "order.edit", id, map[string]any{"total": was}, map[string]any{"number": o.Number, "total": o.Total})
	})
}

func (s Service) Move(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.MoveOrderRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "move", in.Version, in, workspace.Write(access.OrdersProcess), func(ctx context.Context, w *work) error {
		if err := w.may(access.Own); err != nil {
			return err
		}
		if err := w.know(ctx); err != nil {
			return err
		}
		if before, _ := w.near(); before != "" && in.To == before {
			return w.step(ctx, in.To)
		}
		if in.To == w.o.Stage {
			return problem.Field("to", "Tahapnya harus urut, satu-satu.")
		}
		return w.jump(ctx, in.To)
	})
}

func tidy(ticks []string) []string {
	out := []string{}
	for _, t := range ticks {
		if t = workspace.Cut(workspace.Tidy(t), 60); t != "" && !slices.Contains(out, t) && len(out) < 60 {
			out = append(out, t)
		}
	}
	return out
}

func (s Service) Note(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.NoteOrderRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "note", in.Version, in, workspace.Write(access.OrdersProcess), func(ctx context.Context, w *work) error {
		o := &w.o
		if err := w.may(access.Own); err != nil {
			return err
		}
		if o.CancelledAt != nil {
			return cancelled
		}
		if err := w.know(ctx); err != nil {
			return err
		}
		if in.Details != nil {
			// Hasil produksi dan bukti pemasok sudah jadi angka dan catatan tetap begitu selesai.
			if o.ClosedAt != nil && (o.Module == "produksi" || w.p.Outlet.GroupID == "digital") {
				return problem.Rule("ALREADY_DONE", "Yang udah selesai nggak bisa diubah.")
			}
			f := workspace.Form{}
			was := w.details[appNumber]
			for k, v := range w.readDetails(f, *in.Details) {
				w.details[k] = v
			}
			if err := f.Err(); err != nil {
				return err
			}
			if w.details[appNumber] != was {
				if err := w.unseen(ctx); err != nil {
					return err
				}
			}
			if table := w.details["meja"]; o.Module == "dapur" && table != "" && (*in.Details)["meja"] != "" {
				name := workspace.Cut(table, 80)
				o.CustomerName, o.CustomerID = &name, nil
				if err := w.place(ctx); err != nil {
					return err
				}
			}
		}
		if in.Ticks != nil {
			o.Ticks = tidy(*in.Ticks)
		}
		if w.p.Level(o.Module) == access.Own {
			me := w.p.Me()
			o.AssigneeID = &me
		}
		if in.Revisions != nil {
			return w.act(ctx, industry.Revise{Used: min(max(*in.Revisions, 0), 99)})
		}
		return nil
	})
}

func (s Service) Discount(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.DiscountOrderRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "discount", in.Version, in, workspace.Write(access.OrdersCreate, access.SalesCreate), func(ctx context.Context, w *work) error {
		o := &w.o
		if w.p.Level(o.Module) < access.Edit && !(o.Module == "dapur" && w.p.Can(access.SalesCreate)) {
			return problem.Forbidden
		}
		if o.CancelledAt != nil || o.Paid >= o.Total {
			return problem.Rule("ALREADY_DONE", "Yang udah lunas nggak bisa didiskon. Kembaliin uangnya lewat Riwayat.")
		}
		if len(w.lines()) == 0 || o.Module == "produksi" {
			return problem.Field("discount", "Diskon butuh rincian barangnya dulu.")
		}
		was, before := o.Total, cutOf(w.bill)
		if err := w.bill.SetDiscount(in.Discount); err != nil {
			return err
		}
		if err := w.recount(); err != nil {
			return err
		}
		if o.Total < o.Paid {
			return problem.Field("discount", "Udah dibayar lebih dari ini.")
		}
		if err := w.know(ctx); err != nil {
			return err
		}
		if len(w.facts.Terms) > 0 && industry.Rupiahs(w.facts.Terms) != o.Total {
			return problem.Field("discount", "Ubah dulu tahap bayarnya, soalnya jumlahnya harus sama dengan biayanya.")
		}
		if err := w.permit(in.Reason, before); err != nil {
			return err
		}
		// Yang jadi lebih mahal dari kesepakatannya harus disetujui pelanggannya lagi.
		if o.Total > was || (o.Module == "proyek" && o.Total != was) {
			old, err := w.job(ctx)
			if err != nil {
				return err
			}
			old.Total = was
			if err := w.keep(ctx, old); err != nil {
				return err
			}
		}
		return w.p.Log(ctx, "order.discount", id, map[string]any{"total": was}, map[string]any{"number": o.Number, "total": o.Total})
	})
}

func (s Service) Pay(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.PayOrderRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "pay", in.Version, in, workspace.Write(access.CashOperate), func(ctx context.Context, w *work) error {
		o := &w.o
		if o.CancelledAt != nil {
			return cancelled
		}
		f := workspace.Form{}
		n, method := f.Price("amount", in.Amount, "Isi jumlahnya pakai angka."), f.Method("method", string(in.Method))
		// Bayar tunai sekaligus boleh dibulatkan. Yang diketik kasirnya harus pas dengan angka bulatnya.
		if d := w.p.Business.Charges().Rounded(o.Total); d != 0 && method == "cash" && o.Module == kitchen && o.Paid == 0 && o.Charges.Sum(money.Rounding) == 0 && n == o.Total+d {
			o.Charges, o.Total = o.Charges.Round(d), n
		}
		if n > o.Total-o.Paid {
			f.Wrong("amount", "Lebih dari sisa tagihannya.")
		}
		if err := f.Err(); err != nil {
			return err
		}
		return w.receive(ctx, n, method)
	})
}

func (s Service) Cancel(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.CancelOrderRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "cancel", in.Version, in, workspace.Write(access.OrdersCreate), func(ctx context.Context, w *work) error {
		if err := w.may(access.Edit); err != nil {
			return err
		}
		return w.cancel(ctx, in)
	})
}

func (w *work) cancel(ctx context.Context, in contract.CancelOrderRequest) error {
	o, f := &w.o, workspace.Form{}
	reason := f.Text("reason", in.Reason, 200, "Tulis alasannya biar gampang dicek nanti.")
	if err := f.Err(); err != nil {
		return err
	}
	if o.CancelledAt != nil {
		return problem.Rule("ALREADY_DONE", "Udah dibatalin sebelumnya.")
	}
	// Tagihan bulanan lahir di tahap terakhir. Yang keliru tetap bisa dibatalkan, dan bulannya tidak ditagih lagi.
	if (o.Stage == w.last() && o.SubscriptionID == nil) || o.StockIn {
		return problem.Rule("ALREADY_DONE", "Yang udah selesai nggak bisa dibatalin.")
	}
	if o.SaleID != nil {
		return problem.Rule("ALREADY_DONE", "Udah dibayar di kasir. Kembaliin uangnya lewat Riwayat.")
	}
	fee, method := money.Rupiah(0), ""
	if in.Fee != nil && *in.Fee != "" {
		if fee = f.Money("fee", *in.Fee, needNumber); fee > 0 && !w.flow.Fee {
			f.Wrong("fee", "Kerjaan ini nggak bisa ditagih kalau dibatalin.")
		}
	}
	if in.RefundMethod != nil {
		method = f.Method("refund_method", string(*in.RefundMethod))
	} else if fee > o.Paid {
		f.Wrong("fee", "Pilih dulu dibayar pakai apa.")
	}
	if err := f.Err(); err != nil {
		return err
	}
	if err := w.know(ctx); err != nil {
		return err
	}
	if o.SubscriptionID == nil {
		if err := w.room(ctx, func(ctx context.Context, d industry.Desk, r industry.Room, j *industry.Job) error {
			return d.Cancel(ctx, r, j)
		}); err != nil {
			return err
		}
	}
	// Diskon yang masih ditahan tidak ada artinya lagi. Yang ditagih cuma biayanya.
	if w.pending() {
		o.Approval, o.ApprovalReason, o.ApprovalBy, o.DecidedBy = nil, nil, nil, nil
	}
	switch {
	case fee > o.Paid:
		o.Total = max(o.Total, fee)
		if err := w.receive(ctx, fee-o.Paid, method); err != nil {
			return err
		}
	case method != "" && o.Paid > fee:
		if err := w.refund(ctx, o.Paid-fee, method, reason); err != nil {
			return err
		}
	}
	if err := w.untake(ctx, in.Used); err != nil {
		return err
	}
	now, me := time.Now(), w.p.Me()
	o.CancelledAt, o.CancelledBy, o.CancelReason, o.ClosedAt, o.HoldUntil, o.EarnedFrom, o.EarnedUntil = &now, &me, &reason, &now, nil, nil, nil
	if o.Paid > 0 && o.Module != "produksi" {
		o.EarnedFrom, o.EarnedUntil = &now, &now
	}
	return w.p.Log(ctx, "order.cancel", o.ID, map[string]any{"number": o.Number, "title": workspace.Cut(o.Title, 60), "stage": o.Stage}, map[string]any{"reason": reason, "kept": o.Paid, "used": in.Used})
}
