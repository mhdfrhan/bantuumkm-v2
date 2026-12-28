package orders

import (
	"context"
	"encoding/json"
	"errors"
	"net/netip"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/customer"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/workspace"
)

// Booking online. Pembookingnya nggak punya akun, jadi yang dia kirim cuma permintaan yang menahan satu jam. Jadwalnya
// baru dibuat waktu staf menyetujui, lewat jalan yang sama dengan jadwal yang dicatat sendiri.
const (
	bookingPlan     = "booking"
	bookingLink     = "booking.link"
	bookingCodeSize = 26
	bookingAge      = 2 * time.Hour
	slotStep        = 30
	perPhone        = 2
	bookingsWaiting = 40
	shut            = "Tempatnya tutup di hari itu."
)

var (
	noBooking     = problem.New(404, "BOOKING_NOT_FOUND", "Tautannya udah nggak dipakai. Minta yang baru ke tempatnya, ya.")
	bookingClosed = problem.Rule("BOOKING_CLOSED", "Lagi nggak terima booking dari sini. Hubungi tempatnya langsung, ya.")
	slotTaken     = problem.Rule("SLOT_TAKEN", "Jam itu udah nggak kosong. Pilih jam lain, ya.")
	bookingPrice  = problem.Rule("TOTAL_CHANGED", "Harganya barusan berubah. Cek lagi totalnya, ya.")
)

type stretch struct{ from, to time.Time }

// crowd adalah paling banyak berapa yang dilayani bareng di dalam satu rentang.
func crowd(all []stretch, in stretch) (most int) {
	for _, x := range append(slices.Clone(all), in) {
		at := x.from
		if at.Before(in.from) {
			at = in.from
		}
		if !at.Before(in.to) {
			continue
		}
		n := 0
		for _, y := range all {
			if !y.from.After(at) && y.to.After(at) {
				n++
			}
		}
		most = max(most, n)
	}
	return most
}

func bookingLock(outlet uuid.UUID) uuid.UUID {
	return uuid.NewSHA1(outlet, []byte("booking_requests"))
}

func bookingPurpose(tenant, id uuid.UUID) string {
	return "booking.phone:" + tenant.String() + ":" + id.String()
}

// takesBookings berarti cabangnya memang menerima janji. Antrean, kelas, dan paket kunjungan tidak lewat sini.
func takesBookings(p *workspace.Place) bool {
	if p.Outlet.GroupID != "booking" || !p.On("jadwal") {
		return false
	}
	all := p.Flows()
	return len(all) == 0 || slices.ContainsFunc(all, bookable)
}

func bookable(f catalog.Flow) bool {
	return f.Board == "jadwal" && !f.WalkIn && !f.Class && !f.Package
}

func bookingsOpen(p *workspace.Place) error {
	if !takesBookings(p) {
		return problem.Forbidden
	}
	if x := p.Plan.Locked(bookingPlan, p.Business.Template); x != nil {
		return plan.NeedsPlan(x)
	}
	return nil
}

/* Hitungan jam */

// hours adalah aturan booking satu cabang yang sedang dipakai.
type hours struct {
	dbgen.FindBookingSettingsRow
	zone   *time.Location
	gap    time.Duration
	closed []money.Day
}

func (h hours) midnight(d money.Day) (time.Time, error) {
	return time.ParseInLocation("2006-01-02", string(d), h.zone)
}

// opens menjawab apakah harinya bisa dibooking. Yang lewat batas paling jauh dianggap tutup.
func (h hours) opens(d money.Day, now time.Time) bool {
	t, err := h.midnight(d)
	today := now.In(h.zone)
	last := money.DayOf(time.Date(today.Year(), today.Month(), today.Day()+int(h.HorizonDays), 0, 0, 0, 0, h.zone))
	return err == nil && slices.Contains(h.Days, int16(t.Weekday())) && d >= money.DayOf(today) && d <= last && !slices.Contains(h.closed, d)
}

// slot memeriksa satu jam tanpa melihat isinya: jam buka, kelipatannya, dan paling mepetnya.
func (h hours) slot(at time.Time, minutes int16, now time.Time) bool {
	t := at.In(h.zone)
	m := industry.Minutes(t)
	return t.Second() == 0 && t.Nanosecond() == 0 && h.opens(money.DayOf(t), now) && m >= h.Starts && (m-h.Starts)%slotStep == 0 && int(m)+int(minutes) <= int(h.Ends) && !t.Before(now.Add(time.Duration(h.NoticeHours)*time.Hour)) && t.After(now)
}

func (h hours) full(busy []stretch, at time.Time, minutes int16) bool {
	return crowd(busy, stretch{at, at.Add(time.Duration(minutes)*time.Minute + h.gap)}) >= int(h.Capacity)
}

