//go:build integration

package integration

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"
)

type inbox struct {
	mu   sync.Mutex
	got  []string
	fail bool
}

func (b *inbox) send(_ context.Context, to, subject, text string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.fail {
		return errors.New("ditolak")
	}
	b.got = append(b.got, to+"|"+subject+"|"+text)
	return nil
}

// take mengambil yang sudah datang, lalu mengosongkannya.
func (b *inbox) take() []string {
	b.mu.Lock()
	defer b.mu.Unlock()
	out := b.got
	b.got = nil
	return out
}

// Tim harus tahu sebelum pelanggan rugi, tapi kotak masuknya tidak boleh kebanjiran.
func TestTeamHearsAboutTrouble(t *testing.T) {
	ctx := context.Background()
	clean := func() {
		force(t, `DELETE FROM backoffice.samples`)
		force(t, `DELETE FROM backoffice.alerts`)
		force(t, `DELETE FROM backoffice.alert_letters`)
		force(t, `DELETE FROM identity.mail_outbox`) // surat sisa uji lain ikut dihitung macet
		force(t, `UPDATE stores SET next = NULL, sent_at = NULL WHERE next IS NOT NULL`)
	}
	clean()
	t.Cleanup(clean)
	o := newOffice(t)
	a := o.main()
	force(t, `UPDATE backoffice.members SET active = false WHERE email <> $1`, a.email)
	box := &inbox{}
	o.svc.Post = box.send
	start := o.clock
	// Keadaan tiap menit selama dua hari, supaya jamnya tinggal dimajukan.
	report := func(server, body string, from, to int) {
		t.Helper()
		force(t, `INSERT INTO backoffice.samples (at, server, data) SELECT $1::timestamptz + make_interval(mins => n), $2, $3::jsonb FROM generate_series($4::int, $5::int) n ON CONFLICT DO NOTHING`, start, server, body, from, to)
	}
	fine := `{"permintaan":10,"gagal":0,"lambat":20,"ram":{"pakai":10,"total":100},"disk":{"pakai":10,"total":100}}`
	at := func(minute int) []string {
		t.Helper()
		o.clock = start.Add(time.Duration(minute) * time.Minute)
		turn, stop := context.WithTimeout(ctx, 20*time.Second)
		defer stop()
		if err := o.svc.Alert(turn); err != nil && !box.fail {
			t.Fatal(err)
		}
		return box.take()
	}
	report("admin", fine, -20, 3000)
	report("api", fine, -20, 100)
	if x := at(1); len(x) != 0 {
		t.Fatal("tenang tapi dikabari:", x)
	}

	// Server aplikasi berhenti di menit 100.
	is(t, "baru sebentar", len(at(104))+len(at(106)), 0)
	x := at(112)
	if len(x) != 1 || !strings.HasPrefix(x[0], a.email+"|Server bermasalah: Server aplikasi berhenti|") {
		t.Fatal("harusnya satu kabar:", x)
	}
	is(t, "tidak diulang", len(at(113))+len(at(160))+len(at(600)), 0)
	type todo struct{ ID, Teks string }
	// Jam admin ikut maju, jadi layarnya terkunci. Dimundurkan sebentar, bareng catatannya.
	o.clock = start
	force(t, `UPDATE backoffice.alerts SET since = since - interval '1 day'`)
	shown := 0
	for _, y := range got[struct{ Perlu []todo }](a, "beranda").Perlu {
		if y.ID == "server-program" {
			shown++
		}
	}
	is(t, "ada di Beranda", shown, 1)
	force(t, `UPDATE backoffice.alerts SET since = since + interval '1 day'`)
	is(t, "diingatkan besoknya", len(at(112+24*60)), 1)

	// Jalan lagi. Baru dikabari beres sesudah benar-benar tenang.
	report("api", fine, 1600, 1800)
	is(t, "belum tentu beres", len(at(1601)), 0)
	x = at(1615)
	if len(x) != 1 || !strings.Contains(x[0], "|Server udah normal lagi|") {
		t.Fatal("harusnya dikabari beres:", x)
	}
	is(t, "beresnya sekali", len(at(1700)), 0)

	// Pengirimnya menolak: dicoba lagi, bukan dianggap sudah.
	box.fail = true
	at(1810)
	is(t, "gagal kirim", len(at(1816)), 0)
	box.fail = false
	is(t, "dijarakkan", len(at(1817)), 0)
	is(t, "sampai juga", len(at(1827)), 1)

	// Semua kacau dan berkedip terus: sehari paling banyak sepuluh surat.
	total := 0
	bad := `{"permintaan":100,"gagal":50,"lambat":9000,"ram":{"pakai":99,"total":100},"disk":{"pakai":99,"total":100}}`
	force(t, `DELETE FROM backoffice.alert_letters`)
	for n := 2000; n < 2000+23*60; n += 6 {
		force(t, `DELETE FROM backoffice.samples WHERE server = 'api'`)
		body := fine
		if n/60%2 == 0 {
			body = bad
		}
		report("api", body, n-9, n)
		if n%36 == 2000%36 {
			// Dilupakan, jadi selalu dianggap masalah baru dan cuma jatah hariannya yang menahan.
			force(t, `DELETE FROM backoffice.alerts`)
		}
		total += len(at(n))
	}
	is(t, "jatah sehari", total, 10)

	// Yang bukan Admin Utama atau sudah tidak aktif tidak ikut dikabari.
	force(t, `UPDATE backoffice.members SET active = false WHERE email = $1`, a.email)
	force(t, `DELETE FROM backoffice.alert_letters`)
	force(t, `DELETE FROM backoffice.alerts`)
	force(t, `DELETE FROM backoffice.samples WHERE server = 'api'`)
	is(t, "tanpa penerima", len(at(2900))+len(at(2910)), 0)
}

