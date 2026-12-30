// Package catalog membaca peta usaha yang juga dipakai tampilan. Isinya salinan contracts/peta-usaha.json dan dijaga sama oleh uji.
package catalog

import (
	_ "embed"
	"encoding/json"
	"slices"

	"bantuumkm/api/internal/access"
)

//go:embed peta-usaha.json
var raw []byte

// khas.json dibuat dari packages/data/src/khas.ts dan dijaga sama oleh contracts/cek-peta-server.mjs.
//
//go:embed khas.json
var rawOwn []byte

type Module struct {
	Key    string            `json:"kunci"`
	Name   string            `json:"nama"`
	Text   string            `json:"guna"`
	Page   bool              `json:"halaman"`
	Needs  []string          `json:"butuh"`
	Hak    map[string]string `json:"hak"`
	Stages []string          `json:"alur"`
	Asks   *struct {
		Kind string   `json:"jenis"`
		At   []string `json:"di"`
	} `json:"isian"`
}

type Pattern struct {
	Key     string   `json:"kunci"`
	Board   string   `json:"papan"`
	Stages  []string `json:"alur"`
	Modules []string `json:"modul"`
}

type Template struct {
	Key      string   `json:"kunci"`
	Name     string   `json:"nama"`
	Pattern  string   `json:"pola"`
	Included []string `json:"modul_tambahan"`
	Optional []string `json:"modul_opsional"`
	Words    []string `json:"kata_kunci"`
	// Abilities dipakai mencocokkan fitur tambahan dengan jenis usahanya.
	Abilities []string `json:"kemampuan"`
}

type roleSeed struct {
	Key  string `json:"kunci"`
	Name string `json:"nama"`
	Text string `json:"keterangan"`
}

var file struct {
	Core       []string   `json:"modul_inti"`
	Opt        []string   `json:"modul_pilihan"`
	Modules    []Module   `json:"modul"`
	Patterns   []Pattern  `json:"pola"`
	Roles      []roleSeed `json:"peran"`
	Categories []struct {
		Templates []Template `json:"subkategori"`
	} `json:"kategori"`
}

var (
	modules   = map[string]Module{}
	patterns  = map[string]Pattern{}
	templates = map[string]Template{}
	order     = map[string]int{}
	abilities = map[string]bool{}
	own       = map[string]map[string]string{}
)

func init() {
	if err := json.Unmarshal(raw, &file); err != nil {
		panic("peta usaha rusak: " + err.Error())
	}
	if err := json.Unmarshal(rawOwn, &own); err != nil {
		panic("isian khas rusak: " + err.Error())
	}
	for _, m := range file.Modules {
		modules[m.Key] = m
	}
	for _, p := range file.Patterns {
		patterns[p.Key] = p
	}
	for _, c := range file.Categories {
		for _, t := range c.Templates {
			templates[t.Key] = t
			order[t.Key] = len(order)
			for _, a := range t.Abilities {
				abilities[a] = true
			}
		}
	}
}

// Able berarti jenis usaha ini punya kemampuan yang dibutuhkan satu fitur tambahan, misalnya dapur atau stok.
func (t Template) Able(ability string) bool { return slices.Contains(t.Abilities, ability) }

// IsAbility membedakan kemampuan jenis usaha dari kode fitur tambahan lain.
func IsAbility(key string) bool { return abilities[key] }

// Templates berisi semua jenis usaha, urut seperti di peta.
func Templates() (out []Template) {
	for _, c := range file.Categories {
		out = append(out, c.Templates...)
	}
	return out
}

// Modules berisi semua fitur, urut seperti di peta.
func Modules() []Module { return file.Modules }

func FindModule(key string) (Module, bool) { m, ok := modules[key]; return m, ok }

// ModuleName adalah nama yang dibaca orang.
func ModuleName(key string) string             { return modules[key].Name }
func FindPattern(key string) Pattern           { return patterns[key] }
func FindTemplate(key string) (Template, bool) { t, ok := templates[key]; return t, ok }

// Before menjawab mana yang lebih dulu di peta, supaya pilihan sementaranya sama dengan layar.
func Before(a, b string) bool { return order[a] < order[b] }

// OnlineStore adalah nama menu toko online di peta.
const OnlineStore = "toko_online"

// OnlineBoard adalah menu kerja tempat pesanan toko online diproses sesudah diterima.
const OnlineBoard = "pesanan"

// SellsOnline berarti pesanan dari toko online bisa dicatat di papan Pesanan. Yang lain memakai katalog dan tautan, karena urusannya butuh jadwal, tawar harga, atau batas kredit.
func (t Template) SellsOnline() bool {
	return slices.Contains([]string{"retail", "fnb", "production"}, t.Pattern)
}

// OnlineModules adalah menu yang dibutuhkan pesanan toko online.
func OnlineModules() []string { return []string{"pesanan", "kirim"} }

