// Package attendance mencatat jam masuk dan pulang, izin, dan sakit.
//
// Jamnya selalu dari server, PIN dicocokkan di server, dan tidak ada yang bisa memutuskan atau membetulkan catatannya sendiri.
// Foto muka cuma bukti yang bisa dilihat atasan. Server tidak mengenali wajah siapa pun.
package attendance

import (
	"context"
	"errors"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/photos"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/workspace"
)

const (
	module = "absensi"
	// Foto dibuang sendiri setelah lewat dari ini.
	photoDays        = 30
	defaultTolerance = 10
	// Masuk tanpa pulang selama ini dianggap lupa absen pulang.
	forgotten          = 16 * time.Hour
	leaveBack, leaveOn = 7, 60
)

// Guard mencatat percobaan PIN sebelum hasilnya diketahui. Dipenuhi identity.Service.
type Guard interface {
	Attempt(ctx context.Context, purpose, account string, ip IP) (func(context.Context, *dbgen.Queries) error, error)
}

type Service struct {
	DB    *db.DB
	Box   *secret.Box
	Guard Guard
	// Photos kosong berarti fotonya tetap di database.
	Photos *photos.Store
}

type settings struct {
	tolerance int
	photo     bool
	since     money.Day
}

// room adalah absensi satu usaha dari sudut pandang yang memanggil.
type room struct {
	*workspace.Place
	settings
	people []dbgen.ListStaffRow
	me     *dbgen.ListStaffRow // kosong untuk pemilik, karena pemilik bukan karyawan
}

func (s Service) open(ctx context.Context, d *db.DB, c workspace.Caller, tenant, business uuid.UUID, need workspace.Need, fn func(context.Context, *room) error) error {
	return workspace.OpenShared(ctx, d, c, tenant, business, need, func(ctx context.Context, p *workspace.Place) error {
		r := &room{Place: p}
		x, err := p.FindAttendanceSettings(ctx, dbgen.FindAttendanceSettingsParams{TenantID: tenant, BusinessID: business})
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			r.settings = settings{tolerance: defaultTolerance}
		case err != nil:
			return err
		default:
			r.settings = settings{int(x.Tolerance), x.PhotoRequired, x.Since}
		}
		if r.people, err = p.ListStaff(ctx, dbgen.ListStaffParams{TenantID: tenant, BusinessID: business}); err != nil {
			return err
		}
		r.people = slices.DeleteFunc(r.people, func(x dbgen.ListStaffRow) bool { return x.OutletID == nil })
		if i := slices.IndexFunc(r.people, func(x dbgen.ListStaffRow) bool { return x.ID == p.Me() }); i >= 0 {
			r.me = &r.people[i]
		}
		return fn(ctx, r)
	})
}

// level adalah akses absensi yang memanggil di satu cabang.
func (r *room) level(outlet uuid.UUID) (access.Level, bool) {
	a, ok := r.At(r.Business, outlet)
	if !ok {
		return 0, false
	}
	if a.Grant.Owner {
		return access.Manage, true
	}
	l, ok := a.Grant.Levels[module]
	return l, ok
}

func (r *room) sees(x dbgen.ListStaffRow) bool {
	if x.ID == r.Me() {
		return true
	}
	l, ok := r.level(*x.OutletID)
	return ok && l != access.Own
}

// manages bernilai false untuk dirinya sendiri, walau perannya boleh mengatur.
func (r *room) manages(x dbgen.ListStaffRow) bool {
	l, ok := r.level(*x.OutletID)
	return ok && l == access.Manage && x.ID != r.Me()
}

func (r *room) find(id uuid.UUID) (dbgen.ListStaffRow, error) {
	i := slices.IndexFunc(r.people, func(x dbgen.ListStaffRow) bool { return x.ID == id })
	if i < 0 || !r.sees(r.people[i]) {
		return dbgen.ListStaffRow{}, access.ErrNotFound
	}
	return r.people[i], nil
}

