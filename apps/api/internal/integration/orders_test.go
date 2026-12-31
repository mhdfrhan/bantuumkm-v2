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
	"bantuumkm/api/internal/money"
)

func (s shop) order(body m) contract.Order {
	s.t.Helper()
	return read[contract.Order](s.t, s.do("POST", "/orders", body))
}

func (s shop) act(c client, o contract.Order, path string, body m) *httptest.ResponseRecorder {
	s.t.Helper()
	in := m{"version": o.Version}
	for k, v := range body {
		in[k] = v
	}
	if path == "" {
		return s.as(c, "PUT", "/orders/"+o.Id.String(), in)
	}
	return s.as(c, "POST", "/orders/"+o.Id.String()+"/"+path, in)
}

// next menjalankan satu perubahan yang harus berhasil.
func (s shop) next(o *contract.Order, path string, body m) {
	s.t.Helper()
	*o = read[contract.Order](s.t, s.act(s.client, *o, path, body))
}

func (s shop) move(o *contract.Order, to ...string) {
	s.t.Helper()
	for _, x := range to {
		s.next(o, "move", m{"to": x})
		is(s.t, "tahap", o.Stage, x)
	}
}

func (s shop) refuse(name string, o contract.Order, path string, body m, status int, code string) {
	s.t.Helper()
	want(s.t, name, s.act(s.client, o, path, body), status, code)
}

func (s shop) turnOn(modules ...string) shop {
	s.t.Helper()
	for _, x := range modules {
		if w := s.do("PUT", "~/modules/"+x, m{"enabled": true}); w.Code != 204 {
			s.t.Fatal(x, w.Code, w.Body)
		}
	}
	return s
}

func pay(amount string) m { return m{"amount": amount, "method": "cash"} }

func detail(kv ...string) m {
	d := m{}
	for i := 0; i < len(kv); i += 2 {
		d[kv[i]] = kv[i+1]
	}
	return m{"details": d}
}

func with(a m, rest ...m) m {
	out := m{}
	for _, x := range append([]m{a}, rest...) {
		for k, v := range x {
			out[k] = v
		}
	}
	return out
}

func number(x int) string { return fmt.Sprintf("%02d", x) }

// settled memeriksa uang dan stok kerjaan cocok dengan semua catatannya.
func (s shop) settled() {
	s.t.Helper()
	s.balanced()
	is(s.t, "kerjaan yang bayarannya beda dari catatan uangnya", scalar[int](s.t, `SELECT count(*) FROM orders o WHERE o.tenant_id = $1 AND o.sale_id IS NULL
		AND o.paid <> (SELECT coalesce(sum(total), 0) FROM sales x WHERE x.tenant_id = o.tenant_id AND x.order_id = o.id AND x.kind IN ('order_payment', 'order_refund'))`, s.tenant), 0)
	is(s.t, "kerjaan yang totalnya beda dari barisnya", scalar[int](s.t, `SELECT count(*) FROM orders o WHERE o.tenant_id = $1 AND o.module <> 'produksi' AND o.purged_at IS NULL AND o.cancelled_at IS NULL
		AND EXISTS (SELECT 1 FROM order_lines l WHERE l.tenant_id = o.tenant_id AND l.order_id = o.id)
		AND o.total <> o.extra + o.charged + (SELECT sum(total) FROM order_lines l WHERE l.tenant_id = o.tenant_id AND l.order_id = o.id)`, s.tenant), 0)
	is(s.t, "jejak tahap yang beda dari tahapnya", scalar[int](s.t, `SELECT count(*) FROM orders o WHERE o.tenant_id = $1
		AND o.stage <> (SELECT stage FROM order_stages x WHERE x.tenant_id = o.tenant_id AND x.order_id = o.id ORDER BY x.id DESC LIMIT 1)`, s.tenant), 0)
}

func slot(day, hour, minute int) time.Time {
	n := time.Now().In(time.FixedZone("WIB", 7*3600))
	return time.Date(n.Year(), n.Month(), n.Day()+day, hour, minute, 0, 0, n.Location())
}

/* T07-A Makanan dan minuman */

// Kopi 18.000 + es krim 5.000 dua gelas jadi 46.000. Bahannya terpotong sekali walau tahapnya diulang.
func TestKitchen(t *testing.T) {
	s := newShop(t, "restoran", 2).open("0").turnOn("resep")
	bean := s.add("Kopi bubuk", "g", "300", "1000", m{"kind": "ingredient", "cost": "200"})
	milk := s.add("Susu", "ml", "30", "2000", m{"kind": "ingredient", "cost": "20"})
	latte := s.add("Es kopi susu", "gelas", "18000", "", m{"ingredients": []m{{"product_id": bean.Id, "quantity": "18"}, {"product_id": milk.Id, "quantity": "150"}}})
	ice := s.add("Es krim", "scoop", "5000", "50", nil)

	c := s.client
	c.on, c.key = busy(), uuid.NewString()
	body := m{"cart": cart(line(latte, 0, "2", m{"note": "Gula dikit"}), line(ice, 0, "2", nil)), "details": m{"meja": "4"}}
	got := make([]*httptest.ResponseRecorder, 5)
	var wg sync.WaitGroup
	for i := range got {
		wg.Go(func() { got[i] = s.as(c, "POST", "/kitchen-orders", body) })
	}
	wg.Wait()
	o := read[contract.Order](t, got[0])
	for _, w := range got {
		is(t, "tiket kembar", read[contract.Order](t, w).Id, o.Id)
	}
	is(t, "total", o.Total, "46000")
	is(t, "meja", *o.Customer, "4")
	is(t, "tahap", o.Stage, "Konfirmasi")
	is(t, "stok belum dipotong sebelum dibuat", s.stock("Kopi bubuk"), "1000")
	s.move(&o, "Siapkan")
	is(t, "kopi", s.stock("Kopi bubuk"), "964")
	is(t, "susu", s.stock("Susu"), "1700")
	is(t, "es krim", s.stock("Es krim"), "48")
	s.move(&o, "Konfirmasi", "Siapkan")
	is(t, "tidak dipotong dua kali", s.stock("Kopi bubuk"), "964")

	// Tambahan di meja yang sama jadi putaran baru, yang lama tidak dimasak lagi.
	s.move(&o, "Siap disajikan")
	s.next(&o, "lines", m{"lines": []m{line(ice, 0, "1", nil)}})
	is(t, "putaran", len(*o.Rounds), 2)
	is(t, "balik ke antrean", o.Stage, "Konfirmasi")
	is(t, "yang lama sudah dicentang", strings.Join(o.Ticks, ","), "0,1")
	s.move(&o, "Siapkan")
	is(t, "tambahannya saja yang dipotong", s.stock("Es krim"), "47")
	is(t, "kopi tetap", s.stock("Kopi bubuk"), "964")
	s.move(&o, "Siap disajikan", "Serahkan")

	// Rp51.000 dibayar dua kali. Belum boleh tutup sebelum lunas.
	s.next(&o, "payments", pay("30000"))
	s.refuse("tutup sebelum lunas", o, "move", m{"to": "Tutup pesanan"}, 422, "NOT_PAID")
	s.refuse("bayar lebih", o, "payments", pay("21001"), 400, "INVALID_INPUT")
	s.next(&o, "payments", m{"amount": "21000", "method": "qris"})
	s.move(&o, "Tutup pesanan")
	is(t, "laci", s.drawer(), "30000")
	s.refuse("tambah pesanan yang sudah tutup", o, "lines", m{"lines": []m{line(ice, 0, "1", nil)}}, 422, "ALREADY_DONE")

	// Batal sesudah dimasak: bahannya hilang, tapi tidak dipotong lagi.
	x := read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(latte, 0, "1", nil))}))
	is(t, "tanpa meja", *x.Customer, "Bungkus")
	s.move(&x, "Siapkan")
	s.next(&x, "cancel", m{"reason": "Salah pesan", "used": true})
	is(t, "tidak dipotong lagi", s.stock("Kopi bubuk"), "946")
	is(t, "modalnya tercatat hilang", scalar[string](t, `SELECT sum(value)::text FROM stock_losses WHERE tenant_id = $1`, s.tenant), "6600")
	y := read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(latte, 0, "1", nil))}))
	s.move(&y, "Siapkan")
	s.next(&y, "cancel", m{"reason": "Belum sempat dibikin", "used": false})
	is(t, "belum dipakai, bahannya balik", s.stock("Kopi bubuk"), "946")
	want(t, "stok tidak cukup", s.do("POST", "/kitchen-orders", m{"cart": cart(line(ice, 0, "500", nil))}), 422, "OUT_OF_STOCK")
	s.settled()
}