func (h hours) busy(ctx context.Context, q *dbgen.Queries, tenant, outlet, except uuid.UUID, since, until time.Time) ([]stretch, error) {
	rows, err := q.ListBusyTimes(ctx, dbgen.ListBusyTimesParams{TenantID: tenant, OutletID: outlet, SkipID: except, After: time.Now().Add(-bookingAge), Since: since.Add(-h.gap), Until: until.Add(h.gap)})
	out := make([]stretch, len(rows))
	for i, r := range rows {
		out[i] = stretch{r.StartsAt, r.EndsAt.Add(h.gap)}
	}
	return out, err
}

func (h *hours) read(ctx context.Context, q *dbgen.Queries, tenant, outlet uuid.UUID) (err error) {
	if h.FindBookingSettingsRow, err = q.FindBookingSettings(ctx, dbgen.FindBookingSettingsParams{TenantID: tenant, OutletID: outlet}); err != nil {
		return err
	}
	h.closed, err = q.ListBookingClosures(ctx, dbgen.ListBookingClosuresParams{TenantID: tenant, OutletID: outlet, Since: money.DayOf(time.Now().In(h.zone))})
	return err
}

/* Pelanggan */

type booker struct {
	dbgen.FindBookingLinkRow
	owner uuid.UUID
}

func (s Service) booker(ctx context.Context, code string) (x booker, err error) {
	if code = strings.ToUpper(strings.TrimSpace(code)); len(code) != bookingCodeSize {
		return x, noBooking
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		x.FindBookingLinkRow, err = q.FindBookingLink(ctx, s.Box.Fingerprint(bookingLink, code))
		return err
	})
	if err == nil {
		err = s.DB.Public(ctx, x.TenantID, func(q *dbgen.Queries) error {
			id, err := q.FindBusinessOwner(ctx, dbgen.FindBusinessOwnerParams{TenantID: x.TenantID, BusinessID: x.BusinessID})
			if err == nil {
				x.owner = *id
			}
			return err
		})
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return x, noBooking
	}
	return x, err
}

// shop adalah yang dibutuhkan halaman booking: aturan jamnya, layanannya, dan tarif jam ramainya.
type shop struct {
	*workspace.Place
	hours
	services []dbgen.ListBookingServicesRow
	set      product.Set
	peaks    []industry.Peak
}

// price adalah harga satu layanan di satu jam. ok bernilai false kalau layanannya sudah tidak dijual atau tidak dibuka.
func (x shop) price(item, unit uuid.UUID, at time.Time) (n money.Rupiah, y *product.Product, u dbgen.LoadUnitsRow, minutes int16, ok bool) {
	i := slices.IndexFunc(x.services, func(r dbgen.ListBookingServicesRow) bool { return r.ProductID == item && r.UnitID == unit })
	if i < 0 {
		return 0, nil, u, 0, false
	}
	minutes = x.services[i].Minutes
	if y, u, ok = x.set.Unit(item, unit); !ok || !sellable(x.Place, x.set, y, u) {
		return 0, nil, u, minutes, false
	}
	return x.worth(y, u, at, at.Add(time.Duration(minutes)*time.Minute)), y, u, minutes, true
}

func (x shop) worth(y *product.Product, u dbgen.LoadUnitsRow, from, to time.Time) money.Rupiah {
	terms := product.Terms{Today: x.Today()}
	if len(x.peaks) > 0 {
		terms.Surcharge = func(n money.Rupiah) money.Rupiah { return industry.Surcharge(n, x.peaks, from, to, x.zone) }
	}
	n, _ := y.Price(u, 1000, terms)
	return x.due(n)
}

// due adalah harga yang dilihat pelanggan, sudah termasuk pajaknya. Harga yang kebesaran buat dihitung ditolak lagi waktu pesanannya dibuat.
func (x shop) due(n money.Rupiah) money.Rupiah {
	if all, err := dueOf(x.Place, "jadwal", n); err == nil {
		return all
	}
	return n
}

func (s Service) shop(ctx context.Context, p *workspace.Place) (x shop, err error) {
	x.Place, x.zone = p, p.Zone()
	setup, err := (&work{Service: s, p: p}).setup(ctx)
	if err != nil {
		return x, err
	}
	x.peaks, x.gap = setup.Peaks, time.Duration(setup.GapMinutes)*time.Minute
	if err := x.read(ctx, p.Queries, p.Tenant, p.Outlet.ID); err != nil {
		return x, err
	}
	if x.services, err = p.ListBookingServices(ctx, dbgen.ListBookingServicesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID}); err != nil {
		return x, err
	}
	ids := make([]uuid.UUID, len(x.services))
	for i, r := range x.services {
		ids[i] = r.ProductID
	}
	x.set, err = product.Load(ctx, p, ids)
	return x, err
}