// self memastikan yang memanggil adalah karyawan yang boleh mengisi absennya sendiri.
func (r *room) self() error {
	if r.me == nil {
		return problem.Rule("STAFF_ONLY", "Absen cuma buat karyawan.")
	}
	if l, ok := r.level(*r.me.OutletID); !ok || !l.CanWrite() {
		return problem.Forbidden
	}
	return nil
}

type branch struct {
	dbgen.FindOutletRow
	zone *time.Location
}

func (b branch) day(t time.Time) money.Day { return money.DayOf(t.In(b.zone)) }

func (r *room) branch(ctx context.Context, id uuid.UUID) (b branch, err error) {
	if b.FindOutletRow, err = r.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: r.Tenant, BusinessID: r.Business.ID, ID: id}); err != nil {
		return b, err
	}
	b.zone, err = time.LoadLocation(b.Timezone)
	return b, err
}

// late menghitung telat dari jam kerjanya. Yang tidak punya jam kerja tetap tidak pernah telat.
func late(x dbgen.ListStaffRow, in time.Time, tolerance int) int16 {
	if !slices.Contains(x.WorkDays, int16(in.Weekday())) || !x.WorkStart.Valid {
		return 0
	}
	if n := in.Hour()*60 + in.Minute() - int(x.WorkStart.Microseconds/60_000_000); n > tolerance {
		return int16(n)
	}
	return 0
}

func (r *room) audit(ctx context.Context, action string, x dbgen.ListStaffRow, before, after any) error {
	return r.Audit(ctx, workspace.Change{Action: action, Object: x.ID, Business: &r.Business.ID, Outlet: x.OutletID, Before: before, After: after})
}

/* Melihat */

var monthShape = regexp.MustCompile(`^20[0-9]{2}-(0[1-9]|1[0-2])$`)

func (s Service) Month(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, month string) (out contract.AttendanceMonth, err error) {
	if !monthShape.MatchString(month) {
		return out, problem.Field("month", "Bulannya belum benar.")
	}
	first := money.Day(month + "-01")
	err = s.open(ctx, s.DB.Snapshot(), c, tenant, business, workspace.Read(access.AttendanceRead), func(ctx context.Context, r *room) error {
		seen := []uuid.UUID{}
		for _, x := range r.people {
			if r.sees(x) {
				seen = append(seen, x.ID)
			}
		}
		rows, err := r.ListAttendanceMembers(ctx, dbgen.ListAttendanceMembersParams{TenantID: tenant, Members: seen})
		if err != nil {
			return err
		}
		pin := map[uuid.UUID]bool{}
		for _, x := range rows {
			pin[x.MembershipID] = x.PinSet
			out.PhotoAgreed = out.PhotoAgreed || (x.MembershipID == r.Me() && x.PhotoAgreedAt != nil)
		}
		today, err := r.today(ctx)
		if err != nil {
			return err
		}
		if r.since == "" {
			r.since = today
		}
		out.Today, out.Tolerance, out.PhotoRequired, out.PhotoDays, out.People = today, r.tolerance, r.photo, photoDays, []contract.AttendancePerson{}
		if r.me != nil {
			out.Me = &r.me.ID
		}
		for _, x := range r.people {
			if slices.Contains(seen, x.ID) {
				out.People = append(out.People, contract.AttendancePerson{Id: x.ID, Name: x.DisplayName, Title: x.Title, OutletId: *x.OutletID, Schedule: schedule(x), Since: r.since, PinSet: pin[x.ID]})
			}
		}
		out.Records, err = r.records(ctx, dbgen.ListAttendanceParams{Members: seen, FirstDay: first, UntilDay: first.Next(true)})
		if err != nil || r.me == nil || today[:7] != first[:7] {
			return err
		}
		// Yang masuk malam tanggal terakhir bulan lalu tetap harus bisa absen pulang.
		x, found, err := r.running(ctx)
		if err != nil || !found || x.Day >= first {
			return err
		}
		last, err := r.records(ctx, dbgen.ListAttendanceParams{Members: []uuid.UUID{r.me.ID}, FirstDay: x.Day, UntilDay: first, ID: &x.ID})
		out.Records = append(out.Records, last...)
		return err
	})
	return out, err
}

