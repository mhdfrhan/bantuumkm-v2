//go:build integration

package integration

import (
	"strconv"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/billing"
)

type sumRow struct {
	Omset, Tanpa_modal, Modal, Untung string
	Persen                            *float64
}
type goodRow struct {
	ID, Jenis, Sumber string
	Modal             *string
	Dihitung          bool
	Terjual           int
	Harga             []struct {
		Nama, Jual    string
		Modal, Untung *string
		Persen        *float64
	}
	Hasil sumRow
}
type profitRow struct {
	Total  sumRow
	Bersih string
	Sumber []struct {
		Jenis   string
		Terjual int
		sumRow
		Omset, Tanpa_modal, Modal, Untung string
	}
	Bulan []struct {
		sumRow
		Omset, Modal, Untung, Biaya, Bersih string
	}
	Ongkir string
	Biaya  struct {
		Total, Ditanggung, Perkiraan string
		Transaksi                    int
		Per                          []struct {
			Nama, Masuk, Total string
			Transaksi          int
		}
	}
	Barang []goodRow
}

func (p profitRow) source(k string) string {
	for _, x := range p.Sumber {
		if x.Jenis == k {
			return x.Omset + " " + x.Tanpa_modal + " " + x.Modal + " " + x.Untung
		}
	}
	return ""
}

func (p profitRow) good(kind, id string) (g goodRow) {
	for _, x := range p.Barang {
		if x.Jenis == kind && x.ID == id {
			return x
		}
	}
	return
}

func cost(kind, id, amount string) m {
	return m{"jenis": kind, "id": id, "modal": amount, "catatan": "", "dari_awal": false}
}