// visit membaca usahanya dengan izin pemiliknya, dan cuma membaca. Semua sebab tutup dijawab sama.
func (s Service) visit(ctx context.Context, code string, c workspace.Caller, fn func(context.Context, shop) error) (b booker, err error) {
	if b, err = s.booker(ctx, code); err != nil {
		return b, err
	}
	c.User = b.owner
	err = workspace.OpenOutlet(ctx, s.DB, c, workspace.At{Tenant: b.TenantID, Business: b.BusinessID, Outlet: b.OutletID}, workspace.Read(access.CatalogRead), func(ctx context.Context, p *workspace.Place) error {
		if bookingsOpen(p) != nil || p.Writable() != nil {
			return bookingClosed
		}
		x, err := s.shop(ctx, p)
		if errors.Is(err, pgx.ErrNoRows) || closed(err) || err == nil && !x.IsOpen {
			return bookingClosed
		}
		if err != nil {
			return err
		}
		return fn(ctx, x)
	})
	if errors.Is(err, access.ErrNotFound) || errors.Is(err, problem.Forbidden) {
		return b, noBooking
	}
	return b, err
}

func (s Service) BookingPage(ctx context.Context, c workspace.Caller, code string) (out contract.BookingPage, err error) {
	out.Days, out.Services = []string{}, []contract.BookingService{}
	_, err = s.visit(ctx, code, c, func(_ context.Context, x shop) error {
		out.Business, out.Outlet, out.Timezone, out.Terms = x.Business.Name, x.Outlet.Name, x.zone.String(), x.Terms
		if x.Business.TaxRate > 0 {
			out.TaxName = &x.Business.TaxName
		}
		for _, r := range x.services {
			y, u, ok := x.set.Unit(r.ProductID, r.UnitID)
			if ok && sellable(x.Place, x.set, y, u) {
				n, _ := y.Price(u, 1000, product.Terms{Today: x.Today()})
				out.Services = append(out.Services, contract.BookingService{ProductId: r.ProductID, UnitId: r.UnitID, Name: y.Name, Unit: u.Name, Price: x.due(n), Minutes: int32(r.Minutes)})
			}
		}
		now := time.Now()
		today := now.In(x.zone)
		for i := range int(x.HorizonDays) + 1 {
			if d := money.DayOf(time.Date(today.Year(), today.Month(), today.Day()+i, 0, 0, 0, 0, x.zone)); x.opens(d, now) {
				out.Days = append(out.Days, string(d))
			}
		}
		return nil
	})
	return out, err
}

func (s Service) BookingSlots(ctx context.Context, c workspace.Caller, in contract.BookingSlotsRequest) (out contract.BookingSlots, err error) {
	out.Items = []contract.BookingSlot{}
	day, err := money.ParseDay(in.Day)
	if err != nil {
		return out, problem.Field("day", "Pilih harinya dulu.")
	}
	_, err = s.visit(ctx, in.Code, c, func(ctx context.Context, x shop) error {
		start, err := x.midnight(day)
		if err != nil {
			return problem.Field("day", "Pilih harinya dulu.")
		}
		if _, _, _, _, ok := x.price(in.ProductId, in.UnitId, start); !ok {
			return problem.Field("product_id", "Layanan ini lagi nggak dibuka. Pilih yang lain, ya.")
		}
		now := time.Now()
		if !x.opens(day, now) {
			return nil
		}
		busy, err := x.busy(ctx, x.Queries, x.Tenant, x.Outlet.ID, uuid.Nil, start, start.AddDate(0, 0, 1))
		if err != nil {
			return err
		}
		for m := x.Starts; m < x.Ends; m += slotStep {
			at := time.Date(start.Year(), start.Month(), start.Day(), int(m/60), int(m%60), 0, 0, x.zone)
			n, _, _, minutes, _ := x.price(in.ProductId, in.UnitId, at)
			if x.slot(at, minutes, now) {
				out.Items = append(out.Items, contract.BookingSlot{At: at, Free: !x.full(busy, at, minutes), Price: n})
			}
		}
		return nil
	})
	return out, err
}

func bookingState(r dbgen.FindBookingRequestRow) contract.BookingState {
	out := contract.BookingState{Id: r.ID, Status: contract.BookingStateStatus(r.Status), Service: r.Service, StartsAt: r.StartsAt, EndsAt: r.EndsAt, Total: r.Total, Reason: r.Reason}
	switch {
	case r.Status == "pending" && time.Since(r.CreatedAt) > bookingAge:
		out.Status = "expired"
	case r.Cancelled:
		// Alasan pembatalannya catatan dalam, jadi tidak ikut dikirim ke luar.
		out.Status = "cancelled"
	}
	return out
}

