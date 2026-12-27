// Package cash menjaga laci: buka dan tutup kasir, uang yang keluar masuk, pengeluaran, dan biaya rutin.
//
// Uang di laci selalu dihitung dari cash_movements, tidak pernah dikirim dari layar.
package cash

import (
	"context"
	"errors"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

type Service struct{ DB *db.DB }

const (
	pageSize   = 200
	needAmount = "Isi jumlahnya pakai angka."
)

var closed = problem.Rule("SHIFT_CLOSED", "Kasirnya belum dibuka. Buka dulu di menu Kas, ya.")

// Drawer adalah laci yang sedang terbuka. Isinya ikut berubah setiap Move.
type Drawer struct {
	Shift dbgen.FindOpenShiftRow
	Cash  money.Rupiah
}

// Find mengembalikan nil kalau kasirnya belum dibuka.
func Find(ctx context.Context, p *workspace.Place) (*Drawer, error) {
	s, err := p.FindOpenShift(ctx, dbgen.FindOpenShiftParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	sum, err := p.SumShift(ctx, dbgen.SumShiftParams{TenantID: p.Tenant, ShiftID: s.ID})
	return &Drawer{s, s.OpeningCash + sum.Total}, err
}

// Need menolak kalau kasirnya belum dibuka.
func Need(ctx context.Context, p *workspace.Place) (*Drawer, error) {
	d, err := Find(ctx, p)
	if err == nil && d == nil {
		err = closed
	}
	return d, err
}

// Move mencatat uang tunai yang masuk (plus) atau keluar (minus). Yang keluar tidak bisa lebih dari isi laci.
func (d *Drawer) Move(ctx context.Context, p *workspace.Place, kind string, amount money.Rupiah, source uuid.UUID, reason string) error {
	if amount == 0 {
		return nil
	}
	if amount < 0 && -amount > d.Cash {
		return problem.Rule("CASH_SHORT", "Uang di laci tinggal "+max(d.Cash, 0).Text()+". Pilih cara lain, atau tambah dulu uang lacinya.")
	}
	if err := p.InsertCashMovement(ctx, dbgen.InsertCashMovementParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ShiftID: d.Shift.ID, ID: uuid.New(), Kind: kind, Amount: amount, SourceID: source, Reason: reason, ActorID: p.Me()}); err != nil {
		return err
	}
	d.Cash += amount
	return nil
}

// MoveIfCash dipakai pembayaran yang caranya dipilih orang. QRIS dan transfer tidak menyentuh laci.
func MoveIfCash(ctx context.Context, p *workspace.Place, method, kind string, amount money.Rupiah, source uuid.UUID) error {
	if method != "cash" || amount == 0 {
		return nil
	}
	d, err := Need(ctx, p)
	if err != nil {
		return err
	}
	return d.Move(ctx, p, kind, amount, source, "")
}

func shifts(ctx context.Context, p *workspace.Place, q dbgen.ListShiftsParams) (out []contract.Shift, last dbgen.ListShiftsRow, err error) {
	q.TenantID, q.OutletID = p.Tenant, p.Outlet.ID
	rows, err := p.ListShifts(ctx, q)
	if err != nil || len(rows) == 0 {
		return nil, last, err
	}
	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	sums, err := p.SumShifts(ctx, dbgen.SumShiftsParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, last, err
	}
	total := map[uuid.UUID]dbgen.SumShiftsRow{}
	for _, s := range sums {
		total[s.ShiftID] = s
	}
	moves, err := p.ListDrawerMoves(ctx, dbgen.ListDrawerMovesParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, last, err
	}
	by := map[uuid.UUID][]contract.CashMove{}
	for _, m := range moves {
		kind, n := contract.CashMoveKind("top_up"), m.Amount
		if n < 0 {
			kind, n = "withdraw", -n
		}
		by[m.ShiftID] = append(by[m.ShiftID], contract.CashMove{Id: m.ID, At: m.CreatedAt, Kind: kind, Amount: n, Reason: m.Reason, Actor: m.Actor})
	}
	for _, r := range rows {
		t := total[r.ID]
		s := contract.Shift{Id: r.ID, OpenedAt: r.OpenedAt, Actor: r.Opener, OpeningCash: r.OpeningCash, CashIn: t.CashIn, CashOut: t.CashOut, Expected: r.OpeningCash + t.Total, Moves: by[r.ID]}
		if s.Moves == nil {
			s.Moves = []contract.CashMove{}
		}
		if r.ClosedAt != nil {
			s.Expected = *r.ExpectedCash
			s.Closed = &contract.ShiftClosing{At: *r.ClosedAt, Counted: *r.CountedCash, Reason: r.Reason}
		}
		out = append(out, s)
	}
	return out, rows[len(rows)-1], nil
}

func oneShift(ctx context.Context, p *workspace.Place, id *uuid.UUID) (*contract.Shift, error) {
	first, _ := workspace.ParsePage(nil)
	rows, _, err := shifts(ctx, p, dbgen.ListShiftsParams{ID: id, Before: first.Before, BeforeID: first.ID, Size: 1})
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	return &rows[0], nil
}

// Shift adalah kasir terakhir di cabang ini, yang masih buka atau yang baru ditutup.
func (s Service) Shift(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.ShiftState, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.CashRead), func(ctx context.Context, p *workspace.Place) error {
		out.Shift, err = oneShift(ctx, p, nil)
		return err
	})
	return out, err
}