func TestProfitPerSource(t *testing.T) {
	// Laporannya se-BantuUMKM, jadi catatan uji lain disingkirkan dulu dari hitungan lewat selisih.
	o := newOffice(t)
	a := o.main()
	a.fresh()
	s := newShop(t, "kelontong", 1)
	look := func() profitRow { t.Helper(); return got[profitRow](a, "untung", 1) }
	is(t, "sumber selalu lengkap", len(look().Sumber), 8)
	a.no("isian_salah", "untung", 2)
	a.no("isian_salah", "aturModal", cost("paket", "tumbuh", "-1"))
	a.no("isian_salah", "aturModal", cost("paket", "tumbuh", "100000001"))
	a.no("tidak_ada", "aturModal", cost("paket", "ngarang", "1"))
	for _, k := range look().Barang {
		if k.Jenis == "set" {
			a.no("tidak_ada", "aturModal", cost("set", k.ID, "1"))
		}
	}

	// Penjualan uji lain di database yang sama digeser jauh ke belakang, supaya angka per barangnya cuma dari uji ini.
	force(t, `UPDATE billing_invoices SET paid_at = paid_at - interval '5 years' WHERE paid_at > now() - interval '2 years'`)
	force(t, `UPDATE billing_refunds SET created_at = created_at - interval '5 years', sent_at = sent_at - interval '5 years' WHERE created_at > now() - interval '2 years'`)
	was := look()
	p := s.buy(wantPlan("tumbuh", 1))
	now := look()
	is(t, "tanpa modal nggak dianggap untung", minus(t, now.Total.Tanpa_modal, was.Total.Tanpa_modal), 159000)
	is(t, "untungnya tetap", now.Total.Untung, was.Total.Untung)

	// Catatan pertama dipakai buat penjualan sebelumnya. Yang berikutnya cuma buat penjualan sesudahnya.
	got[any](a, "aturModal", cost("paket", "tumbuh", "40000"))
	first := look().good("paket", "tumbuh")
	is(t, "untung sekali jual", *first.Harga[0].Untung, "119000")
	is(t, "persennya", *first.Harga[0].Persen, 74.8)
	is(t, "enam bulan pakai enam kali modal", *first.Harga[1].Modal, "240000")
	is(t, "yang kejual", first.Hasil.Untung, "119000")
	got[any](a, "aturModal", cost("paket", "tumbuh", "50000"))
	is(t, "yang lama nggak berubah", look().good("paket", "tumbuh").Hasil.Modal, "40000")
	fix := cost("paket", "tumbuh", "45000")
	fix["dari_awal"] = true
	got[any](a, "aturModal", fix)
	is(t, "salah ketik dibetulin", look().good("paket", "tumbuh").Hasil.Modal, "45000")

	// Uang balik mengurangi omset, tapi modal yang terlanjur keluar tidak ikut balik.
	got[any](a, "batalkanTagihan", p.Id, "Server mati", false, "59000")
	g := look().good("paket", "tumbuh")
	is(t, "sesudah dibalikin sebagian", g.Hasil.Omset+" "+g.Hasil.Modal+" "+g.Hasil.Untung, "100000 45000 55000")

	// Satu bayaran berisi dua barang dipecah ke sumbernya masing-masing.
	w := newShop(t, "kelontong", 1)
	got[any](a, "aturModal", cost("tambahan", "brand_receipt", "9000"))
	before := look()
	w.buy(m{"kind": "addon", "addon": "brand_receipt", "count": 1})
	after := look()
	total := minus(t, after.Total.Omset, before.Total.Omset)
	addon := minus(t, after.good("tambahan", "brand_receipt").Hasil.Omset, before.good("tambahan", "brand_receipt").Hasil.Omset)
	is(t, "sisanya masuk paket", minus(t, after.good("paket", "mulai").Hasil.Omset, before.good("paket", "mulai").Hasil.Omset)+
		minus(t, after.good("paket", "tumbuh").Hasil.Omset, before.good("paket", "tumbuh").Hasil.Omset)+
		minus(t, after.good("paket", "maju").Hasil.Omset, before.good("paket", "maju").Hasil.Omset), total-addon)
	is(t, "harga fiturnya", addon > 0 && addon < total, true)

	// Tagihan lain dari tim bisa diisi modalnya satu-satu.
	x := got[struct{ ID string }](a, "terbitkan", m{"usaha_id": s.tenant, "jenis": "lain", "nama": "Pasang kabel", "jumlah": "100000", "jatuh_tempo": time.Now().AddDate(0, 0, 7).Format(time.DateOnly), "promo": ""})
	a.no("tidak_ada", "aturModal", cost("lain", uuid.NewString(), "1"))
	got[any](a, "lunasi", x.ID, "Transfer bank")
	got[any](a, "aturModal", cost("lain", x.ID, "120000"))
	loss := look().good("lain", x.ID)
	is(t, "rugi kelihatan", loss.Hasil.Untung, "-20000")
	is(t, "persennya minus", *loss.Harga[0].Persen, -20.0)

	// Jumlah semua sumber sama dengan totalnya.
	all := look()
	var sales, gain int64
	for _, k := range all.Sumber {
		sales, gain = sales+digitsOf(t, k.Omset), gain+digitsOf(t, k.Untung)
	}
	is(t, "omset cocok", sales, digitsOf(t, all.Total.Omset))
	is(t, "untung cocok", gain, digitsOf(t, all.Total.Untung))

	// Alat: ongkir cuma titipan. Modalnya balik kalau barangnya balik ke stok.
	got[any](a, "simpan", "perangkat", "dudukan", m{"harga": "80000", "stok": 5, "dijual": true}, m{"alasan": "uji"})
	got[any](a, "aturModal", cost("perangkat", "dudukan", "50000"))
	start := look()
	b := got[struct{ Tagihan_id string }](a, "bikinPesanan", m{"usaha_id": s.tenant, "barang": m{"dudukan": 2}, "set": m{}, "alamat": "Jalan Mawar 10, Makassar", "ongkir": "25000", "jatuh_tempo": time.Now().AddDate(0, 0, 7).Format(time.DateOnly), "perkiraan": time.Now().AddDate(0, 0, 14).Format(time.DateOnly), "yakin": true})
	got[any](a, "lunasi", b.Tagihan_id, "Transfer bank")
	mid := look()
	is(t, "dua dudukan", minus(t, mid.Total.Omset, start.Total.Omset), 160000)
	is(t, "untungnya", minus(t, mid.Total.Untung, start.Total.Untung), 60000)
	is(t, "ongkir dipisah", minus(t, mid.Ongkir, start.Ongkir), 25000)
	is(t, "yang kejual", mid.good("perangkat", "dudukan").Terjual, 2)
	got[any](a, "batalkanTagihan", b.Tagihan_id, "Nggak jadi", false)
	end := look()
	is(t, "balik semua", minus(t, end.Total.Omset, start.Total.Omset)+minus(t, end.Total.Untung, start.Total.Untung)+minus(t, end.Ongkir, start.Ongkir), 0)
}

