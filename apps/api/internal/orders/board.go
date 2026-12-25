package orders

import (
	"context"
	"errors"
	"slices"
	"strconv"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const maxPeaks = 10

func (s Service) board(ctx context.Context, p *workspace.Place) (out contract.Board, err error) {
	w := work{Service: s, p: p}
	setup, err := w.setup(ctx)
	if err != nil {
		return out, err
	}
	out = contract.Board{Tables: setup.Tables, GapMinutes: setup.GapMinutes, PeakHours: []contract.PeakHour{}, Classes: []contract.Class{}}
	for _, x := range setup.Peaks {
		kind := contract.PeakHourKind("amount")
		if x.Percent {
			kind = "percent"
		}
		out.PeakHours = append(out.PeakHours, contract.PeakHour{Days: ints(x.Days), From: industry.ClockOf(x.From), Until: industry.ClockOf(x.To), Kind: kind, Value: strconv.FormatInt(x.Value, 10)})
	}
	ids := []uuid.UUID{}
	for _, c := range setup.Classes {
		if c.Teacher != nil {
			ids = append(ids, *c.Teacher)
		}
	}
	names := map[uuid.UUID]*string{}
	if len(ids) > 0 {
		rows, err := p.ListMemberNames(ctx, dbgen.ListMemberNamesParams{TenantID: p.Tenant, Ids: ids})
		if err != nil {
			return out, err
		}
		for _, r := range rows {
			names[r.ID] = &r.DisplayName
		}
	}
	for _, c := range setup.Classes {
		x := contract.Class{Id: c.ID, Name: c.Name, Capacity: c.Capacity, Days: ints(c.Days), From: industry.ClockOf(c.From), Until: industry.ClockOf(c.To), Taken: len(c.Members), TeacherId: c.Teacher, Version: c.Version}
		if c.Teacher != nil {
			x.Teacher = names[*c.Teacher]
		}
		out.Classes = append(out.Classes, x)
	}
	return out, nil
}

func ints(in []int16) []int {
	out := make([]int, len(in))
	for i, x := range in {
		out[i] = int(x)
	}
	return out
}

func (s Service) Board(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.Board, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OrdersRead, access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		out, err = s.board(ctx, p)
		return err
	})
	return out, err
}

// set mengubah satu pengaturan papan. allowed diperiksa di dalam, supaya izinnya selalu yang terbaru.
func (s Service) set(ctx context.Context, c workspace.Caller, at workspace.At, need workspace.Need, allowed func(*workspace.Place) bool, change any, what string, after map[string]any) (out contract.Board, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, need, func(ctx context.Context, p *workspace.Place) error {
		if !allowed(p) {
			return problem.Forbidden
		}
		// Berlaku untuk semua cabang usahanya, jadi cabang lain ikut menunggu.
		if err := p.LockShared(ctx); err != nil {
			return err
		}
		if err := s.Rooms.Inside(ctx, p, func(ctx context.Context, d industry.Desk, r industry.Room) error { return d.Change(ctx, r, change) }); err != nil {
			return err
		}
		if err := p.Log(ctx, what, p.Business.ID, nil, after); err != nil {
			return err
		}
		out, err = s.board(ctx, p)
		return err
	})
	return out, err
}

func owner(p *workspace.Place) bool { return p.IsOwner() }

func (s Service) SetTables(ctx context.Context, c workspace.Caller, at workspace.At, in contract.SetTablesRequest) (contract.Board, error) {
	n := min(max(in.Tables, 1), 60)
	return s.set(ctx, c, at, workspace.Write(access.SalesCreate), func(p *workspace.Place) bool { return p.Level("kasir") >= access.Edit }, industry.SetTables{Tables: n}, "board.tables", map[string]any{"tables": n})
}

func (s Service) SetGap(ctx context.Context, c workspace.Caller, at workspace.At, in contract.SetGapRequest) (contract.Board, error) {
	return s.set(ctx, c, at, workspace.Write(access.OrdersRead, access.OrdersCreate), owner, industry.SetGap{Minutes: in.Minutes}, "board.gap", map[string]any{"minutes": in.Minutes})
}

