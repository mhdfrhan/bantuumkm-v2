//go:build integration

package integration

import (
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func (s shop) bookings() contract.Bookings {
	s.t.Helper()
	return read[contract.Bookings](s.t, s.do("GET", "/bookings", nil))
}

func (s shop) agree(c client, id uuid.UUID, body m) *httptest.ResponseRecorder {
	return s.as(c, "POST", "/bookings/"+id.String()+"/approve", body)
}

func bookingRule(capacity int, version int32, services ...m) m {
	return m{"open": true, "days": []int{0, 1, 2, 3, 4, 5, 6}, "from": "09:00", "to": "17:00", "capacity": capacity, "notice_hours": 1, "horizon_days": 14, "terms": "Telat 15 menit, jamnya dilepas.", "services": services, "expected_version": version}
}

func TestOnlineBookings(t *testing.T) {
	s := newShop(t, "barber", 1).open("0")
	cut := s.add("Potong rambut", "orang", "50000", "", m{"kind": "service"})
	other := s.add("Semir", "orang", "90000", "", m{"kind": "service"})
	goods := s.add("Pomade", "pcs", "70000", "5", nil)
	service := m{"product_id": cut.Id, "unit_id": cut.Units[0].Id, "minutes": 60}
	passed(t, s.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	want(t, "paket Mulai", s.do("PUT", "/bookings/settings", bookingRule(1, 0, service)), 403, "PLAN_REQUIRED")
	s = s.grown()
	want(t, "bukan jasa", s.do("PUT", "/bookings/settings", bookingRule(1, 0, m{"product_id": goods.Id, "unit_id": goods.Units[0].Id, "minutes": 60})), 400, "INVALID_INPUT")
	want(t, "tanpa layanan", s.do("PUT", "/bookings/settings", bookingRule(1, 0)), 400, "INVALID_INPUT")
	want(t, "kelamaan", s.do("PUT", "/bookings/settings", bookingRule(1, 0, m{"product_id": cut.Id, "unit_id": cut.Units[0].Id, "minutes": 600})), 400, "INVALID_INPUT")
	b := read[contract.Bookings](t, s.do("PUT", "/bookings/settings", bookingRule(1, 0, service)))
	want(t, "versi basi", s.do("PUT", "/bookings/settings", bookingRule(1, 0, service)), 409, "VERSION_CONFLICT")
	code := *b.Code

	zone, _ := time.LoadLocation(read[contract.BookingPage](t, guest("POST", "/v1/booking-page", m{"code": code})).Timezone)
	day := time.Now().In(zone).AddDate(0, 0, 2)
	hour := func(h, minute int) time.Time {
		return time.Date(day.Year(), day.Month(), day.Day(), h, minute, 0, 0, zone)
	}
	date := day.Format("2006-01-02")
	page := read[contract.BookingPage](t, guest("POST", "/v1/booking-page", m{"code": strings.ToLower(code)}))
	is(t, "halamannya", []any{len(page.Services), page.Services[0].Name, page.Services[0].Price, page.Services[0].Minutes, page.Terms}, []any{1, "Potong rambut", "50000", 60, "Telat 15 menit, jamnya dilepas."})
	want(t, "kode asal", guest("POST", "/v1/booking-page", m{"code": strings.Repeat("A", 26)}), 404, "BOOKING_NOT_FOUND")
	slots := func() map[string]bool {
		out := map[string]bool{}
		for _, x := range read[contract.BookingSlots](t, guest("POST", "/v1/booking-slots", m{"code": code, "product_id": cut.Id, "unit_id": cut.Units[0].Id, "day": date})).Items {
			out[x.At.In(zone).Format("15:04")] = x.Free
		}
		return out
	}
	free := slots()
	is(t, "jam yang ditawarkan", []any{len(free), free["09:00"], free["16:00"], free["16:30"]}, []any{15, true, true, false})

	ask := func(id uuid.UUID, at time.Time, phone string, extra m) *httptest.ResponseRecorder {
		x := m{"code": code, "id": id, "product_id": cut.Id, "unit_id": cut.Units[0].Id, "starts_at": at, "name": "Budi", "phone": phone, "note": "", "total": "50000"}
		for k, v := range extra {
			x[k] = v
		}
		return guest("POST", "/v1/bookings", x)
	}
	for name, x := range map[string]struct {
		at    time.Time
		extra m
		code  string
	}{
		"jam lampau":       {hour(10, 0).AddDate(0, 0, -3), nil, "SLOT_TAKEN"},
		"kejauhan":         {hour(10, 0).AddDate(0, 0, 30), nil, "SLOT_TAKEN"},
		"sebelum buka":     {hour(8, 0), nil, "SLOT_TAKEN"},
		"lewat tutup":      {hour(16, 30), nil, "SLOT_TAKEN"},
		"jam ganjil":       {hour(10, 7), nil, "SLOT_TAKEN"},
		"harga sendiri":    {hour(10, 0), m{"total": "1"}, "TOTAL_CHANGED"},
		"layanan tertutup": {hour(10, 0), m{"product_id": other.Id, "unit_id": other.Units[0].Id, "total": "90000"}, "INVALID_INPUT"},
		"nomor ngawur":     {hour(10, 0), m{"phone": "abc"}, "INVALID_INPUT"},
		"tanpa nama":       {hour(10, 0), m{"name": " "}, "INVALID_INPUT"},
	} {
		status := 422
		if x.code == "INVALID_INPUT" {
			status = 400
		}
		want(t, name, ask(uuid.New(), x.at, newPhone(), x.extra), status, x.code)
	}
	is(t, "nggak ada yang nyangkut", len(s.bookings().Items), 0)

	// Enam orang merebut jam yang sama, cuma satu yang dapat.
	ids := make([]uuid.UUID, 6)
	won := -1
	for i, w := range together(6, func(i int) *httptest.ResponseRecorder {
		ids[i] = uuid.New()
		return ask(ids[i], hour(10, 0), newPhone(), nil)
	}) {
		if w.Code == 200 {
			if won >= 0 {
				t.Error("dua orang dapat jam yang sama")
			}
			won = i
		} else {
			want(t, "yang kalah", w, 422, "SLOT_TAKEN")
		}
	}
	if won < 0 {
		t.Fatal("nggak ada yang dapat")
	}
	id := ids[won]
	is(t, "kiriman ulang", read[contract.BookingState](t, ask(id, hour(10, 0), newPhone(), nil)).Id, id)
	free = slots()
	is(t, "jamnya ketahan", []any{free["09:00"], free["09:30"], free["10:00"], free["10:30"], free["11:00"]}, []any{true, false, false, false, true})
	list := s.bookings()
	is(t, "permintaannya", []any{len(list.Items), list.Items[0].Status, *list.Items[0].CurrentTotal, list.Items[0].Phone != nil}, []any{1, "pending", "50000", true})
	is(t, "nomornya terkunci", scalar[int](t, `SELECT count(*) FROM booking_requests WHERE tenant_id = $1 AND position($2::bytea in sealed_phone) > 0`, s.tenant, []byte(*list.Items[0].Phone)), 0)
	for _, w := range []*httptest.ResponseRecorder{guest("POST", "/v1/booking-page", m{"code": code}), guest("POST", "/v1/booking-slots", m{"code": code, "product_id": cut.Id, "unit_id": cut.Units[0].Id, "day": date}), guest("POST", "/v1/bookings/status", m{"code": code, "id": id})} {
		if strings.Contains(w.Body.String(), "Budi") || strings.Contains(w.Body.String(), "+62") {
			t.Error("nama atau nomor orang bocor:", w.Body)
		}
	}
	rival := newShop(t, "barber", 1).open("0").grown()
	want(t, "usaha lain menyetujui", rival.agree(rival.client, id, m{"total": "50000"}), 404, "NOT_FOUND")

	// Pelanggan lama yang namanya sama tidak ikut kesambung.
	read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Budi", "phone": newPhone()}))
	want(t, "total beda", s.agree(s.client, id, m{"total": "1"}), 422, "TOTAL_CHANGED")
	is(t, "yang gagal nggak nyisain jadwal", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1`, s.tenant), 0)
	codes := map[int]int{}
	for _, w := range together(4, func(int) *httptest.ResponseRecorder { return s.agree(s.client, id, m{"total": "50000"}) }) {
		codes[w.Code]++
	}
	is(t, "disetujui sekali", codes, map[int]int{200: 1, 422: 3})
	is(t, "jadwalnya satu, tanpa pelanggan lama", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1 AND module = 'jadwal' AND customer_name = 'Budi' AND customer_id IS NULL AND total = 50000 AND paid = 0`, s.tenant), 1)
	force(t, `UPDATE orders SET hold_until = now() - interval '1 minute' WHERE tenant_id = $1`, s.tenant)
	is(t, "tetap penuh walau nunggu uang muka", slots()["10:00"], false)

	// Satu nomor paling banyak dua yang menunggu.
	phone := newPhone()
	first, second := uuid.New(), uuid.New()
	passed(t, ask(first, hour(11, 0), phone, nil))
	passed(t, ask(second, hour(12, 0), "0"+phone[3:], nil))
	want(t, "nomor yang sama", ask(uuid.New(), hour(13, 0), phone, nil), 422, "TOO_MANY")
	want(t, "tolak tanpa alasan", s.do("POST", "/bookings/"+first.String()+"/reject", m{"note": " "}), 400, "INVALID_INPUT")
	passed(t, s.do("POST", "/bookings/"+first.String()+"/reject", m{"note": "Kapsternya izin"}))
	x := read[contract.BookingState](t, guest("POST", "/v1/bookings/status", m{"code": code, "id": first}))
	is(t, "alasannya kebaca", []any{x.Status, *x.Reason, slots()["11:00"]}, []any{"rejected", "Kapsternya izin", true})
	force(t, `UPDATE booking_requests SET created_at = now() - interval '121 minutes' WHERE id = $1`, second)
	is(t, "yang kelamaan dilepas", []any{slots()["12:00"], read[contract.BookingState](t, guest("POST", "/v1/bookings/status", m{"code": code, "id": second})).Status}, []any{true, "expired"})
	want(t, "setujui yang kelamaan", s.agree(s.client, second, m{"total": "50000"}), 422, "TOO_LATE")

	// Jadwal yang dicatat staf ikut dihitung.
	third := uuid.New()
	passed(t, ask(third, hour(14, 0), newPhone(), nil))
	made := read[contract.Order](t, s.do("POST", "/orders", m{"module": "jadwal", "customer": "Siti", "title": "Potong", "starts_at": hour(14, 30), "ends_at": hour(15, 30), "total": "50000"}))
	want(t, "keduluan staf", s.agree(s.client, third, m{"total": "50000"}), 422, "SLOT_TAKEN")
	is(t, "jam staf penuh", slots()["15:00"], false)

	// Tutup satu hari.
	want(t, "tutup yang lampau", s.do("POST", "/bookings/closures", m{"day": "2026-01-01", "closed": true, "reason": ""}), 400, "INVALID_INPUT")
	read[contract.Order](t, s.do("POST", "/orders/"+made.Id.String()+"/payments", m{"amount": "20000", "method": "cash", "version": made.Version}))
	told := read[contract.BookingClosure](t, s.do("POST", "/bookings/closures", m{"day": date, "closed": true, "reason": "Listriknya mati"})).Items
	names := []string{}
	for _, y := range told {
		names = append(names, fmt.Sprint(y.Name, " ", y.StartsAt.In(zone).Format("15:04"), " ", y.Cancelled, " ", y.Phone != nil))
	}
	is(t, "yang perlu dikabari", strings.Join(names, "; "), "Budi 14:00 true true; Budi 10:00 true true; Siti 14:30 false false")
	is(t, "yang udah bayar tetap ada", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1 AND cancelled_at IS NULL AND paid = 20000`, s.tenant), 1)
	is(t, "harinya kosong", len(slots()), 0)
	want(t, "booking di hari tutup", ask(uuid.New(), hour(9, 0), newPhone(), nil), 422, "SLOT_TAKEN")
	x = read[contract.BookingState](t, guest("POST", "/v1/bookings/status", m{"code": code, "id": id}))
	is(t, "pelanggan lihat dibatalkan, tanpa catatan dalam", []any{x.Status, x.Reason == nil}, []any{"cancelled", true})
	read[contract.BookingClosure](t, s.do("POST", "/bookings/closures", m{"day": date, "closed": false, "reason": ""}))
	is(t, "dibuka lagi", slots()["09:00"], true)

	// Orangnya, tautannya, dan paketnya.
	operator := s.hire(t, "Kapster", s.role(t, "operator"), s.out)
	if w := s.as(operator.client, "GET", "/bookings", nil); w.Code != 403 {
		t.Error("operator lihat permintaan:", w.Code, w.Body)
	}
	if w := s.agree(operator.client, third, m{"total": "50000"}); w.Code != 403 {
		t.Error("operator menyetujui:", w.Code)
	}
	fresh := *read[contract.Bookings](t, s.do("POST", "/bookings/link", nil)).Code
	want(t, "tautan lama", guest("POST", "/v1/booking-page", m{"code": code}), 404, "BOOKING_NOT_FOUND")
	passed(t, guest("POST", "/v1/booking-page", m{"code": fresh}))
	passed(t, s.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	want(t, "turun paket", guest("POST", "/v1/booking-page", m{"code": fresh}), 422, "BOOKING_CLOSED")
	shut := bookingRule(1, 1, service)
	shut["open"] = false
	passed(t, s.do("PUT", "/bookings/settings", shut))
}

func TestBookingCapacityAndFlood(t *testing.T) {
	s := newShop(t, "barber", 1).open("0").grown()
	cut := s.add("Potong rambut", "orang", "50000", "", m{"kind": "service"})
	code := *read[contract.Bookings](t, s.do("PUT", "/bookings/settings", bookingRule(2, 0, m{"product_id": cut.Id, "unit_id": cut.Units[0].Id, "minutes": 60}))).Code
	zone, _ := time.LoadLocation(read[contract.BookingPage](t, guest("POST", "/v1/booking-page", m{"code": code})).Timezone)
	day := time.Now().In(zone).AddDate(0, 0, 3)
	at := time.Date(day.Year(), day.Month(), day.Day(), 10, 0, 0, 0, zone)
	ask := func(c client, at time.Time) *httptest.ResponseRecorder {
		return c.do("POST", "/v1/bookings", encode(m{"code": code, "id": uuid.New(), "product_id": cut.Id, "unit_id": cut.Units[0].Id, "starts_at": at, "name": "A", "phone": newPhone(), "note": "", "total": "50000"}))
	}
	got := map[int]int{}
	for _, w := range together(8, func(int) *httptest.ResponseRecorder { return ask(client{ip: newIP()}, at) }) {
		got[w.Code]++
	}
	is(t, "dua kursi, dua yang dapat", got, map[int]int{200: 2, 422: 6})
	noisy := client{ip: newIP()}
	last := 0
	for range 25 {
		last = ask(noisy, at).Code
	}
	is(t, "satu alamat dibatasi", last, 429)
}
