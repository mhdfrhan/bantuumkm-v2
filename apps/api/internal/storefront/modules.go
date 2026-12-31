// Package storefront menjalankan toko online tiap usaha: susunannya, halaman yang dilihat pembeli, pesanan, dan chat.
package storefront

import (
	_ "embed"
	"encoding/json"
	"net/url"
	"regexp"
	"slices"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/workspace"
)

// toko.json adalah salinan contracts/toko.json. Menambah modul cukup satu isi di sana dan satu komponen di layar.
//
//go:embed toko.json
var rawRules []byte

type option struct {
	Key string `json:"kunci"`
}

// module adalah satu jenis bagian di halaman toko, beserta isian yang boleh dipakainya.
type module struct {
	Key      string   `json:"kunci"`
	Styles   []option `json:"gaya"`
	Titled   bool     `json:"judul"`
	Text     int      `json:"teks"`
	Images   int      `json:"foto"`
	Items    int      `json:"isi"`
	Products int      `json:"barang"`
	Button   bool     `json:"tombol"`
	Most     int      `json:"maks"`
}

type linkKind struct {
	Key     string   `json:"kunci"`
	Name    string   `json:"nama"`
	Domains []string `json:"domain"`
}

type starter struct {
	Key    string                `json:"kunci"`
	Theme  contract.StoreTheme   `json:"tema"`
	Blocks []contract.StoreBlock `json:"susunan"`
}

var rules struct {
	Templates []starter           `json:"template"`
	Modules   []module            `json:"modul"`
	Links     []linkKind          `json:"tautan"`
	Theme     map[string][]option `json:"tema"`
	Limits    struct {
		Blocks    int `json:"modul"`
		Images    int `json:"foto"`
		ShownFree int `json:"tampil_gratis"`
		Shown     int `json:"tampil"`
	} `json:"batas"`
	Reserved  []string `json:"terlarang"`
	Lookalike []string `json:"mirip"`
	// Yang pendek cuma ditolak kalau berdiri sendiri, supaya "Living Decor" tidak ikut tertolak.
	LookalikeWords []string `json:"mirip_kata"`
}

func init() {
	if err := json.Unmarshal(rawRules, &rules); err != nil {
		panic("aturan toko rusak: " + err.Error())
	}
}

func has(all []option, key string) bool {
	return slices.ContainsFunc(all, func(o option) bool { return o.Key == key })
}