func (s Service) Booking(ctx context.Context, code string, id uuid.UUID) (out contract.BookingState, err error) {
	x, err := s.booker(ctx, code)
	if err != nil {
		return out, err
	}
	err = s.DB.Public(ctx, x.TenantID, func(q *dbgen.Queries) error {
		r, err := q.FindBookingRequest(ctx, dbgen.FindBookingRequestParams{TenantID: x.TenantID, OutletID: x.OutletID, ID: id})
		if errors.Is(err, pgx.ErrNoRows) {
			return access.ErrNotFound
		}
		out = bookingState(r)
		return err
	})
	return out, err
}

// SendBooking menyimpan permintaannya tanpa mengunci cabangnya, jadi orang iseng tidak bisa membuat kasir antre. Dua orang
// yang merebut jam yang sama antre di kunci bookingnya sendiri, dan jamnya dihitung lagi sesudah gilirannya.
func (s Service) SendBooking(ctx context.Context, c workspace.Caller, ip netip.Addr, in contract.SendBookingRequest) (out contract.BookingState, err error) {
	f := workspace.Form{}
	name := f.Text("name", in.Name, 60, "Isi dulu namamu.")
	note := f.Text("note", in.Note, 200, "")
	phone, bad := identity.NormalizePhone(in.Phone)
	if bad != nil {
		f.Wrong("phone", "Nomor WA-nya belum benar.")
	}
	if in.Id == uuid.Nil {
		f.Wrong("id", "Muat ulang halamannya, ya.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	b, err := s.booker(ctx, in.Code)
	if err != nil {
		return out, err
	}
	if _, err := s.Guard.Attempt(ctx, "booking", b.OutletID.String(), ip); err != nil {
		return out, err
	}
	// Kiriman ulang karena sinyal putus dijawab dengan yang sudah tersimpan.
	if had, err := s.Booking(ctx, in.Code, in.Id); err == nil || !errors.Is(err, access.ErrNotFound) {
		return had, err
	}
	row := dbgen.InsertBookingRequestParams{TenantID: b.TenantID, BusinessID: b.BusinessID, OutletID: b.OutletID, ID: in.Id, ProductID: in.ProductId, UnitID: in.UnitId, Name: name, Note: note, StartsAt: in.StartsAt,
		SealedPhone: s.Box.Seal(bookingPurpose(b.TenantID, in.Id), []byte(phone)), PhoneKey: s.Box.Fingerprint("booking.phone:"+b.OutletID.String(), phone)}
	var rule hours
	var minutes int16
	if _, err = s.visit(ctx, in.Code, c, func(_ context.Context, x shop) error {
		total, y, u, m, ok := x.price(in.ProductId, in.UnitId, in.StartsAt)
		if !ok {
			return problem.Field("product_id", "Layanan ini lagi nggak dibuka. Pilih yang lain, ya.")
		}
		if total.String() != in.Total {
			return bookingPrice
		}
		row.Service, row.Total, row.EndsAt = serviceName(y, u), total, in.StartsAt.Add(time.Duration(m)*time.Minute)
		rule, minutes = x.hours, m
		return nil
	}); err != nil {
		return out, err
	}
	err = s.DB.Public(ctx, b.TenantID, func(q *dbgen.Queries) error {
		if err := q.LockPlace(ctx, bookingLock(b.OutletID)); err != nil {
			return err
		}
		if _, err := q.FindBookingRequest(ctx, dbgen.FindBookingRequestParams{TenantID: b.TenantID, OutletID: b.OutletID, ID: in.Id}); err == nil || !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		// Aturannya dibaca lagi di bawah kunci, jadi hari yang barusan ditutup langsung berlaku.
		if err := rule.read(ctx, q, b.TenantID, b.OutletID); err != nil {
			return err
		}
		if !rule.IsOpen {
			return bookingClosed
		}
		if !rule.slot(in.StartsAt, minutes, time.Now()) {
			return slotTaken
		}
		busy, err := rule.busy(ctx, q, b.TenantID, b.OutletID, in.Id, in.StartsAt, row.EndsAt)
		if err != nil {
			return err
		}
		if rule.full(busy, in.StartsAt, minutes) {
			return slotTaken
		}
		n, err := q.CountBookingRequests(ctx, dbgen.CountBookingRequestsParams{TenantID: b.TenantID, OutletID: b.OutletID, PhoneKey: row.PhoneKey, After: time.Now().Add(-bookingAge)})
		if err != nil {
			return err
		}
		if n.SamePhone >= perPhone {
			return problem.Rule("TOO_MANY", "Nomor ini masih punya 2 permintaan yang nunggu. Tunggu dijawab dulu, ya.")
		}
		if n.Outlet >= bookingsWaiting {
			return problem.Rule("TOO_MANY", "Permintaannya lagi banyak banget. Coba lagi nanti, ya.")
		}
		if err := q.ForgetBookingPhones(ctx, dbgen.ForgetBookingPhonesParams{TenantID: b.TenantID, OutletID: b.OutletID}); err != nil {
			return err
		}
		return q.InsertBookingRequest(ctx, row)
	})
	if err != nil {
		return out, err
	}
	return s.Booking(ctx, in.Code, in.Id)
}

func serviceName(y *product.Product, u dbgen.LoadUnitsRow) string {
	if len(y.Units) > 1 {
		return y.Name + ", " + u.Name
	}
	return y.Name
}

/* Staf */

func (s Service) bookingCode(tenant, outlet uuid.UUID, generation int32) string {
	raw, _ := json.Marshal([]any{tenant, outlet, generation})
	return s.Box.Derive("booking", string(raw), bookingCodeSize)
}

func (s Service) bookingPhone(p *workspace.Place, id uuid.UUID, sealed []byte) (*string, error) {
	if sealed == nil || p.Level("jadwal") < access.Edit {
		return nil, nil
	}
	raw, err := s.Box.Open(bookingPurpose(p.Tenant, id), sealed)
	n := string(raw)
	return &n, err
}

func (s Service) bookings(ctx context.Context, p *workspace.Place) (out contract.Bookings, err error) {
	out.Items, out.ClosedDays = []contract.BookingView{}, []string{}
	x, err := s.shop(ctx, p)
	if errors.Is(err, pgx.ErrNoRows) {
		return out, nil
	}
	if err != nil {
		return out, err
	}
	for _, d := range x.closed {
		out.ClosedDays = append(out.ClosedDays, string(d))
	}
	set := contract.BookingSettings{Open: x.IsOpen, From: industry.ClockOf(x.Starts), To: industry.ClockOf(x.Ends), Capacity: int32(x.Capacity), NoticeHours: int32(x.NoticeHours), HorizonDays: int32(x.HorizonDays), Terms: x.Terms, Version: x.Version,
		Days: ints(x.Days), Services: []contract.BookingServiceInput{}}
	for _, r := range x.services {
		set.Services = append(set.Services, contract.BookingServiceInput{ProductId: r.ProductID, UnitId: r.UnitID, Minutes: int32(r.Minutes)})
	}
	out.Settings = &set
	if manages(p) == nil {
		n, err := p.LastBookingLink(ctx, dbgen.LastBookingLinkParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return out, err
		}
		if n.Live > 0 {
			code := s.bookingCode(p.Tenant, p.Outlet.ID, n.Live)
			out.Code = &code
		}
	}
	rows, err := p.ListBookingRequests(ctx, dbgen.ListBookingRequestsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, After: time.Now().Add(-bookingAge)})
	if err != nil {
		return out, err
	}
	ids := []uuid.UUID{}
	for _, r := range rows {
		if r.Status == "pending" {
			ids = append(ids, r.ProductID)
		}
	}
	now, err := product.Load(ctx, p, ids)
	if err != nil {
		return out, err
	}
	for _, r := range rows {
		v := contract.BookingView{Id: r.ID, Status: contract.BookingViewStatus(r.Status), Service: r.Service, Name: r.Name, Note: r.Note, StartsAt: r.StartsAt, EndsAt: r.EndsAt, Total: r.Total, At: r.CreatedAt, Reason: r.Reason, Decider: r.Decider, OrderId: r.OrderID}
		if v.Phone, err = s.bookingPhone(p, r.ID, r.SealedPhone); err != nil {
			return out, err
		}
		if y, u, ok := now.Unit(r.ProductID, r.UnitID); ok && r.Status == "pending" && sellable(p, now, y, u) {
			n := x.worth(y, u, r.StartsAt, r.EndsAt)
			v.CurrentTotal = &n
		}
		out.Items = append(out.Items, v)
	}
	return out, nil
}

func (s Service) Bookings(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.Bookings, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OrdersRead), func(ctx context.Context, p *workspace.Place) error {
		if err := bookingsOpen(p); err != nil {
			return err
		}
		// Yang cuma memegang jadwalnya sendiri tidak ikut mengurus permintaan orang.
		if p.Level("jadwal") < access.Edit {
			return problem.Forbidden
		}
		out, err = s.bookings(ctx, p)
		return err
	})
	return out, err
}