// Offered berarti fitur itu memang ada untuk jenis usaha ini, jadi boleh dinyalakan pemilik.
func (t Template) Offered(module string) bool {
	return slices.Contains(t.Included, module) || slices.Contains(t.Optional, module) || slices.Contains(file.Opt, module)
}

// BuiltIn berarti bawaan jenis usahanya, jadi tidak pernah dikunci paket.
func (t Template) BuiltIn(module string) bool {
	return slices.Contains(t.Included, module) || slices.Contains(patterns[t.Pattern].Modules, module)
}

// Active mengumpulkan menu inti, menu pola, yang dinyalakan pemilik, lalu semua yang dibutuhkannya. Urutannya mengikuti peta.
func (t Template) Active(chosen []string) []string {
	on := map[string]bool{}
	var add func(string)
	add = func(k string) {
		m, ok := modules[k]
		if !ok || on[k] {
			return
		}
		on[k] = true
		for _, n := range m.Needs {
			add(n)
		}
	}
	for _, list := range [][]string{file.Core, patterns[t.Pattern].Modules, chosen} {
		for _, k := range list {
			add(k)
		}
	}
	out := []string{}
	for _, m := range file.Modules {
		if on[m.Key] {
			out = append(out, m.Key)
		}
	}
	return out
}

var levels = map[string]access.Level{"lihat": access.View, "sendiri": access.Own, "buat": access.Edit, "kelola": access.Manage}

// CanHold menolak pilihan yang tidak ada artinya. Laporan cuma bisa dibaca, dan "punya sendiri" hanya ada di menu yang mencatat petugasnya.
func CanHold(module string, l access.Level) bool {
	m, ok := modules[module]
	switch {
	case !ok || !m.Page || l < access.View || l > access.Manage:
		return false
	case module == "ringkasan":
		return true
	case module == "laporan":
		return l == access.View
	case l == access.Own:
		for _, h := range m.Hak {
			if h == "sendiri" {
				return true
			}
		}
		return false
	}
	return true
}

var (
	roleCodes = map[string]string{"pemilik": "owner", "manajer": "manager", "kasir": "cashier", "pemesan": "order_taker", "stok": "inventory", "keuangan": "finance", "pelaksana": "operator"}
	specials  = map[string][]string{"pemilik": access.Specials, "manajer": {"revenue", "price"}, "keuangan": {"revenue", "cost"}}
	discounts = map[string]int{"pemilik": 100, "manajer": 20, "kasir": 5}
)

type Role struct {
	Code, Name, Description string
	Grant                   access.Grant
}

// DefaultRoles adalah tujuh peran awal. Setelah itu pemilik bebas mengubahnya.
func DefaultRoles() []Role {
	var out []Role
	for _, r := range file.Roles {
		g := access.Grant{Owner: r.Key == "pemilik", Levels: map[string]access.Level{}, Specials: slices.Clone(specials[r.Key]), MaxDiscountPct: discounts[r.Key]}
		for _, m := range file.Modules {
			if l := levels[m.Hak[r.Key]]; l != 0 {
				g.Levels[m.Key] = l
			}
		}
		out = append(out, Role{roleCodes[r.Key], r.Name, r.Text, g})
	}
	return out
}

// AskedAtTill menjawab apakah kasir memang ditanya soal ini, misalnya nomor seri atau alamat antar.
func AskedAtTill(module string) bool {
	m := modules[module]
	return m.Asks != nil && slices.Contains(m.Asks.At, "kasir")
}

// Asked mengembalikan jenis isian satu fitur di kasir atau papan, misalnya "angka". Kosong berarti tidak ditanya di sana.
func Asked(module, at string) string {
	if m := modules[module]; m.Asks != nil && slices.Contains(m.Asks.At, at) {
		return m.Asks.Kind
	}
	return ""
}

// Own mengembalikan jenis isian khas jenis usaha ini, misalnya "khas.km" berjenis "angka". Kosong berarti tidak pernah ditanya.
func (t Template) Own(key string) string { return own[t.Key][key] }

// Board adalah papan kerja utama jenis usaha ini, misalnya dapur.
func (t Template) Board() string { return patterns[t.Pattern].Board }

// Stages adalah urutan tahap satu papan di jenis usaha ini. Papan pinjaman, misalnya jadwal di toko hewan, memakai urutan pola pemiliknya.
func (t Template) Stages(board string) []string {
	if p := patterns[t.Pattern]; p.Board == board {
		return p.Stages
	}
	if s := modules[board].Stages; len(s) > 0 {
		return s
	}
	for _, p := range file.Patterns {
		if p.Board == board {
			return p.Stages
		}
	}
	return nil
}

// Containers adalah wadah titipan bawaan sebelum pemiliknya mengatur sendiri. Isinya sama dengan packages/data/src/khas.ts.
func (t Template) Containers() []string {
	switch t.Key {
	case "depot":
		return []string{"Galon"}
	case "drink":
		return []string{"Krat", "Botol kaca"}
	}
	return nil
}