func digitsOf(t *testing.T, x string) int64 {
	t.Helper()
	n, err := strconv.ParseInt(x, 10, 64)
	if err != nil {
		t.Fatal(err)
	}
	return n
}

func minus(t *testing.T, a, b string) int64 { t.Helper(); return digitsOf(t, a) - digitsOf(t, b) }

// Biaya QRIS dicatat dari uang yang benar-benar masuk, lalu mengurangi untung sampai jadi untung bersih.
func TestQrisCostIsOurs(t *testing.T) {
	b := newBoth(t)
	o := newOffice(t)
	o.svc.Pay = b.pay
	a := o.main()
	a.fresh()
	got[any](a, "aturModal", cost("paket", "mulai", "9000"))
	look := func() profitRow { t.Helper(); return got[profitRow](a, "untung", 1) }
	per := func(p profitRow) (string, string) {
		for _, x := range p.Biaya.Per {
			if x.Nama == "SumoPod" {
				return x.Masuk, x.Total
			}
		}
		return "0", "0"
	}
	gap := func(name string, now, was profitRow, profit, fee, guess, net int64) {
		t.Helper()
		is(t, name, []int64{minus(t, now.Total.Untung, was.Total.Untung), minus(t, now.Biaya.Ditanggung, was.Biaya.Ditanggung), minus(t, now.Biaya.Perkiraan, was.Biaya.Perkiraan), minus(t, now.Bersih, was.Bersih)}, []int64{profit, fee, guess, net})
		last, prev := now.Bulan[len(now.Bulan)-1], was.Bulan[len(was.Bulan)-1]
		is(t, name+", bulannya sama", []int64{minus(t, last.Biaya, prev.Biaya), minus(t, last.Bersih, prev.Bersih)}, []int64{fee, net})
	}
	shop := func() shop { s := newShop(t, "kelontong", 1); s.on = b.on; return s }

	was := look()
	s := shop()
	p := s.bill(wantPlan("mulai", 1))
	first := b.sumo.last
	gap("belum dibayar", look(), was, 0, 0, 0, 0)
	is(t, "lunas", tell(b.on, sumoSecret, "completed", first, "c1", 69000), 204)
	is(t, "kiriman ulang", tell(b.on, sumoSecret, "completed", first, "c1", 69000), 204)
	is(t, "kabar lain buat nomor yang sama", tell(b.on, sumoSecret, "completed", first, "c1-lagi", 69000), 204)
	now := look()
	gap("SumoPod, angka asli", now, was, 60000, 783, 0, 60000-783)
	got1, fee1 := per(was)
	got2, fee2 := per(now)
	is(t, "yang masuk ditambah biayanya sama dengan yang dibayar", []int64{minus(t, got2, got1), minus(t, fee2, fee1)}, []int64{68217, 783})

	// Uang balik mengurangi untung, tapi biaya yang sudah dipotong tidak ikut kembali.
	got[any](a, "batalkanTagihan", p.Id, "Salah beli", false, "10000")
	gap("sesudah uang balik", look(), was, 50000, 783, 0, 50000-783)

	// Kode lama: biayanya dibayar pelanggan, jadi tidak pernah masuk biaya kita.
	was = look()
	s = shop()
	p = s.bill(wantPlan("mulai", 1))
	force(t, `UPDATE billing_order_refs SET cost = NULL, fee = 783 WHERE order_ref = $1`, b.sumo.last)
	force(t, `UPDATE billing_invoices SET pay_fee = 783 WHERE id = $1`, p.Id)
	is(t, "kode lama lunas", tellRaw(b.on, sumoSecret, "completed", b.sumo.last, "c2", 69783, 783, 69000), 204)
	is(t, "tagihannya", string(s.payment(p.Id).Status)+" "+s.payment(p.Id).Fee.String(), "paid 783")
	now = look()
	gap("kode lama", now, was, 60000, 0, 0, 60000)
	is(t, "tetap kelihatan di penyedianya", minus(t, now.Biaya.Total, was.Biaya.Total), 783)

	// Midtrans tidak menyebut potongannya, jadi ditandai perkiraan. Yang kebayar dobel di nomor lain kena potongan juga.
	useMidtrans(t, b)
	was = look()
	s = shop()
	p = s.bill(wantPlan("mulai", 1))
	one := b.mid.last
	force(t, `UPDATE billing_invoices SET pay_until = now() + interval '1 minute' WHERE id = $1`, p.Id)
	s.do("POST", "~/billing/payments/"+p.Id.String()+"/page", nil)
	two := b.mid.last
	is(t, "kodenya diganti", one != two, true)
	pay := func(ref string) int {
		return midNews(b.on, billing.Notice{OrderID: ref, StatusCode: "200", GrossAmount: "69000.00", Status: "settlement", Method: "qris", Currency: "IDR", Fraud: "accept"}, midSecret)
	}
	is(t, "bayar", pay(two), 204)
	is(t, "bayar dobel", pay(one), 204)
	gap("dua kali potong", look(), was, 60000, 966, 966, 60000-966)

	// Yang tidak berhak tidak melihat apa-apa, dan database menolak biaya yang diganti belakangan.
	for _, role := range []string{"operasional", "dukungan", "konten", "penulis"} {
		a.invite(role).no("tidak_diizinkan", "untung", 1)
	}
	is(t, "keuangan boleh lihat", got[profitRow](a.invite("keuangan"), "untung", 1).Bersih, look().Bersih)
	refused := func(name, sql string, args ...any) {
		t.Helper()
		if _, err := admin.Exec(t.Context(), sql, args...); err == nil {
			t.Error("diterima:", name)
		}
	}
	refused("biaya nomor diganti", `UPDATE billing_order_refs SET cost = 0 WHERE order_ref = $1`, two)
	refused("biaya dicatat dua kali", `INSERT INTO billing_events (provider, fingerprint, order_ref, invoice_id, provider_status, status, amount, outcome, cost) VALUES ('midtrans', sha256('dobel'), $1, $2, 'settlement', 'paid', 69000, 'extra', 1)`, two, p.Id)
	refused("biaya di uang manual", `INSERT INTO billing_events (provider, fingerprint, order_ref, invoice_id, provider_status, status, amount, outcome, cost) VALUES ('manual', sha256('manual'), 'x', $1, 'manual', 'paid', 69000, 'extra', 1)`, p.Id)
}