// Nota kasir masuk ke dapur sekali, uangnya tidak dihitung dua kali, dan ikut batal kalau dikembalikan semua.
func TestTillFeedsKitchen(t *testing.T) {
	s := newShop(t, "gerobak", 1).open("0")
	p := s.add("Bakso", "porsi", "12000", "20", nil)
	x := s.sold(sell(cart(line(p, 0, "2", nil)), "cash", "24000", nil)).Sale
	list := func() []contract.Order {
		return read[contract.OrderPage](t, s.do("GET", "/orders?module=dapur&state=open", nil)).Items
	}
	all := list()
	is(t, "tiket dapur", len(all), 1)
	o := all[0]
	is(t, "nomornya sama dengan notanya", o.Number, x.Number)
	is(t, "sudah lunas", o.Paid, o.Total)
	s.refuse("batal lewat papan", o, "cancel", m{"reason": "Coba", "used": false}, 422, "ALREADY_DONE")
	s.refuse("bayar lagi", o, "payments", pay("1"), 400, "INVALID_INPUT")
	s.move(&o, "Siapkan")
	is(t, "stok dipotong sekali", s.stock("Bakso"), "18")
	read[contract.Sale](t, s.do("POST", "/sales/"+x.Id.String()+"/returns", m{"reason": "Kelamaan", "sellable": false}))
	is(t, "tiketnya ikut ditutup", len(list()), 0)
	is(t, "laci", s.drawer(), "0")
	s.settled()
}

// 100 porsi x 25.000 dengan DP 500.000 menyisakan 2.000.000.
func TestCatering(t *testing.T) {
	s := newShop(t, "katering", 1).open("0")
	p := s.add("Nasi box", "porsi", "25000", "", m{"kind": "service"})
	o := read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "100", nil)), "details": m{"kirim": "Jalan Melati 5"}}))
	s.next(&o, "payments", pay("500000"))
	is(t, "sisa", o.Total-o.Paid, "2000000")
	is(t, "alamat tersimpan terenkripsi", scalar[bool](t, `SELECT details::text NOT LIKE '%Melati%' AND sealed_details IS NOT NULL FROM orders WHERE id = $1`, o.Id), true)
	is(t, "alamat kebaca lagi", o.Details["kirim"], "Jalan Melati 5")
	s.settled()
}

/* T07-B Laundry dan pengerjaan barang */

func TestLaundry(t *testing.T) {
	s := newShop(t, "laundry", 1).open("0").turnOn("uang_muka")
	kilo := s.add("Cuci kiloan", "kg", "7000", "", m{"kind": "service", "min_quantity": "3"})
	due := slot(2, 17, 0)
	body := m{"module": "pekerjaan", "customer": "Bu Sari", "title": "", "lines": []m{line(kilo, 0, "3.5", nil)}, "paid": "10000", "method": "cash", "ends_at": due}
	o := s.order(body)
	is(t, "3,5 kg x 7.000", o.Total, "24500")
	is(t, "laci sesudah DP", s.drawer(), "10000")
	s.move(&o, "Hitung tarif", "Konfirmasi", "Kerjakan", "Periksa", "Siap diambil")
	is(t, "sisa", o.Total-o.Paid, "14500")
	s.refuse("serahkan sebelum lunas", o, "move", m{"to": "Serahkan"}, 422, "NOT_PAID")
	s.refuse("diambil sebagian sebelum lunas", o, "pickups", m{"quantities": []string{"1"}}, 422, "NOT_PAID")
	old := o
	s.next(&o, "payments", pay("14500"))
	s.refuse("versi basi", old, "payments", pay("14500"), 409, "VERSION_CONFLICT")
	s.move(&o, "Serahkan")
	is(t, "laci", s.drawer(), "24500")

	// 2,2 kg dengan minimum 3 kg ditagih 3 kg, dan dua-duanya tersimpan.
	x := s.order(m{"module": "pekerjaan", "customer": "Pak Joko", "title": "", "lines": []m{line(kilo, 0, "2.2", nil)}})
	is(t, "ditagih minimum", x.Total, "21000")
	is(t, "berat asli", x.Lines[0].Quantity, "2.2")
	is(t, "berat ditagih", x.Lines[0].BilledQuantity, "3")
	s.next(&x, "cancel", m{"reason": "Nggak jadi", "used": false, "fee": "5000", "refund_method": "cash"})
	is(t, "biaya batal", x.Paid, "5000")
	is(t, "laci sesudah biaya batal", s.drawer(), "29500")
	s.settled()
}

