//go:build integration

package integration

import (
	"net/http/httptest"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

type setupTicket struct {
	ID     uuid.UUID `json:"id"`
	Status string    `json:"status"`
	Level  string    `json:"tingkat"`
	Sesi   []struct {
		ID     uuid.UUID   `json:"id"`
		Status string      `json:"status"`
		Pilih  []time.Time `json:"pilihan"`
		Mulai  *time.Time  `json:"mulai"`
		Tim    string      `json:"tim"`
		Beres  []string    `json:"beres"`
		Ganti  int         `json:"ganti"`
		Balik  bool        `json:"minta_balik"`
		Versi  int32       `json:"versi"`
	} `json:"sesi"`
}

var wib = time.FixedZone("WIB", 7*3600)

// workHours adalah jam kerja tim mulai dua hari lagi, tanpa hari Minggu.
func workHours(n int) (out []time.Time) {
	day := time.Now().In(wib).AddDate(0, 0, 2)
	for h := 9; len(out) < n; h++ {
		if h > 17 {
			h, day = 9, day.AddDate(0, 0, 1)
		}
		if day.Weekday() == time.Sunday {
			day = day.AddDate(0, 0, 1)
		}
		out = append(out, time.Date(day.Year(), day.Month(), day.Day(), h, 0, 0, 0, wib))
	}
	return out
}

func (s shop) setupTicket() contract.Ticket {
	s.t.Helper()
	for _, x := range read[contract.TicketList](s.t, s.do("GET", "~/support/tickets", nil)).Items {
		if x.Setups != nil {
			return x
		}
	}
	s.t.Fatal("tiket sesinya tidak ada")
	return contract.Ticket{}
}

func (s shop) setup(k contract.Ticket, i int, action string, over m) *httptest.ResponseRecorder {
	x := (*k.Setups)[i]
	in := m{"session_id": x.Id, "action": action, "version": x.Version}
	for a, b := range over {
		in[a] = b
	}
	return s.do("PUT", "~/support/tickets/"+k.Id.String()+"/setup", in)
}

func teamTicket(a *member, id uuid.UUID) setupTicket {
	a.t.Helper()
	for _, x := range got[[]setupTicket](a, "semua", "tiket") {
		if x.ID == id {
			return x
		}
	}
	a.t.Fatal("tiketnya tidak kelihatan tim")
	return setupTicket{}
}

func TestSetupSession(t *testing.T) {
	forSale(t, "setup")
	o := newOffice(t)
	a := o.main()
	s, far := newShop(t, "kelontong", 1), newShop(t, "kelontong", 1)
	p := s.buy(m{"kind": "addon", "addon": "setup", "count": 2})
	s.news(p, "paid") // Kabar yang sama lagi tidak menambah sesi.
	k := s.setupTicket()
	is(t, "dua sesi", len(*k.Setups), 2)
	is(t, "satu tiket", scalar[int](t, `SELECT count(*) FROM setup_sessions WHERE tenant_id = $1`, s.tenant), 2)
	h := workHours(8)

	want(t, "sesi kedua duluan", s.setup(k, 1, "propose", m{"times": h[:3]}), 422, "NOT_ALLOWED")
	want(t, "obrolan ditutup duluan", s.do("POST", "~/support/tickets/"+k.Id.String()+"/close", nil), 422, "NOT_ALLOWED")
	sunday := h[0]
	for sunday.Weekday() != time.Sunday {
		sunday = sunday.AddDate(0, 0, 1)
	}
	for name, times := range map[string][]time.Time{
		"cuma dua": h[:2], "kembar": {h[0], h[0], h[1]}, "sudah lewat": {h[0].AddDate(0, 0, -7), h[1], h[2]}, "terlalu jauh": {h[0].AddDate(0, 0, 28), h[1], h[2]},
		"hari Minggu": {sunday, h[1], h[2]}, "tengah malam": {h[0].Add(-7 * time.Hour), h[1], h[2]}, "lewat setengah": {h[0].Add(30 * time.Minute), h[1], h[2]},
	} {
		want(t, name, s.setup(k, 0, "propose", m{"times": times}), 400, "INVALID_INPUT")
	}
	for _, step := range []string{"pick", "move", "again", "refund", "done", "undone"} {
		want(t, "lompat ke "+step, s.setup(k, 0, step, m{"times": h[:1], "note": "Belum beres"}), 422, "NOT_ALLOWED")
	}
	want(t, "usaha lain", far.do("PUT", "~/support/tickets/"+k.Id.String()+"/setup", m{"session_id": (*k.Setups)[0].Id, "action": "propose", "times": h[:3], "version": 1}), 404, "NOT_FOUND")

	k = read[contract.Ticket](t, s.setup(k, 0, "propose", m{"times": h[:3]}))
	first := k
	x := teamTicket(a, k.Id)
	is(t, "tim melihat pilihannya", x.Sesi[0].Status+" "+x.Status, "nunggu proses")
	step := func(x setupTicket, what string, in m) (uuid.UUID, m) {
		out := m{"apa": what, "versi": x.Sesi[0].Versi}
		for a, b := range in {
			out[a] = b
		}
		return x.Sesi[0].ID, out
	}
	do := func(x setupTicket, what string, in m) setupTicket {
		t.Helper()
		id, body := step(x, what, in)
		return got[setupTicket](a, "aturSesi", id, body)
	}
	no := func(code string, x setupTicket, what string, in m) {
		t.Helper()
		id, body := step(x, what, in)
		a.no(code, "aturSesi", id, body)
	}
	finance := a.invite("keuangan")
	id, body := step(x, "ambil", m{"waktu": h[:1]})
	finance.no("tidak_diizinkan", "aturSesi", id, body)
	no("isian_salah", x, "ambil", m{"waktu": h[5:6]})
	no("dilarang", x, "mulai", nil)
	no("dilarang", x, "tutup", nil)
	x = do(x, "tawar", m{"waktu": h[4:6]})
	no("sudah_berubah", teamOld(x), "ambil", m{"waktu": h[:1]})
	want(t, "versi basi", s.setup(first, 0, "propose", m{"times": h[:3]}), 409, "VERSION_CONFLICT")
	k = s.setupTicket()
	want(t, "waktu yang nggak ditawarin", s.setup(k, 0, "pick", m{"times": h[7:8]}), 400, "INVALID_INPUT")
	for i, w := range together(4, func(int) *httptest.ResponseRecorder { return s.setup(k, 0, "pick", m{"times": h[4:5]}) }) {
		if w.Code != 200 && w.Code != 409 {
			t.Error("klik barengan", i, w.Code, w.Body)
		}
	}
	k = s.setupTicket()
	is(t, "terjadwal sekali", (*k.Setups)[0].Status, contract.SetupSessionStatus("set"))
	x = teamTicket(a, k.Id)

	// Orang tim yang sama tidak bisa dua sesi di jam yang sama, walau usahanya beda.
	far.buy(m{"kind": "addon", "addon": "setup", "count": 1})
	fk := read[contract.Ticket](t, far.setup(far.setupTicket(), 0, "propose", m{"times": h[4:7]}))
	fx := teamTicket(a, fk.Id)
	no("dilarang", fx, "ambil", m{"waktu": h[4:5]})
	helper := a.invite("dukungan")
	id, body = step(fx, "ambil", m{"waktu": h[4:5]})
	got[setupTicket](helper, "aturSesi", id, body)

	// Ganti jadwal gratis sekali.
	k = read[contract.Ticket](t, s.setup(k, 0, "move", nil))
	k = read[contract.Ticket](t, s.setup(k, 0, "propose", m{"times": h[:3]}))
	x = do(teamTicket(a, k.Id), "ambil", m{"waktu": h[1:2]})
	k = s.setupTicket()
	want(t, "ganti kedua", s.setup(k, 0, "move", nil), 422, "NOT_ALLOWED")
	want(t, "belum waktunya bilang telat", s.setup(k, 0, "refund", nil), 422, "NOT_ALLOWED")
	no("dilarang", x, "mulai", nil)
	no("isian_salah", x, "ulang", m{"karena": "tim"})

	force(t, `UPDATE setup_sessions SET starts_at = now() - interval '20 minutes' WHERE id = $1`, x.Sesi[0].ID)
	k = read[contract.Ticket](t, s.setup(k, 0, "refund", nil))
	x = teamTicket(a, k.Id)
	is(t, "ditandai penting", x.Level, "penting")
	no("dilarang", x, "mulai", nil)
	x = do(x, "ulang", m{"karena": "tim", "catatan": "Maaf, kami telat."})
	is(t, "minta baliknya beres", x.Sesi[0].Balik, false)
	k = read[contract.Ticket](t, s.setup(s.setupTicket(), 0, "propose", m{"times": h[:3]}))
	x = do(teamTicket(a, k.Id), "ambil", m{"waktu": h[2:3]})
	force(t, `UPDATE setup_sessions SET starts_at = now() WHERE id = $1`, x.Sesi[0].ID)
	x = do(x, "mulai", nil)
	want(t, "ganti di tengah sesi", s.setup(s.setupTicket(), 0, "move", nil), 422, "NOT_ALLOWED")
	no("isian_salah", x, "centang", m{"beres": []string{"ngawur"}})
	x = do(x, "centang", m{"beres": []string{"usaha", "barang"}})
	no("isian_salah", x, "beres", m{"beres": []string{"usaha", "barang"}})
	x = do(x, "beres", m{"beres": []string{"usaha", "barang"}, "catatan": "Stoknya belum dihitung."})
	no("dilarang", x, "tutup", nil)
	no("isian_salah", x, "", nil)

	// Belum beres: lanjutannya gratis sekali, sesudah itu tim yang memutuskan.
	k = s.setupTicket()
	want(t, "tanpa alasan", s.setup(k, 0, "undone", nil), 400, "INVALID_INPUT")
	k = read[contract.Ticket](t, s.setup(k, 0, "undone", m{"note": "Stoknya belum masuk"}))
	is(t, "lanjutan gratis", (*k.Setups)[0].Status, contract.SetupSessionStatus("choosing"))
	force(t, `UPDATE setup_sessions SET status = 'checking' WHERE id = $1`, x.Sesi[0].ID)
	k = read[contract.Ticket](t, s.setup(k, 0, "undone", m{"note": "Masih belum"}))
	is(t, "tidak lanjut terus", (*k.Setups)[0].Status, contract.SetupSessionStatus("checking"))
	r := a.call("simpan", "tiket", k.Id, m{"status": "selesai"}, m{})
	is(t, "tim menutup yang belum selesai", r.OK, false)
	k = read[contract.Ticket](t, s.setup(k, 0, "done", nil))
	is(t, "masih ada sesi kedua", string(k.Status), "waiting")
	want(t, "yang selesai dibuka lagi", s.setup(k, 0, "undone", m{"note": "Belum"}), 422, "NOT_ALLOWED")

	// Uangnya balik: yang belum selesai batal, yang selesai tetap.
	s.news(p, "refund")
	k = s.setupTicket()
	is(t, "sesudah uang balik", string((*k.Setups)[0].Status+" "+(*k.Setups)[1].Status), "done cancelled")
	want(t, "sesi batal dipakai", s.setup(k, 1, "propose", m{"times": h[:3]}), 422, "NOT_ALLOWED")
	want(t, "sekarang boleh ditutup", s.do("POST", "~/support/tickets/"+k.Id.String()+"/close", nil), 200, "")

	// Yang gratis tidak punya uang balik.
	third := newShop(t, "kelontong", 1)
	got[any](a, "pasangTambahan", third.tenant.String(), m{"tambahan": "setup", "cabang": []string{}, "jumlah": 1, "hari": nil, "alasan": "Hadiah"})
	k = read[contract.Ticket](t, third.setup(third.setupTicket(), 0, "propose", m{"times": h[:3]}))
	x = do(teamTicket(a, k.Id), "ambil", m{"waktu": h[2:3]})
	force(t, `UPDATE setup_sessions SET starts_at = now() - interval '20 minutes' WHERE id = $1`, x.Sesi[0].ID)
	k = third.setupTicket()
	is(t, "bukan yang dibayar", (*k.Setups)[0].Refundable, false)
	want(t, "minta uang dari yang gratis", third.setup(k, 0, "refund", nil), 422, "NOT_ALLOWED")
	k = read[contract.Ticket](t, third.setup(k, 0, "again", nil))
	is(t, "jatah gantinya tetap", (*k.Setups)[0].MovesLeft, 1)
}

func teamOld(x setupTicket) setupTicket {
	x.Sesi = append(x.Sesi[:0:0], x.Sesi...)
	x.Sesi[0].Versi--
	return x
}

// Server pelanggan yang sampai dibobol tetap tidak bisa menjalankan langkah tim atau menghidupkan sesi yang tutup.
func TestSetupGuard(t *testing.T) {
	forSale(t, "setup")
	s := newShop(t, "kelontong", 1)
	s.buy(m{"kind": "addon", "addon": "setup", "count": 1})
	id := (*s.setupTicket().Setups)[0].Id
	try := func(name, sql string) {
		t.Helper()
		tx, err := runtime.Begin(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		defer tx.Rollback(t.Context())
		if _, err = tx.Exec(t.Context(), `SELECT set_config('app.tenant_id', $1, true)`, s.tenant.String()); err != nil {
			t.Fatal(err)
		}
		if _, err = tx.Exec(t.Context(), sql, id); err == nil {
			t.Error(name, "bisa dari akun server pelanggan")
		}
	}
	try("mulai", `UPDATE setup_sessions SET status = 'running' WHERE id = $1`)
	try("selesai", `UPDATE setup_sessions SET status = 'done' WHERE id = $1`)
	try("orang tim", `UPDATE setup_sessions SET assignee_name = 'Aku' WHERE id = $1`)
	try("sesi gratis", `INSERT INTO setup_sessions (tenant_id, business_id, ticket_id, number) SELECT tenant_id, business_id, ticket_id, 9 FROM setup_sessions WHERE id = $1`)
	try("hapus", `DELETE FROM setup_sessions WHERE id = $1`)
	force(t, `UPDATE setup_sessions SET status = 'done' WHERE id = $1`, id)
	try("hidup lagi", `UPDATE setup_sessions SET status = 'choosing' WHERE id = $1`)
}
