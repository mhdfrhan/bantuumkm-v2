package booking

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/booking/store"
)

const (
	attended = "Hadir"
	placeKey = "ruangan"
)

type desk struct{ industry.Plain }

func gap(ctx context.Context, r industry.Room) (time.Duration, error) {
	n, err := store.New(r.DB).Gap(ctx, store.GapParams{TenantID: r.Tenant, BusinessID: r.Business})
	if errors.Is(err, pgx.ErrNoRows) {
		n, err = 0, nil
	}
	return time.Duration(n) * time.Minute, err
}

// reserve memegang ruangannya. Dua orang yang merebut jam yang sama cuma satu yang dapat, karena cabangnya terkunci selama transaksi ini.
func reserve(ctx context.Context, r industry.Room, j *industry.Job, check bool) error {
	q, place := store.New(r.DB), strings.TrimSpace(j.Details[placeKey])
	if place == "" || j.Class != nil || j.Start == nil || j.End == nil {
		return q.FreePlace(ctx, store.FreePlaceParams{TenantID: r.Tenant, OrderID: j.ID})
	}
	if check {
		between, err := gap(ctx, r)
		if err != nil {
			return err
		}
		n, err := q.FindPlaceClash(ctx, store.FindPlaceClashParams{TenantID: r.Tenant, OutletID: r.Outlet, Place: place, OrderID: j.ID, Until: j.End.Add(between), Since: j.Start.Add(-between)})
		if err != nil {
			return err
		}
		if n > 0 {
			return industry.RefuseField("details."+placeKey, "Udah dipakai orang lain di jam itu.")
		}
	}
	return q.SetPlace(ctx, store.SetPlaceParams{TenantID: r.Tenant, OutletID: r.Outlet, OrderID: j.ID, Place: place, StartsAt: *j.Start, EndsAt: *j.End, HoldUntil: j.Hold})
}

func (desk) Save(ctx context.Context, r industry.Room, _, now *industry.Job) (e industry.Effect, err error) {
	if now.Module != "jadwal" {
		return e, nil
	}
	if now.Class != nil || now.Package {
		if err := store.New(r.DB).TakeSeat(ctx, store.TakeSeatParams{TenantID: r.Tenant, OutletID: r.Outlet, OrderID: now.ID, ClassID: now.Class, Meetings: int16(now.Meetings)}); err != nil {
			return e, err
		}
	}
	return e, reserve(ctx, r, now, !now.SkipConflict)
}

func (desk) Enter(ctx context.Context, r industry.Room, j *industry.Job, to string) error {
	switch {
	case j.Module != "jadwal":
		return nil
	case to == "Konfirmasi":
		return reserve(ctx, r, j, true)
	case to != j.Last:
		return nil
	case j.Package && len(j.Attended) < j.Meetings && !j.Expired:
		return industry.Refuse("IN_PROGRESS", "Jatahnya belum habis. Kalau berhenti di tengah, batalin aja.")
	case j.Class != nil && len(j.Attended) < j.Meetings:
		return industry.Refuse("IN_PROGRESS", "Paketnya belum habis. Kalau berhenti di tengah, batalin aja.")
	}
	return release(ctx, r, j)
}

// release melepas kursi dan ruangannya.
func release(ctx context.Context, r industry.Room, j *industry.Job) error {
	q := store.New(r.DB)
	if err := q.SetSeat(ctx, store.SetSeatParams{TenantID: r.Tenant, OrderID: j.ID}); err != nil {
		return err
	}
	return q.FreePlace(ctx, store.FreePlaceParams{TenantID: r.Tenant, OrderID: j.ID})
}

func (desk) Cancel(ctx context.Context, r industry.Room, j *industry.Job) error {
	return release(ctx, r, j)
}

