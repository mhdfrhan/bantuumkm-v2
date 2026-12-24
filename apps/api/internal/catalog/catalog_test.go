package catalog

import (
	"bytes"
	"os"
	"slices"
	"testing"

	"bantuumkm/api/internal/access"
)

// Server dan tampilan harus membaca peta yang sama. Kalau gagal, salin lagi contracts/peta-usaha.json ke folder ini.
func TestSameAsContract(t *testing.T) {
	want, err := os.ReadFile("../../../../contracts/peta-usaha.json")
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(raw, want) {
		t.Error("salinan peta usaha beda dari contracts/peta-usaha.json")
	}
	if len(templates) != 57 || len(patterns) != 10 || len(DefaultRoles()) != 7 {
		t.Error("isi peta berubah:", len(templates), len(patterns), len(DefaultRoles()))
	}
}

func TestActive(t *testing.T) {
	kafe, _ := FindTemplate("kafe")
	got := kafe.Active([]string{"kirim", "bukan_modul"})
	for _, k := range []string{"ringkasan", "kasir", "katalog", "stok", "dapur", "kirim"} {
		if !slices.Contains(got, k) {
			t.Error("kurang", k)
		}
	}
	if slices.Contains(got, "bukan_modul") || slices.Contains(got, "absensi") || slices.Contains(got, "servis") {
		t.Error("menu yang tidak dinyalakan ikut muncul:", got)
	}
	laundry, _ := FindTemplate("laundry")
	if got := laundry.Active([]string{"resep"}); !slices.Contains(got, "stok") {
		t.Error("yang dibutuhkan resep tidak ikut nyala:", got)
	}
	if laundry.Offered("dapur") || !laundry.Offered("absensi") {
		t.Error("daftar fitur yang ditawarkan salah")
	}
}

func TestCanHold(t *testing.T) {
	for _, c := range []struct {
		module string
		level  access.Level
		want   bool
	}{
		{"laporan", access.View, true}, {"laporan", access.Manage, false}, {"kasir", access.Own, true}, {"stok", access.Own, false},
		{"stok", access.Edit, true}, {"timbang", access.View, false}, {"bukan_modul", access.View, false}, {"kasir", access.None, false}, {"kasir", access.Level(9), false},
	} {
		if got := CanHold(c.module, c.level); got != c.want {
			t.Errorf("%s %d: %v", c.module, c.level, got)
		}
	}
}

func TestDefaultRoles(t *testing.T) {
	for i, r := range DefaultRoles() {
		if r.Code == "" || r.Grant.Owner != (i == 0) {
			t.Errorf("peran %d salah: %+v", i, r)
		}
		p := r.Grant.Permissions()
		if i > 0 && (slices.Contains(p, access.StaffRead) || slices.Contains(p, access.BillingManage) || slices.Contains(p, "reports.export")) {
			t.Errorf("%s memegang izin pemilik: %v", r.Code, p)
		}
	}
	cashier := DefaultRoles()[2].Grant.Permissions()
	for _, no := range []string{"cost.read", "revenue.read", "sales.read_all", "inventory.adjust", "reports.read"} {
		if slices.Contains(cashier, no) {
			t.Error("kasir memegang", no)
		}
	}
}