func within(f workspace.Form, key string, n, low, high int32, message string) int16 {
	if n < low || n > high {
		f.Wrong(key, message)
		return int16(low)
	}
	return int16(n)
}

func (s Service) SetBookings(ctx context.Context, c workspace.Caller, at workspace.At, in contract.BookingSettingsRequest) (out contract.Bookings, err error) {
	f := workspace.Form{}
	days, from, to, ok := span(in.Days, in.From, in.To)
	if !ok {
		f.Wrong("from", "Pilih harinya, terus isi jam buka dan tutupnya.")
	}
	capacity := within(f, "capacity", in.Capacity, 1, 50, "Isi 1 sampai 50 orang.")
	notice := within(f, "notice_hours", in.NoticeHours, 0, 72, "Isi 0 sampai 72 jam.")
	horizon := within(f, "horizon_days", in.HorizonDays, 1, 60, "Isi 1 sampai 60 hari.")
	terms := f.Text("terms", in.Terms, 300, "")
	if in.Open && len(in.Services) == 0 {
		f.Wrong("services", "Pilih minimal satu layanan.")
	}
	rows := make([]dbgen.InsertBookingServicesParams, len(in.Services))
	seen := map[[2]uuid.UUID]bool{}
	for i, x := range in.Services {
		k := [2]uuid.UUID{x.ProductId, x.UnitId}
		if seen[k] {
			f.Wrong("services", "Ada layanan yang kepilih dua kali.")
		}
		seen[k] = true
		if ok && (x.Minutes < 10 || x.Minutes > 720 || int(x.Minutes) > int(to-from)) {
			f.Wrong("services", "Lamanya 10 sampai 720 menit, dan nggak boleh lebih dari jam bukanya.")
		}
		rows[i] = dbgen.InsertBookingServicesParams{TenantID: at.Tenant, OutletID: at.Outlet, Position: int16(i), ProductID: x.ProductId, UnitID: x.UnitId, Minutes: int16(min(max(x.Minutes, 10), 720))}
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := manages(p); err != nil {
			return err
		}
		// Menutup selalu boleh, juga sesudah turun paket.
		if err := bookingsOpen(p); err != nil && (in.Open || errors.Is(err, problem.Forbidden)) {
			return err
		}
		ids := make([]uuid.UUID, len(rows))
		for i, r := range rows {
			ids[i] = r.ProductID
		}
		set, err := product.Load(ctx, p, ids)
		if err != nil {
			return err
		}
		for _, r := range rows {
			if y, _, ok := set.Unit(r.ProductID, r.UnitID); !ok || !y.Live() || y.Row.Kind != "service" {
				return problem.Field("services", "Pilih jasa yang masih dijual di cabang ini.")
			}
		}
		if err := p.LockPlace(ctx, bookingLock(p.Outlet.ID)); err != nil {
			return err
		}
		var n int64
		if in.ExpectedVersion == 0 {
			n, err = p.InsertBookingSettings(ctx, dbgen.InsertBookingSettingsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, IsOpen: in.Open, Days: days, Starts: from, Ends: to, Capacity: capacity, NoticeHours: notice, HorizonDays: horizon, Terms: terms})
		} else {
			n, err = p.UpdateBookingSettings(ctx, dbgen.UpdateBookingSettingsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, IsOpen: in.Open, Days: days, Starts: from, Ends: to, Capacity: capacity, NoticeHours: notice, HorizonDays: horizon, Terms: terms, ExpectedVersion: in.ExpectedVersion})
		}
		if err := workspace.Changed(n, err); err != nil {
			return err
		}
		if err := p.ClearBookingServices(ctx, dbgen.ClearBookingServicesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID}); err != nil {
			return err
		}
		if err := workspace.Run(p.InsertBookingServices(ctx, rows).Exec); err != nil {
			return err
		}
		if last, err := p.LastBookingLink(ctx, dbgen.LastBookingLinkParams{TenantID: p.Tenant, OutletID: p.Outlet.ID}); err != nil {
			return err
		} else if last.Live == 0 {
			if err := s.linkBooking(ctx, p, last.Last+1); err != nil {
				return err
			}
		}
		if err := p.Log(ctx, "booking.settings", p.Outlet.ID, nil, map[string]any{"open": in.Open, "services": len(rows), "capacity": capacity}); err != nil {
			return err
		}
		out, err = s.bookings(ctx, p)
		return err
	})
	return out, err
}