// span membaca hari dan jamnya. Jam selesai harus sesudah mulainya di hari yang sama.
func span(days []int, from, until string) (d []int16, start, end int16, ok bool) {
	for _, x := range days {
		if x < 0 || x > 6 {
			return nil, 0, 0, false
		}
		if !slices.Contains(d, int16(x)) {
			d = append(d, int16(x))
		}
	}
	slices.Sort(d)
	a, first := workspace.Clock(from)
	b, second := workspace.Clock(until)
	start, end = int16(a.Microseconds/60_000_000), int16(b.Microseconds/60_000_000)
	return d, start, end, len(d) > 0 && first && second && end > start
}

func (s Service) SetPeaks(ctx context.Context, c workspace.Caller, at workspace.At, in contract.SetPeakHoursRequest) (out contract.Board, err error) {
	f, peaks := workspace.Form{}, []industry.Peak{}
	if len(in.Rules) > maxPeaks {
		return out, problem.Field("rules", "Paling banyak 10 aturan.")
	}
	for i, x := range in.Rules {
		key := "rules." + strconv.Itoa(i)
		days, from, to, ok := span(x.Days, x.From, x.Until)
		if !ok {
			f.Wrong(key, "Pilih harinya, dan jam selesainya harus setelah mulai.")
		}
		p := industry.Peak{Days: days, From: from, To: to, Percent: x.Kind == "percent"}
		if p.Percent {
			if p.Value = int64(f.Money(key, x.Value, "Isi 1 sampai 300 persen.")); p.Value < 1 || p.Value > 300 {
				f.Wrong(key, "Isi 1 sampai 300 persen.")
			}
		} else {
			p.Value = int64(f.Price(key, x.Value, "Isi tambahannya pakai angka."))
		}
		peaks = append(peaks, p)
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	return s.set(ctx, c, at, workspace.Write(access.OrdersRead, access.OrdersCreate), owner, industry.SetPeaks{Peaks: peaks}, "board.peaks", map[string]any{"rules": len(peaks)})
}

/* Kelas */

func manages(p *workspace.Place) error {
	if p.Level("jadwal") < access.Manage {
		return problem.Forbidden
	}
	return nil
}

func (s Service) class(ctx context.Context, p *workspace.Place, id uuid.UUID) (contract.Class, error) {
	b, err := s.board(ctx, p)
	if err != nil {
		return contract.Class{}, err
	}
	i := slices.IndexFunc(b.Classes, func(c contract.Class) bool { return c.Id == id })
	if i < 0 {
		return contract.Class{}, access.ErrNotFound
	}
	return b.Classes[i], nil
}

func (s Service) saveClass(ctx context.Context, p *workspace.Place, id uuid.UUID, version int32, in contract.ClassInput) error {
	if err := manages(p); err != nil {
		return err
	}
	if err := p.LockShared(ctx); err != nil {
		return err
	}
	f := workspace.Form{}
	x := industry.Class{ID: id, Version: version, Capacity: in.Capacity, Teacher: in.TeacherId, Name: f.Text("name", in.Name, 60, "Nama kelasnya belum diisi.")}
	if in.Capacity < 1 || in.Capacity > 500 {
		f.Wrong("capacity", "Isi 1 sampai 500 kursi.")
	}
	if len(in.Days) == 0 {
		f.Wrong("days", "Pilih harinya.")
	}
	var ok bool
	if x.Days, x.From, x.To, ok = span(in.Days, in.From, in.Until); !ok {
		f.Wrong("until", "Jam selesainya harus setelah mulai.")
	}
	w := work{Service: s, p: p}
	before, err := w.setup(ctx)
	if err != nil {
		return err
	}
	old := before.Class(id)
	if version > 0 && old == nil {
		return access.ErrNotFound
	}
	if x.Teacher != nil && (old == nil || old.Teacher == nil || *old.Teacher != *x.Teacher) {
		if _, err := w.staff(ctx, *x.Teacher); errors.Is(err, pgx.ErrNoRows) {
			f.Wrong("teacher_id", "Pilih dari daftar karyawan.")
		} else if err != nil {
			return err
		}
	}
	if err := f.Err(); err != nil {
		return err
	}
	if err := s.Rooms.Inside(ctx, p, func(ctx context.Context, d industry.Desk, r industry.Room) error {
		return d.Change(ctx, r, industry.SaveClass{Class: x})
	}); err != nil {
		return err
	}
	if old != nil && len(old.Members) > 0 {
		after, err := w.setup(ctx)
		if err != nil {
			return err
		}
		c := after.Class(id)
		if err := p.MoveClassOrders(ctx, dbgen.MoveClassOrdersParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Ids: old.Members, OldName: old.Name, NewName: c.Name, StartsAt: c.Start, EndsAt: c.End, TeacherID: c.Teacher}); err != nil {
			return err
		}
	}
	return p.Log(ctx, "class.save", id, nil, map[string]any{"name": x.Name, "capacity": x.Capacity, "new": old == nil})
}

