//go:build integration

package integration

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

const pin = "480517"

func photo(w, h int, extra string) string {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for i := range w {
		img.Set(i, i%h, color.RGBA{uint8(i), 90, 60, 255})
	}
	var b bytes.Buffer
	jpeg.Encode(&b, img, nil)
	raw := b.Bytes()
	if extra != "" {
		note := append([]byte{0xFF, 0xE1, 0, byte(len(extra) + 2)}, extra...)
		raw = append(append(append([]byte{}, raw[:2]...), note...), raw[2:]...)
	}
	return base64.StdEncoding.EncodeToString(raw)
}

type crew struct {
	shop
	manager, rina, budi worker
}

func newCrew(t *testing.T) crew {
	t.Helper()
	s := newSecuredShop(t, "kelontong", 2)
	if w := s.do("PUT", "~/modules/absensi", m{"enabled": true}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	c := crew{shop: s, manager: s.hire(t, "Mira", s.role(t, "manager"), s.outlets[0]), rina: s.hire(t, "Rina", s.role(t, "cashier"), s.outlets[0]), budi: s.hire(t, "Budi", s.role(t, "cashier"), s.outlets[1])}
	for _, k := range []worker{c.manager, c.rina, c.budi} {
		c.pin(k, pin)
	}
	return c
}

func (c crew) pin(k worker, value string) {
	c.t.Helper()
	if w := c.as(k.client, "PUT", "~/attendance/pin", m{"pin": value}); w.Code != 204 {
		c.t.Fatal(w.Code, w.Body)
	}
}

func (c crew) month(k client) contract.AttendanceMonth {
	c.t.Helper()
	zone, _ := time.LoadLocation("Asia/Makassar")
	return read[contract.AttendanceMonth](c.t, c.as(k, "GET", "~/attendance?month="+time.Now().In(zone).Format("2006-01"), nil))
}

func (c crew) clock(k worker, body m) *httptest.ResponseRecorder {
	c.t.Helper()
	if body["pin"] == nil {
		body["pin"] = pin
	}
	return c.as(k.client, "POST", "~/attendance/clock", body)
}

func (c crew) photos(on bool) {
	c.t.Helper()
	if w := c.do("PUT", "~/attendance/settings", m{"tolerance": 10, "photo_required": on}); w.Code != 204 {
		c.t.Fatal(w.Code, w.Body)
	}
}

func TestAttendanceStartsOff(t *testing.T) {
	s := newSecuredShop(t, "kelontong", 2)
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.outlets[0])
	want(t, "belum dinyalakan", s.as(k.client, "GET", "~/attendance?month=2026-12", nil), 403, "FORBIDDEN")
	want(t, "absen waktu belum dinyalakan", s.as(k.client, "POST", "~/attendance/clock", m{"action": "in", "pin": pin}), 403, "FORBIDDEN")
	small := newSecuredShop(t, "kelontong", 1)
	want(t, "paket Mulai", small.do("PUT", "~/modules/absensi", m{"enabled": true}), 403, "PLAN_REQUIRED")
	if w := s.do("PUT", "~/modules/absensi", m{"enabled": true}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	x := read[contract.AttendanceMonth](t, s.do("GET", "~/attendance?month=2026-12", nil))
	is(t, "bawaannya cukup PIN", row(x.PhotoRequired, x.Tolerance, x.Me == nil, len(x.People)), "false 10 true 1")
	want(t, "pemilik ikut absen", s.do("POST", "~/attendance/clock", m{"action": "in", "pin": pin}), 422, "STAFF_ONLY")
	want(t, "belum punya PIN", s.as(k.client, "POST", "~/attendance/clock", m{"action": "in", "pin": pin}), 422, "PIN_NEEDED")
	for _, bad := range []string{"123456", "987654", "111111", "121212", "123123", "12345", "abcdef", "48 517"} {
		want(t, "PIN "+bad, s.as(k.client, "PUT", "~/attendance/pin", m{"pin": bad}), 400, "INVALID_INPUT")
	}
	want(t, "bulan ngawur", s.do("GET", "~/attendance?month=2026-13", nil), 400, "INVALID_INPUT")
}

func TestClockWithPinOnly(t *testing.T) {
	c := newCrew(t)
	// Dua belas ketukan bersamaan tetap satu catatan.
	k := c.rina
	k.on, k.key = busy(), uuid.NewString()
	var wg sync.WaitGroup
	got := make([]*httptest.ResponseRecorder, 8)
	for i := range got {
		wg.Go(func() {
			x := k
			if i%2 == 1 {
				x.key = uuid.NewString()
			}
			got[i] = c.clock(x, m{"action": "in"})
		})
	}
	wg.Wait()
	for _, w := range got {
		if w.Code != 200 && !strings.Contains(w.Body.String(), "ALREADY_CLOCKED") {
			t.Error(w.Code, w.Body)
		}
	}
	x := c.month(c.rina.client)
	is(t, "cuma lihat dirinya", row(len(x.People), len(x.Records), x.People[0].Name, x.People[0].PinSet), "1 1 Rina true")
	if d := time.Since(*x.Records[0].In); d < 0 || d > time.Minute {
		t.Error("jamnya bukan dari server:", d)
	}
	want(t, "mengirim jam sendiri", c.as(c.rina.client, "POST", "~/attendance/clock", m{"action": "out", "pin": pin, "at": "2026-01-01T00:00:00Z"}), 400, "INVALID_INPUT")
	want(t, "pulang sebelum masuk", c.clock(c.budi, m{"action": "out"}), 422, "NOT_CLOCKED_IN")
	out := read[contract.AttendanceRecord](t, c.clock(c.rina, m{"action": "out"}))
	is(t, "satu catatan yang sama", out.Id, x.Records[0].Id)
	want(t, "masuk dua kali sehari", c.clock(c.rina, m{"action": "in"}), 422, "ALREADY_CLOCKED")

	// Siapa melihat siapa.
	is(t, "pemilik", len(c.month(c.client).People), 3)
	is(t, "manajer cuma cabangnya", len(c.month(c.manager.client).People), 2)

	// Menebak PIN: lima kali salah lalu ditahan, yang benar pun ikut menunggu.
	want(t, "ganti PIN tanpa yang lama", c.as(c.budi.client, "PUT", "~/attendance/pin", m{"pin": "592038"}), 400, "INVALID_INPUT")
	for i := range 5 {
		want(t, "tebakan", c.clock(c.budi, m{"action": "in", "pin": fmt.Sprintf("70%04d", i*7+1)}), 422, "BAD_PIN")
	}
	want(t, "tebakan keenam", c.clock(c.budi, m{"action": "in"}), 429, "TOO_MANY_ATTEMPTS")
	want(t, "lewat ganti PIN", c.as(c.budi.client, "PUT", "~/attendance/pin", m{"pin": "592038", "current": pin}), 429, "TOO_MANY_ATTEMPTS")
	if w := c.clock(c.manager, m{"action": "in"}); w.Code != 200 {
		t.Error("orang lain ikut terkunci:", w.Code, w.Body)
	}
	if n := scalar[int](t, `SELECT count(DISTINCT pin_hash) FROM attendance_members WHERE tenant_id = $1`, c.tenant); n != 3 {
		t.Error("PIN yang sama terlihat sama di database:", n)
	}

	// PIN yang lupa cuma bisa dihapus atasannya, bukan dirinya sendiri dan bukan cabang lain.
	reset := func(k client, id uuid.UUID) *httptest.ResponseRecorder {
		return c.as(k, "DELETE", "~/staff/"+id.String()+"/attendance-pin", nil)
	}
	want(t, "hapus PIN sendiri", reset(c.manager.client, c.manager.id), 403, "FORBIDDEN")
	want(t, "hapus PIN cabang lain", reset(c.manager.client, c.budi.id), 404, "NOT_FOUND")
	want(t, "kasir menghapus PIN", reset(c.rina.client, c.manager.id), 403, "FORBIDDEN")
	if w := reset(c.manager.client, c.rina.id); w.Code != 204 {
		t.Error(w.Code, w.Body)
	}
	c.pin(c.rina, "592038")
	if s := scalar[string](t, `SELECT string_agg(changes::text || action, ' ') FROM audit_events WHERE tenant_id = $1`, c.tenant) + scalar[string](t, `SELECT string_agg(coalesce(result::text, ''), ' ') FROM idempotency_keys WHERE tenant_id = $1`, c.tenant); strings.Contains(s, pin) || strings.Contains(s, "592038") {
		t.Error("PIN ikut tercatat")
	}
}

func TestClockWithPhoto(t *testing.T) {
	c := newCrew(t)
	want(t, "manajer mewajibkan foto", c.as(c.manager.client, "PUT", "~/attendance/settings", m{"tolerance": 0, "photo_required": true}), 403, "FORBIDDEN")
	// Foto yang terkirim padahal tidak wajib tidak disimpan.
	read[contract.AttendanceRecord](t, c.clock(c.manager, m{"action": "in", "photo": photo(240, 320, "")}))
	is(t, "foto yang tidak diminta", scalar[int](t, `SELECT count(*) FROM attendance_photos WHERE tenant_id = $1`, c.tenant), 0)
	c.photos(true)

	want(t, "tanpa foto", c.clock(c.rina, m{"action": "in"}), 422, "PHOTO_NEEDED")
	for name, x := range map[string]string{"bukan foto": base64.StdEncoding.EncodeToString([]byte("<svg onload=alert(1)>")), "bukan base64": "%%%", "kekecilan": photo(100, 100, ""), "kebesaran": photo(1200, 1200, "")} {
		want(t, name, c.clock(c.rina, m{"action": "in", "photo": x, "agree_photo": true}), 422, "BAD_PHOTO")
	}
	want(t, "belum setuju difoto", c.clock(c.rina, m{"action": "in", "photo": photo(240, 320, "")}), 422, "AGREE_NEEDED")
	is(t, "yang ditolak tidak meninggalkan catatan", len(c.month(c.rina.client).Records), 0)
	secret := "GPS -6.2,106.8 HP Rina"
	in := read[contract.AttendanceRecord](t, c.clock(c.rina, m{"action": "in", "photo": photo(240, 320, secret), "agree_photo": true}))
	is(t, "langsung sah", row(in.Status, in.PhotoIn), "ok true")
	out := read[contract.AttendanceRecord](t, c.clock(c.rina, m{"action": "out", "photo": photo(240, 320, "")}))
	is(t, "pulang", row(out.Status, out.PhotoOut), "ok true")

	see := func(k client, moment string) *httptest.ResponseRecorder {
		return c.as(k, "GET", "~/attendance/"+in.Id.String()+"/photos/"+moment, nil)
	}
	for _, k := range []client{c.client, c.manager.client, c.rina.client} {
		raw, _ := base64.StdEncoding.DecodeString(read[contract.AttendancePhoto](t, see(k, "in")).Jpeg)
		if _, err := jpeg.Decode(bytes.NewReader(raw)); err != nil || bytes.Contains(raw, []byte("GPS")) {
			t.Error("foto rusak atau lokasinya ikut tersimpan:", err)
		}
	}
	want(t, "foto orang cabang lain", see(c.budi.client, "in"), 404, "NOT_FOUND")
	want(t, "bagian ngawur", see(c.client, "x"), 404, "NOT_FOUND")
	viewer := newSecuredShop(t, "kelontong", 2)
	want(t, "usaha lain", viewer.as(c.client, "GET", "~/attendance/"+in.Id.String()+"/photos/in", nil), 404, "NOT_FOUND")
	raw := scalar[[]byte](t, `SELECT sealed FROM attendance_photos WHERE tenant_id = $1 AND moment = 'in'`, c.tenant)
	if bytes.Contains(raw, []byte("JFIF")) || bytes.HasPrefix(raw[13:], []byte{0xFF, 0xD8}) {
		t.Error("foto tersimpan tanpa dikunci")
	}
	// Foto yang ditukar di database tidak bisa dibuka sebagai foto orang lain.
	admin.Exec(context.Background(), `UPDATE attendance_photos p SET sealed = q.sealed FROM attendance_photos q WHERE p.tenant_id = $1 AND q.tenant_id = $1 AND p.moment = 'in' AND q.moment = 'out'`, c.tenant)
	if w := see(c.client, "in"); w.Code < 500 {
		t.Error("foto yang ditukar tetap terbuka:", w.Code)
	}

	// Kamera rusak: jamnya tercatat, tapi belum sah sampai ada orang lain yang menyetujui.
	x := read[contract.AttendanceRecord](t, c.clock(c.budi, m{"action": "in", "no_photo_reason": "Kamera pecah"}))
	is(t, "menunggu", row(x.Status, *x.NoPhotoIn), "pending Kamera pecah")
	decide := func(k client, yes bool) *httptest.ResponseRecorder {
		return c.as(k, "POST", "~/attendance/"+x.Id.String()+"/decision", m{"approve": yes})
	}
	want(t, "menyetujui sendiri", decide(c.budi.client, true), 403, "FORBIDDEN")
	want(t, "manajer cabang lain", decide(c.manager.client, true), 404, "NOT_FOUND")
	is(t, "disetujui pemilik", read[contract.AttendanceRecord](t, decide(c.client, true)).Status, "ok")
	want(t, "diputuskan dua kali", decide(c.client, false), 422, "ALREADY_DECIDED")

	// Lewat 30 hari fotonya tidak bisa dilihat, dan dibuang di absen berikutnya.
	admin.Exec(context.Background(), `UPDATE attendance_photos SET expires_at = now() - interval '1 minute' WHERE tenant_id = $1`, c.tenant)
	want(t, "foto yang sudah lewat", see(c.client, "out"), 404, "NOT_FOUND")
	read[contract.AttendanceRecord](t, c.clock(c.budi, m{"action": "out", "photo": photo(320, 240, ""), "agree_photo": true}))
	is(t, "foto lama dibuang", scalar[int](t, `SELECT count(*) FROM attendance_photos WHERE tenant_id = $1`, c.tenant), 1)

	// Hapus permanen membuang foto dan PIN, jam kerjanya tetap ada.
	if w := c.do("DELETE", "~/staff/"+c.budi.id.String(), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if w := c.do("DELETE", "~/trash/staff/"+c.budi.id.String(), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "sisa data orangnya", scalar[int](t, `SELECT (SELECT count(*) FROM attendance_photos WHERE tenant_id = $1) + (SELECT count(*) FROM attendance_members WHERE membership_id = $2)`, c.tenant, c.budi.id), 0)
	is(t, "jam kerjanya", scalar[int](t, `SELECT count(*) FROM attendance_records WHERE membership_id = $1`, c.budi.id), 1)
}

func TestLeaveAndFixes(t *testing.T) {
	c := newCrew(t)
	zone, _ := time.LoadLocation("Asia/Makassar")
	now := time.Now().In(zone)
	day := func(n int) string { return now.AddDate(0, 0, n).Format("2006-01-02") }
	leave := func(k worker, d string) *httptest.ResponseRecorder {
		return c.as(k.client, "POST", "~/attendance/leave", m{"kind": "leave", "day": d, "reason": "Nikahan"})
	}
	decide := func(k client, id uuid.UUID, yes bool) *httptest.ResponseRecorder {
		return c.as(k, "POST", "~/attendance/"+id.String()+"/decision", m{"approve": yes})
	}
	want(t, "kelamaan", leave(c.rina, day(-8)), 400, "INVALID_INPUT")
	want(t, "kejauhan", leave(c.rina, day(61)), 400, "INVALID_INPUT")
	x := read[contract.AttendanceRecord](t, leave(c.rina, day(0)))
	want(t, "izin dobel", leave(c.rina, day(0)), 400, "INVALID_INPUT")
	want(t, "masuk padahal izin", c.clock(c.rina, m{"action": "in"}), 422, "ALREADY_CLOCKED")
	mine := read[contract.AttendanceRecord](t, leave(c.manager, day(0)))
	want(t, "manajer menyetujui izinnya sendiri", decide(c.manager.client, mine.Id, true), 403, "FORBIDDEN")
	is(t, "ditolak", read[contract.AttendanceRecord](t, decide(c.manager.client, x.Id, false)).Status, "rejected")
	if w := c.clock(c.rina, m{"action": "in"}); w.Code != 200 {
		t.Error("izin yang ditolak harusnya boleh masuk:", w.Body)
	}

	fix := func(k client, who worker, d, in, out string) *httptest.ResponseRecorder {
		b := m{"staff_id": who.id, "day": d, "in": in, "reason": "Lupa absen"}
		if out != "" {
			b["out"] = out
		}
		return c.as(k, "POST", "~/attendance/fixes", b)
	}
	want(t, "membetulkan jam sendiri", fix(c.manager.client, c.manager, day(-1), "08:00", ""), 403, "FORBIDDEN")
	want(t, "kasir membetulkan", fix(c.rina.client, c.rina, day(-1), "08:00", ""), 403, "FORBIDDEN")
	want(t, "cabang lain", fix(c.manager.client, c.budi, day(-1), "08:00", ""), 404, "NOT_FOUND")
	want(t, "besok", fix(c.manager.client, c.rina, day(1), "08:00", ""), 400, "INVALID_INPUT")
	want(t, "jam ngawur", fix(c.manager.client, c.rina, day(-1), "25:00", ""), 400, "INVALID_INPUT")
	want(t, "izin yang belum diputuskan", fix(c.client, c.manager, day(0), "00:00", ""), 422, "DECIDE_FIRST")

	// Lewat tengah malam, dan jam lamanya tersimpan.
	a := read[contract.AttendanceRecord](t, fix(c.manager.client, c.rina, day(-2), "20:00", "04:30"))
	is(t, "lama kerjanya", a.Out.Sub(*a.In), 8*time.Hour+30*time.Minute)
	b := read[contract.AttendanceRecord](t, fix(c.client, c.rina, day(-2), "19:00", ""))
	is(t, "jejaknya", row(b.Id == a.Id, len(b.Fixes), b.Fixes[1].In.Equal(*a.In), b.Fixes[1].Out.Equal(*a.Out), b.Fixes[1].Actor, b.Out == nil), "true 2 true true Bu Uji true")

	// Telat ikut jam kerja dan toleransi, di jam cabangnya.
	p := c.staff(t, c.rina.id)
	body := m{"name": p.Name, "phone": p.Phone, "outlet_id": p.OutletId, "active": true, "schedule": m{"days": []int{0, 1, 2, 3, 4, 5, 6}, "start": "08:00", "end": "17:00"}, "expected_version": p.Version}
	if w := c.do("PATCH", "~/staff/"+c.rina.id.String(), body); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	for in, late := range map[string]int{"08:10": 0, "08:11": 11, "07:00": 0} {
		is(t, "telat masuk "+in, read[contract.AttendanceRecord](t, fix(c.client, c.rina, day(-3), in, "")).LateMinutes, late)
	}

	// Lewat database langsung pun, jam cuma bisa berubah kalau pembetulannya tercatat.
	ctx := context.Background()
	try := func(sql string, args ...any) error {
		tx, err := runtime.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer tx.Rollback(ctx)
		tx.Exec(ctx, `SELECT set_config('app.tenant_id', $1, true)`, c.tenant.String())
		_, err = tx.Exec(ctx, sql, args...)
		return err
	}
	for name, sql := range map[string]string{
		"ubah jam diam-diam":       `UPDATE attendance_records SET clock_in = clock_in - interval '1 hour' WHERE id = $1`,
		"hapus catatan":            `DELETE FROM attendance_records WHERE id = $1`,
		"ubah alasan pembetulan":   `UPDATE attendance_fixes SET reason = 'x' WHERE record_id = $1`,
		"hapus jejak pembetulan":   `DELETE FROM attendance_fixes WHERE record_id = $1`,
		"menyetujui diri sendiri":  `UPDATE attendance_records SET decided_by = membership_id WHERE id = $1`,
		"pindah ke orang lain":     `UPDATE attendance_records SET membership_id = decided_by WHERE id = $1`,
		"membetulkan diri sendiri": `INSERT INTO attendance_fixes (tenant_id, record_id, membership_id, actor_id, reason) SELECT tenant_id, id, membership_id, membership_id, 'x' FROM attendance_records WHERE id = $1`,
	} {
		if try(sql, a.Id) == nil {
			t.Errorf("%s tidak ditolak", name)
		}
	}
}

// Yang masuk malam tanggal terakhir bulan lalu harus tetap terlihat di bulan ini, karena dari situ tombol pulangnya muncul.
func TestShiftAcrossTheMonth(t *testing.T) {
	c := newCrew(t)
	in := read[contract.AttendanceRecord](t, c.clock(c.rina, m{"action": "in"}))
	zone, _ := time.LoadLocation("Asia/Makassar")
	now := time.Now().In(zone)
	last := time.Date(now.Year(), now.Month(), 0, 0, 0, 0, 0, zone).Format("2006-01-02")
	if _, err := admin.Exec(context.Background(), `INSERT INTO attendance_records (tenant_id, business_id, outlet_id, id, membership_id, day, kind, clock_in, status)
		SELECT tenant_id, business_id, outlet_id, $2, $3, $4, 'present', now() - interval '6 hours', 'ok' FROM attendance_records WHERE id = $1`, in.Id, uuid.New(), c.manager.id, last); err != nil {
		t.Fatal(err)
	}
	x := c.month(c.manager.client)
	is(t, "catatan bulan lalu yang masih jalan", row(len(x.Records), x.Records[len(x.Records)-1].Day), "2 "+last)
	is(t, "yang lain tidak ikut melihatnya", len(c.month(c.rina.client).Records), 1)
	is(t, "pulangnya masuk ke catatan yang sama", read[contract.AttendanceRecord](t, c.clock(c.manager, m{"action": "out"})).Day, last)
	is(t, "sesudah pulang tidak dobel", len(c.month(c.manager.client).Records), 1)
}