func (s Service) linkBooking(ctx context.Context, p *workspace.Place, next int32) error {
	return p.InsertBookingLink(ctx, dbgen.InsertBookingLinkParams{CodeHash: s.Box.Fingerprint(bookingLink, s.bookingCode(p.Tenant, p.Outlet.ID, next)), TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, Generation: next})
}

func (s Service) RenewBookingLink(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.Bookings, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := manages(p); err != nil {
			return err
		}
		if err := bookingsOpen(p); err != nil {
			return err
		}
		last, err := p.LastBookingLink(ctx, dbgen.LastBookingLinkParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return err
		}
		if last.Last == 0 {
			return problem.Rule("NOT_READY", "Atur dulu jam dan layanannya, baru ada tautannya.")
		}
		if err := p.RevokeBookingLink(ctx, dbgen.RevokeBookingLinkParams{TenantID: p.Tenant, OutletID: p.Outlet.ID}); err != nil {
			return err
		}
		if err := s.linkBooking(ctx, p, last.Last+1); err != nil {
			return err
		}
		if err := p.Log(ctx, "booking.link", p.Outlet.ID, nil, nil); err != nil {
			return err
		}
		out, err = s.bookings(ctx, p)
		return err
	})
	return out, err
}

// answers memeriksa yang boleh menjawab permintaan orang.
func answers(p *workspace.Place) error {
	if p.Level("jadwal") < access.Edit {
		return problem.Forbidden
	}
	return bookingsOpen(p)
}