var (
	color   = regexp.MustCompile(`^#[0-9a-f]{6}$`)
	blockID = regexp.MustCompile(`^[a-z0-9]{1,16}$`)
	slugOK  = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]*[a-z0-9])?$`)
	letters = regexp.MustCompile(`[^a-z0-9]+`)
)

// borrowed menjawab apakah namanya memuat nama layanan orang lain. Angka yang dipakai sebagai huruf ikut dibaca.
func borrowed(s string) bool {
	read := strings.NewReplacer("0", "o", "1", "i", "3", "e", "4", "a", "5", "s", "7", "t").Replace(strings.ToLower(s))
	flat := letters.ReplaceAllString(read, "")
	plain := letters.ReplaceAllString(strings.ToLower(s), "")
	for _, w := range append(letters.Split(strings.ToLower(s), -1), letters.Split(read, -1)...) {
		if slices.Contains(rules.LookalikeWords, w) {
			return true
		}
	}
	return slices.ContainsFunc(rules.Lookalike, func(x string) bool {
		x = letters.ReplaceAllString(x, "")
		return strings.Contains(flat, x) || strings.Contains(plain, x)
	})
}

// cleanSlug menolak alamat yang dipakai sistem atau mirip layanan orang lain.
func cleanSlug(s string) (string, string) {
	s = strings.ToLower(strings.TrimSpace(s))
	switch {
	case len(s) < 3 || len(s) > 30:
		return s, "Alamatnya 3 sampai 30 huruf."
	case !slugOK.MatchString(s) || strings.Contains(s, "--"):
		return s, "Pakai huruf kecil, angka, atau tanda hubung. Contoh: farhanstore."
	case slices.Contains(rules.Reserved, s) || strings.HasPrefix(s, "xn-") || strings.HasPrefix(s, "contoh"): // "contoh" dan "contoh-..." dipakai toko peraga di situs.
		return s, "Alamat ini dipakai sistem. Pilih yang lain, ya."
	case borrowed(s):
		return s, "Alamatnya mirip nama layanan lain. Pilih yang lain, ya."
	}
	return s, ""
}

// cleanLink cuma menerima https ke situs resmi layanan yang dipilih, jadi tombolnya tidak bisa membawa pembeli ke tempat lain.
func cleanLink(l contract.StoreLink) (out contract.StoreLink, message string) {
	i := slices.IndexFunc(rules.Links, func(k linkKind) bool { return k.Key == l.Kind })
	if i < 0 {
		return out, "Pilih tempat jualannya dari daftar."
	}
	k, v := rules.Links[i], strings.TrimSpace(l.Value)
	if k.Key == "whatsapp" {
		phone, err := identity.NormalizePhone(v)
		if err != nil {
			return out, "Nomor WA-nya belum benar."
		}
		return contract.StoreLink{Kind: k.Key, Value: phone}, ""
	}
	if !strings.Contains(v, "://") {
		v = "https://" + v
	}
	u, err := url.Parse(v)
	if err != nil || len(v) > 300 || u.Scheme != "https" || u.User != nil || u.Port() != "" || !slices.Contains(k.Domains, strings.ToLower(u.Host)) || strings.Trim(u.Path, "/") == "" {
		return out, "Tautan " + k.Name + " belum benar. Salin langsung dari aplikasinya, ya."
	}
	u.Host, u.Fragment, u.RawFragment = strings.ToLower(u.Host), "", ""
	return contract.StoreLink{Kind: k.Key, Value: u.String()}, ""
}

func cleanLinks(f workspace.Form, key string, in []contract.StoreLink) []contract.StoreLink {
	out := []contract.StoreLink{}
	if len(in) > len(rules.Links) {
		f.Wrong(key, "Tautannya kebanyakan.")
		return out
	}
	for _, l := range in {
		if strings.TrimSpace(l.Value) == "" {
			continue
		}
		x, m := cleanLink(l)
		if m != "" {
			f.Wrong(key+"."+l.Kind, m)
			continue
		}
		if slices.ContainsFunc(out, func(o contract.StoreLink) bool { return o.Kind == x.Kind }) {
			f.Wrong(key+"."+l.Kind, "Tautan ini udah ada.")
			continue
		}
		out = append(out, x)
	}
	return out
}

func cleanImages(in []uuid.UUID, most int, mine map[uuid.UUID]bool) []uuid.UUID {
	out := []uuid.UUID{}
	for _, id := range in {
		if mine[id] && !slices.Contains(out, id) && len(out) < most {
			out = append(out, id)
		}
	}
	return out
}

func long(f workspace.Form, key, s string, limit int) string {
	return workspace.Str(f.Lines(key, &s, limit))
}

// clean memeriksa seluruh susunan. Foto yang sudah dihapus dibuang diam-diam, yang lain ditolak dengan alasannya.
func clean(in contract.StoreContent, mine map[uuid.UUID]bool) (out contract.StoreContent, err error) {
	f := workspace.Form{}
	out = contract.StoreContent{Record: in.Record, Chat: in.Chat, ReadyHours: in.ReadyHours}
	out.Title = f.Text("title", in.Title, 40, "Isi dulu nama tokonya.")
	if len([]rune(out.Title)) < 3 {
		f.Wrong("title", "Nama tokonya minimal 3 huruf.")
	} else if borrowed(out.Title) {
		f.Wrong("title", "Namanya mirip layanan lain. Pakai nama usahamu sendiri, ya.")
	}
	out.Tagline = f.Text("tagline", in.Tagline, 100, "")
	out.Hours, out.Address = long(f, "hours", in.Hours, 200), long(f, "address", in.Address, 200)
	if in.ReadyHours < 1 || in.ReadyHours > 24*30 {
		f.Wrong("ready_hours", "Isi 1 jam sampai 30 hari.")
	}
	if in.Logo != nil && mine[*in.Logo] {
		out.Logo = in.Logo
	}

	t := in.Theme
	t.Primary, t.Accent, t.Background, t.Card = strings.ToLower(t.Primary), strings.ToLower(t.Accent), strings.ToLower(t.Background), strings.ToLower(t.Card)
	for _, c := range []string{t.Primary, t.Accent, t.Background, t.Card} {
		if !color.MatchString(c) {
			f.Wrong("theme", "Warnanya belum benar.")
		}
	}
	if !slices.ContainsFunc(rules.Templates, func(s starter) bool { return s.Key == t.Template }) {
		f.Wrong("theme", "Template ini nggak ada.")
	}
	for k, v := range map[string]string{"shape": t.Shape, "font": t.Font, "density": t.Density, "header": t.Header, "product_card": t.ProductCard} {
		if !has(rules.Theme[k], v) {
			f.Wrong("theme", "Pilihan tampilannya nggak ada.")
		}
	}
	out.Theme = t

	out.Links = cleanLinks(f, "links", in.Links)
	out.Blocks = cleanBlocks(f, in.Blocks, mine)

	r := in.Receive
	out.Receive = contract.StoreReceive{Pickup: r.Pickup, Courier: r.Courier, Parcel: r.Parcel, Areas: []contract.StoreArea{}}
	if len(r.Areas) > 60 {
		f.Wrong("areas", "Wilayahnya paling banyak 60.")
		r.Areas = nil
	}
	for _, a := range r.Areas {
		name := f.Text("areas", a.Name, 60, "Isi nama wilayahnya.")
		fee := f.Money("areas", a.Fee, "Isi ongkirnya pakai angka. Kalau gratis, isi 0.")
		if fee < 0 || fee > 10_000_000 {
			f.Wrong("areas", "Ongkirnya 0 sampai 10 juta.")
		}
		if slices.ContainsFunc(out.Receive.Areas, func(o contract.StoreArea) bool { return strings.EqualFold(o.Name, name) }) {
			f.Wrong("areas", "Ada wilayah yang namanya sama.")
		}
		out.Receive.Areas = append(out.Receive.Areas, contract.StoreArea{Name: name, Fee: fee.String()})
	}
	if out.Receive.Courier && len(out.Receive.Areas) == 0 {
		f.Wrong("areas", "Tambah minimal satu wilayah antar.")
	}
	if out.Record && !out.Receive.Pickup && !out.Receive.Courier && !out.Receive.Parcel {
		f.Wrong("receive", "Pilih minimal satu cara barangnya sampai ke pembeli.")
	}
	if d := in.Deposit; d != nil {
		from := f.Money("deposit", d.From, "Isi mulai dari harga berapa.")
		if from < 0 || from > money.Max {
			f.Wrong("deposit", "Isi mulai dari harga berapa.")
		}
		if d.Percent < 10 || d.Percent > 100 {
			f.Wrong("deposit", "Uang mukanya 10 sampai 100 persen.")
		}
		out.Deposit = &contract.StoreDeposit{From: from.String(), Percent: d.Percent}
	}
	return out, f.Err()
}

// depositOf menghitung uang muka dari harga barangnya, dibulatkan naik ke ribuan supaya gampang ditransfer.
func depositOf(c contract.StoreContent, goods money.Rupiah) money.Rupiah {
	if c.Deposit == nil || goods <= 0 {
		return 0
	}
	from, err := money.ParseRupiah(c.Deposit.From)
	if err != nil || goods < from {
		return 0
	}
	n := (goods*money.Rupiah(c.Deposit.Percent) + 99) / 100
	return min((n+999)/1000*1000, goods)
}

func cleanBlocks(f workspace.Form, in []contract.StoreBlock, mine map[uuid.UUID]bool) []contract.StoreBlock {
	out, seen, count := []contract.StoreBlock{}, map[string]bool{}, map[string]int{}
	if len(in) > rules.Limits.Blocks {
		f.Wrong("blocks", "Modulnya paling banyak 20.")
		return out
	}
	for _, b := range in {
		i := slices.IndexFunc(rules.Modules, func(m module) bool { return m.Key == b.Kind })
		if i < 0 || !has(rules.Modules[i].Styles, b.Style) || !has(rules.Theme["tone"], b.Tone) || !blockID.MatchString(b.Id) || seen[b.Id] {
			f.Wrong("blocks", "Ada modul yang nggak dikenal. Muat ulang dulu, ya.")
			return out
		}
		m, key := rules.Modules[i], "blocks."+b.Id
		seen[b.Id] = true
		if count[m.Key]++; count[m.Key] > m.Most {
			f.Wrong(key, "Modul ini udah dipakai sebanyak batasnya.")
		}
		x := contract.StoreBlock{Id: b.Id, Kind: b.Kind, Style: b.Style, Tone: b.Tone, Images: cleanImages(b.Images, m.Images, mine), Items: []contract.StoreBlockItem{}, Products: []uuid.UUID{}}
		if m.Titled {
			x.Title = f.Text(key, b.Title, 80, "")
		}
		if m.Text > 0 {
			x.Text = long(f, key, b.Text, m.Text)
		}
		if len(b.Items) > m.Items {
			f.Wrong(key, "Isinya kebanyakan.")
			b.Items = nil
		}
		for _, y := range b.Items {
			y.Title, y.Text = f.Text(key, y.Title, 100, ""), long(f, key, y.Text, 600)
			if y.Title != "" || y.Text != "" {
				x.Items = append(x.Items, y)
			}
		}
		for _, id := range b.Products {
			if len(x.Products) < m.Products && !slices.Contains(x.Products, id) {
				x.Products = append(x.Products, id)
			}
		}
		if m.Button {
			if x.Button = f.Text(key, b.Button, 30, ""); x.Button != "" {
				if x.ButtonTo = b.ButtonTo; x.ButtonTo != "products" && x.ButtonTo != "chat" && !slices.ContainsFunc(rules.Links, func(l linkKind) bool { return l.Key == b.ButtonTo }) {
					f.Wrong(key, "Pilih tujuan tombolnya.")
				}
			}
		}
		out = append(out, x)
	}
	return out
}

// imagesIn adalah semua foto yang dipakai satu susunan.
func imagesIn(c contract.StoreContent) (out []uuid.UUID) {
	if c.Logo != nil {
		out = append(out, *c.Logo)
	}
	for _, b := range c.Blocks {
		out = append(out, b.Images...)
	}
	return out
}

// first adalah susunan awal toko baru, sudah bisa langsung diterbitkan sesudah barangnya dipilih.
func first(business string) contract.StoreContent {
	t := rules.Templates[0]
	return contract.StoreContent{Title: workspace.Cut(business, 40), Theme: t.Theme, Blocks: t.Blocks, Links: []contract.StoreLink{}, Record: true, Chat: true, ReadyHours: 24,
		Receive: contract.StoreReceive{Pickup: true, Areas: []contract.StoreArea{}}}
}

func areaFee(r contract.StoreReceive, name string) (money.Rupiah, bool) {
	for _, a := range r.Areas {
		if a.Name == name {
			n, err := money.ParseRupiah(a.Fee)
			return n, err == nil
		}
	}
	return 0, false
}
