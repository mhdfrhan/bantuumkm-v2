package hardware

import (
	"testing"

	"bantuumkm/api/internal/settings"
)

func TestCatalog(t *testing.T) {
	if len(devicesOnSale()) == 0 || len(bundlesOnSale()) == 0 {
		t.Error("katalog alat kosong")
	}
	if Warranty("printer58") != 12 || Warranty("kertas58") != 0 || Warranty("emas") != 0 {
		t.Error("garansi alat salah")
	}
	settings.Use([]settings.Edit{{Collection: "perangkat", ID: "laci", Body: []byte(`{"harga":"250000","dijual":false}`)}})
	defer settings.Use(nil)
	if _, _, ok := unpack(Input{Items: map[string]int{"laci": 1}}); ok {
		t.Error("yang berhenti dijual masih bisa dipesan")
	}
}

func TestUnpack(t *testing.T) {
	lines, devices, ok := unpack(Input{Bundles: map[string]int{"ringkas": 2}, Items: map[string]int{"kertas58": 5}})
	if !ok || len(lines) != 2 || devices["hp"] != 2 || devices["kertas58"] != 25 || lonely(devices) != "" {
		t.Error(lines, devices, ok)
	}
	for _, in := range []Input{{}, {Items: map[string]int{"hp": 0}}, {Items: map[string]int{"hp": -1}}, {Items: map[string]int{"hp": 101}}, {Items: map[string]int{"emas": 1}}, {Bundles: map[string]int{"hp": 1}}} {
		if _, _, ok := unpack(in); ok {
			t.Errorf("harusnya ditolak: %+v", in)
		}
	}
	if lonely(map[string]int{"kertas80": 1, "printer58": 1}) != "Kertas struk 80 mm cuma jalan sama Printer struk 80 mm." {
		t.Error(lonely(map[string]int{"kertas80": 1}))
	}
}