// Pengeluaran mengurangi untung bersih, tidak bisa dihapus, dan tidak bisa disentuh yang tidak berhak.
func TestSpendingAndLoss(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	a.fresh()
	type spentRow struct {
		profitRow
		Modal_perkiraan string
		Pengeluaran     struct {
			Total    string
			Kelompok []struct{ Jenis, Jumlah string }
		}
	}
	look := func(months int) spentRow { t.Helper(); return got[spentRow](a, "untung", months) }
	kind := func(p spentRow, k string) string {
		for _, x := range p.Pengeluaran.Kelompok {
			if x.Jenis == k {
				return x.Jumlah
			}
		}
		return ""
	}
	today := time.Now().In(time.FixedZone("WIB", 7*3600))
	entry := func(change m) m {
		x := m{"id": uuid.NewString(), "tanggal": today.Format(time.DateOnly), "kelompok": "server", "nama": "Sewa server", "jumlah": "150000", "catatan": "", "tiap_bulan": false}
		for k, v := range change {
			x[k] = v
		}
		return x
	}
	for name, bad := range map[string]m{
		"nol": {"jumlah": "0"}, "minus": {"jumlah": "-5000"}, "kebesaran": {"jumlah": "1000000001"}, "kelompok ngarang": {"kelompok": "jajan"}, "tanpa nama": {"nama": "  "},
		"besok": {"tanggal": today.AddDate(0, 0, 1).Format(time.DateOnly)}, "terlalu lama": {"tanggal": "2020-01-01"}, "bukan tanggal": {"tanggal": "kemarin"},
	} {
		t.Log(name)
		a.no("isian_salah", "catatPengeluaran", entry(bad))
	}

	was, wide := look(1), look(3)
	one := entry(nil)
	got[any](a, "catatPengeluaran", one)
	got[any](a, "catatPengeluaran", one)
	now := look(1)
	is(t, "kepencet dua kali cuma satu", []int64{minus(t, now.Pengeluaran.Total, was.Pengeluaran.Total), minus(t, kind(now, "server"), kind(was, "server")), minus(t, now.Bersih, was.Bersih), minus(t, now.Total.Untung, was.Total.Untung)}, []int64{150000, 150000, -150000, 0})
	other := entry(m{"id": one["id"], "jumlah": "1"})
	a.no("dilarang", "catatPengeluaran", other)

	// Tiap bulan sejak tanggal 1 dua bulan lalu: tiga kali sampai hari ini, dan bulan ini cuma sekali.
	first := time.Date(today.Year(), today.Month()-2, 1, 0, 0, 0, 0, time.UTC)
	pay := entry(m{"kelompok": "gaji", "nama": "Gaji admin", "jumlah": "1000000", "tiap_bulan": true, "tanggal": first.Format(time.DateOnly)})
	got[any](a, "catatPengeluaran", pay)
	is(t, "tiga bulan", minus(t, kind(look(3), "gaji"), kind(wide, "gaji")), 3000000)
	is(t, "bulan ini", minus(t, kind(look(1), "gaji"), kind(was, "gaji")), 1000000)
	got[any](a, "hentikanPengeluaran", pay["id"])
	is(t, "yang lewat tetap dihitung", minus(t, kind(look(3), "gaji"), kind(wide, "gaji")), 3000000)
	a.no("dilarang", "hentikanPengeluaran", pay["id"])
	a.no("dilarang", "hentikanPengeluaran", one["id"])
	a.no("tidak_ada", "hentikanPengeluaran", uuid.NewString())

	a.no("isian_salah", "batalkanPengeluaran", one["id"], " ")
	got[any](a, "batalkanPengeluaran", one["id"], "Salah catat")
	a.no("dilarang", "batalkanPengeluaran", one["id"], "Lagi")
	is(t, "yang batal nggak dihitung", kind(look(1), "server"), kind(was, "server"))
	found := false
	for _, x := range got[[]struct {
		ID     string
		Alasan *string
	}](a, "daftarPengeluaran") {
		found = found || (x.ID == one["id"] && x.Alasan != nil && *x.Alasan == "Salah catat")
	}
	is(t, "catatannya tetap ada", found, true)

	for _, role := range []string{"operasional", "dukungan", "konten", "penulis"} {
		b := a.invite(role)
		b.fresh()
		b.no("tidak_diizinkan", "daftarPengeluaran")
		b.no("tidak_diizinkan", "catatPengeluaran", entry(nil))
		b.no("tidak_diizinkan", "batalkanPengeluaran", pay["id"], "Iseng")
	}
	for name, sql := range map[string]string{
		"batalnya dibuka":     `UPDATE backoffice.expenses SET cancelled_at = NULL, cancelled_by = NULL, cancel_reason = NULL WHERE cancelled_at IS NOT NULL`,
		"berhentinya digeser": `UPDATE backoffice.expenses SET last_on = last_on + 90 WHERE last_on IS NOT NULL`,
	} {
		if _, err := admin.Exec(t.Context(), sql); err == nil {
			t.Error("diterima:", name)
		}
	}

	// Harga jual di bawah modal ditolak, baik modalnya masih perkiraan maupun sudah diisi tim.
	g := struct {
		Barang []struct {
			ID, Jenis   string
			Perkiraan   bool
			Aman, Modal *string
		}
	}(got[struct {
		Barang []struct {
			ID, Jenis   string
			Perkiraan   bool
			Aman, Modal *string
		}
	}](a, "untung", 1))
	seen := false
	for _, x := range g.Barang {
		if x.Jenis == "tambahan" && x.ID == "wa_credits" {
			seen = true
			is(t, "kuota WA", []any{x.Perkiraan, *x.Modal, *x.Aman}, []any{true, "39588", "47500"})
		}
	}
	is(t, "ada di daftar", seen, true)
	defer func() {
		force(t, `UPDATE addon_versions SET is_current = false WHERE sku = 'brand_receipt'`)
		force(t, `UPDATE addon_versions SET is_current = true WHERE id = 'brand_receipt-1'`)
	}()
	a.no("isian_salah", "simpan", "tambahan", "brand_receipt", m{"harga": "1200", "dijual": true, "rilis": "umum"}, m{"alasan": "uji"})
	got[any](a, "aturModal", cost("tambahan", "brand_receipt", "60000"))
	a.no("isian_salah", "simpan", "tambahan", "brand_receipt", m{"harga": "60500", "dijual": true, "rilis": "umum"}, m{"alasan": "uji"})
	got[any](a, "simpan", "tambahan", "brand_receipt", m{"harga": "62000", "dijual": true, "rilis": "umum"}, m{"alasan": "uji"})
}
