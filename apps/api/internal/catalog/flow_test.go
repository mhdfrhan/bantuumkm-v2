package catalog

import (
	"slices"
	"strings"
	"testing"
)

// Tiap alur yang ditawarkan harus benar-benar bisa jalan: tahapnya ada, isian wajibnya bisa diisi, dan fiturnya tidak menumpang fitur berbayar.
func TestFlowsCanRun(t *testing.T) {
	paid := []string{"absensi", "komisi", "resep", "batch", "kirim_sebagian", "termin", "peran_sendiri", "banding_cabang", "layar_dapur", "dokumen", "stok_lanjutan", "gaji", "pesan_meja", "booking", "dukungan"}
	if len(flows) != 49 || len(fits) != len(templates) {
		t.Error("jumlah alur berubah:", len(flows), len(fits))
	}
	used := map[string]bool{}
	for _, x := range templates {
		if len(x.Flows()) == 0 {
			t.Error("tidak punya alur:", x.Key)
		}
		for _, k := range x.Flows() {
			f, ok := FindFlow(k)
			used[k] = true
			if !ok || f.Pattern != x.Pattern {
				t.Errorf("%s memakai %s dari kategori lain", x.Key, k)
				continue
			}
			on, stages := x.Active(FlowModules([]string{k})), x.Stages(f.Board)
			for _, m := range FlowModules([]string{k}) {
				if _, ok := FindModule(m); !ok || slices.Contains(paid, m) {
					t.Errorf("%s menyalakan %q", k, m)
				}
			}
			for _, s := range append([]string{f.Paid, f.Deposit, f.Priced, f.Agreed}, f.Skip...) {
				if s != "" && !slices.Contains(stages, s) {
					t.Errorf("%s di %s: tahap %q tidak ada", k, x.Key, s)
				}
			}
			for _, s := range []string{f.Paid, f.Deposit, f.Priced, f.Agreed} {
				if s != "" && f.Skips(s, true) {
					t.Errorf("%s: syarat di %q tidak pernah diperiksa karena tahapnya dilewati", k, s)
				}
			}
			if f.Board != "" && (f.Skips(stages[0], true) || f.Skips(stages[len(stages)-1], true)) {
				t.Errorf("%s melewati tahap pertama atau terakhir", k)
			}
			at := "papan"
			if f.Board == "dapur" {
				at = "kasir"
			}
			for m := range f.Must {
				if m == "petugas" || x.Own(m) != "" || f.Asks[m] != "" || (slices.Contains(on, m) && Asked(m, at) != "") {
					continue
				}
				t.Errorf("%s di %s: isian wajib %q tidak pernah ditanya", k, x.Key, m)
			}
		}
	}
	for k := range flows {
		if !used[k] {
			t.Error("alur tidak dipakai jenis usaha mana pun:", k)
		}
	}
}

func TestPickFlows(t *testing.T) {
	kafe, _ := FindTemplate("kafe")
	if got, ok := kafe.PickFlows([]string{"M3", "M1", "M3"}); !ok || strings.Join(got, " ") != "M3 M1" {
		t.Error("urutan pilihan pemilik berubah:", got, ok)
	}
	for _, bad := range [][]string{nil, {}, {"M5"}, {"M1", "T1"}, {"J6"}, {""}} {
		if got, ok := kafe.PickFlows(bad); ok {
			t.Error("pilihan yang tidak cocok diterima:", bad, got)
		}
	}
	m1, _ := FindFlow("M1")
	m3, _ := FindFlow("M3")
	m5, _ := FindFlow("M5")
	if m1.PayLater() || !m3.PayLater() || m5.PayLater() || m5.AtTill() {
		t.Error("cara bayar di kasir salah")
	}
	if !m5.Skips("Dikirim", true) || m5.Skips("Dikirim", false) || m5.Skips("Dikemas", true) || m5.Skips(Ready, true) || !m5.Skips(Ready, false) {
		t.Error("yang diambil sendiri salah tahap")
	}
}