// Tiga potong masuk, satu tertinggal. Tidak boleh dianggap semua sudah diserahkan.
func TestPartialPickup(t *testing.T) {
	s := newShop(t, "laundry_item", 1).open("0")
	coat := s.add("Jas", "pcs", "25000", "", m{"kind": "service"})
	o := s.order(m{"module": "pekerjaan", "customer": "Dewi", "title": "", "lines": []m{line(coat, 0, "3", nil)}, "paid": "75000", "method": "cash"})
	s.refuse("biaya turun di bawah yang dibayar", o, "", m{"customer": "Dewi", "title": o.Title, "lines": []m{line(coat, 0, "2", nil)}}, 400, "INVALID_INPUT")
	s.move(&o, "Hitung tarif", "Konfirmasi", "Kerjakan", "Periksa", "Siap diambil")
	s.next(&o, "pickups", m{"quantities": []string{"2"}})
	is(t, "belum selesai", o.Stage, "Siap diambil")
	s.refuse("lebih dari sisanya", o, "pickups", m{"quantities": []string{"2"}}, 400, "INVALID_INPUT")
	s.refuse("batal sesudah diambil", o, "cancel", m{"reason": "Coba", "used": false}, 422, "ALREADY_DONE")
	s.next(&o, "pickups", m{"quantities": []string{"1"}})
	is(t, "baru selesai", o.Stage, "Serahkan")
	s.settled()
}

// Banner 2 x 3 m dengan tarif 25.000 per m2 jadi 150.000.
func TestBanner(t *testing.T) {
	s := newShop(t, "print", 1).open("0")
	p := s.add("Banner", "m2", "25000", "", m{"kind": "service"})
	o := s.order(m{"module": "pekerjaan", "customer": "Andi", "title": "", "lines": []m{line(p, 0, "6", nil)}, "details": m{"khas.ukuran": "2 x 3 m"}})
	is(t, "sebelum finishing", o.Total, "150000")
	is(t, "ukuran", o.Details["khas.ukuran"], "2 x 3 m")
	s.next(&o, "", m{"customer": "Andi", "title": o.Title, "lines": []m{line(p, 0, "6", nil)}, "total": "160000"})
	is(t, "finishing jadi biaya lain", o.Extra, "10000")
	same := m{"customer": "Andi", "title": o.Title, "lines": []m{line(p, 0, "6", nil)}}
	s.next(&o, "", same)
	is(t, "biaya lain tetap kalau totalnya tidak dikirim", o.Total, "160000")
	s.next(&o, "", with(same, m{"total": ""}))
	is(t, "biaya lain dibuang", o.Extra, "0")
	is(t, "tinggal barangnya", o.Total, "150000")
	s.settled()
}

/* T07-C Jadwal */

func TestBooking(t *testing.T) {
	s := newShop(t, "barber", 1).open("0").turnOn("ruangan")
	cut := s.add("Potong", "orang", "40000", "", m{"kind": "service"})
	budi, tono := s.hire(t, "Budi", s.role(t, "operator"), s.out), s.hire(t, "Tono", s.role(t, "operator"), s.out)
	if w := s.do("PUT", "/board/gap", m{"minutes": 10}); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	book := func(name string, who uuid.UUID, h, min, long int, place string) m {
		start := slot(1, h, min)
		b := m{"module": "jadwal", "customer": name, "title": "", "lines": []m{line(cut, 0, "1", nil)}, "assignee_id": who, "starts_at": start, "ends_at": start.Add(time.Duration(long) * time.Minute)}
		if place != "" {
			b["details"] = m{"ruangan": place}
		}
		return b
	}
	a := s.order(book("Ari", budi.id, 9, 0, 30, "Kursi 1"))
	if a.HoldUntil == nil {
		t.Error("jamnya belum ditahan")
	}
	want(t, "kursinya dipakai sampai 09.40", s.do("POST", "/orders", book("Beni", budi.id, 9, 39, 30, "")), 400, "INVALID_INPUT")
	want(t, "orangnya bebas, ruangannya penuh", s.do("POST", "/orders", book("Beni", tono.id, 9, 0, 30, "kursi 1")), 400, "INVALID_INPUT")
	s.order(book("Beni", budi.id, 9, 40, 30, "Kursi 1"))
	s.order(book("Caca", tono.id, 9, 0, 30, "Kursi 2"))
	s.refuse("waktu tambahan menabrak yang berikutnya", a, "", m{"customer": "Ari", "title": a.Title, "assignee_id": budi.id, "starts_at": slot(1, 9, 0), "ends_at": slot(1, 9, 45), "details": m{"ruangan": "Kursi 1"}}, 400, "INVALID_INPUT")
	is(t, "slot lama tetap dipegang", read[contract.Order](t, s.do("GET", "/orders/"+a.Id.String(), nil)).EndsAt.Equal(slot(1, 9, 30)), true)

	// Dua orang merebut jam yang sama bersamaan.
	var ok, no int
	var mu sync.Mutex
	var wg sync.WaitGroup
	for i := range 4 {
		wg.Go(func() {
			c := s.client
			c.on = busy()
			w := s.as(c, "POST", "/orders", book("Rebutan "+number(i), budi.id, 13, 0, 30, "Kursi 1"))
			mu.Lock()
			defer mu.Unlock()
			if w.Code == 201 {
				ok++
			} else if w.Code == 400 {
				no++
			} else {
				t.Error(w.Code, w.Body)
			}
		})
	}
	wg.Wait()
	is(t, "yang dapat jam yang sama", []int{ok, no}, []int{1, 3})

	// Yang ditahan lalu lewat waktunya kalah dari yang memesan sesudahnya.
	d := s.order(book("Dodi", budi.id, 15, 0, 30, "Kursi 1"))
	if _, err := admin.Exec(t.Context(), `UPDATE orders SET hold_until = now() - interval '1 minute' WHERE id = $1`, d.Id); err != nil {
		t.Fatal(err)
	}
	if _, err := admin.Exec(t.Context(), `UPDATE industry_booking.places SET hold_until = now() - interval '1 minute' WHERE order_id = $1`, d.Id); err != nil {
		t.Fatal(err)
	}
	e := s.order(book("Eka", budi.id, 15, 0, 30, "Kursi 1"))
	s.move(&d, "Cari slot", "Tahan sementara")
	s.refuse("yang telat konfirmasi", d, "move", m{"to": "Konfirmasi"}, 400, "INVALID_INPUT")
	s.move(&e, "Cari slot", "Tahan sementara", "Konfirmasi", "Hadir")
	s.refuse("selesai belum tentu lunas", e, "payments", pay("40001"), 400, "INVALID_INPUT")
	s.next(&e, "payments", pay("40000"))
	s.move(&e, "Selesai")
	s.next(&d, "cancel", m{"reason": "Nggak datang", "used": false})
	s.settled()
}