func bookingWaiting(ctx context.Context, p *workspace.Place, id uuid.UUID) (r dbgen.FindBookingRequestRow, err error) {
	r, err = p.FindBookingRequest(ctx, dbgen.FindBookingRequestParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
	if errors.Is(err, pgx.ErrNoRows) {
		return r, access.ErrNotFound
	}
	if err == nil && r.Status != "pending" {
		err = problem.Rule("ALREADY_DONE", "Permintaan ini udah dijawab.")
	}
	return r, err
}

func (s Service) ApproveBooking(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.ApproveBookingRequest) (out contract.BookingResult, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := answers(p); err != nil {
			return err
		}
		if err := p.LockPlace(ctx, bookingLock(p.Outlet.ID)); err != nil {
			return err
		}
		r, err := bookingWaiting(ctx, p, id)
		if err != nil {
			return err
		}
		if time.Since(r.CreatedAt) > bookingAge {
			return problem.Rule("TOO_LATE", "Udah lewat 2 jam, jadi jamnya udah dilepas. Hubungi pelanggannya, terus catat sendiri di kalender.")
		}
		if r.StartsAt.Before(time.Now()) {
			return problem.Rule("TOO_LATE", "Jamnya udah lewat. Tolak aja, terus kabari pelanggannya.")
		}
		x, err := s.shop(ctx, p)
		if err != nil {
			return err
		}
		busy, err := x.busy(ctx, p.Queries, p.Tenant, p.Outlet.ID, id, r.StartsAt, r.EndsAt)
		if err != nil {
			return err
		}
		if x.full(busy, r.StartsAt, int16(r.EndsAt.Sub(r.StartsAt)/time.Minute)) {
			return problem.Rule("SLOT_TAKEN", "Jam itu udah keisi jadwal lain. Geser jadwalnya dulu, atau tolak permintaan ini.")
		}
		details := map[string]string{}
		if in.Place != nil && *in.Place != "" {
			details["ruangan"] = *in.Place
		}
		title := r.Service
		if r.Note != "" {
			title = workspace.Cut(title+" ("+r.Note+")", 120)
		}
		var flow *string
		if i := slices.IndexFunc(p.Flows(), bookable); i >= 0 {
			flow = &p.Flows()[i].Key
		}
		order, err := s.add(ctx, p, contract.AddOrderRequest{Module: "jadwal", Flow: flow, Customer: r.Name, Title: title, StartsAt: &r.StartsAt, EndsAt: &r.EndsAt, AssigneeId: in.AssigneeId, Details: &details,
			Lines: &[]contract.CartLine{{ProductId: r.ProductID, UnitId: r.UnitID, Quantity: "1"}}}, true)
		if err != nil {
			return err
		}
		made, err := s.row(ctx, p, order)
		if err != nil {
			return err
		}
		if made.Total.String() != in.Total {
			return bookingPrice
		}
		me := p.Me()
		n, err := p.DecideBookingRequest(ctx, dbgen.DecideBookingRequestParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Status: "approved", DecidedBy: &me, OrderID: &order})
		if err := workspace.Changed(n, err); err != nil {
			return err
		}
		out.OrderId = order
		return p.Log(ctx, "booking.approve", id, nil, map[string]any{"name": r.Name, "number": made.Number})
	})
	return out, err
}

func (s Service) turnDown(ctx context.Context, p *workspace.Place, id uuid.UUID, reason string) error {
	me := p.Me()
	return workspace.Changed(p.DecideBookingRequest(ctx, dbgen.DecideBookingRequestParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id, Status: "rejected", DecidedBy: &me, Reason: &reason}))
}