// today mengikuti cabang orangnya. Pemilik mengikuti cabang pertamanya.
func (r *room) today(ctx context.Context) (money.Day, error) {
	if r.me != nil {
		return todayAt(ctx, r.Space, r.Business.ID, r.me.OutletID)
	}
	return todayAt(ctx, r.Space, r.Business.ID, nil)
}

func todayAt(ctx context.Context, w *workspace.Space, business uuid.UUID, outlet *uuid.UUID) (money.Day, error) {
	outlets, err := w.ListOutlets(ctx, w.Tenant)
	if err != nil {
		return "", err
	}
	for _, o := range outlets {
		if o.BusinessID != business || (outlet != nil && o.ID != *outlet) {
			continue
		}
		zone, err := time.LoadLocation(o.Timezone)
		if err != nil {
			return "", err
		}
		return money.DayOf(time.Now().In(zone)), nil
	}
	return "", access.ErrNotFound
}

// Start dipanggil waktu pemilik menyalakan absensi. Yang belum absen dihitung mulai hari itu, bukan dari hari orangnya masuk kerja.
func Start(ctx context.Context, w *workspace.Space, business uuid.UUID) error {
	today, err := todayAt(ctx, w, business, nil)
	if err != nil {
		return err
	}
	return w.StartAttendance(ctx, dbgen.StartAttendanceParams{TenantID: w.Tenant, BusinessID: business, Since: today})
}

// Forget membuang foto muka dan PIN orang yang datanya dihapus permanen.
func Forget(ctx context.Context, w *workspace.Space, member uuid.UUID) error {
	if err := w.DropPhotosOf(ctx, dbgen.DropPhotosOfParams{TenantID: w.Tenant, MembershipID: member}); err != nil {
		return err
	}
	return w.DropAttendanceMember(ctx, dbgen.DropAttendanceMemberParams{TenantID: w.Tenant, MembershipID: member})
}

func schedule(x dbgen.ListStaffRow) *contract.WorkSchedule {
	if x.WorkDays == nil {
		return nil
	}
	out := contract.WorkSchedule{Days: []int{}, Start: workspace.ClockText(x.WorkStart), End: workspace.ClockText(x.WorkEnd)}
	for _, d := range x.WorkDays {
		out.Days = append(out.Days, int(d))
	}
	return &out
}

func (r *room) records(ctx context.Context, q dbgen.ListAttendanceParams) ([]contract.AttendanceRecord, error) {
	q.TenantID, q.BusinessID = r.Tenant, r.Business.ID
	rows, err := r.ListAttendance(ctx, q)
	if err != nil {
		return nil, err
	}
	out, at, ids := []contract.AttendanceRecord{}, map[uuid.UUID]int{}, []uuid.UUID{}
	for i, x := range rows {
		at[x.ID], ids = i, append(ids, x.ID)
		out = append(out, contract.AttendanceRecord{
			Id: x.ID, StaffId: x.MembershipID, OutletId: x.OutletID, Day: x.Day, Kind: contract.AttendanceRecordKind(x.Kind), In: x.ClockIn, Out: x.ClockOut, LateMinutes: int(x.LateMinutes),
			Reason: x.Reason, Status: contract.AttendanceRecordStatus(x.Status), NoPhotoIn: x.NoPhotoIn, NoPhotoOut: x.NoPhotoOut, PhotoIn: x.PhotoIn, PhotoOut: x.PhotoOut, Fixes: []contract.AttendanceFix{},
		})
	}
	fixes, err := r.ListAttendanceFixes(ctx, dbgen.ListAttendanceFixesParams{TenantID: r.Tenant, Records: ids})
	for _, f := range fixes {
		x := &out[at[f.RecordID]]
		x.Fixes = append(x.Fixes, contract.AttendanceFix{At: f.CreatedAt, Actor: f.Actor, Reason: f.Reason, In: f.OldIn, Out: f.OldOut})
	}
	return out, err
}