// seat mengambil lagi kursi yang sudah dilepas, asal belum diisi orang lain.
func seat(ctx context.Context, r industry.Room, j *industry.Job, full string) error {
	if j.Class == nil {
		return store.New(r.DB).SetSeat(ctx, store.SetSeatParams{TenantID: r.Tenant, OrderID: j.ID, Taken: true})
	}
	c, err := class(ctx, r, *j.Class)
	if err != nil {
		return err
	}
	q := store.New(r.DB)
	n, err := q.CountSeats(ctx, store.CountSeatsParams{TenantID: r.Tenant, ClassID: c.ID, OrderID: j.ID})
	if err != nil {
		return err
	}
	if n >= int64(c.Capacity) {
		return industry.Refuse("FULL", full)
	}
	return q.SetSeat(ctx, store.SetSeatParams{TenantID: r.Tenant, OrderID: j.ID, Taken: true})
}

func (desk) Back(ctx context.Context, r industry.Room, j *industry.Job, _ string) error {
	if j.Module != "jadwal" || j.Stage != j.Last {
		return nil
	}
	if j.Package && len(j.Attended) < j.Meetings {
		// Ditutup karena masa berlakunya lewat, lalu ternyata diperpanjang.
		return seat(ctx, r, j, "")
	}
	if j.Class != nil || j.Package {
		// Paket yang sudah habis cuma bisa dibuka lagi dengan membatalkan absennya.
		return industry.Refuse("ALREADY_DONE", "Paketnya udah habis. Batalin absennya kalau salah catat.")
	}
	return reserve(ctx, r, j, true)
}

func class(ctx context.Context, r industry.Room, id uuid.UUID) (c store.ListClassesRow, err error) {
	rows, err := store.New(r.DB).ListClasses(ctx, store.ListClassesParams{TenantID: r.Tenant, BusinessID: r.Business})
	if err != nil {
		return c, err
	}
	for _, x := range rows {
		if x.ID == id && x.OutletID == r.Outlet {
			return x, nil
		}
	}
	return c, industry.RefuseField("class_id", "Kelasnya udah nggak ada.")
}

func (desk) Act(ctx context.Context, r industry.Room, j *industry.Job, act any) (e industry.Effect, err error) {
	x, ok := act.(industry.Attend)
	if !ok || (j.Class == nil && !j.Package) {
		return e, industry.NotHere()
	}
	q := store.New(r.DB)
	if x.Day > x.Today {
		return e, industry.RefuseField("day", "Absennya cuma bisa buat hari ini atau yang udah lewat.")
	}
	came := slices.Contains(j.Attended, x.Day)
	if x.Undo {
		if !came {
			return e, industry.Refuse("ALREADY_DONE", "Belum ada absen di tanggal itu.")
		}
		if j.Stage == j.Last {
			if j.StockMoved {
				return e, industry.Refuse("ALREADY_DONE", "Paketnya udah selesai dan stoknya udah bergerak.")
			}
			if err := seat(ctx, r, j, "Kursinya udah diisi orang lain, jadi absennya nggak bisa dibatalin."); err != nil {
				return e, err
			}
			e.Reset = attended
		}
		return e, industry.Changed(q.UndoAttend(ctx, store.UndoAttendParams{TenantID: r.Tenant, OrderID: j.ID, Day: x.Day}))
	}
	// Tekan dua kali di hari yang sama tidak boleh memotong dua pertemuan.
	if came {
		return e, industry.Refuse("ALREADY_ATTENDED", "Udah diabsen hari itu.")
	}
	if len(j.Attended) >= j.Meetings {
		return e, industry.Refuse("QUOTA_USED", "Jatah pertemuannya udah habis.")
	}
	if j.Package && x.Day > j.Until {
		return e, industry.Refuse("EXPIRED", "Masa berlaku paketnya udah lewat.")
	}
	var c store.ListClassesRow
	if j.Class != nil {
		if c, err = class(ctx, r, *j.Class); err != nil {
			return e, err
		}
	}
	if err := q.Attend(ctx, store.AttendParams{TenantID: r.Tenant, OrderID: j.ID, Day: x.Day, ActorID: r.Me}); err != nil {
		return e, err
	}
	if len(j.Attended)+1 >= j.Meetings {
		e.To = j.Last
		return e, nil
	}
	e.To = attended
	if j.Package {
		// Jam yang tadi sudah terpakai, jadi orang dan ruangannya bebas lagi. Janji berikutnya diisi belakangan.
		e.Unschedule = true
		return e, q.FreePlace(ctx, store.FreePlaceParams{TenantID: r.Tenant, OrderID: j.ID})
	}
	today := j.Now.In(j.Zone)
	e.Start, e.End = industry.NextSession(c.Days, c.Starts, c.Ends, time.Date(today.Year(), today.Month(), today.Day()+1, 0, 0, 0, 0, j.Zone), j.Zone)
	return e, nil
}