// Tarif mengikuti jamnya, dan dua lapangan boleh dipakai bersamaan.
func TestPeakHours(t *testing.T) {
	s := newShop(t, "sport", 1).open("0")
	p := s.add("Sewa lapangan", "jam", "100000", "", m{"kind": "service"})
	day := slot(1, 0, 0)
	if w := s.do("PUT", "/board/peak-hours", m{"rules": []m{{"days": []int{int(day.Weekday())}, "from": "18:00", "until": "22:00", "kind": "percent", "value": "50"}}}); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	at := func(h int, place string) contract.Order {
		return s.order(m{"module": "jadwal", "customer": "Tim " + place + number(h), "title": "", "lines": []m{line(p, 0, "1", nil)}, "starts_at": slot(1, h, 0), "ends_at": slot(1, h+1, 0), "details": m{"ruangan": place}})
	}
	is(t, "siang", at(10, "Lapangan 1").Total, "100000")
	is(t, "malam", at(19, "Lapangan 1").Total, "150000")
	at(10, "Lapangan 2")
	s.settled()
}

func TestGroomingKeepsFeed(t *testing.T) {
	s := newShop(t, "groom", 1).open("0").turnOn("kasir")
	s.add("Pakan", "bungkus", "15000", "10", nil)
	p := s.add("Mandi kucing", "ekor", "50000", "", m{"kind": "service"})
	o := s.order(m{"module": "jadwal", "customer": "Mimi", "title": "", "lines": []m{line(p, 0, "1", nil)}, "starts_at": slot(1, 9, 0), "ends_at": slot(1, 10, 0), "paid": "50000", "method": "cash"})
	s.move(&o, "Cari slot", "Tahan sementara", "Konfirmasi", "Hadir", "Selesai")
	is(t, "pakan", s.stock("Pakan"), "10")
	s.settled()
}

// Kurang diterima tidak menaikkan harga satuan: 480 kg tetap memakai harga 500 kg yang sudah disepakati.
func TestShortDeliveryKeepsTier(t *testing.T) {
	s := newShop(t, "grocery_wh", 1).open("0").turnOn("harga_bertingkat")
	p := s.add("Beras", "kg", "14400", "1000", m{"cost": "13100", "wholesale": []m{{"min": "500", "price": "13800"}}})
	o := s.order(m{"module": "pesanan", "customer": "RM Sederhana", "title": "", "lines": []m{line(p, 0, "500", nil)}})
	is(t, "tagihan awal", o.Total, "6900000")
	s.move(&o, "Periksa batas kredit", "Alokasikan stok", "Kirim")
	s.next(&o, "receipt", m{"quantities": []string{"480"}, "reason": "Karungnya robek"})
	is(t, "tagihan yang diterima", o.Total, "6624000")
	s.settled()
}