func (r *room) record(ctx context.Context, member, id uuid.UUID) (contract.AttendanceRecord, error) {
	list, err := r.records(ctx, dbgen.ListAttendanceParams{Members: []uuid.UUID{member}, FirstDay: "2000-01-01", UntilDay: "2999-01-01", ID: &id})
	if err == nil && len(list) == 0 {
		err = access.ErrNotFound
	}
	if err != nil {
		return contract.AttendanceRecord{}, err
	}
	return list[0], nil
}

/* Izin dan sakit */

func shift(d money.Day, days int) money.Day {
	t, _ := time.Parse(time.DateOnly, string(d))
	return money.DayOf(t.AddDate(0, 0, days))
}

func (s Service) Leave(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, in contract.LeaveRequest) (out contract.AttendanceRecord, err error) {
	err = s.open(ctx, s.DB, c, tenant, business, workspace.Write(access.AttendanceRead), func(ctx context.Context, r *room) error {
		if err := r.self(); err != nil {
			return err
		}
		id, err := workspace.Once(ctx, r.Place, "attendance.leave", key, in, func() (uuid.UUID, error) {
			id := uuid.New()
			b, err := r.branch(ctx, *r.me.OutletID)
			if err != nil {
				return id, err
			}
			f, today := workspace.Form{}, b.day(time.Now())
			if in.Kind != "leave" && in.Kind != "sick" {
				f.Wrong("kind", "Pilih izin atau sakit.")
			}
			day, err := money.ParseDay(in.Day)
			if err != nil {
				f.Wrong("day", "Pilih tanggalnya.")
			} else if day < shift(today, -leaveBack) || day > shift(today, leaveOn) {
				f.Wrong("day", "Paling lama 7 hari lalu, paling jauh 60 hari lagi.")
			}
			reason := f.Text("reason", in.Reason, 200, "Tulis alasannya, ya.")
			if err := f.Err(); err != nil {
				return id, err
			}
			if _, taken, err := r.on(ctx, r.me.ID, day); err != nil {
				return id, err
			} else if taken {
				return id, problem.Field("day", "Tanggal ini udah ada catatannya.")
			}
			if err := r.InsertAttendance(ctx, dbgen.InsertAttendanceParams{TenantID: tenant, BusinessID: business, OutletID: b.ID, ID: id, MembershipID: r.me.ID, Day: day, Kind: string(in.Kind), Reason: reason, Status: "pending"}); err != nil {
				return id, err
			}
			word := leaveWord(string(in.Kind))
			return id, r.tell(ctx, b, notify.Event{Kind: notify.LeaveAsked, Key: id.String(), Title: r.me.DisplayName + " minta " + word, Summary: "Buat tanggal " + notify.DayText(day), Module: "absensi",
				Details: []notify.Detail{{Label: "Karyawan", Value: r.me.DisplayName}, {Label: "Buat kapan", Value: notify.DayText(day)}, {Label: "Alasan", Value: reason}, {Label: "Status", Value: "Nunggu jawabanmu"}}})
		})
		if err != nil {
			return err
		}
		out, err = r.record(ctx, r.me.ID, id)
		return err
	})
	return out, err
}

func leaveWord(kind string) string {
	if kind == "sick" {
		return "sakit"
	}
	return "izin"
}

// tell memakai cabang tempat orangnya bekerja, karena absen dibuka dari usahanya, bukan dari satu cabang.
func (r *room) tell(ctx context.Context, b branch, e notify.Event) error {
	return notify.TellAt(ctx, r.Place, b.ID, e)
}

func (r *room) on(ctx context.Context, member uuid.UUID, day money.Day) (x dbgen.FindAttendanceOnRow, found bool, err error) {
	x, err = r.FindAttendanceOn(ctx, dbgen.FindAttendanceOnParams{TenantID: r.Tenant, MembershipID: member, Day: day})
	if errors.Is(err, pgx.ErrNoRows) {
		return x, false, nil
	}
	return x, err == nil, err
}

/* Mengatur */