func (desk) Facts(ctx context.Context, r industry.Room, ids []uuid.UUID) (map[uuid.UUID]*industry.Facts, error) {
	q, out := store.New(r.DB), industry.Blank(ids)
	seats, err := q.FindSeats(ctx, store.FindSeatsParams{TenantID: r.Tenant, Ids: ids})
	if err != nil || len(seats) == 0 {
		return out, err
	}
	for _, x := range seats {
		out[x.OrderID].Class = x.ClassID
	}
	days, err := q.ListAttendance(ctx, store.ListAttendanceParams{TenantID: r.Tenant, Ids: ids})
	for _, x := range days {
		out[x.OrderID].Attended = append(out[x.OrderID].Attended, x.Day)
	}
	return out, err
}

func (desk) Setup(ctx context.Context, r industry.Room) (s industry.Setup, err error) {
	between, err := gap(ctx, r)
	if err != nil {
		return s, err
	}
	s.GapMinutes = int(between / time.Minute)
	q := store.New(r.DB)
	peaks, err := q.ListPeaks(ctx, store.ListPeaksParams{TenantID: r.Tenant, BusinessID: r.Business})
	if err != nil {
		return s, err
	}
	for _, x := range peaks {
		s.Peaks = append(s.Peaks, industry.Peak{Days: x.Days, From: x.Starts, To: x.Ends, Percent: x.Kind == "percent", Value: x.Value})
	}
	classes, err := q.ListClasses(ctx, store.ListClassesParams{TenantID: r.Tenant, BusinessID: r.Business})
	if err != nil {
		return s, err
	}
	seats, err := q.ListSeats(ctx, store.ListSeatsParams{TenantID: r.Tenant, OutletID: r.Outlet})
	if err != nil {
		return s, err
	}
	for _, x := range classes {
		if x.OutletID != r.Outlet {
			continue
		}
		c := industry.Class{ID: x.ID, Name: x.Name, Capacity: int(x.Capacity), Teacher: x.TeacherID, Days: x.Days, From: x.Starts, To: x.Ends, Version: x.Version, Members: []uuid.UUID{}}
		for _, y := range seats {
			if y.ClassID == x.ID {
				c.Members = append(c.Members, y.OrderID)
			}
		}
		s.Classes = append(s.Classes, c)
	}
	return s, nil
}

func (desk) Change(ctx context.Context, r industry.Room, change any) error {
	q := store.New(r.DB)
	switch x := change.(type) {
	case industry.SetGap:
		if x.Minutes < 0 || x.Minutes > 120 {
			return industry.RefuseField("minutes", "Isi 0 sampai 120 menit.")
		}
		return q.SetGap(ctx, store.SetGapParams{TenantID: r.Tenant, BusinessID: r.Business, GapMinutes: int16(x.Minutes)})
	case industry.SetPeaks:
		if err := q.ClearPeaks(ctx, store.ClearPeaksParams{TenantID: r.Tenant, BusinessID: r.Business}); err != nil {
			return err
		}
		for i, y := range x.Peaks {
			kind := "amount"
			if y.Percent {
				kind = "percent"
			}
			if err := q.AddPeak(ctx, store.AddPeakParams{TenantID: r.Tenant, BusinessID: r.Business, Position: int16(i), Days: y.Days, Starts: y.From, Ends: y.To, Kind: kind, Value: y.Value}); err != nil {
				return err
			}
		}
		return nil
	case industry.SaveClass:
		return saveClass(ctx, r, x.Class)
	case industry.RemoveClass:
		return removeClass(ctx, r, x)
	}
	return industry.NotHere()
}

