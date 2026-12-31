//go:build integration

package integration

import (
	"fmt"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
)

type path struct {
	flow, template string
	others         []string // cara lain di cabang yang sama
	module         string
	bad            []m // isian yang kurang, harus ditolak
	body           m
	stages         int
	steps          []string
}

// Tiap alur di papan dijalankan dari awal sampai habis. Uang, stok, laci, dan laporannya harus sama di semua alur.
func TestEveryFlowAddsUp(t *testing.T) {
	soon, later := slot(1, 10, 0), slot(1, 11, 0)
	visit := m{"starts_at": soon}
	for _, x := range []path{
		{"T3", "kelontong", []string{"T1"}, "pesanan", nil, nil, 4, []string{"INVALID_INPUT>Dikirim", "Dikemas", "Siap diambil", "NOT_PAID>Selesai", "+20000", "Selesai"}},
		{"T3", "kelontong", nil, "pesanan", nil, detail("kirim", "Jalan Mawar 4"), 5, []string{"+5000", "Dikemas", "Dikirim", "Diterima", "NOT_PAID>Selesai", "+15000", "Selesai"}},
		{"T4", "online", []string{"T3"}, "pesanan", []m{nil}, detail("khas.pesanan_app", "SHP-1"), 5, []string{"Diterima", "NOT_PAID>Selesai", "+20000", "Selesai"}},

		{"K1", "laundry", nil, "pekerjaan", nil, nil, 7, []string{"Siap diambil", "NOT_PAID>Serahkan", "+20000", "Serahkan"}},
		{"K2", "laundry", nil, "pekerjaan", nil, nil, 7, []string{"Konfirmasi", "NOT_PAID>Kerjakan", "+19999", "NOT_PAID>Kerjakan", "+1", "Serahkan"}},
		{"K3", "wash", nil, "pekerjaan", nil, nil, 4, []string{"INVALID_INPUT>Periksa", "Siap diambil", "NOT_PAID>Serahkan", "+20000", "Serahkan"}},
		{"K4", "laundry", nil, "pekerjaan", []m{nil}, detail("kirim", "Jalan Mawar 4"), 7, []string{"Siap diambil", "NOT_PAID>Serahkan", "+20000", "Serahkan"}},
		{"K5", "tailor", nil, "pekerjaan", nil, nil, 7, []string{"NOT_APPROVED>Kerjakan", "Hitung tarif", "Konfirmasi", "NO_DEPOSIT>Kerjakan", "+5000", "Siap diambil", "NOT_PAID>Serahkan", "+15000", "Serahkan"}},

		{"J1", "barber", []string{"J2"}, "jadwal", nil, with(visit, detail("antrean", "7")), 4, []string{"INVALID_INPUT>Cari slot", "Hadir", "+20000", "Selesai"}},
		{"J2", "barber", []string{"J1"}, "jadwal", nil, with(visit, m{"ends_at": later}), 6, []string{"Hadir", "+20000", "Selesai"}},
		{"J3", "salon", nil, "jadwal", nil, with(visit, m{"ends_at": later}), 6, []string{"Tahan sementara", "NO_DEPOSIT>Konfirmasi", "+5000", "Hadir", "+15000", "Selesai"}},
		{"J4", "sport", nil, "jadwal", nil, with(visit, m{"ends_at": later}), 6, []string{"NOT_PAID>Selesai", "+20000", "Selesai"}},
		{"J5", "groom", nil, "jadwal", nil, with(visit, m{"ends_at": later}), 6, []string{"Hadir", "NOT_PAID>Selesai", "+20000", "Selesai"}},

		{"B1", "car", nil, "servis", nil, detail("persetujuan", "Telepon"), 7, []string{"Uji", "+20000", "Serahkan"}},
		{"B2", "moto", nil, "servis", nil, nil, 3, []string{"INVALID_INPUT>Disetujui", "Perbaiki", "+20000", "Serahkan"}},
		{"B3", "appliance", nil, "servis", []m{visit, detail("khas.alamat", "Jalan Mawar 4")}, with(visit, detail("khas.alamat", "Jalan Mawar 4", "persetujuan", "Telepon")), 7, []string{"Uji", "+20000", "Serahkan"}},

		{"G2", "grocery_wh", nil, "pesanan", nil, nil, 4, []string{"INVALID_INPUT>Kirim", "Alokasikan stok", "NOT_PAID>Terima", "+20000", "Lunas"}},
		{"G1", "drink", nil, "pesanan", nil, nil, 7, []string{"Tagih", "NOT_PAID>Lunas", "+20000", "Lunas"}},
		{"G3", "b2b", nil, "pesanan", []m{nil}, detail("khas.rutin", "Senin dan Kamis"), 7, []string{"Tagih", "+20000", "Lunas"}},
		{"G4", "distributor", nil, "pesanan", []m{nil, detail("khas.sales", "Budi")}, detail("khas.sales", "Budi", "khas.area", "Barat"), 7, []string{"Tagih", "+20000", "Lunas"}},

		{"R1", "design", nil, "proyek", nil, nil, 7, []string{"Kerjakan", "+20000", "Tagih sisa"}},
		{"R2", "design", nil, "proyek", nil, nil, 6, []string{"INVALID_INPUT>Penawaran", "Disepakati", "NO_DEPOSIT>Kerjakan", "+10000", "Serahkan", "+10000", "Tagih sisa"}},
		{"R3", "photo", nil, "proyek", []m{nil}, detail("khas.acara", "2027-01-20"), 6, []string{"NO_DEPOSIT>Disepakati", "+5000", "Tinjau", "NOT_PAID>Serahkan", "+15000", "Tagih sisa"}},
		{"R4", "clean", nil, "proyek", []m{visit, detail("khas.alamat", "Jalan Mawar 4")}, with(visit, detail("khas.alamat", "Jalan Mawar 4")), 5, []string{"Serahkan", "+20000", "Tagih sisa"}},
		{"R5", "consult", nil, "proyek", []m{nil}, visit, 5, []string{"Serahkan", "+20000", "Tagih sisa"}},

		{"D1", "pulsa", nil, "pesanan", nil, detail("tujuan", "081234567890"), 6, []string{"NOT_PAID>Proses", "+20000", "Selesai"}},
		{"D2", "voucher", nil, "pesanan", nil, nil, 5, []string{"INVALID_INPUT>Verifikasi tujuan", "NOT_PAID>Proses", "+20000", "Selesai"}},
	} {
		t.Run(x.flow+" "+x.template, func(t *testing.T) {
			s, p := newFlowShop(t, x.template, append([]string{x.flow}, x.others...)...)
			for _, b := range x.bad {
				want(t, "isian wajibnya kurang", s.do("POST", "/orders", two(p, x.module, b)), 400, "INVALID_INPUT")
			}
			o := s.order(two(p, x.module, x.body))
			is(t, "alur", *o.Flow, x.flow)
			is(t, "banyak tahap", len(o.Stages), x.stages)
			s.walk(&o, x.steps...)
			s.done(o)
		})
	}
}