// owned menemukan catatan orang lain yang boleh diatur yang memanggil. Punyanya sendiri selalu ditolak.
func (r *room) owned(ctx context.Context, id uuid.UUID) (dbgen.FindAttendanceRow, dbgen.ListStaffRow, error) {
	x, err := r.FindAttendance(ctx, dbgen.FindAttendanceParams{TenantID: r.Tenant, BusinessID: r.Business.ID, ID: id})
	if errors.Is(err, pgx.ErrNoRows) {
		return x, dbgen.ListStaffRow{}, access.ErrNotFound
	}
	if err != nil {
		return x, dbgen.ListStaffRow{}, err
	}
	who, err := r.find(x.MembershipID)
	if err == nil && !r.manages(who) {
		err = problem.Forbidden
	}
	return x, who, err
}

func (s Service) Decide(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, approve bool) (out contract.AttendanceRecord, err error) {
	err = s.open(ctx, s.DB, c, tenant, business, workspace.Write(access.AttendanceManage), func(ctx context.Context, r *room) error {
		x, who, err := r.owned(ctx, id)
		if err != nil {
			return err
		}
		if x.Status != "pending" {
			return problem.Rule("ALREADY_DECIDED", "Yang ini udah diputusin.")
		}
		status, me := "ok", r.Me()
		if !approve {
			status = "rejected"
		}
		if err := workspace.Changed(r.DecideAttendance(ctx, dbgen.DecideAttendanceParams{TenantID: tenant, ID: id, Status: status, DecidedBy: &me})); err != nil {
			return err
		}
		if err := r.audit(ctx, "attendance.decide", who, nil, map[string]any{"kind": x.Kind, "day": x.Day, "approved": approve}); err != nil {
			return err
		}
		if x.Kind != "present" {
			b, err := r.branch(ctx, x.OutletID)
			if err != nil {
				return err
			}
			answer := "disetujui"
			if !approve {
				answer = "ditolak"
			}
			if err := r.tell(ctx, b, notify.Event{Kind: notify.LeaveDecided, Key: id.String(), Member: &who.ID, Title: strings.ToUpper(leaveWord(x.Kind)[:1]) + leaveWord(x.Kind)[1:] + "mu " + answer, Summary: "Buat tanggal " + notify.DayText(x.Day), Module: "absensi",
				Details: []notify.Detail{{Label: "Dijawab oleh", Value: r.Actor.Name}, {Label: "Jawabannya", Value: strings.ToUpper(answer[:1]) + answer[1:]}, {Label: "Buat kapan", Value: notify.DayText(x.Day)}}}); err != nil {
				return err
			}
		}
		out, err = r.record(ctx, who.ID, id)
		return err
	})
	return out, err
}

// Fix menimpa jam orang lain. Jam lamanya disimpan dulu, dan databasenya menolak perubahan jam tanpa catatan itu.
func (s Service) Fix(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, in contract.AttendanceFixRequest) (out contract.AttendanceRecord, err error) {
	err = s.open(ctx, s.DB, c, tenant, business, workspace.Write(access.AttendanceManage), func(ctx context.Context, r *room) error {
		who, err := r.find(in.StaffId)
		if err != nil {
			return err
		}
		if !r.manages(who) {
			return problem.Forbidden
		}
		id, err := workspace.Once(ctx, r.Place, "attendance.fix", key, in, func() (uuid.UUID, error) { return r.fix(ctx, who, in) })
		if err != nil {
			return err
		}
		out, err = r.record(ctx, who.ID, id)
		return err
	})
	return out, err
}