// fits menolak nama yang sama di cabang ini, dan guru yang mengajar dua kelas di jam yang sama di cabang mana pun.
func fits(ctx context.Context, r industry.Room, c industry.Class) error {
	rows, err := store.New(r.DB).ListClasses(ctx, store.ListClassesParams{TenantID: r.Tenant, BusinessID: r.Business})
	if err != nil {
		return err
	}
	for _, x := range rows {
		if x.ID == c.ID {
			continue
		}
		if x.OutletID == r.Outlet && strings.EqualFold(x.Name, c.Name) {
			return industry.RefuseField("name", "Nama kelas ini udah ada.")
		}
		if c.Teacher != nil && x.TeacherID != nil && *x.TeacherID == *c.Teacher && x.Starts < c.To && c.From < x.Ends && slices.ContainsFunc(x.Days, func(d int16) bool { return slices.Contains(c.Days, d) }) {
			return industry.RefuseField("teacher_id", "Udah ngajar "+x.Name+" di jam itu.")
		}
	}
	return nil
}

func saveClass(ctx context.Context, r industry.Room, c industry.Class) error {
	if err := fits(ctx, r, c); err != nil {
		return err
	}
	q := store.New(r.DB)
	if c.Version == 0 {
		return q.AddClass(ctx, store.AddClassParams{TenantID: r.Tenant, BusinessID: r.Business, OutletID: r.Outlet, ID: c.ID, Name: c.Name, Capacity: int16(c.Capacity), TeacherID: c.Teacher, Days: c.Days, Starts: c.From, Ends: c.To})
	}
	n, err := q.CountSeats(ctx, store.CountSeatsParams{TenantID: r.Tenant, ClassID: c.ID})
	if err != nil {
		return err
	}
	if n > int64(c.Capacity) {
		return industry.RefuseField("capacity", fmt.Sprintf("Udah ada %d peserta di kelas ini.", n))
	}
	return industry.Changed(q.UpdateClass(ctx, store.UpdateClassParams{TenantID: r.Tenant, OutletID: r.Outlet, ID: c.ID, Name: c.Name, Capacity: int16(c.Capacity), TeacherID: c.Teacher, Days: c.Days, Starts: c.From, Ends: c.To, ExpectedVersion: c.Version}))
}

func removeClass(ctx context.Context, r industry.Room, x industry.RemoveClass) error {
	q := store.New(r.DB)
	switch x.State {
	case "trash":
		if c, err := class(ctx, r, x.ID); err != nil {
			return err
		} else if c.Version != x.Version {
			return industry.Changed(0, nil)
		}
		n, err := q.CountSeats(ctx, store.CountSeatsParams{TenantID: r.Tenant, ClassID: x.ID})
		if err != nil {
			return err
		}
		if n > 0 {
			return industry.Refuse("STILL_USED", "Masih ada peserta yang paketnya jalan. Beresin dulu, ya.")
		}
		return industry.Changed(q.TrashClass(ctx, store.TrashClassParams{TenantID: r.Tenant, OutletID: x.Outlet, ID: x.ID}))
	case "restore":
		if err := industry.Changed(q.RestoreClass(ctx, store.RestoreClassParams{TenantID: r.Tenant, OutletID: x.Outlet, ID: x.ID})); err != nil {
			return err
		}
		c, err := class(ctx, r, x.ID)
		if err != nil {
			return err
		}
		return fits(ctx, r, industry.Class{ID: c.ID, Name: c.Name, Teacher: c.TeacherID, Days: c.Days, From: c.Starts, To: c.Ends})
	case "purge":
		return industry.Changed(q.PurgeClass(ctx, store.PurgeClassParams{TenantID: r.Tenant, OutletID: x.Outlet, ID: x.ID}))
	}
	return industry.NotHere()
}
