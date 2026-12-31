package catalog

import (
	_ "embed"
	"encoding/json"
	"slices"
)

// cara-usaha.json dibuat dari packages/data/src/alur.ts dan dijaga sama oleh contracts/cek-peta-server.mjs.
//
//go:embed cara-usaha.json
var rawFlows []byte

// Flow adalah satu alur usaha: potongan urut dari tahap kategorinya, ditambah kapan uangnya harus masuk.
// Alur cuma boleh menambah syarat, tidak pernah melonggarkan aturan uang dan stok yang sudah ada.
type Flow struct {
	Key     string   `json:"kunci"`
	Pattern string   `json:"pola"`
	Name    string   `json:"nama"`
	Board   string   `json:"papan"` // kosong berarti beres di kasir
	Skip    []string `json:"lewati"`
	Paid    string   `json:"lunas"`  // harus lunas sebelum masuk tahap ini dan sesudahnya
	Deposit string   `json:"muka"`   // harus ada uang mukanya sebelum masuk tahap ini
	Priced  string   `json:"harga"`  // harganya harus sudah diisi sebelum masuk tahap ini
	Agreed  string   `json:"setuju"` // cuma bisa dimasuki sengaja, karena berarti pelanggannya setuju
	Modules []string `json:"modul"`
	// Must adalah isian yang wajib, dengan pesannya. Kunci "petugas" berarti orangnya.
	Must    map[string]string `json:"wajib"`
	Asks    map[string]string `json:"isian"`
	When    string            `json:"kapan"`    // "mulai" atau "tenggat" yang wajib diisi
	Pickup  bool              `json:"ambil"`    // tanpa alamat berarti diambil sendiri, jadi tidak lewat tahap kirim
	WalkIn  bool              `json:"langsung"` // dicatat dari antrean
	Class   bool              `json:"kelas"`
	Driver  bool              `json:"sopir"`
	Package bool              `json:"paket"`
	Monthly bool              `json:"bulanan"` // dicatat sebagai langganan, bukan kerjaan satu-satu
	Carry   string            `json:"bawa"`    // "sales" atau "warung" yang membawa barangnya, dicatat sebelum laku
	// Entrusted berarti bahannya milik pelanggan, jadi sisanya harus dihitung sebelum pesanannya selesai.
	Entrusted bool   `json:"titipan"`
	Addon     string `json:"tambahan"` // fitur tambahan yang harus dipunya buat mencatat yang baru
}

var (
	flows = map[string]Flow{}
	fits  map[string][]string
)

func init() {
	var file struct {
		Flows []Flow              `json:"alur"`
		Fits  map[string][]string `json:"cocok"`
	}
	if err := json.Unmarshal(rawFlows, &file); err != nil {
		panic("alur usaha rusak: " + err.Error())
	}
	for _, f := range file.Flows {
		flows[f.Key] = f
	}
	fits = file.Fits
}

func FindFlow(key string) (Flow, bool) { f, ok := flows[key]; return f, ok }

// Flows adalah alur yang bisa dipilih jenis usaha ini. Yang pertama jadi saran.
func (t Template) Flows() []string { return fits[t.Key] }

// PickFlows merapikan pilihan pemilik: tanpa kembar, urutannya tetap. Satu saja yang tidak cocok berarti semuanya ditolak.
func (t Template) PickFlows(keys []string) ([]string, bool) {
	out := []string{}
	for _, k := range keys {
		if !slices.Contains(fits[t.Key], k) {
			return nil, false
		}
		if !slices.Contains(out, k) {
			out = append(out, k)
		}
	}
	return out, len(out) > 0
}

// FlowModules adalah fitur yang harus nyala supaya alur-alur ini jalan.
func FlowModules(keys []string) (out []string) {
	for _, k := range keys {
		f := flows[k]
		for _, m := range append([]string{f.Board}, f.Modules...) {
			if m != "" && !slices.Contains(out, m) {
				out = append(out, m)
			}
		}
	}
	return out
}

// Skips menjawab apakah alurnya tidak punya tahap itu. pickup berarti barangnya diambil sendiri.
func (f Flow) Skips(stage string, pickup bool) bool {
	taken := f.Pickup && pickup
	return slices.Contains(f.Skip, stage) || (taken && (stage == "Dikirim" || stage == "Diterima")) || (!taken && f.Board == OnlineBoard && stage == Ready)
}

// Ready cuma dilewati barang yang diambil sendiri. Yang diantar langsung ke tahap kirim.
const Ready = "Siap diambil"

// Path adalah tahap yang benar-benar dilewati satu kerjaan, urut. Tanpa cara apa pun berarti urutan lengkap kategorinya, dan barangnya dianggap diantar.
func Path(stages []string, f *Flow, pickup bool) []string {
	ships := slices.Contains(stages, "Dikirim")
	return slices.DeleteFunc(slices.Clone(stages), func(s string) bool {
		if f == nil {
			return ships && s == Ready
		}
		return f.Skips(s, pickup)
	})
}

// OnBoard berarti dicatat satu-satu di papan. Langganan dan barang bawaan punya catatannya sendiri.
func (f Flow) OnBoard() bool { return !f.Monthly && f.Carry == "" }

// AtTill berarti cara jualannya dipilih di kasir. Yang lewat papan Pesanan dicatat di sana.
func (f Flow) AtTill() bool { return f.Board == "" || f.Board == "dapur" }

// PayLater berarti pesanannya boleh dibikin sebelum dibayar.
func (f Flow) PayLater() bool { return f.Board == "dapur" && f.Paid != "Siapkan" }

// DriverFlows adalah alur sewa yang sopirnya ikut, jadi orangnya tidak bisa jalan dua kali di waktu yang sama.
func DriverFlows() (out []string) {
	for k, f := range flows {
		if f.Driver {
			out = append(out, k)
		}
	}
	return out
}