func (r *room) fix(ctx context.Context, who dbgen.ListStaffRow, in contract.AttendanceFixRequest) (id uuid.UUID, err error) {
	day, err := money.ParseDay(in.Day)
	if err != nil {
		return id, problem.Field("day", "Tanggalnya belum benar.")
	}
	old, found, err := r.on(ctx, who.ID, day)
	if err != nil {
		return id, err
	}
	outlet := *who.OutletID
	if found {
		if old.Status == "pending" && old.Kind != "present" {
			return id, problem.Rule("DECIDE_FIRST", "Izinnya belum diputusin. Setujui atau tolak dulu, ya.")
		}
		id, outlet = old.ID, old.OutletID
	}
	b, err := r.branch(ctx, outlet)
	if err != nil {
		return id, err
	}
	f, now := workspace.Form{}, time.Now()
	if day > b.day(now) {
		f.Wrong("day", "Tanggalnya belum benar.")
	}
	reason := f.Text("reason", in.Reason, 200, "Tulis kenapa dibetulin.")
	begin, ok := b.at(day, in.In)
	if !ok {
		f.Wrong("in", "Isi jam masuknya.")
	} else if begin.After(now) {
		f.Wrong("in", "Jamnya belum lewat.")
	}
	var end *time.Time
	if in.Out != nil && *in.Out != "" {
		t, valid := b.at(day, *in.Out)
		if valid && !t.After(begin) {
			t = t.AddDate(0, 0, 1)
		}
		if !valid {
			f.Wrong("out", "Jamnya belum benar.")
		} else if t.After(now) {
			f.Wrong("out", "Jamnya belum lewat.")
		}
		end = &t
	}
	if err := f.Err(); err != nil {
		return id, err
	}
	n := late(who, begin, r.tolerance)
	fix := dbgen.InsertAttendanceFixParams{TenantID: r.Tenant, MembershipID: who.ID, ActorID: r.Me(), Reason: reason}
	if found {
		fix.RecordID, fix.OldIn, fix.OldOut = id, old.ClockIn, old.ClockOut
		if err := r.InsertAttendanceFix(ctx, fix); err != nil {
			return id, err
		}
		if err := workspace.Changed(r.FixAttendance(ctx, dbgen.FixAttendanceParams{TenantID: r.Tenant, ID: id, ClockIn: &begin, ClockOut: end, LateMinutes: n})); err != nil {
			return id, err
		}
	} else {
		id = uuid.New()
		if err := r.InsertAttendance(ctx, dbgen.InsertAttendanceParams{TenantID: r.Tenant, BusinessID: r.Business.ID, OutletID: outlet, ID: id, MembershipID: who.ID, Day: day, Kind: "present", ClockIn: &begin, ClockOut: end, LateMinutes: n, Status: "ok"}); err != nil {
			return id, err
		}
		fix.RecordID = id
		if err := r.InsertAttendanceFix(ctx, fix); err != nil {
			return id, err
		}
	}
	return id, r.audit(ctx, "attendance.fix", who, map[string]any{"in": old.ClockIn, "out": old.ClockOut}, map[string]any{"day": day, "in": begin, "out": end, "reason": reason})
}

func (b branch) at(day money.Day, clock string) (time.Time, bool) {
	if _, ok := workspace.Clock(clock); !ok {
		return time.Time{}, false
	}
	t, err := time.ParseInLocation("2006-01-02 15:04", string(day)+" "+clock, b.zone)
	return t, err == nil
}

func (s Service) SetSettings(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in contract.AttendanceSettingsRequest) error {
	return s.open(ctx, s.DB, c, tenant, business, workspace.Write(access.AttendanceManage), func(ctx context.Context, r *room) error {
		if !r.IsOwner() {
			return problem.Forbidden
		}
		if in.Tolerance < 0 || in.Tolerance > 120 {
			return problem.Field("tolerance", "Isi 0 sampai 120 menit.")
		}
		if r.since == "" {
			if err := Start(ctx, r.Space, business); err != nil {
				return err
			}
		}
		if err := workspace.Changed(r.UpdateAttendanceSettings(ctx, dbgen.UpdateAttendanceSettingsParams{TenantID: tenant, BusinessID: business, Tolerance: int16(in.Tolerance), PhotoRequired: in.PhotoRequired})); err != nil {
			return err
		}
		return r.Audit(ctx, workspace.Change{Action: "attendance.settings", Object: business, Business: &business,
			Before: map[string]any{"tolerance": r.tolerance, "photo_required": r.photo}, After: map[string]any{"tolerance": in.Tolerance, "photo_required": in.PhotoRequired}})
	})
}