func TestTeamHearsWhenTheDatabaseDies(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	force(t, `UPDATE backoffice.members SET active = false WHERE email <> $1`, a.email)
	force(t, `DELETE FROM backoffice.alerts`)
	box := &inbox{}
	o.svc.Post = box.send
	if err := o.svc.Alert(t.Context()); err != nil {
		t.Fatal(err)
	}
	box.take()
	o.svc.DB.Close()
	for n := 1; n <= 30; n++ {
		if err := o.svc.Alert(t.Context()); err == nil {
			t.Fatal("harusnya gagal")
		}
		if n == 4 {
			is(t, "belum lima menit", len(box.take()), 0)
		}
	}
	x := box.take()
	if len(x) != 1 || !strings.HasPrefix(x[0], a.email+"|Server bermasalah: database nggak bisa dihubungi|") {
		t.Error("kabar database mati:", x)
	}
}

// Toko pertama tidak tampil sebelum disetujui, jadi tim dikabari kalau ada yang menunggu. Suratnya tidak memuat nama tokonya.
func TestTeamHearsAboutWaitingShop(t *testing.T) {
	ctx := context.Background()
	clean := func() {
		force(t, `DELETE FROM backoffice.samples`)
		force(t, `DELETE FROM backoffice.alerts`)
		force(t, `DELETE FROM backoffice.alert_letters`)
		force(t, `DELETE FROM identity.mail_outbox`)
		force(t, `UPDATE stores SET next = NULL, sent_at = NULL WHERE next IS NOT NULL`)
	}
	clean()
	t.Cleanup(clean)
	o := newOffice(t)
	force(t, `UPDATE backoffice.members SET active = false WHERE email <> $1`, o.main().email)
	box := &inbox{}
	o.svc.Post = box.send
	start := o.clock
	fine := `{"permintaan":10,"gagal":0,"lambat":20,"ram":{"pakai":10,"total":100},"disk":{"pakai":10,"total":100}}`
	for _, server := range []string{"admin", "api"} {
		force(t, `INSERT INTO backoffice.samples (at, server, data) SELECT $1::timestamptz + make_interval(mins => n), $2, $3::jsonb FROM generate_series(-20, 3000) n ON CONFLICT DO NOTHING`, start, server, fine)
	}
	at := func(minute int) []string {
		t.Helper()
		o.clock = start.Add(time.Duration(minute) * time.Minute)
		turn, stop := context.WithTimeout(ctx, 20*time.Second)
		defer stop()
		if err := o.svc.Alert(turn); err != nil {
			t.Fatal(err)
		}
		return box.take()
	}
	is(t, "belum ada yang menunggu", len(at(1)), 0)
	x := newMall(t)
	passed(t, x.show(x.add("Teh", "pcs", "5000", "10", nil), nil))
	passed(t, x.do("POST", "/store/publish", m{"version": x.store().Version}))
	is(t, "sebentar belum dikabari", len(at(2)), 0)
	got := at(8)
	if len(got) != 1 || !strings.Contains(got[0], "|Ada toko online yang nunggu dicek|") || !strings.Contains(got[0], "1 toko belum tampil") || strings.Contains(got[0], "bermasalah") || strings.Contains(got[0], "Warung Uji") {
		t.Fatal("kabarnya salah:", got)
	}
	is(t, "tidak diulang", len(at(60)), 0)
	is(t, "besoknya diingatkan", len(at(8+24*60)), 1)
	x.approve()
	is(t, "sesudah disetujui diam", len(at(8+25*60))+len(at(8+26*60)), 0)
}
