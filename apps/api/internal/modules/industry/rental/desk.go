package rental

import (
	"context"
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/rental/store"
	"bantuumkm/api/internal/money"
)

const (
	out      = "Dipakai"
	returned = "Dikembalikan"
	checking = "Periksa"
)

var (
	stillOut = industry.Refuse("STILL_OUT", "Masih ada yang belum balik. Terima dulu sisanya.")
	unpaid   = industry.Refuse("NOT_PAID", "Sewanya belum lunas. Terima bayarannya dulu.")
)

type desk struct{ industry.Plain }

func ready(m industry.Move) bool { return !m.Care }

// owned adalah unit yang dipunya. Barang yang stoknya tidak dihitung dianggap cuma satu.
func owned(l industry.Line) money.Qty {
	if l.Owned == nil {
		return 1000
	}
	return *l.Owned
}

// need adalah unit yang masih dipegang kerjaan ini per barang, dalam satuan dasar.
func need(j *industry.Job) (map[uuid.UUID]money.Qty, []uuid.UUID, error) {
	sum, ids := map[uuid.UUID]money.Qty{}, []uuid.UUID{}
	left := j.Left(j.Returns, ready)
	for i, l := range j.Lines {
		n, err := l.Base(left[i])
		if err != nil {
			return nil, nil, err
		}
		if _, ok := sum[l.Product]; !ok {
			ids = append(ids, l.Product)
		}
		sum[l.Product] += n
	}
	return sum, ids, nil
}

// free memastikan unitnya cukup selama jam sewanya. Yang belum balik atau masih dirawat ikut dihitung keluar.
func free(ctx context.Context, r industry.Room, j *industry.Job, since time.Time) (short *industry.Line, left money.Qty, err error) {
	sum, ids, err := need(j)
	if err != nil {
		return nil, 0, err
	}
	rows, err := store.New(r.DB).ListOverlaps(ctx, store.ListOverlapsParams{TenantID: r.Tenant, OutletID: r.Outlet, OrderID: j.ID, Products: ids, Until: *j.End, Since: since})
	if err != nil {
		return nil, 0, err
	}
	busy := map[uuid.UUID]money.Qty{}
	for _, x := range rows {
		busy[x.ProductID] = x.Busy
	}
	for i, l := range j.Lines {
		if busy[l.Product]+sum[l.Product] > owned(l) {
			return &j.Lines[i], max(owned(l)-busy[l.Product], 0), nil
		}
	}
	return nil, 0, nil
}

func (desk) Save(ctx context.Context, r industry.Room, old, now *industry.Job) (e industry.Effect, err error) {
	same := old != nil && industry.Same(old.Start, now.Start) && industry.Same(old.End, now.End)
	lines := old != nil && slices.EqualFunc(old.Lines, now.Lines, func(a, b industry.Line) bool {
		return a.Product == b.Product && a.Quantity == b.Quantity && a.Factor == b.Factor
	})
	if same && lines {
		return e, nil
	}
	if short, left, err := free(ctx, r, now, *now.Start); err != nil {
		return e, err
	} else if short != nil {
		return e, industry.RefuseField("lines", short.Name+" lagi disewa di tanggal itu. Sisa "+left.Text()+".")
	}
	q := store.New(r.DB)
	if lines {
		return e, q.MoveBookings(ctx, store.MoveBookingsParams{TenantID: r.Tenant, OrderID: now.ID, StartsAt: *now.Start, EndsAt: *now.End})
	}
	if err := q.ClearBookings(ctx, store.ClearBookingsParams{TenantID: r.Tenant, OrderID: now.ID}); err != nil {
		return e, err
	}
	for i, l := range now.Lines {
		n, err := l.Base(l.Quantity)
		if err != nil {
			return e, err
		}
		if err := q.SetBooking(ctx, store.SetBookingParams{TenantID: r.Tenant, OutletID: r.Outlet, OrderID: now.ID, Position: int16(i), ProductID: l.Product, Quantity: n, StartsAt: *now.Start, EndsAt: *now.End}); err != nil {
			return e, err
		}
	}
	return e, nil
}

func handover(ctx context.Context, r industry.Room, order uuid.UUID) (*store.ListHandoversRow, error) {
	rows, err := store.New(r.DB).ListHandovers(ctx, store.ListHandoversParams{TenantID: r.Tenant, Ids: []uuid.UUID{order}})
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	return &rows[0], nil
}