func (s Service) Shifts(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string) (out contract.ShiftPage, err error) {
	out.Items = []contract.Shift{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.CashRead), func(ctx context.Context, p *workspace.Place) error {
		q := dbgen.ListShiftsParams{Before: page.Before, BeforeID: page.ID, Size: pageSize}
		if p.OwnOnly("kas") {
			me := p.Me()
			q.OnlyBy = &me
		}
		rows, last, err := shifts(ctx, p, q)
		if err != nil {
			return err
		}
		for _, r := range rows {
			if r.Closed != nil {
				out.Items = append(out.Items, r)
			}
		}
		out.Next = workspace.Next(len(rows) == pageSize, last.OpenedAt, last.ID)
		return nil
	})
	return out, err
}

// operate menjalankan satu perintah laci sekali saja, lalu mengembalikan keadaan kasirnya.
func (s Service) operate(ctx context.Context, c workspace.Caller, at workspace.At, operation string, key uuid.UUID, in any, fn func(context.Context, *workspace.Place) (uuid.UUID, error)) (out contract.Shift, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.CashOperate), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, operation, key, in, func() (uuid.UUID, error) { return fn(ctx, p) })
		if err != nil {
			return err
		}
		x, err := oneShift(ctx, p, &id)
		if err == nil {
			out = *x
		}
		return err
	})
	return out, err
}

func (s Service) Open(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.OpenShiftRequest) (contract.Shift, error) {
	return s.operate(ctx, c, at, "shift.open", key, in, func(ctx context.Context, p *workspace.Place) (id uuid.UUID, err error) {
		d, err := Find(ctx, p)
		if err != nil {
			return id, err
		}
		if d != nil {
			return id, problem.Rule("SHIFT_OPEN", "Kasirnya udah kebuka.")
		}
		f := workspace.Form{}
		n := f.Money("opening_cash", in.OpeningCash, "Isi uangnya pakai angka. Kosong? Tulis 0.")
		if err := f.Err(); err != nil {
			return id, err
		}
		id = uuid.New()
		if err := p.InsertShift(ctx, dbgen.InsertShiftParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, OpenedBy: p.Me(), OpeningCash: n}); err != nil {
			return id, err
		}
		return id, p.Log(ctx, "shift.open", id, nil, map[string]any{"opening_cash": n})
	})
}

func (s Service) Close(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.CloseShiftRequest) (contract.Shift, error) {
	return s.operate(ctx, c, at, "shift.close", key, in, func(ctx context.Context, p *workspace.Place) (id uuid.UUID, err error) {
		d, err := Find(ctx, p)
		if err != nil {
			return id, err
		}
		if d == nil {
			return id, problem.Rule("SHIFT_CLOSED", "Kasirnya udah ditutup.")
		}
		f := workspace.Form{}
		n, reason := f.Money("counted", in.Counted, "Isi uangnya pakai angka."), f.Maybe("reason", in.Reason, 200)
		if len(f) == 0 && n != d.Cash && reason == nil {
			f.Wrong("reason", "Uangnya beda. Tulis alasannya dulu.")
		}
		if err := f.Err(); err != nil {
			return id, err
		}
		me := p.Me()
		if err := workspace.Changed(p.CloseShift(ctx, dbgen.CloseShiftParams{TenantID: p.Tenant, ID: d.Shift.ID, ClosedBy: &me, ExpectedCash: &d.Cash, CountedCash: &n, Reason: reason})); err != nil {
			return id, err
		}
		if err := p.Log(ctx, "shift.close", d.Shift.ID, map[string]any{"expected": d.Cash}, map[string]any{"counted": n, "reason": reason}); err != nil || n == d.Cash {
			return d.Shift.ID, err
		}
		gap, word := d.Cash-n, "kurang"
		if gap < 0 {
			gap, word = -gap, "lebih"
		}
		return d.Shift.ID, notify.Tell(ctx, p, notify.Event{Kind: notify.CashGap, Key: d.Shift.ID.String(), Title: "Uang laci " + word + " " + gap.Text(), Summary: "Waktu " + p.Actor.Name + " tutup kasir", Module: "kas", Details: []notify.Detail{
			{Label: "Kasir", Value: p.Actor.Name}, {Label: "Harusnya", Value: d.Cash.Text()}, {Label: "Dihitung", Value: n.Text()}, {Label: "Selisih", Value: strings.ToUpper(word[:1]) + word[1:] + " " + gap.Text()}, {Label: "Alasannya", Value: workspace.Str(reason)}}})
	})
}

func (s Service) MoveCash(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.MoveCashRequest) (contract.Shift, error) {
	return s.operate(ctx, c, at, "cash.move", key, in, func(ctx context.Context, p *workspace.Place) (id uuid.UUID, err error) {
		d, err := Need(ctx, p)
		if err != nil {
			return id, err
		}
		f := workspace.Form{}
		n, reason := f.Price("amount", in.Amount, needAmount), f.Text("reason", in.Reason, 160, "Buat apa? Tulis dulu, ya.")
		switch in.Kind {
		case "top_up":
		case "withdraw":
			if n > d.Cash {
				f.Wrong("amount", "Lebih dari uang di laci.")
			}
			n = -n
		default:
			f.Wrong("kind", "Pilih tambah atau ambil.")
		}
		if err := f.Err(); err != nil {
			return id, err
		}
		id = uuid.New()
		if err := d.Move(ctx, p, string(in.Kind), n, id, reason); err != nil {
			return id, err
		}
		return d.Shift.ID, p.Log(ctx, "cash.move", id, nil, map[string]any{"amount": n, "reason": reason})
	})
}