// Kursi terakhir cuma untuk satu orang, dan absen dua kali tidak memotong dua sesi.
func TestCourse(t *testing.T) {
	s := newShop(t, "course", 1).open("0")
	p := s.add("Paket 2 pertemuan", "paket", "200000", "", m{"kind": "service"})
	now := time.Now().In(time.FixedZone("WIB", 7*3600))
	cls := read[contract.Class](t, s.do("POST", "/classes", m{"name": "Gitar dasar", "capacity": 1, "days": []int{int(now.Weekday()), (int(now.Weekday()) + 1) % 7}, "from": "00:01", "until": "23:59"}))
	body := func(name string) m {
		return m{"module": "jadwal", "customer": name, "title": "", "class_id": cls.Id, "lines": []m{line(p, 0, "1", nil)}, "details": m{"khas.jatah": "2"}, "paid": "200000", "method": "cash"}
	}
	var won []contract.Order
	var mu sync.Mutex
	var wg sync.WaitGroup
	for i := range 4 {
		wg.Go(func() {
			c := s.client
			c.on = busy()
			w := s.as(c, "POST", "/orders", body("Murid "+number(i)))
			mu.Lock()
			defer mu.Unlock()
			if w.Code == 201 {
				won = append(won, read[contract.Order](t, w))
			} else {
				want(t, "kursi habis", w, 400, "INVALID_INPUT")
			}
		})
	}
	wg.Wait()
	is(t, "yang dapat kursi", len(won), 1)
	is(t, "uang yang masuk", s.drawer(), "200000")
	o := won[0]
	s.move(&o, "Cari slot", "Tahan sementara", "Konfirmasi")
	today, before := now.Format("2006-01-02"), now.AddDate(0, 0, -1).Format("2006-01-02")
	s.next(&o, "attendance", m{"day": today, "undo": false})
	s.refuse("absen dua kali", o, "attendance", m{"day": today, "undo": false}, 422, "ALREADY_ATTENDED")
	s.refuse("absen besok", o, "attendance", m{"day": now.AddDate(0, 0, 1).Format("2006-01-02"), "undo": false}, 400, "INVALID_INPUT")
	s.refuse("selesai sebelum habis", o, "move", m{"to": "Selesai"}, 422, "IN_PROGRESS")
	want(t, "kelas yang masih ada pesertanya", s.do("DELETE", "/classes/"+cls.Id.String()+"?expected_version=1", nil), 422, "STILL_USED")
	s.next(&o, "attendance", m{"day": before, "undo": false})
	is(t, "paket habis", o.Stage, "Selesai")
	s.next(&o, "attendance", m{"day": before, "undo": true})
	is(t, "absen dibatalkan", len(*o.Attended), 1)
	s.next(&o, "attendance", m{"day": before, "undo": false})
	late := s.order(body("Murid baru"))
	s.refuse("batal absen sesudah kursinya diisi orang", o, "attendance", m{"day": before, "undo": true}, 422, "FULL")
	s.next(&late, "cancel", m{"reason": "Nggak jadi", "refund_method": "cash", "used": false})
	if w := s.do("DELETE", "/classes/"+cls.Id.String()+"?expected_version=1", nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if w := s.do("POST", "~/trash/class/"+cls.Id.String()+"/restore", nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "kelas balik", len(read[contract.Board](t, s.do("GET", "/board", nil)).Classes), 1)
	s.settled()
}

/* T07-D Servis */

func TestRepair(t *testing.T) {
	s := newShop(t, "moto", 1).open("0").turnOn("persetujuan", "garansi")
	oil := s.add("Oli", "botol", "55000", "10", m{"cost": "40000"})
	plug := s.add("Busi", "pcs", "25000", "10", m{"cost": "15000"})
	work := s.add("Jasa", "kali", "45000", "", m{"kind": "service"})
	lines := []m{line(oil, 0, "1", nil), line(plug, 0, "1", nil), line(work, 0, "1", nil)}
	o := s.order(m{"module": "servis", "customer": "Pak Eko", "title": "Beat", "lines": lines})
	is(t, "55 + 25 + 45", o.Total, "125000")
	s.move(&o, "Periksa", "Ajukan biaya")
	s.refuse("belum disetujui", o, "move", m{"to": "Disetujui"}, 422, "NOT_APPROVED")
	s.next(&o, "notes", detail("persetujuan", "WhatsApp"))
	s.move(&o, "Disetujui")

	// Komponen tambahan mengubah biaya, jadi pemasangannya ditahan sampai disetujui lagi.
	s.next(&o, "", m{"customer": "Pak Eko", "title": "Beat", "lines": append(lines, line(plug, 0, "1", nil))})
	is(t, "balik diajukan", o.Stage, "Ajukan biaya")
	s.refuse("persetujuan lama tidak berlaku", o, "move", m{"to": "Disetujui"}, 422, "NOT_APPROVED")
	s.next(&o, "", m{"customer": "Pak Eko", "title": "Beat", "lines": lines})
	s.next(&o, "notes", detail("persetujuan", "Datang langsung"))
	s.move(&o, "Disetujui")
	is(t, "stok sebelum dipasang", s.stock("Busi"), "10")
	s.move(&o, "Perbaiki")
	is(t, "dua mutasi suku cadang", scalar[int](t, `SELECT count(*) FROM stock_movements WHERE tenant_id = $1 AND event_id = $2`, s.tenant, o.Id), 2)
	s.move(&o, "Uji")
	s.next(&o, "payments", pay("125000"))
	s.move(&o, "Serahkan")

	// Garansi menaut ke servis asal dan boleh gratis.
	want(t, "garansi dari servis yang tidak ada", s.do("POST", "/orders", m{"module": "servis", "customer": "Pak Eko", "title": "Beat", "origin_id": uuid.New()}), 400, "INVALID_INPUT")
	g := s.order(m{"module": "servis", "customer": "Pak Eko", "title": "Beat masuk lagi", "origin_id": o.Id})
	is(t, "servis asal", *g.OriginId, o.Id)
	s.move(&g, "Periksa", "Ajukan biaya", "Disetujui", "Perbaiki", "Uji", "Serahkan")

	// Ditolak: cuma biaya cek yang ditagih, suku cadang tidak keluar.
	x := s.order(m{"module": "servis", "customer": "Bu Rini", "title": "Vario", "lines": lines})
	s.move(&x, "Periksa", "Ajukan biaya")
	s.next(&x, "cancel", m{"reason": "Kemahalan", "used": false, "fee": "20000", "refund_method": "cash"})
	is(t, "biaya cek", x.Paid, "20000")
	is(t, "stok", s.stock("Oli"), "9")
	is(t, "laci", s.drawer(), "145000")
	s.settled()
}

/* T07-E Penyewaan */

func TestRental(t *testing.T) {
	s := newShop(t, "camera", 1).open("0")
	cam := s.add("Kamera", "hari", "150000", "2", nil)
	rent := func(from, to int) m {
		return m{"module": "sewa", "customer": "Raka", "title": "", "lines": []m{line(cam, 0, "1", nil)}, "total": "300000", "starts_at": slot(from, 9, 0), "ends_at": slot(to, 9, 0)}
	}
	o := s.order(with(rent(0, 2), m{"starts_at": time.Now().Add(-time.Minute), "paid": "300000", "method": "cash"}))
	s.move(&o, "Reservasi")
	s.next(&o, "handover", m{"deposit": "500000", "method": "cash", "ticks": []string{"Baterai"}})
	is(t, "tahap", o.Stage, "Dipakai")
	is(t, "penerimaan", s.drawer(), "800000")
	is(t, "unit tidak berkurang", s.stock("Kamera"), "2")
	s.refuse("batal waktu barangnya di luar", o, "cancel", m{"reason": "Coba", "used": false}, 422, "STILL_OUT")
	s.refuse("mundur waktu barangnya di luar", o, "move", m{"to": "Serah keluar"}, 422, "ALREADY_DONE")

	// Dua unit: satu lagi boleh, yang ketiga bentrok. Perpanjangan yang menabrak pesanan orang juga ditolak.
	b := s.order(rent(1, 3))
	want(t, "unitnya habis", s.do("POST", "/orders", rent(1, 2)), 400, "INVALID_INPUT")
	c := s.order(rent(4, 5))
	s.order(rent(4, 5))
	s.refuse("perpanjangan bentrok", b, "", m{"customer": "Raka", "title": b.Title, "starts_at": slot(1, 9, 0), "ends_at": slot(5, 9, 0), "total": "300000"}, 400, "INVALID_INPUT")

	s.refuse("potong jaminan tanpa alasan", o, "return", m{"penalty": "100000", "method": "cash", "ticks": []string{}, "care": false, "lost": false}, 400, "INVALID_INPUT")
	s.refuse("potong lebih dari jaminannya", o, "return", m{"penalty": "500001", "reason": "Lecet", "method": "cash", "ticks": []string{}, "care": false, "lost": false}, 400, "INVALID_INPUT")
	s.next(&o, "return", m{"method": "cash", "ticks": []string{}, "care": false, "lost": false})
	is(t, "tahap akhir", o.Stage, "Tutup")
	is(t, "jaminan balik semua", s.drawer(), "300000")
	is(t, "yang jadi pendapatan cuma sewanya", scalar[string](t, `SELECT sum(total)::text FROM sales WHERE tenant_id = $1 AND kind <> 'deposit'`, s.tenant), "300000")
	if w := s.do("DELETE", "/orders/"+c.Id.String()+"?expected_version="+fmt.Sprint(c.Version), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	s.order(rent(4, 5))
	want(t, "pulihkan yang unitnya sudah dipesan orang", s.do("POST", "~/trash/order/"+c.Id.String()+"/restore", nil), 400, "INVALID_INPUT")
	s.settled()
}

// 90 dari 100 kursi balik, 10 tetap tercatat di luar. Yang masih dirawat belum boleh disewa lagi.
func TestRentalParts(t *testing.T) {
	s := newShop(t, "event", 1).open("0").turnOn("jaminan")
	chair := s.add("Kursi", "pcs", "5000", "100", m{"cost": "80000"})
	start := time.Now().Add(-time.Minute)
	o := s.order(m{"module": "sewa", "customer": "Bu Ani", "title": "", "lines": []m{line(chair, 0, "100", nil)}, "starts_at": start, "ends_at": slot(1, 9, 0), "paid": "500000", "method": "cash"})
	s.move(&o, "Reservasi")
	s.next(&o, "handover", m{"deposit": "200000", "method": "cash", "ticks": []string{}})
	s.next(&o, "return", m{"quantities": []string{"90"}, "ticks": []string{}, "care": true, "lost": false})
	is(t, "masih dipakai", o.Stage, "Dipakai")
	is(t, "yang balik", (*o.Returns)[0].Quantities[0], "90")
	s.refuse("tutup waktu 10 masih di luar", o, "move", m{"to": "Dikembalikan"}, 422, "STILL_OUT")
	next := m{"module": "sewa", "customer": "Pak Dul", "title": "", "lines": []m{line(chair, 0, "50", nil)}, "starts_at": slot(0, 23, 0), "ends_at": slot(1, 8, 0)}
	want(t, "yang balik masih dirawat", s.do("POST", "/orders", next), 400, "INVALID_INPUT")
	s.next(&o, "return", m{"quantities": []string{"0"}, "lost": true, "penalty": "200000", "reason": "Patah semua", "method": "cash", "ticks": []string{}, "care": false})
	is(t, "yang hilang keluar dari stok", s.stock("Kursi"), "90")
	is(t, "laci", s.drawer(), "700000")
	is(t, "modal yang hilang", scalar[string](t, `SELECT sum(value)::text FROM stock_losses WHERE tenant_id = $1`, s.tenant), "800000")
	if o.Stage == "Periksa" {
		s.next(&o, "ready", nil)
	}
	is(t, "tutup", o.Stage, "Tutup")
	s.order(next)
	s.settled()
}

/* T07-F Grosir */

func TestWholesale(t *testing.T) {
	s := newShop(t, "grocery_wh", 2).open("0").turnOn("kirim_sebagian", "bayar_nanti")
	p := s.add("Minyak", "dus", "60000", "50", m{"cost": "50000"})
	toko := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Toko Maju", "phone": "", "note": "", "credit_limit": "1000000"}))
	ask := func(n string) m {
		return m{"module": "pesanan", "customer": "Toko Maju", "customer_id": toko.Id, "title": "", "lines": []m{line(p, 0, n, nil)}}
	}
	o := s.order(ask("10"))
	is(t, "tagihan", o.Total, "600000")
	s.move(&o, "Periksa batas kredit", "Alokasikan stok")
	is(t, "stok dialokasikan", s.stock("Minyak"), "40")
	s.next(&o, "shipments", m{"quantities": []string{"6"}})
	is(t, "tahap", o.Stage, "Kirim")
	s.refuse("sampai sebelum semuanya dikirim", o, "move", m{"to": "Terima"}, 422, "NOT_SHIPPED")
	s.refuse("kirim lebih dari sisanya", o, "shipments", m{"quantities": []string{"5"}}, 400, "INVALID_INPUT")
	s.next(&o, "shipments", m{"quantities": []string{"4"}})
	is(t, "tagihan tidak kembar", o.Total, "600000")
	s.next(&o, "payments", pay("400000"))
	is(t, "sisa", o.Total-o.Paid, "200000")
	s.next(&o, "receipt", m{"quantities": []string{"10"}, "reason": ""})
	s.move(&o, "Tagih")
	s.refuse("lunas sebelum dibayar", o, "move", m{"to": "Lunas"}, 422, "NOT_PAID")

	// Batasnya 1.000.000, masih ada sisa 200.000. Pesanan 840.000 lewat batas, 780.000 pas.
	x := s.order(ask("14"))
	s.move(&x, "Periksa batas kredit")
	s.refuse("lewat batas kredit", x, "move", m{"to": "Alokasikan stok"}, 422, "CREDIT_LIMIT")
	less := ask("13")
	delete(less, "module")
	s.next(&x, "", less)
	s.move(&x, "Alokasikan stok")
	s.refuse("dinaikin lagi sesudah lolos", x, "", with(less, m{"total": "900000"}), 422, "CREDIT_LIMIT")
	s.settled()
}

// Pesan 10 kg, diterima 9,8 kg, yang ditagih 9,8 kg.
func TestShortDelivery(t *testing.T) {
	s := newShop(t, "b2b", 1).open("0")
	p := s.add("Daging", "kg", "100000", "50", m{"cost": "80000"})
	o := s.order(m{"module": "pesanan", "customer": "Resto Enak", "title": "", "lines": []m{line(p, 0, "10", nil)}, "paid": "1000000", "method": "cash"})
	s.move(&o, "Periksa batas kredit", "Alokasikan stok", "Kirim")
	s.refuse("terima lebih dari yang dikirim", o, "receipt", m{"quantities": []string{"11"}, "reason": "Coba"}, 400, "INVALID_INPUT")
	s.refuse("kurang tanpa alasan", o, "receipt", m{"quantities": []string{"9.8"}, "reason": ""}, 400, "INVALID_INPUT")
	s.refuse("kelebihan bayar tanpa pilih cara", o, "receipt", m{"quantities": []string{"9.8"}, "reason": "Susut di jalan"}, 400, "INVALID_INPUT")
	s.next(&o, "receipt", m{"quantities": []string{"9.8"}, "reason": "Susut di jalan", "refund_method": "cash"})
	is(t, "tagihan", o.Total, "980000")
	is(t, "dibayar", o.Paid, "980000")
	is(t, "laci", s.drawer(), "980000")
	is(t, "modal yang susut", scalar[string](t, `SELECT sum(value)::text FROM stock_losses WHERE tenant_id = $1`, s.tenant), "16000")
	s.refuse("batal sesudah diterima kurang", o, "cancel", m{"reason": "Coba", "used": false}, 422, "ALREADY_DONE")
	s.settled()
}

/* T07-G Produksi */

func TestProduction(t *testing.T) {
	s := newShop(t, "bread", 1).open("0").turnOn("hasil_rusak", "kasir")
	flour := s.add("Tepung", "g", "20", "10000", m{"kind": "ingredient", "cost": "18"})
	bun := s.add("Roti", "pcs", "5000", "0", m{"ingredients": []m{{"product_id": flour.Id, "quantity": "100"}}})
	o := s.order(m{"module": "produksi", "customer": "", "title": "", "lines": []m{line(bun, 0, "100", nil)}})
	is(t, "produksi tidak menagih", o.Total, "0")
	s.move(&o, "Hitung bahan", "Keluarkan bahan")
	is(t, "bahan keluar", s.stock("Tepung"), "0")
	is(t, "bahannya disebut", *o.Ingredients, []contract.OrderIngredient{{Name: "Tepung", Unit: "g", Quantity: 10000 * 1000}})
	s.refuse("mundur sesudah bahan keluar", o, "move", m{"to": "Hitung bahan"}, 422, "ALREADY_DONE")
	s.move(&o, "Proses", "Periksa hasil")
	s.next(&o, "notes", detail("hasil_rusak", "101"))
	s.refuse("rusak lebih banyak dari yang dibuat", o, "move", m{"to": "Masukkan stok jadi"}, 400, "INVALID_INPUT")
	s.next(&o, "notes", detail("hasil_rusak", "10"))
	c := s.client
	c.on, c.key = busy(), uuid.NewString()
	var wg sync.WaitGroup
	for range 4 {
		wg.Go(func() {
			if w := s.as(c, "POST", "/orders/"+o.Id.String()+"/move", m{"version": o.Version, "to": "Masukkan stok jadi"}); w.Code != 200 {
				t.Error(w.Code, w.Body)
			}
		})
	}
	wg.Wait()
	is(t, "hasil masuk sekali", s.stock("Roti"), "90")
	is(t, "180.000 dibagi 90", *s.products()["Roti"].Cost, "2000")
	s.sold(sell(cart(line(bun, 0, "1", nil)), "qris", "", nil))
	is(t, "jual hasil jadi", s.stock("Roti"), "89")
	is(t, "tepung tidak dipotong lagi", s.stock("Tepung"), "0")
	s.settled()
}

/* T07-H Proyek */

func TestProject(t *testing.T) {
	s := newShop(t, "webdev", 2).open("0").turnOn("penawaran", "termin", "revisi")
	terms := []m{{"name": "DP", "amount": "900000"}, {"name": "Sisa", "amount": "2100000"}}
	body := m{"customer": "PT Baru", "title": "Website toko", "total": "3000000", "terms": terms}
	want(t, "tahap bayar tidak sama dengan biayanya", s.do("POST", "/orders", with(body, m{"module": "proyek", "total": "3100000"})), 400, "INVALID_INPUT")
	o := s.order(with(body, m{"module": "proyek", "paid": "900000", "method": "cash"}))
	is(t, "sisa", o.Total-o.Paid, "2100000")
	s.move(&o, "Penawaran", "Disepakati")
	s.next(&o, "", with(body, m{"total": "3500000", "terms": []m{{"name": "DP", "amount": "900000"}, {"name": "Sisa", "amount": "2600000"}}}))
	is(t, "versi penawaran", scalar[int](t, `SELECT count(*) FROM industry_project.offers WHERE order_id = $1`, o.Id), 2)
	is(t, "versi pertama tetap", scalar[string](t, `SELECT total::text FROM industry_project.offers WHERE order_id = $1 AND version = 1`, o.Id), "3000000")
	s.move(&o, "Kerjakan", "Tinjau")
	s.next(&o, "notes", m{"revisions": 1})
	is(t, "revisi tidak menambah tagihan", o.Total, "3500000")
	s.move(&o, "Serahkan")
	s.next(&o, "payments", pay("2600000"))
	s.move(&o, "Tagih sisa")
	is(t, "uang masuk sekali", s.drawer(), "3500000")

	// Cabang lain tidak bisa membuka proyek cabang ini.
	other := s
	other.out = s.outlets[1]
	want(t, "cabang lain", other.do("GET", "/orders/"+o.Id.String(), nil), 404, "NOT_FOUND")
	s.settled()
}

// Alamat cuma kelihatan oleh petugas yang ditugaskan.
func TestAddressStaysPrivate(t *testing.T) {
	s := newShop(t, "clean", 1).open("0")
	mine, other := s.hire(t, "Sri", s.role(t, "operator"), s.out), s.hire(t, "Tuti", s.role(t, "operator"), s.out)
	o := s.order(m{"module": "proyek", "customer": "Bu Lia", "title": "Bersih rumah", "total": "200000", "assignee_id": mine.id, "details": m{"khas.alamat": "Jalan Kenanga 9"}})
	path := "/orders/" + o.Id.String()
	is(t, "petugasnya", read[contract.Order](t, s.as(mine.client, "GET", path, nil)).Details["khas.alamat"], "Jalan Kenanga 9")
	want(t, "petugas lain", s.as(other.client, "GET", path, nil), 404, "NOT_FOUND")
	for _, x := range read[contract.OrderPage](t, s.as(other.client, "GET", "/orders?module=proyek&state=open", nil)).Items {
		t.Error("petugas lain melihat", x.Title)
	}
	want(t, "petugas lain mengubah", s.act(other.client, o, "move", m{"to": "Penawaran"}), 404, "NOT_FOUND")
	want(t, "petugas menerima uang", s.act(mine.client, o, "payments", pay("1000")), 403, "FORBIDDEN")
	want(t, "petugas memberi diskon", s.act(mine.client, o, "discount", m{"discount": m{"kind": "percent", "value": "50"}}), 403, "FORBIDDEN")
	want(t, "petugas membatalkan", s.act(mine.client, o, "cancel", m{"reason": "Coba", "used": false}), 403, "FORBIDDEN")
	is(t, "alamat tidak ada di jejak", scalar[int](t, `SELECT count(*) FROM audit_events WHERE tenant_id = $1 AND changes::text LIKE '%Kenanga%'`, s.tenant), 0)
}

/* T07-I Pulsa dan voucher */

func TestDigital(t *testing.T) {
	s := newShop(t, "pulsa", 1).open("0").turnOn("referensi")
	p := s.add("Pulsa 50 ribu", "kali", "52000", "", m{"kind": "service", "cost": "50000"})
	buy := m{"module": "pesanan", "customer": "Umum", "title": "", "lines": []m{line(p, 0, "1", nil)}, "details": m{"tujuan": "081234567890"}, "paid": "52000", "method": "cash"}
	o := s.order(buy)
	s.move(&o, "Verifikasi tujuan", "Konfirmasi pembayaran", "Proses", "Cek hasil")
	s.refuse("kirim ulang waktu belum pasti", o, "move", m{"to": "Proses"}, 422, "ALREADY_DONE")
	s.next(&o, "notes", detail("referensi", "SN-1"))
	s.move(&o, "Selesai")
	if strings.Contains(o.Details["tujuan"], "1234") {
		t.Error("nomor tujuan belum disamarkan:", o.Details["tujuan"])
	}
	x := s.order(buy)
	s.move(&x, "Verifikasi tujuan", "Konfirmasi pembayaran", "Proses", "Cek hasil")
	s.next(&x, "notes", detail("referensi", "SN-1"))
	s.refuse("nomor referensi dipakai dua kali", x, "move", m{"to": "Selesai"}, 400, "INVALID_INPUT")
	s.next(&x, "cancel", m{"reason": "Gagal di pemasok", "used": false, "refund_method": "cash"})
	is(t, "uangnya balik", x.Paid, "0")
	is(t, "laci", s.drawer(), "52000")
	y := s.order(with(buy, m{"paid": "0"}))
	s.move(&y, "Verifikasi tujuan", "Konfirmasi pembayaran")
	s.refuse("kirim sebelum dibayar", y, "move", m{"to": "Proses"}, 422, "NOT_PAID")
	s.settled()
}

/* Berlaku untuk semua */

// Yang uangnya sudah jalan tidak bisa dibuang, yang dibuang bisa dipulihkan, dan yang dihapus selamanya tidak menyisakan nama orang.
func TestOrderTrash(t *testing.T) {
	s := newShop(t, "tailor", 1).open("0")
	body := m{"module": "pekerjaan", "customer": "Bu Tini", "title": "Permak celana", "total": "30000"}
	o := s.order(body)
	del := func(x contract.Order) *httptest.ResponseRecorder {
		return s.do("DELETE", "/orders/"+x.Id.String()+"?expected_version="+fmt.Sprint(x.Version), nil)
	}
	if w := del(o); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "sudah di Sampah", s.do("GET", "/orders/"+o.Id.String(), nil), 404, "NOT_FOUND")
	if w := s.do("POST", "~/trash/order/"+o.Id.String()+"/restore", nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	o = read[contract.Order](t, s.do("GET", "/orders/"+o.Id.String(), nil))
	s.next(&o, "payments", pay("30000"))
	want(t, "yang sudah dibayar", del(o), 422, "HAS_HISTORY")
	x := s.order(body)
	if w := del(x); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if w := s.do("DELETE", "~/trash/order/"+x.Id.String(), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "namanya terhapus", scalar[bool](t, `SELECT customer_name IS NULL AND title NOT LIKE '%Permak%' FROM orders WHERE id = $1`, x.Id), true)
	s.settled()
}

// Diskon lewat batas menahan uangnya sampai pemilik setuju. Yang menaikkan potongannya harus minta lagi.
func TestOrderApproval(t *testing.T) {
	s := newShop(t, "tailor", 1).open("0")
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	p := s.add("Permak", "pcs", "50000", "", m{"kind": "service"})
	body := m{"module": "pekerjaan", "customer": "Bu Tini", "title": "", "lines": []m{line(p, 0, "2", nil)}, "discount": m{"kind": "percent", "value": "50"}}
	want(t, "tanpa alasan", s.as(k.client, "POST", "/orders", body), 422, "APPROVAL_NEEDED")
	body["reason"] = "Langganan lama"
	o := read[contract.Order](t, s.as(k.client, "POST", "/orders", body))
	is(t, "menunggu", o.Approval.Status, "pending")
	want(t, "bayar sebelum disetujui", s.act(k.client, o, "payments", pay("50000")), 422, "WAITING_APPROVAL")
	list := read[contract.ApprovalList](t, s.do("GET", "/approvals", nil)).Items
	is(t, "permintaan", len(list), 1)
	if w := s.as(k.client, "POST", "/approvals/"+o.Id.String(), m{"approve": true, "note": ""}); w.Code < 400 {
		t.Error("kasir menyetujui diskonnya sendiri")
	}
	if w := s.do("POST", "/approvals/"+o.Id.String(), m{"approve": true, "note": ""}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	o = read[contract.Order](t, s.as(k.client, "GET", "/orders/"+o.Id.String(), nil))
	is(t, "disetujui", o.Approval.Status, "approved")
	o = read[contract.Order](t, s.as(k.client, "POST", "/orders/"+o.Id.String()+"/payments", with(pay("50000"), m{"version": o.Version})))
	is(t, "uang masuk", s.drawer(), "50000")
	s.settled()
}

// Tamu dari usaha lain tidak bisa menebak nomor kerjaan orang.
func TestOrdersStayInTheirTenant(t *testing.T) {
	a, b := newShop(t, "tailor", 1).open("0"), newShop(t, "tailor", 1).open("0")
	o := a.order(m{"module": "pekerjaan", "customer": "Bu Tini", "title": "Permak", "total": "30000"})
	want(t, "baca", b.do("GET", "/orders/"+o.Id.String(), nil), 404, "NOT_FOUND")
	for path, body := range map[string]m{"move": {"to": "Hitung tarif"}, "payments": pay("30000"), "cancel": {"reason": "Coba", "used": false}, "notes": {"ticks": []string{"x"}}, "pickups": {"quantities": []string{"1"}}, "link": nil} {
		want(t, path, b.act(b.client, o, path, body), 404, "NOT_FOUND")
	}
	is(t, "tetap belum dibayar", read[contract.Order](t, a.do("GET", "/orders/"+o.Id.String(), nil)).Paid, money.Rupiah(0))
}

// Dua karyawan yang mencatat antrean bersamaan melihat nomor yang sama di layarnya. Yang belakangan dapat nomor berikutnya, dan besoknya mulai dari satu lagi.
func TestQueueNumbersNeverRepeat(t *testing.T) {
	s := newShop(t, "barber", 1).open("0").turnOn("antrean")
	come := func(at time.Time, n string) string {
		t.Helper()
		return s.order(m{"module": "jadwal", "customer": "Umum", "title": "Potong", "total": "30000", "starts_at": at, "ends_at": at.Add(time.Hour), "details": m{"antrean": n}}).Details["antrean"]
	}
	now := noon()
	is(t, "hari ini", []string{come(now, "1"), come(now, "2"), come(now, "2"), come(now, "1"), come(now, "9"), come(now, "3")}, []string{"1", "2", "3", "4", "9", "10"})
	is(t, "besok", []string{come(now.AddDate(0, 0, 1), "1"), come(now.AddDate(0, 0, 1), "1")}, []string{"1", "2"})
	is(t, "yang bukan angka", come(now, "A7"), "A7")
}