// give menyerahkan unitnya. Kalender cuma tahu janjinya, jadi yang telat balik dicek lagi di sini supaya satu unit tidak keluar dua kali.
func give(ctx context.Context, r industry.Room, j *industry.Job, deposit money.Rupiah, method string) error {
	q := store.New(r.DB)
	sum, ids, err := need(j)
	if err != nil {
		return err
	}
	rows, err := q.ListOut(ctx, store.ListOutParams{TenantID: r.Tenant, OutletID: r.Outlet, OrderID: j.ID, Products: ids})
	if err != nil {
		return err
	}
	busy := map[uuid.UUID]money.Qty{}
	for _, x := range rows {
		busy[x.ProductID] = x.Busy
	}
	for _, l := range j.Lines {
		if busy[l.Product]+sum[l.Product] <= owned(l) {
			continue
		}
		if busy[l.Product] > 0 {
			return industry.Refuse("STILL_OUT", l.Name+" masih di luar atau lagi dirawat. Terima dulu yang itu.")
		}
		return industry.Refuse("OUT_OF_STOCK", l.Name+" tinggal "+owned(l).Text()+". Ganti barangnya dulu, ya.")
	}
	if j.Start.After(j.Now) {
		short, _, err := free(ctx, r, j, j.Now)
		if err != nil {
			return err
		}
		if short != nil {
			return industry.Refuse("OUT_OF_STOCK", "Sebelum jam janjinya, barang ini udah dipesan orang lain. Serahinnya nanti sesuai jadwal, ya.")
		}
	}
	x := store.AddHandoverParams{TenantID: r.Tenant, OrderID: j.ID, Deposit: deposit, ActorID: r.Me}
	if deposit > 0 {
		x.Method = &method
	}
	if err := q.AddHandover(ctx, x); err != nil {
		return err
	}
	return q.SendOut(ctx, store.SendOutParams{TenantID: r.Tenant, OrderID: j.ID})
}

func (desk) Enter(ctx context.Context, r industry.Room, j *industry.Job, to string) error {
	left := j.Left(j.Returns, nil)
	switch to {
	case out:
		if h, err := handover(ctx, r, j.ID); err != nil || h != nil {
			return err
		}
		return give(ctx, r, j, 0, "")
	case returned:
		if len(j.Returns) > 0 && !industry.None(left) {
			return stillOut
		}
	case checking, j.Last:
		h, err := handover(ctx, r, j.ID)
		if err != nil {
			return err
		}
		switch {
		case len(j.Returns) > 0 && !industry.None(left):
			return stillOut
		case j.Total > j.Paid:
			return unpaid
		case h != nil && h.Deposit > 0 && h.Returned == nil:
			return industry.Refuse("STILL_OUT", "Jaminannya masih dipegang. Terima barangnya dulu, baru jaminannya dibalikin.")
		}
		if len(j.Returns) == 0 {
			if err := bring(ctx, r, j, left, false, false); err != nil {
				return err
			}
		}
		if to != j.Last {
			return nil
		}
		return cared(ctx, r, j)
	}
	return nil
}

// bring mencatat yang balik, lalu melepas unit yang sudah boleh disewa lagi.
func bring(ctx context.Context, r industry.Room, j *industry.Job, n []money.Qty, care, lost bool) error {
	q, seq := store.New(r.DB), int16(len(j.Returns)+1)
	for i, x := range n {
		if err := q.AddReturn(ctx, store.AddReturnParams{TenantID: r.Tenant, OrderID: j.ID, Seq: seq, Position: int16(i), Quantity: x, Care: care, Lost: lost, ActorID: r.Me}); err != nil {
			return err
		}
	}
	j.Returns = append(j.Returns, industry.Move{At: j.Now, Actor: r.Me, Quantity: n, Care: care, Lost: lost})
	return release(ctx, r, j)
}

func release(ctx context.Context, r industry.Room, j *industry.Job) error {
	left := j.Left(j.Returns, ready)
	for i, l := range j.Lines {
		n, err := l.Base(l.Quantity - left[i])
		if err != nil {
			return err
		}
		if err := store.New(r.DB).SetFreed(ctx, store.SetFreedParams{TenantID: r.Tenant, OrderID: j.ID, Position: int16(i), Freed: n}); err != nil {
			return err
		}
	}
	return nil
}

func cared(ctx context.Context, r industry.Room, j *industry.Job) error {
	if err := store.New(r.DB).CareDone(ctx, store.CareDoneParams{TenantID: r.Tenant, OrderID: j.ID}); err != nil {
		return err
	}
	for i := range j.Returns {
		j.Returns[i].Care = false
	}
	return release(ctx, r, j)
}

func inCare(j *industry.Job) bool {
	return slices.ContainsFunc(j.Returns, func(m industry.Move) bool { return m.Care })
}

func (desk) Back(ctx context.Context, r industry.Room, j *industry.Job, _ string) error {
	h, err := handover(ctx, r, j.ID)
	if err == nil && h != nil {
		err = industry.GivenBack
	}
	return err
}

func (desk) Cancel(ctx context.Context, r industry.Room, j *industry.Job) error {
	h, err := handover(ctx, r, j.ID)
	if err != nil {
		return err
	}
	if h != nil {
		return industry.Refuse("STILL_OUT", "Barangnya udah pernah keluar. Terima barangnya dulu lalu tutup sewanya.")
	}
	return store.New(r.DB).ClearBookings(ctx, store.ClearBookingsParams{TenantID: r.Tenant, OrderID: j.ID})
}