func (s Service) RejectBooking(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.RejectPurchaseRequest) error {
	f := workspace.Form{}
	reason := f.Text("note", in.Note, 160, "Kasih tahu alasannya, pelanggannya bakal baca.")
	if err := f.Err(); err != nil {
		return err
	}
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := answers(p); err != nil {
			return err
		}
		r, err := bookingWaiting(ctx, p, id)
		if err != nil {
			return err
		}
		if err := s.turnDown(ctx, p, id, reason); err != nil {
			return err
		}
		return p.Log(ctx, "booking.reject", id, nil, map[string]any{"name": r.Name, "reason": reason})
	})
}

// CloseBookingDay menutup satu hari. Yang belum bayar dibatalkan, sisanya cuma didaftar supaya uang dan jatahnya tidak salah hitung.
func (s Service) CloseBookingDay(ctx context.Context, c workspace.Caller, at workspace.At, in contract.BookingClosureRequest) (out contract.BookingClosure, err error) {
	out.Items = []contract.BookingNotice{}
	day, bad := money.ParseDay(in.Day)
	f := workspace.Form{}
	if bad != nil {
		f.Wrong("day", "Pilih harinya dulu.")
	}
	reason := f.Text("reason", in.Reason, 160, "")
	if err := f.Err(); err != nil {
		return out, err
	}
	if reason == "" {
		reason = shut
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if err := manages(p); err != nil {
			return err
		}
		if err := bookingsOpen(p); err != nil {
			return err
		}
		if day < p.Today() {
			return problem.Field("day", "Harinya udah lewat.")
		}
		if err := p.LockPlace(ctx, bookingLock(p.Outlet.ID)); err != nil {
			return err
		}
		if _, err := p.FindBookingSettings(ctx, dbgen.FindBookingSettingsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID}); errors.Is(err, pgx.ErrNoRows) {
			return problem.Rule("NOT_READY", "Atur dulu jam dan layanannya, baru bisa tutup satu hari.")
		} else if err != nil {
			return err
		}
		if !in.Closed {
			if err := p.OpenBookingDay(ctx, dbgen.OpenBookingDayParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Day: day}); err != nil {
				return err
			}
			return p.Log(ctx, "booking.open_day", p.Outlet.ID, nil, map[string]any{"name": string(day)})
		}
		if err := p.CloseBookingDay(ctx, dbgen.CloseBookingDayParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Day: day}); err != nil {
			return err
		}
		start, err := time.ParseInLocation("2006-01-02", string(day), p.Zone())
		if err != nil {
			return err
		}
		end := start.AddDate(0, 0, 1)
		waiting, err := p.ListWaitingBookings(ctx, dbgen.ListWaitingBookingsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, After: time.Now().Add(-bookingAge), Since: start, Until: end})
		if err != nil {
			return err
		}
		for _, r := range waiting {
			if err := s.turnDown(ctx, p, r.ID, reason); err != nil {
				return err
			}
			phone, err := s.bookingPhone(p, r.ID, r.SealedPhone)
			if err != nil {
				return err
			}
			out.Items = append(out.Items, contract.BookingNotice{Name: r.Name, Phone: phone, Title: r.Service, StartsAt: r.StartsAt, Cancelled: true})
		}
		orders, err := p.ListDayOrders(ctx, dbgen.ListDayOrdersParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Since: start, Until: end})
		if err != nil {
			return err
		}
		for _, o := range orders {
			x := contract.BookingNotice{Name: o.Name, Title: o.Title, StartsAt: o.StartsAt}
			if o.BookingID != nil {
				if x.Phone, err = s.bookingPhone(p, *o.BookingID, o.SealedPhone); err != nil {
					return err
				}
			} else if o.SealedContact != nil && p.Can(access.CustomersRead) {
				n, err := customer.Phone(s.Box, p, *o.CustomerID, o.SealedContact)
				if err != nil {
					return err
				}
				if n != "" {
					x.Phone = &n
				}
			}
			w, err := s.load(ctx, p, o.ID)
			if err != nil {
				return err
			}
			if o.Paid == 0 && o.SaleID == nil && !o.InClass && !w.pack() && !w.reached("Hadir") {
				if err := w.cancel(ctx, contract.CancelOrderRequest{Reason: reason}); err != nil {
					return err
				}
				if err := w.save(ctx); err != nil {
					return err
				}
				x.Cancelled = true
			}
			out.Items = append(out.Items, x)
		}
		return p.Log(ctx, "booking.close_day", p.Outlet.ID, nil, map[string]any{"name": string(day), "reason": reason, "told": len(out.Items)})
	})
	return out, err
}