// Sewa: barangnya cuma keluar sementara, jadi stoknya tidak berkurang.
func TestRentalFlows(t *testing.T) {
	when := m{"starts_at": time.Now().Add(time.Minute), "ends_at": time.Now().Add(24 * time.Hour)}
	rent := func(t *testing.T, template, flow string, more m, steps ...string) (shop, contract.Order) {
		t.Helper()
		s, p := newFlowShop(t, template, flow)
		o := s.order(two(p, "sewa", with(when, more)))
		is(t, "alur", *o.Flow, flow)
		s.walk(&o, steps...)
		is(t, "stok", s.stock("Barang uji"), "10")
		is(t, "laci", s.drawer(), "120000")
		s.settled()
		return s, o
	}
	t.Run("S1", func(t *testing.T) {
		rent(t, "camera", "S1", nil, "Serah keluar", "NOT_PAID>Dipakai", "+20000", "Dipakai", "Dikembalikan", "Tutup")
	})
	t.Run("S2", func(t *testing.T) {
		rent(t, "camera", "S2", nil, "INVALID_INPUT>Reservasi", "+20000", "Dipakai", "Tutup")
	})
	t.Run("S3", func(t *testing.T) {
		rent(t, "event", "S3", detail("khas.acara", "Gedung Serbaguna"), "NO_DEPOSIT>Serah keluar", "+5000", "Dipakai", "Dikembalikan", "NOT_PAID>Periksa", "+15000", "Tutup")
	})
	t.Run("S4", func(t *testing.T) {
		s, p := newFlowShop(t, "vehicle", "S4", "S1")
		budi := s.hire(t, "Budi", s.role(t, "manager"), s.out)
		trip := with(two(p, "sewa", with(when, m{"assignee_id": budi.id}, detail("khas.tujuan", "Bandara"))), m{"lines": []m{line(p, 0, "1", nil)}})
		want(t, "tanpa sopir", s.do("POST", "/orders", with(trip, m{"assignee_id": nil})), 400, "INVALID_INPUT")
		want(t, "tanpa tujuan", s.do("POST", "/orders", with(trip, m{"details": m{}})), 400, "INVALID_INPUT")
		o := s.order(trip)
		want(t, "sopir yang sama di waktu yang sama", s.do("POST", "/orders", trip), 400, "INVALID_INPUT")
		// Tanpa sopir masih boleh, soalnya mobilnya ada sepuluh.
		self := s.order(with(trip, m{"flow": "S1", "details": m{"khas.tujuan": "Pasar"}}))
		is(t, "tujuan di cara yang tidak menanyakannya", self.Details["khas.tujuan"], "")
		s.walk(&o, "NO_DEPOSIT>Serah keluar", "+5000", "Serah keluar")
		want(t, "jaminan waktu pakai sopir", s.act(s.client, o, "handover", m{"ticks": []string{}, "deposit": "5000", "method": "cash"}), 400, "INVALID_INPUT")
		s.walk(&o, "Dikembalikan", "NOT_PAID>Tutup", "+5000", "Tutup")
		is(t, "tujuan disimpan tersandi", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1 AND details::text LIKE '%Bandara%'`, s.tenant), 0)
		// Sopirnya bebas lagi sesudah yang lama beres.
		s.order(trip)
		s.settled()
	})
}

// B2: harganya disetujui di tempat. Riwayat biayanya tetap tercatat dan naiknya harga tidak memundurkan tahapnya.
func TestQuickRepair(t *testing.T) {
	s, p := newFlowShop(t, "moto", "B2")
	free := s.order(m{"module": "servis", "customer": "Bu Rina", "title": "Rem bunyi"})
	s.refuse("dikerjakan tanpa harga", free, "move", m{"to": "Perbaiki"}, 422, "NOT_PRICED")
	o := s.order(two(p, "servis", nil))
	s.move(&o, "Perbaiki")
	s.next(&o, "", m{"customer": "Bu Rina", "title": "Servis", "total": "35000", "lines": []m{line(p, 0, "2", nil)}})
	is(t, "tahap sesudah harganya naik", o.Stage, "Perbaiki")
	is(t, "biaya yang disetujui", scalar[string](t, `SELECT string_agg(total::text || ' ' || approved_through, ', ' ORDER BY version) FROM industry_repair.estimates WHERE tenant_id = $1`, s.tenant), "20000 di tempat, 35000 di tempat")
	s.walk(&o, "+35000", "Serahkan")
	is(t, "sudah lunas", o.Paid, "35000")
	claim := s.order(m{"module": "servis", "customer": "Bu Rina", "title": "Masih bunyi", "origin_id": o.Id})
	s.move(&claim, "Perbaiki", "Serahkan")
	s.settled()
}

// J1 di samping J4: nomor antrean tidak boleh jadi jalan memutar dari bayar di awal.
func TestQueueIsNotALoophole(t *testing.T) {
	s, p := newFlowShop(t, "sport", "J4")
	at := m{"starts_at": slot(1, 10, 0), "ends_at": slot(1, 11, 0)}
	o := s.order(two(p, "jadwal", with(at, detail("antrean", "7"))))
	is(t, "alur", *o.Flow, "J4")
	s.refuse("main sebelum lunas", o, "move", m{"to": "Hadir"}, 422, "NOT_PAID")
	want(t, "cara antre yang tidak dipakai", s.do("POST", "/orders", two(p, "jadwal", with(at, m{"flow": "J1"}))), 400, "INVALID_INPUT")
}

// Harga yang dinaikkan sesudah lunas harus dilunasi lagi sebelum lanjut.
func TestPriceRaisedAfterPaid(t *testing.T) {
	s, p := newFlowShop(t, "laundry", "K2")
	o := s.order(two(p, "pekerjaan", nil))
	s.walk(&o, "+20000", "Kerjakan")
	s.next(&o, "", m{"customer": "Bu Rina", "title": "", "total": "25000"})
	s.walk(&o, "NOT_PAID>Periksa", "+5000", "Serahkan")
	is(t, "laci", s.drawer(), "125000")
	s.settled()
}

// G2 tidak memakai kiriman, dan batas kreditnya diganti dengan bayar langsung.
func TestWarehousePickup(t *testing.T) {
	s, p := newFlowShop(t, "grocery_wh", "G2")
	c := s.customer("Toko Jaya", m{"credit_limit": "1000"})
	o := s.order(two(p, "pesanan", m{"customer_id": c.Id}))
	s.move(&o, "Alokasikan stok")
	s.refuse("dikirim", o, "shipments", m{"quantities": []string{"2"}}, 400, "INVALID_INPUT")
	s.walk(&o, "+20000", "Lunas")
	s.done(o)
}

// P2: rencananya tidak pernah dobel, bahannya cuma keluar sekali, dan hasilnya yang diserahkan.
func TestMadeToOrder(t *testing.T) {
	s := newShop(t, "garment", 2).open("100000").flows("P2", "P1").turnOn("resep")
	cloth := s.add("Kain", "m", "1500", "100", m{"kind": "ingredient", "cost": "1000"})
	shirt := s.add("Kaus", "pcs", "10000", "0", m{"ingredients": []m{{"product_id": cloth.Id, "quantity": "2"}}})
	cap := s.add("Topi", "pcs", "5000", "0", nil)
	o := s.order(m{"module": "pesanan", "customer": "Bu Rina", "title": "", "ends_at": slot(5, 9, 0), "lines": []m{line(shirt, 0, "2", nil), line(cap, 0, "1", nil)}})
	is(t, "alur", *o.Flow, "P2")
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	want(t, "kasir membuat rencana", s.as(k.client, "POST", "/orders/"+o.Id.String()+"/production", m{"version": o.Version}), 403, "FORBIDDEN")
	s.refuse("dibikin sebelum uang muka", o, "production", nil, 422, "NO_DEPOSIT")
	s.next(&o, "payments", pay("10000"))

	// Sepuluh tekanan bersamaan, masing-masing dengan kunci kirim sendiri.
	c := s.client
	c.on = busy()
	got := make([]*httptest.ResponseRecorder, 10)
	var wg sync.WaitGroup
	for i := range got {
		wg.Go(func() { got[i] = s.act(c, o, "production", nil) })
	}
	wg.Wait()
	ok := 0
	for _, w := range got {
		if w.Code == 200 {
			ok++
			o = read[contract.Order](t, w)
		}
	}
	is(t, "yang berhasil", ok, 1)
	is(t, "baris yang sudah direncanakan", *o.Planned, "[0 1]")
	plans := read[contract.OrderPage](t, s.do("GET", "/orders?module=produksi&state=open", nil)).Items
	is(t, "rencana", len(plans), 2)
	s.refuse("ditekan lagi", o, "production", nil, 422, "ALREADY_DONE")
	s.refuse("barangnya diganti sesudah direncanakan", o, "", m{"customer": "Bu Rina", "title": "", "ends_at": slot(5, 9, 0), "lines": []m{line(shirt, 0, "9", nil), line(cap, 0, "1", nil)}}, 422, "ALREADY_DONE")

	for _, x := range plans {
		if !strings.HasSuffix(x.Title, " buat "+o.Number) {
			t.Error("asal pesanannya tidak disebut:", x.Title)
		}
		if strings.HasPrefix(x.Title, "Topi") {
			// Rencana yang dibatalkan boleh dibuat lagi, yang masih jalan tidak ikut dobel.
			s.next(&x, "cancel", m{"reason": "Salah ukuran", "used": false})
			continue
		}
		s.move(&x, "Masukkan stok jadi")
	}
	is(t, "bahan yang dipakai", s.stock("Kain"), "96")
	is(t, "hasilnya", s.stock("Kaus"), "2")
	o = read[contract.Order](t, s.do("GET", "/orders/"+o.Id.String(), nil))
	is(t, "yang masih direncanakan", *o.Planned, "[0]")
	s.next(&o, "production", nil)
	again := read[contract.OrderPage](t, s.do("GET", "/orders?module=produksi&state=open", nil)).Items
	is(t, "rencana kedua", row(len(again), again[0].Lines[0].Name), "1 Topi")
	s.move(&again[0], "Masukkan stok jadi")
	s.walk(&o, "Dikemas", "NOT_PAID>Selesai", "+15000", "Selesai")
	is(t, "kaus sesudah diserahkan", s.stock("Kaus"), "0")
	is(t, "bahan tidak dipotong dua kali", s.stock("Kain"), "96")
	is(t, "laci", s.drawer(), "125000")
	is(t, "penjualan", s.report(s.client, "period=day").Sales, "25000")
	s.refuse("direncanakan sesudah diserahkan", o, "production", nil, 422, "ALREADY_DONE")
	s.settled()

	// Rencana yang dibuang ke Sampah tidak bisa dipulihkan kalau barangnya sudah punya rencana baru.
	n := s.order(m{"module": "pesanan", "customer": "Bu Tini", "title": "", "ends_at": slot(5, 9, 0), "paid": "1000", "method": "cash", "lines": []m{line(cap, 0, "1", nil)}})
	s.next(&n, "production", nil)
	first := read[contract.OrderPage](t, s.do("GET", "/orders?module=produksi&state=open", nil)).Items[0]
	if w := s.do("DELETE", fmt.Sprintf("/orders/%s?expected_version=%d", first.Id, first.Version), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	s.next(&n, "production", m{"version": read[contract.Order](t, s.do("GET", "/orders/"+n.Id.String(), nil)).Version})
	want(t, "pulihkan rencana yang sudah diganti", s.do("POST", "~/trash/order/"+first.Id.String()+"/restore", nil), 422, "ALREADY_DONE")
}

// Rencana produksi cuma ada di cara yang memang memesan lalu membuat.
func TestPlanOnlyWhereItBelongs(t *testing.T) {
	s, p := newFlowShop(t, "kelontong", "T3")
	o := s.order(two(p, "pesanan", nil))
	s.refuse("toko membuat rencana produksi", o, "production", nil, 403, "FORBIDDEN")
	is(t, "tidak ada kerjaan nyasar", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1`, s.tenant), 1)
}

// J7: kursinya baru terkunci sesudah lunas.
func TestClassFlow(t *testing.T) {
	s, p := newFlowShop(t, "course", "J7")
	day := int(time.Now().In(time.FixedZone("WITA", 8*3600)).Weekday())
	c := read[contract.Class](t, s.do("POST", "/classes", m{"name": "Piano", "capacity": 1, "days": []int{day}, "from": "00:01", "until": "23:59"}))
	o := s.order(two(p, "jadwal", m{"class_id": c.Id}))
	is(t, "alur", *o.Flow, "J7")
	s.walk(&o, "NOT_PAID>Konfirmasi", "+20000", "Hadir", "IN_PROGRESS>Selesai")
	s.next(&o, "attendance", m{"day": time.Now().In(time.FixedZone("WITA", 8*3600)).Format(time.DateOnly), "undo": false})
	if o.Stage != "Selesai" {
		s.move(&o, "Selesai")
	}
	s.done(o)
}

// Alur kerjaan tidak pernah dipercaya dari kategori lain, dan kamar kategori tidak bisa menulisnya.
func TestFlowStaysInItsCategory(t *testing.T) {
	s, p := newFlowShop(t, "salon", "J3")
	for _, k := range []string{"T3", "K2", "J4", "J9", "x"} {
		want(t, "cara "+k, s.do("POST", "/orders", two(p, "jadwal", m{"starts_at": slot(1, 10, 0), "flow": k})), 400, "INVALID_INPUT")
	}
	o := s.order(two(p, "jadwal", m{"starts_at": slot(1, 10, 0), "ends_at": slot(1, 11, 0)}))
	for _, id := range []string{"booking", "fnb"} {
		tx, err := admin.Begin(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		tx.Exec(t.Context(), "SET LOCAL ROLE "+industry.Module{ID: id}.DBRole())
		if _, err := tx.Exec(t.Context(), `UPDATE orders SET flow = 'J2' WHERE id = $1`, uuid.UUID(o.Id)); err == nil {
			t.Error(id, "bisa mengganti alurnya")
		}
		tx.Rollback(t.Context())
	}
}
