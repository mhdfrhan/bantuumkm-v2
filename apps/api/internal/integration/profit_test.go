//go:build integration

package integration

import (
	"strconv"
	"testing"
	"time"

	"github.com/google/uuid"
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
	Sumber []struct {
		Jenis   string
		Terjual int
		sumRow
		Omset, Tanpa_modal, Modal, Untung string
	}
	Bulan  []sumRow
	Ongkir string
	Biaya  struct {
		Total     string
		Transaksi int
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
	b := got[struct{ Tagihan_id string }](a, "bikinPesanan", m{"usaha_id": s.tenant, "barang": m{"dudukan": 2}, "set": m{}, "alamat": "Jalan Mawar 10, Makassar", "ongkir": "25000", "jatuh_tempo": time.Now().AddDate(0, 0, 7).Format(time.DateOnly), "yakin": true})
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
