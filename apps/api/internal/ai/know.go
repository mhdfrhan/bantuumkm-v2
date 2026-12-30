package ai

import (
	"cmp"
	"context"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

// Fact adalah satu bahan jawaban soal BantuUMKM. Isinya memang boleh dibaca siapa saja, jadi data pelanggan tidak pernah masuk sini.
type Fact struct {
	ID    string
	Group string
	Title string
	Text  string
	// Ask adalah cara lain orang menanyakannya. Cuma buat mencari, tidak pernah ikut dikirim.
	Ask string
	// Exact berarti dikirim apa adanya, tidak ditulis ulang AI. Dipakai buat uang, akun, dan yang tidak boleh meleset.
	Exact bool
	// Place adalah menu admin tempat isinya diubah.
	Place string
}

// Known adalah asal bahannya. Semuanya dibaca lagi tiap ada pertanyaan, jadi harga yang baru diubah langsung dipakai.
type Known struct {
	Set      *settings.Snapshot
	Plans    []plan.Plan
	Addons   []dbgen.AddonVersion
	Articles []dbgen.PublicArticlesRow
}

// Gather membaca bahannya dari database. Semuanya memang terbuka buat umum: harga yang dijual, artikel yang terbit, dan bahan dari tim.
func Gather(ctx context.Context, q *dbgen.Queries, set *settings.Snapshot) ([]Fact, error) {
	k := Known{Set: set}
	var err error
	if k.Plans, err = plan.Plans(ctx, q); err != nil {
		return nil, err
	}
	if k.Addons, err = q.ListAddonRows(ctx); err != nil {
		return nil, err
	}
	if k.Articles, err = q.PublicArticles(ctx, dbgen.PublicArticlesParams{Size: 200}); err != nil {
		return nil, err
	}
	return k.Facts(), nil
}

const (
	placePlans    = "Fitur dan paket"
	placeKinds    = "Jenis usaha"
	placeSettings = "Pengaturan sistem"
	placeFaq      = "Tulisan, Tanya jawab"
	placeOwn      = "Tulisan, Jawaban AI"
	placeArticles = "Artikel"
)

// mentioned adalah pengaturan yang boleh disebut di bahan. Yang lain dianggap salah tulis dan bahannya tidak dipakai.
var (
	mentioned = []string{"trial_hari", "tenggang_hari", "balik_hari", "balik_cek_hari", "khusus_dari", "khusus_tawar_hari", "khusus_coba_hari", "khusus_min_bulan", "alat_lapor_hari", "kode_menit"}
	slot      = regexp.MustCompile(`\{([a-z_]+)\}`)
)

func fill(s string, set *settings.Snapshot) (string, bool) {
	fine := true
	s = strings.ReplaceAll(s, "{hari}", "{trial_hari}")
	s = slot.ReplaceAllStringFunc(s, func(m string) string {
		id := m[1 : len(m)-1]
		if !slices.Contains(mentioned, id) {
			fine = false
			return m
		}
		return strings.TrimPrefix(money.Rupiah(set.Int(id)).Text(), "Rp")
	})
	return s, fine
}

// UnknownSlot menyebut tanda kurung kurawal yang tidak dikenal, supaya ketahuan waktu disimpan.
func UnknownSlot(s string) string {
	for _, m := range slot.FindAllStringSubmatch(s, -1) {
		if m[1] != "hari" && !slices.Contains(mentioned, m[1]) {
			return m[1]
		}
	}
	return ""
}

// Facts menyusun semua bahan. Yang belum dijual, dimatikan, atau masih disembunyikan tidak pernah ikut.
func (k Known) Facts() []Fact {
	out := []Fact{}
	add := func(f Fact) {
		if text, ok := fill(f.Text, k.Set); ok && strings.TrimSpace(text) != "" {
			f.Text = text
			out = append(out, f)
		}
	}
	type own struct {
		ID    string `json:"id"`
		Group string `json:"kelompok"`
		Title string `json:"judul"`
		Ask   string `json:"kata"`
		Text  string `json:"isi"`
		Exact bool   `json:"apa_adanya"`
	}
	for _, x := range settings.Items[own](k.Set, "bahan") {
		add(Fact{"bahan." + x.ID, x.Group, x.Title, x.Text, x.Ask, x.Exact, placeOwn})
	}
	k.prices(add)
	k.kinds(add)
	type faq struct {
		ID       string `json:"id"`
		Question string `json:"tanya"`
		Answer   string `json:"jawab"`
	}
	for _, x := range settings.Items[faq](k.Set, "tanya") {
		add(Fact{"tanya." + x.ID, "Tanya jawab", x.Question, x.Answer, "", false, placeFaq})
	}
	for _, a := range k.Articles {
		add(Fact{"artikel." + a.Slug, "Artikel", a.Title, fmt.Sprintf("Ada artikel \"%s\". %s Bacanya di bantuumkm.id/artikel/%s", plain(a.Title), plain(a.Summary), a.Slug), a.Topic, true, placeArticles})
	}
	return out
}

// spoken membuat nama usaha enak dibaca di tengah kalimat. Singkatan dibiarkan.
func spoken(name string) string {
	if r := []rune(name); len(r) > 1 && unicode.IsLower(r[1]) {
		name = strings.ToLower(name[:1]) + name[1:]
	}
	return strings.ReplaceAll(name, " & ", " dan ")
}

// either menyambung pilihan terakhir pakai "atau".
func either(s string) string {
	if i := strings.LastIndex(s, ", "); i >= 0 {
		return s[:i] + " atau " + s[i+2:]
	}
	return s
}

func (k Known) prices(add func(Fact)) {
	type feature struct {
		ID   string `json:"id"`
		Name string `json:"nama"`
		Use  string `json:"guna"`
		Plan string `json:"paket"`
	}
	features := settings.Items[feature](k.Set, "fitur_paket")
	sold := slices.DeleteFunc(slices.Clone(k.Plans), func(p plan.Plan) bool { return p.Key == plan.Custom || !p.OnSale || p.Prices[1] <= 0 })
	slices.SortStableFunc(sold, func(a, b plan.Plan) int { return cmp.Compare(a.Rank, b.Rank) })
	brief := make([]string, 0, len(sold))
	for _, p := range sold {
		brief = append(brief, fmt.Sprintf("- %s, %s sebulan", p.Name, p.Prices[1].Text()))
		text := fmt.Sprintf("Paket %s %s sebulan", p.Name, p.Prices[1].Text())
		for _, m := range []int{6, 12} {
			if p.Prices[m] > 0 {
				text += fmt.Sprintf(", %s buat %d bulan", p.Prices[m].Text(), m)
			}
		}
		text += fmt.Sprintf(".\nBisa dipakai sampai %d cabang dan %d karyawan.", p.OutletLimit, p.StaffLimit)
		extra := []string{}
		for _, f := range features {
			if f.Plan == p.Key {
				extra = append(extra, strings.ToLower(f.Name[:1])+f.Name[1:])
			}
		}
		if len(extra) > 0 {
			text += "\nMulai paket ini kamu juga dapat: " + strings.Join(extra, ", ") + "."
		}
		add(Fact{"paket." + p.Key, "Harga paket", "Harga dan isi paket " + p.Name, text, "harga biaya tarif langganan per bulan setahun fitur isi batas cabang karyawan " + p.Name, true, placePlans})
	}
	if len(brief) > 1 {
		add(Fact{"paket.semua", "Harga paket", "Semua harga paket", "Paketnya ada " + strconv.Itoa(len(brief)) + ":\n" + strings.Join(brief, "\n") + "\nKasir, stok, uang, pelanggan, dan laporan udah ada di semua paket. Kalau bayar 6 atau 12 bulan sekaligus, jadi lebih hemat.",
			"berapa harganya, biayanya berapa, bayar berapa, tarif langganan, murah, mahal, pricelist, daftar harga, paket apa aja, bedanya paket", true, placePlans})
	}
	for _, f := range features {
		at := slices.IndexFunc(sold, func(p plan.Plan) bool { return p.Key == f.Plan })
		if at < 0 {
			continue
		}
		names := []string{}
		for _, p := range sold[at:] {
			names = append(names, p.Name)
		}
		add(Fact{"fitur." + f.ID, "Isi paket", f.Name, fmt.Sprintf("%s: %s Ada di paket %s.", f.Name, f.Use, strings.Join(names, " dan ")), "", false, placePlans})
	}
	for _, a := range k.Addons {
		if !a.OnSale || a.Status != "public" || a.Price <= 0 {
			continue
		}
		type extra struct {
			ID  string `json:"id"`
			Use string `json:"guna"`
			Per string `json:"per"`
			How string `json:"tagihan"`
		}
		rows := settings.Items[extra](k.Set, "tambahan")
		i := slices.IndexFunc(rows, func(x extra) bool { return x.ID == a.Sku })
		if i < 0 {
			continue
		}
		price := a.Price.Text() + " per " + rows[i].Per
		if rows[i].How == "bulan" {
			price += " tiap bulan"
		} else if rows[i].How == "sekali" {
			price += ", bayar sekali"
		}
		add(Fact{"tambahan." + a.Sku, "Fitur tambahan", a.Name, fmt.Sprintf("Fitur tambahan %s: %s Harganya %s.", a.Name, rows[i].Use, price), "harga fitur tambahan", true, placePlans})
	}
	open := "Pendaftaran lagi dibuka. Masa coba gratisnya {trial_hari} hari sejak daftar, dan paket yang dicoba bisa diganti."
	if !k.Set.On("daftar_buka") {
		open = "Pendaftaran baru lagi ditutup dulu. Kalau mau dikabari, tulis lewat bantuumkm.id/kontak."
	}
	add(Fact{"sistem.daftar", "Harga paket", "Pendaftaran dan masa coba gratis", open, "gratis, trial, coba dulu, free, berapa hari, bisa daftar sekarang", true, placeSettings})
}

func (k Known) kinds(add func(Fact)) {
	type group struct {
		ID   string `json:"id"`
		Name string `json:"nama"`
		Show bool   `json:"tampil"`
	}
	type kind struct {
		ID    string   `json:"id"`
		Name  string   `json:"nama"`
		Group string   `json:"kategori"`
		Way   string   `json:"pola"`
		Words []string `json:"kata_kunci"`
		Per   string   `json:"harga_per"`
	}
	type way struct {
		ID    string   `json:"id"`
		Steps []string `json:"alur"`
	}
	kinds, ways, groups := settings.Items[kind](k.Set, "jenis"), settings.Items[way](k.Set, "pola"), []string{}
	shown := 0
	for _, g := range settings.Items[group](k.Set, "kategori") {
		if !g.Show {
			continue
		}
		groups = append(groups, g.Name)
		for _, x := range kinds {
			if x.Group != g.ID || k.Set.Hidden(x.ID) {
				continue
			}
			shown++
			text := fmt.Sprintf("BantuUMKM bisa dipakai buat usaha %s.", spoken(x.Name))
			if i := slices.IndexFunc(ways, func(w way) bool { return w.ID == x.Way }); i >= 0 && len(ways[i].Steps) > 0 {
				text += " Menunya ngikutin cara kerja usahamu: " + strings.ToLower(strings.Join(ways[i].Steps, ", ")) + "."
			}
			if x.Per != "" {
				text += " Harganya bisa kamu atur per " + either(x.Per) + "."
			}
			add(Fact{"jenis." + x.ID, "Jenis usaha", "Usaha " + x.Name, text, "usaha " + g.Name + ", " + strings.Join(x.Words, ", "), false, placeKinds})
		}
	}
	if shown > 0 {
		add(Fact{"jenis.semua", "Jenis usaha", "Usaha apa saja yang bisa", fmt.Sprintf("Ada %d jenis usaha dalam %d kelompok: %s. Kalau jenis usahamu belum ada, bisa diajukan waktu daftar.", shown, len(groups), strings.Join(groups, ", ")),
			"usaha apa aja, cocok buat usahaku, jenis usaha, bisa buat, jualan apa", false, placeKinds})
	}
}
