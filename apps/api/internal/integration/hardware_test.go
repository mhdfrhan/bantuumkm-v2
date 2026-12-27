//go:build integration

package integration

import (
	"context"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/contract"
)

type claimRow struct {
	ID, Status, Seri, Seri_baru, Jenis, Resi_pergi, Resi_pulang string
	Ulang                                                       bool
}

type orderRow struct {
	ID, Nomor, Status, Pemasok string
	Tagihan_id                 string
	Modal                      *string
	Uji                        []struct {
		Perangkat, Teks string
		Beres           bool
	}
	Seri  []struct{ Perangkat, Nomor string }
	Klaim []claimRow
}

// asApp menjalankan SQL persis dengan akun database server pelanggan.
func (s shop) asApp(sql string, args ...any) error {
	ctx := context.Background()
	return pgx.BeginFunc(ctx, runtime, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT set_config('app.tenant_id', $1, true)`, s.tenant.String()); err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, sql, args...)
		if err == nil && tag.RowsAffected() == 0 {
			err = pgx.ErrNoRows
		}
		return err
	})
}

func inDays(n int) string { return time.Now().AddDate(0, 0, n).Format(time.DateOnly) }

// kit membuat pesanan alat dari pelanggan, menghargainya, lalu membayarnya.
func (s shop) kit(a *member, items m) (contract.HardwareOrder, string) {
	s.t.Helper()
	o := read[contract.HardwareOrder](s.t, s.do("POST", "~/hardware/orders", m{"bundles": m{}, "items": items, "address": "Jalan Mawar 10, Makassar", "note": "", "sure": true}))
	id := o.Id.String()
	got[orderRow](a, "hargaiPesanan", id, m{"ongkir": "20000", "jatuh_tempo": inDays(7), "perkiraan": inDays(10), "yakin": true})
	s.buy(m{"kind": "hardware", "order_id": o.Id})
	return o, id
}

func (s shop) device(id string) contract.HardwareOrder {
	s.t.Helper()
	for _, x := range read[contract.HardwareOrderList](s.t, s.do("GET", "~/hardware/orders", nil)).Items {
		if x.Id.String() == id {
			return x
		}
	}
	s.t.Fatal("pesanannya nggak ada")
	return contract.HardwareOrder{}
}

func (a *member) passAll(id string, x orderRow) {
	a.t.Helper()
	for i := range x.Uji {
		got[any](a, "centangUji", id, i, true)
	}
}

// Alat kasir: dibeli sesudah dibayar, dites sebelum dikirim, dan rusaknya punya jalan.
func TestHardwareSteps(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	a.fresh()
	got[any](a, "simpan", "perangkat", "hp", m{"harga": "1500000", "stok": nil, "dijual": true}, m{"alasan": "uji"})
	got[any](a, "simpan", "perangkat", "printer58", m{"harga": "300000", "stok": nil, "dijual": true}, m{"alasan": "uji"})
	s := newShop(t, "kelontong", 1)
	want(t, "belum bisa dipesan", s.do("POST", "~/hardware/orders", m{"bundles": m{}, "items": m{"timbangan": 1}, "address": "Jalan Mawar 10, Makassar", "note": "", "sure": true}), 400, "INVALID_INPUT")

	k := read[contract.HardwareOrder](t, s.do("POST", "~/hardware/orders", m{"bundles": m{}, "items": m{"hp": 1, "printer58": 1}, "address": "Jalan Mawar 10, Makassar", "note": "", "sure": true}))
	id := k.Id.String()
	a.no("isian_salah", "hargaiPesanan", id, m{"ongkir": "20000", "jatuh_tempo": inDays(7)})
	a.no("isian_salah", "hargaiPesanan", id, m{"ongkir": "20000", "jatuh_tempo": inDays(7), "perkiraan": inDays(-1)})
	got[any](a, "hargaiPesanan", id, m{"ongkir": "20000", "jatuh_tempo": inDays(7), "perkiraan": inDays(10)})
	buy := m{"ke": "dibeli", "pemasok": "Toko Grosir", "modal": "1400000", "datang": inDays(3)}
	a.no("dilarang", "majukanPesanan", id, buy)
	see := s.device(id)
	is(t, "kelihatan sebelum bayar", []string{*see.Lines[0].Price, see.Shipping.String(), string(*see.Eta)}, []string{"1500000", "20000", inDays(10)})
	s.buy(m{"kind": "hardware", "order_id": k.Id})

	// Dibeli ke pemasok.
	for name, bad := range map[string]m{"tanpa pemasok": {"pemasok": ""}, "modal nol": {"modal": "0"}, "modal minus": {"modal": "-1"}, "datang kemarin": {"datang": inDays(-1)}} {
		in := m{}
		for x, y := range buy {
			in[x] = y
		}
		for x, y := range bad {
			in[x] = y
		}
		if r := a.call("majukanPesanan", id, in); r.Galat.Kode != "isian_salah" {
			t.Error(name, r.OK, r.Galat)
		}
	}
	a.no("dilarang", "betulinBeli", id, buy)
	is(t, "dibeli", got[orderRow](a, "majukanPesanan", id, buy).Status, "dibeli")
	is(t, "dibetulin", *got[orderRow](a, "betulinBeli", id, m{"pemasok": "Toko Grosir", "modal": "1450000", "datang": inDays(4)}).Modal, "1450000")
	want(t, "batal sendiri", s.do("POST", "~/hardware/orders/"+id+"/actions", m{"action": "cancel"}), 422, "NOT_ALLOWED")

	// Disetel: nomor seri dulu, lalu semua ujinya.
	a.no("dilarang", "centangUji", id, 0, true)
	a.no("isian_salah", "majukanPesanan", id, m{"seri": []m{{"perangkat": "hp", "nomor": "STEP-H1"}}})
	x := got[orderRow](a, "majukanPesanan", id, m{"seri": []m{{"perangkat": "hp", "nomor": "STEP-H1"}, {"perangkat": "printer58", "nomor": "STEP-P1"}}})
	is(t, "disetel", x.Status, "disiapkan")
	is(t, "daftar uji dari katalog dan umum", len(x.Uji) > 5 && x.Uji[len(x.Uji)-1].Perangkat == "", true)
	got[any](a, "simpan", "perangkat", "hp", m{"uji": []string{"Cuma satu"}}, m{"alasan": "uji"})
	send := m{"kurir": "JNE", "resi": "JN123", "lacak": "https://jne.co.id/lacak/JN123"}
	a.no("dilarang", "majukanPesanan", id, send)
	for i := 1; i < len(x.Uji); i++ {
		got[any](a, "centangUji", id, i, true)
	}
	a.no("dilarang", "majukanPesanan", id, send)
	a.no("isian_salah", "centangUji", id, len(x.Uji), true)
	is(t, "katalog baru tidak ikut", len(got[orderRow](a, "centangUji", id, 0, true).Uji), len(x.Uji))
	is(t, "pelanggan lihat yang lulus", s.device(id).Checks[0].Done, true)
	for _, bad := range []string{"http://jne.co.id/x", "javascript:alert(1)", "https://a@b.co/x", "https://jne.co.id/<b>", "https://lokal"} {
		a.no("isian_salah", "majukanPesanan", id, m{"kurir": "JNE", "resi": "JN123", "lacak": bad})
	}
	got[any](a, "majukanPesanan", id, send)
	is(t, "link lacak", s.device(id).TrackUrl, "https://jne.co.id/lacak/JN123")

	// Datang rusak: tanpa garansi, tapi cuma sampai batas harinya.
	path := "~/hardware/orders/" + id
	claims := func(in m) *httptest.ResponseRecorder { return s.do("POST", path+"/claims", in) }
	bad := m{"device": "hp", "serial": "STEP-H1", "kind": "arrival", "fault": "broken", "problem": "Layarnya retak dari kotaknya"}
	want(t, "belum sampai", claims(bad), 422, "NOT_ALLOWED")
	s.do("POST", path+"/actions", m{"action": "receive"})
	want(t, "seri orang lain", claims(with(bad, m{"serial": "STEP-P1"})), 400, "INVALID_INPUT")
	want(t, "alat nggak dipesan", claims(with(bad, m{"device": "laci"})), 400, "INVALID_INPUT")
	want(t, "jenis ngawur", claims(with(bad, m{"kind": "x"})), 400, "INVALID_INPUT")
	want(t, "garansi belum mulai", claims(with(bad, m{"kind": "warranty"})), 400, "INVALID_INPUT")
	c := read[contract.HardwareOrder](t, claims(bad)).Claims[0]
	want(t, "dobel", claims(bad), 400, "INVALID_INPUT")
	step := func(id string, in m) *httptest.ResponseRecorder { return s.do("POST", path+"/claims/"+id+"/steps", in) }
	cid := c.Id.String()
	want(t, "udah jalan sebelum dijawab", step(cid, m{"action": "working"}), 422, "NOT_ALLOWED")
	want(t, "cek ulang sebelum ditolak", step(cid, m{"action": "again", "note": "Tolong dilihat lagi"}), 422, "NOT_ALLOWED")

	// Dibenerin dari jauh belum beres, barangnya dikirim balik, lalu diganti.
	answer := func(status string, over m) m {
		return with(m{"status": status, "jawaban": "Begini caranya", "seri_baru": ""}, over)
	}
	got[any](a, "jawabKlaim", id, cid, answer("jauh", nil))
	got[any](a, "jawabKlaim", id, cid, answer("kirim", nil))
	want(t, "tanpa resi", step(cid, m{"action": "send", "courier": "JNE"}), 400, "INVALID_INPUT")
	read[contract.HardwareOrder](t, step(cid, m{"action": "send", "courier": "JNE", "tracking": "BALIK1"}))
	a.no("isian_salah", "jawabKlaim", id, cid, answer("diganti", m{"seri_baru": "STEP-H2"}))
	a.no("isian_salah", "jawabKlaim", id, cid, answer("diganti", m{"seri_baru": "STEP-P1", "kurir_pulang": "JNE", "resi_pulang": "PULANG1"}))
	x = got[orderRow](a, "jawabKlaim", id, cid, answer("diganti", m{"seri_baru": "STEP-H2", "kurir_pulang": "JNE", "resi_pulang": "PULANG1"}))
	is(t, "tercatat", []string{x.Klaim[0].Status, x.Klaim[0].Resi_pergi, x.Klaim[0].Resi_pulang, x.Seri[0].Nomor}, []string{"diganti", "BALIK1", "PULANG1", "STEP-H2"})
	a.no("dilarang", "jawabKlaim", id, cid, answer("ditolak", nil))
	is(t, "udah jalan", string(read[contract.HardwareOrder](t, step(cid, m{"action": "working"})).Claims[0].Status), "finished")

	// Ditolak bisa minta dicek ulang, tapi cuma sekali. Yang nggak bisa dibenerin jadi pengajuan uang balik.
	p := with(bad, m{"device": "printer58", "serial": "STEP-P1", "fault": "wrong", "problem": "Yang datang ukuran 80 mm"})
	pid := ""
	for _, y := range read[contract.HardwareOrder](t, claims(p)).Claims {
		if y.Device == "printer58" {
			pid = y.Id.String()
		}
	}
	got[any](a, "jawabKlaim", id, pid, answer("ditolak", nil))
	read[contract.HardwareOrder](t, step(pid, m{"action": "again", "note": "Fotonya udah kukirim di obrolan"}))
	got[any](a, "jawabKlaim", id, pid, answer("ditolak", nil))
	want(t, "cek ulang dua kali", step(pid, m{"action": "again", "note": "Sekali lagi ya, tolong"}), 422, "NOT_ALLOWED")
	want(t, "seri lama udah mati", claims(bad), 400, "INVALID_INPUT")
	q := with(bad, m{"serial": "STEP-H2"})
	for _, y := range read[contract.HardwareOrder](t, claims(q)).Claims {
		if y.Status == "checking" {
			pid = y.Id.String()
		}
	}
	got[any](a, "jawabKlaim", id, pid, answer("uang", nil))
	r := s.returns().Items
	is(t, "jadi pengajuan", len(r) == 1 && r[0].Reason == "damaged" && r[0].Status == "asked", true)
	open := a.case_(r[0].Id.String())
	is(t, "dilihat orang", open.Usulan.Hasil, "cek")

	// Orang lain tidak bisa menyentuhnya, dan server pelanggan tidak bisa menjawab laporannya sendiri.
	other := newShop(t, "kelontong", 1)
	want(t, "langkah orang lain", other.do("POST", path+"/claims/"+pid+"/steps", m{"action": "working"}), 404, "NOT_FOUND")
	if err := s.asApp(`UPDATE hardware_claims SET status = 'replaced' WHERE id = $1`, pid); err == nil {
		t.Error("server pelanggan bisa menjawab laporannya sendiri")
	}
	if err := s.asApp(`UPDATE hardware_orders SET cost = 1 WHERE id = $1`, id); err == nil {
		t.Error("server pelanggan bisa mengubah modal")
	}

	// Lewat batasnya, laporan datang rusak ditolak.
	force(t, `UPDATE hardware_history SET created_at = created_at - interval '8 days' WHERE order_id = $1`, id)
	want(t, "telat lapor", claims(with(p, m{"fault": "missing"})), 422, "NOT_ALLOWED")
}

// Yang diam tetap maju: dianggap sampai, lalu garansinya mulai.
func TestQuietOrders(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	a.fresh()
	got[any](a, "simpan", "perangkat", "printer58", m{"harga": "300000", "stok": 9, "dijual": true}, m{"alasan": "uji"})
	s := newShop(t, "kelontong", 1)
	_, id := s.kit(a, m{"printer58": 1})
	x := got[orderRow](a, "majukanPesanan", id, m{"seri": []m{{"perangkat": "printer58", "nomor": "QUIET-1"}}})
	a.passAll(id, x)
	got[any](a, "majukanPesanan", id, m{"kurir": "JNE", "resi": "X1"})
	turn := func(want string) {
		t.Helper()
		if err := o.svc.QuietOrders(t.Context()); err != nil {
			t.Fatal(err)
		}
		is(t, "statusnya", string(s.device(id).Status), want)
	}
	back := func(days int) {
		force(t, `UPDATE hardware_history SET created_at = created_at - make_interval(days => $2) WHERE order_id = $1`, id, days)
	}
	turn("shipped")
	back(4)
	n := read[contract.NoticeList](t, s.do("GET", "~/notices", nil)).Items
	is(t, "diingetin", len(n) > 0 && n[0].Id == "alat-"+id || len(n) > 1 && n[1].Id == "alat-"+id, true)
	turn("shipped")
	back(4)
	turn("received")
	turn("received")
	back(8)
	turn("done")
	is(t, "garansinya mulai", len(s.device(id).Warranties), 1)
	turn("done")
	is(t, "sekali aja", scalar[int](t, `SELECT count(*) FROM hardware_history WHERE order_id = $1 AND by_name = 'Sistem'`, id), 2)
}

// Batal sesudah dibeli: uangnya balik dikurangi yang benar-benar ditagih pemasok, dan untungnya nol.
func TestCancelBoughtHardware(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	a.fresh()
	alone(t, a)
	got[any](a, "simpan", "perangkat", "printer58", m{"harga": "300000", "stok": nil, "dijual": true}, m{"alasan": "uji"})
	got[any](a, "simpan", "perangkat", "laci", m{"harga": "250000", "stok": nil, "dijual": true}, m{"alasan": "uji"})
	s := newShop(t, "kelontong", 1)
	look := func() profitRow { t.Helper(); return got[profitRow](a, "untung", 1) }
	start := look()
	_, id := s.kit(a, m{"printer58": 1, "laci": 1})
	got[any](a, "majukanPesanan", id, m{"ke": "dibeli", "pemasok": "Toko Grosir", "modal": "430001", "datang": inDays(3)})
	mid := look()
	is(t, "modal aslinya kepakai", minus(t, mid.Total.Untung, start.Total.Untung), 550000-430001)

	bill := got[[]struct{ ID, Usaha_id string }](a, "semua", "tagihan")
	invoice := ""
	for _, x := range bill {
		if x.Usaha_id == s.tenant.String() {
			invoice = x.ID
		}
	}
	q := s.asked(uuid.MustParse(invoice), "cancel_order")
	qid := q.Id.String()
	is(t, "dilihat orang", a.case_(qid).Usulan.Hasil, "cek")
	v := a.take(qid).Versi
	in := func(amount, fee string) m {
		return m{"apa": "setuju", "jumlah": amount, "potongan": fee, "alasan": "Dipotong biaya batal pemasok", "cabut": false, "versi": v}
	}
	a.no("isian_salah", "putuskanUangBalik", qid, in("520000", "60000"))
	a.no("isian_salah", "putuskanUangBalik", qid, in("520000", "-50000"))
	got[any](a, "putuskanUangBalik", qid, in("520000", "50000"))
	end := look()
	is(t, "untungnya nol", minus(t, end.Total.Untung, start.Total.Untung)+minus(t, end.Ongkir, start.Ongkir), 0)
	y := s.returns().Items[0]
	is(t, "potongannya kelihatan", y.Fee.String()+" "+*y.Amount, "50000 520000")
	is(t, "pesanannya batal", string(s.device(id).Status), "cancelled")

	// Paket biasa tidak bisa dipotong.
	w := newShop(t, "kelontong", 1)
	p := w.buy(wantPlan("mulai", 1))
	z := w.asked(p.Id, "changed").Id.String()
	v = a.take(z).Versi
	a.no("isian_salah", "putuskanUangBalik", z, in("60000", "9000"))
}
