//go:build integration

package integration

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"bantuumkm/api/internal/settings"
)

// Harga, isi, dan batas tambahan jatah diatur dari admin. Yang sudah dibayar tidak pernah ikut berubah.
func TestFlexibleAddons(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	save := func(id string, x m) {
		t.Helper()
		a.fresh()
		got[any](a, "simpan", "tambahan", id, x)
		settings.Use(nil)
	}
	outlet := func(n int) m { return m{"kind": "addon", "addon": "outlet1", "count": n} }
	s := newShop(t, "kelontong", 1)
	open := func(what string, ok bool) {
		t.Helper()
		b := s.business()
		w := s.do("POST", "~/outlets", m{"name": what})
		if ok != (w.Code < 300) {
			t.Errorf("%s: %d %s (%d cabang)", what, w.Code, w.Body, len(b.Outlets))
		}
	}
	open("sebelum beli", false)
	want(t, "lebih dari batasnya", s.do("POST", "~/billing/quotes", outlet(3)), 400, "INVALID_INPUT")
	q := s.quote(outlet(1))
	is(t, "harga cabang di tagihan", q.Lines[0].Amount, "59000")
	first := s.bill(outlet(1))
	// Balik ke harga lama itu kenaikan per cabang, jadi dari admin pun harus diumumkan dulu. Beres-beresnya lewat database.
	t.Cleanup(func() {
		force(t, `UPDATE addon_versions SET price = 59000, pack = 1, most = 2 WHERE sku = 'outlet1' AND is_current`)
		settings.Use(nil)
	})
	save("outlet1", m{"harga": "70000", "isi": 2})
	s.news(first, "settlement")
	is(t, "yang ditagih sebelum diganti tetap isi lama", s.billing().Plan.OutletLimit, 2)
	is(t, "isinya tercatat", s.billing().Addons[0].Pack, 1)
	open("cabang kedua", true)
	open("cabang ketiga", false)

	// Dua layar membeli yang terakhir bersamaan: cuma satu yang boleh jadi.
	is(t, "harga baru", s.quote(outlet(1)).Lines[0].Amount, "70000")
	want(t, "dua lagi kelebihan", s.do("POST", "~/billing/quotes", outlet(2)), 400, "INVALID_INPUT")
	c := s.client
	c.on = busy()
	total := s.quote(outlet(1)).Total
	bills := map[string]bool{}
	for _, w := range together(2, func(int) *httptest.ResponseRecorder {
		return s.as(c, "POST", "~/billing/payments", m{"request": outlet(1), "expected_total": total})
	}) {
		if w.Code < 300 {
			bills[read[struct{ ID string }](t, w).ID] = true
		}
	}
	is(t, "satu tagihan", len(bills), 1)
	s.buy(outlet(1))
	is(t, "isi baru buat yang baru", s.billing().Plan.OutletLimit, 4)
	want(t, "udah penuh", s.do("POST", "~/billing/quotes", outlet(1)), 400, "INVALID_INPUT")
	open("cabang ketiga lagi", true)

	// Masanya habis: cabang paling baru ditahan, datanya tetap bisa dibaca.
	b := s.billing()
	s.buy(wantPlan("mulai", 6))
	s.later(t, int(time.Until(*b.Addons[0].Until).Hours()/24)+1)
	is(t, "jatah kembali", s.billing().Plan.OutletLimit, 1)
	is(t, "cabangnya utuh", len(s.business().Outlets), 3)
	last := s.business().Outlets[2].Id.String()
	want(t, "cabang terbaru nyatet", s.do("POST", "~/outlets/"+last+"/shifts", m{"opening_cash": "0"}), 422, "OUTLET_PAUSED")
	is(t, "tetap bisa dilihat", s.do("GET", "~/outlets/"+last+"/products", nil).Code, 200)

	// Tim bisa bikin tambahan jatah baru, tapi bukan fitur yang belum ada mesinnya.
	base := m{"nama": "Tambahan 10 karyawan", "guna": "Sepuluh akun lagi.", "tagihan": "bulan", "harga": "35000", "per": "ruang", "butuh": []string{"staff"}, "dijual": true, "rilis": "umum", "peserta": []string{}, "lingkup": "ruang", "isi": 10, "jatah": "karyawan", "maks": 3, "balik_hari": 5, "paket": []string{}, "jenis": []string{}, "peran": []string{"pemilik"}, "letak": "Karyawan", "hasil": "Jatah sepuluh.", "berhenti": "Yang terbaru ditahan."}
	a.fresh()
	for name, bad := range map[string]m{"bukan jatah": {"jatah": nil}, "per cabang": {"lingkup": "cabang"}, "sekali bayar": {"tagihan": "sekali"}, "batas nol": {"maks": 0}, "batas ngawur": {"maks": 101}, "jatah ngawur": {"jatah": "barang"}, "hari ngawur": {"balik_hari": 61}, "isi ngawur": {"isi": 1001}} {
		w := with(base, bad)
		w["nama"] = "Uji " + name
		a.no("isian_salah", "simpan", "tambahan", nil, w)
	}
	made := got[struct{ Item struct{ ID string } }](a, "simpan", "tambahan", nil, base).Item.ID
	is(t, "kuncinya jatah", strings.HasPrefix(made, "jatah_"), true)
	a.no("isian_salah", "simpan", "tambahan", made, m{"jatah": "cabang"})
	n := s.billing().Plan.StaffLimit
	s.buy(m{"kind": "addon", "addon": made, "count": 2})
	is(t, "jatah karyawan", s.billing().Plan.StaffLimit, n+20)
	save(made, m{"dijual": false})
	want(t, "udah nggak dijual", s.do("POST", "~/billing/quotes", m{"kind": "addon", "addon": made, "count": 1}), 422, "NOT_FOR_SALE")
}