func (desk) Act(ctx context.Context, r industry.Room, j *industry.Job, act any) (e industry.Effect, err error) {
	if j.Module != "sewa" {
		return e, industry.NotHere()
	}
	switch x := act.(type) {
	case industry.HandOver:
		if h, err := handover(ctx, r, j.ID); err != nil {
			return e, err
		} else if h != nil {
			return e, industry.Refuse("ALREADY_DONE", "Barangnya udah diserahin.")
		}
		if err := give(ctx, r, j, x.Deposit, x.Method); err != nil {
			return e, err
		}
		return industry.Effect{To: out, Deposit: x.Deposit, Method: x.Method}, nil
	case industry.TakeBack:
		return takeBack(ctx, r, j, x)
	case industry.CareDone:
		if !inCare(j) && j.Stage != checking {
			return e, industry.Refuse("ALREADY_DONE", "Nggak ada yang lagi dirawat.")
		}
		if err := cared(ctx, r, j); err != nil {
			return e, err
		}
		if j.Stage == checking {
			e.To = j.Last
		}
		return e, nil
	}
	return e, industry.NotHere()
}

func takeBack(ctx context.Context, r industry.Room, j *industry.Job, x industry.TakeBack) (e industry.Effect, err error) {
	if !slices.Contains([]string{out, returned, checking}, j.Stage) {
		return e, industry.Refuse("ALREADY_DONE", "Barangnya belum keluar atau udah beres.")
	}
	left := j.Left(j.Returns, nil)
	back := x.Quantity
	if back == nil {
		back = left
	} else if over, some := industry.Moved(back, left); over >= 0 || len(back) != len(left) || (!some && !x.Lost) {
		return e, industry.RefuseField("quantities", "Isi yang balik, nggak boleh lebih dari yang masih di luar.")
	}
	missing := make([]money.Qty, len(left))
	for i := range left {
		missing[i] = left[i] - back[i]
	}
	short := !industry.None(missing)
	// Baru sebagian: sisanya tetap di luar, dan jaminannya ditahan sampai semuanya beres.
	if short && !x.Lost {
		if j.Stage == checking {
			return e, industry.Refuse("ALREADY_DONE", "Barangnya belum keluar atau udah beres.")
		}
		if x.Penalty > 0 {
			return e, industry.RefuseField("penalty", "Potongnya nanti, waktu semuanya udah balik.")
		}
		return e, bring(ctx, r, j, back, x.Care, false)
	}
	h, err := handover(ctx, r, j.ID)
	if err != nil {
		return e, err
	}
	var held money.Rupiah
	if h != nil && h.Returned == nil {
		held = h.Deposit
	}
	if x.Penalty > held {
		return e, industry.RefuseField("penalty", "Nggak boleh lebih dari jaminannya.")
	}
	if x.Reason == "" && short {
		return e, industry.RefuseField("reason", "Tulis kenapa ada yang nggak balik.")
	}
	if x.Reason == "" && x.Penalty > 0 {
		return e, industry.RefuseField("reason", "Tulis kenapa jaminannya dipotong.")
	}
	// Sudah pernah diterima, tinggal menunggu beres dirawat.
	if j.Stage == checking {
		if !x.Care {
			if err := cared(ctx, r, j); err != nil {
				return e, err
			}
			e.To = j.Last
		}
		return e, nil
	}
	if j.Total > j.Paid {
		return e, unpaid
	}
	if h != nil && h.SettledAt == nil {
		give := held - x.Penalty
		if err := industry.Changed(store.New(r.DB).SettleHandover(ctx, store.SettleHandoverParams{TenantID: r.Tenant, OrderID: j.ID, Returned: &give, Reason: industry.Maybe(x.Reason), SettledBy: &r.Me})); err != nil {
			return e, err
		}
	}
	e = industry.Effect{Deposit: -held, Penalty: x.Penalty, Method: x.Method, Reason: x.Reason, To: checking}
	if !industry.None(back) {
		if err := bring(ctx, r, j, back, x.Care, false); err != nil {
			return e, err
		}
	}
	if short {
		if err := bring(ctx, r, j, missing, false, true); err != nil {
			return e, err
		}
		e.Lost = missing
	}
	if !inCare(j) {
		e.To = j.Last
	}
	return e, nil
}

func (desk) Facts(ctx context.Context, r industry.Room, ids []uuid.UUID) (map[uuid.UUID]*industry.Facts, error) {
	q, all, moves := store.New(r.DB), industry.Blank(ids), map[uuid.UUID]*industry.Moves{}
	rows, err := q.ListReturns(ctx, store.ListReturnsParams{TenantID: r.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, x := range rows {
		if moves[x.OrderID] == nil {
			moves[x.OrderID] = &industry.Moves{}
		}
		moves[x.OrderID].Add(x.Seq, x.CreatedAt, x.ActorID, x.Quantity, x.Care, x.Lost)
	}
	for id, m := range moves {
		all[id].Returns = m.All
	}
	held, err := q.ListHandovers(ctx, store.ListHandoversParams{TenantID: r.Tenant, Ids: ids})
	for _, x := range held {
		if x.Deposit > 0 {
			all[x.OrderID].Deposit = &industry.Deposit{Amount: x.Deposit, Method: *x.Method, Returned: x.Returned}
		}
	}
	return all, err
}