func (s Service) AddClass(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.ClassInput) (out contract.Class, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		id, err := workspace.Once(ctx, p, "class.add", key, in, func() (uuid.UUID, error) { id := uuid.New(); return id, s.saveClass(ctx, p, id, 0, in) })
		if err != nil {
			return err
		}
		out, err = s.class(ctx, p, id)
		return err
	})
	return out, err
}

func (s Service) UpdateClass(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, version int32, in contract.ClassInput) (out contract.Class, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := s.saveClass(ctx, p, id, max(version, 1), in); err != nil {
			return err
		}
		out, err = s.class(ctx, p, id)
		return err
	})
	return out, err
}

func (s Service) remove(ctx context.Context, p *workspace.Place, x industry.RemoveClass) error {
	return s.Rooms.Inside(ctx, p, func(ctx context.Context, d industry.Desk, r industry.Room) error { return d.Change(ctx, r, x) })
}

func (s Service) DeleteClass(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, version int32) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := manages(p); err != nil {
			return err
		}
		x, err := s.class(ctx, p, id)
		if err != nil {
			return err
		}
		if err := s.remove(ctx, p, industry.RemoveClass{ID: id, State: "trash", Outlet: p.Outlet.ID, Version: version}); err != nil {
			return err
		}
		if err := p.InsertRoomTrash(ctx, dbgen.InsertRoomTrashParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, Kind: "class", ID: id, Name: x.Name, DeletedBy: &p.User}); err != nil {
			return err
		}
		return p.Log(ctx, "class.delete", id, map[string]any{"name": x.Name}, nil)
	})
}

func (s Service) trashedClass(ctx context.Context, c workspace.Caller, t workspace.Trashed, state string) error {
	t.Code = access.OrdersCreate
	var x dbgen.FindRoomTrashRow
	return workspace.OpenTrash(ctx, s.DB, c, t, func(ctx context.Context, w *workspace.Space) (uuid.UUID, error) {
		var err error
		x, err = w.FindRoomTrash(ctx, dbgen.FindRoomTrashParams{TenantID: t.Tenant, BusinessID: t.Business, Kind: "class", ID: t.ID})
		if errors.Is(err, pgx.ErrNoRows) {
			err = access.ErrNotFound
		}
		return x.OutletID, err
	}, func(ctx context.Context, p *workspace.Place) error {
		if !t.Purge {
			if err := manages(p); err != nil {
				return err
			}
			if err := p.LockShared(ctx); err != nil {
				return err
			}
		}
		if t.Purge {
			// Kamarnya perlu tahu kategori cabangnya, sedangkan pembukaan Sampah cuma membawa nomornya.
			var err error
			p.Outlet, err = p.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: t.Tenant, BusinessID: t.Business, ID: x.OutletID})
			if errors.Is(err, pgx.ErrNoRows) {
				return problem.Rule("RESTORE_FIRST", "Cabangnya juga ada di Sampah. Pulihin cabangnya dulu, ya.")
			}
			if err != nil {
				return err
			}
		}
		if err := s.remove(ctx, p, industry.RemoveClass{ID: t.ID, State: state, Outlet: x.OutletID}); err != nil {
			return err
		}
		if err := workspace.Changed(p.DeleteRoomTrash(ctx, dbgen.DeleteRoomTrashParams{TenantID: t.Tenant, Kind: "class", ID: t.ID})); err != nil {
			return err
		}
		return p.Log(ctx, "class."+state, t.ID, nil, map[string]any{"name": x.Name})
	})
}

func (s Service) RestoreClass(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trashedClass(ctx, c, workspace.Trashed{Tenant: tenant, Business: business, ID: id}, "restore")
}

func (s Service) PurgeClass(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.trashedClass(ctx, c, workspace.Trashed{Tenant: tenant, Business: business, ID: id, Purge: true}, "purge")
}
