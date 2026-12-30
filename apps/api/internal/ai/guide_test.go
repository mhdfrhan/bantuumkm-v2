package ai

import (
	"regexp"
	"slices"
	"strings"
	"testing"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

func exampleKnown() Known {
	price := func(a, b, c money.Rupiah) map[int]money.Rupiah { return map[int]money.Rupiah{1: a, 6: b, 12: c} }
	return Known{Set: settings.Of([]settings.Edit{{Collection: "sistem", ID: "daftar_buka", Body: []byte(`{"nilai":"ya"}`)}}), Plans: []plan.Plan{
		{Key: "mulai", Name: "Mulai", Rank: 1, OnSale: true, OutletLimit: 1, StaffLimit: 3, Prices: price(69000, 369000, 649000)},
		{Key: "tumbuh", Name: "Tumbuh", Rank: 2, OnSale: true, OutletLimit: 3, StaffLimit: 15, Prices: price(159000, 859000, 1499000)},
		{Key: "maju", Name: "Maju", Rank: 3, OnSale: true, OutletLimit: 8, StaffLimit: 40, Prices: price(299000, 1599000, 2799000)},
	}}
}

func exampleFacts() []Fact { return exampleKnown().Facts() }

func TestFactsAreCleanAndPublic(t *testing.T) {
	k := exampleKnown()
	k.Plans = append(k.Plans, plan.Plan{Key: "rahasia", Name: "Rahasia", Prices: map[int]money.Rupiah{1: 1000}})
	k.Addons = []dbgen.AddonVersion{{Sku: "toko_kelola", Name: "Toko", Price: 99000, Status: "draft", OnSale: true}, {Sku: "toko_kelola", Name: "Toko", Price: 99000, Status: "public"}}
	seen := map[string]bool{}
	for _, f := range k.Facts() {
		if seen[f.ID] || f.Title == "" || f.Text == "" || f.Place == "" {
			t.Error("bahan kosong atau dobel:", f.ID)
		}
		seen[f.ID] = true
		if strings.ContainsAny(f.Text, "{}|") || strings.Contains(f.Text, "Rahasia") || strings.HasPrefix(f.ID, "tambahan.") {
			t.Errorf("bahan %s tidak layak dibaca orang: %s", f.ID, f.Text)
		}
	}
	for _, id := range []string{"paket.semua", "sistem.daftar", "bahan.apa_itu", "bahan.daftar", "bahan.hubungi", "bahan.data_akun", "bahan.belum_bisa", "jenis.semua"} {
		if !seen[id] {
			t.Error("bahan inti hilang:", id)
		}
	}
	if len(seen) < 150 {
		t.Error("bahannya kurang:", len(seen))
	}
}

func TestFindSurvivesTyposAndSlang(t *testing.T) {
	s := shelve(exampleFacts())
	for ask, want := range map[string]string{
		"hrga pket brp ka": "paket.semua", "regane pira mas?": "paket.semua", "Aku punya laundry kiloan, cocok nggak?": "jenis.laundry", "lpa pasword nih": "bahan.lupa_sandi",
		"Bisa cetak struk?": "bahan.nota", "Kalau internet mati bisa tetap jualan?": "bahan.tanpa_internet", "Bisa hapus akun?": "bahan.tutup_akun", "Ada poin member nggak?": "bahan.poin",
		"Slip gaji ada di paket apa?": "fitur.gaji", "ada yg minta kode otp ngaku tim": "bahan.kode_rahasia", "mau refund": "bahan.uang_balik", "bisa sambung shopee?": "bahan.belum_bisa",
	} {
		found := s.find(ask, 5)
		if !slices.ContainsFunc(found, func(f Fact) bool { return f.ID == want }) {
			ids := []string{}
			for _, f := range found {
				ids = append(ids, f.ID)
			}
			t.Errorf("%q tidak ketemu %s, dapatnya %v", ask, want, ids)
		}
	}
	if n := len(s.find("zzzz qqqq", 5)); n != 0 {
		t.Error("yang tidak ada malah ketemu", n)
	}
}

func TestClosingIsNotAQuestion(t *testing.T) {
	for ask, want := range map[string]string{
		"oke terimakasih ya": textThanks, "Makasih banyak kak 🙏": textThanks, "terima kasih atas infonya": textThanks, "sip": textOkay, "Oke kak, paham": textOkay,
		"makasih, kalau harganya?": "", "oke terus caranya gimana": "", "terima kasih, mau daftar": "", "terima transfer": "", "kak": "", "halo": "", "???": "", "iya bisa bayar qris": "",
	} {
		if got, ok := closing(ask); ok != (want != "") || (ok && (got.Text != want || !got.Thanks)) {
			t.Errorf("%q: %v %q", ask, ok, got.Text)
		}
	}
}

// Pembuka tidak boleh menjawab ya atau tidak, menyebut angka, atau berjanji.
func TestOpenersPromiseNothing(t *testing.T) {
	for k, s := range openers {
		if promise.MatchString(s) || digits.MatchString(s) || regexp.MustCompile(`(?i)\b(bisa|boleh|ada|gratis|murah|belum|nggak)\b`).MatchString(s) {
			t.Error(k, s)
		}
	}
	found := []Fact{{ID: "a", Title: "Nota", Text: "Nota bisa dicetak."}}
	for open, want := range map[string]string{"tenang": openers["tenang"] + " Nota bisa dicetak.", "Semua gratis!": "Nota bisa dicetak.", "": "Nota bisa dicetak."} {
		out, err := readGuide([]byte(`{"jenis":"jawab","bahan":["a"],"pembuka":"`+open+`","jawaban":"Nota bisa dicetak."}`), found)
		if err != nil || out.warm().Text != want {
			t.Errorf("%q: %q %v", open, out.warm().Text, err)
		}
	}
}

// Modelnya dianggap bisa bohong. Yang keluar harus tetap dari bahan.
func TestReadGuideNeverTrustsTheModel(t *testing.T) {
	found := []Fact{{ID: "a", Title: "Jumlah cabang", Text: "Bisa sampai 3 cabang di paket Tumbuh."}, {ID: "b", Title: "Harga", Text: "Rp69.000 sebulan.", Exact: true}, {ID: "c", Title: "Nota", Text: "Nota bisa dicetak."}}
	for name, x := range map[string]struct {
		raw     string
		outcome Outcome
		text    string
	}{
		"benar":               {`{"jenis":"jawab","bahan":["a"],"jawaban":"Bisa, sampai 3 cabang."}`, Answered, "Bisa, sampai 3 cabang."},
		"angka ngarang":       {`{"jenis":"jawab","bahan":["a"],"jawaban":"Bisa sampai 30 cabang."}`, Answered, found[0].Text},
		"angka pakai huruf":   {`{"jenis":"jawab","bahan":["a"],"jawaban":"Bisa sampai sepuluh cabang."}`, Answered, found[0].Text},
		"merek ngarang":       {`{"jenis":"jawab","bahan":["c"],"jawaban":"Nota bisa dicetak lewat Shopee."}`, Answered, found[2].Text},
		"janji":               {`{"jenis":"jawab","bahan":["c"],"jawaban":"Nota pasti bisa dicetak selamanya."}`, Answered, found[2].Text},
		"tautan":              {`{"jenis":"jawab","bahan":["c"],"jawaban":"Nota bisa dicetak, buka http://jahat.test ya."}`, Answered, found[2].Text},
		"nomor":               {`{"jenis":"jawab","bahan":["c"],"jawaban":"Nota bisa dicetak, WA 081234567890."}`, Answered, found[2].Text},
		"harga ditulis ulang": {`{"jenis":"jawab","bahan":["b"],"jawaban":"Gratis."}`, Answered, found[1].Text},
		"campur yang persis":  {`{"jenis":"jawab","bahan":["a","b"],"jawaban":"Gratis."}`, Answered, found[1].Text},
		"luar topik":          {`{"jenis":"luar","bahan":["a"],"jawaban":"Ini puisinya"}`, Outside, textOutside},
		"nggak tahu":          {`{"jenis":"tim","bahan":[],"jawaban":"Mungkin bisa"}`, ToTeam, textToTeam},
	} {
		out, err := readGuide([]byte(x.raw), found)
		if err != nil || out.Outcome != x.outcome || out.Text != x.text {
			t.Errorf("%s: %v %q %v", name, out.Outcome, out.Text, err)
		}
	}
	for _, raw := range []string{`{"jenis":"jawab","bahan":[],"jawaban":"Bisa."}`, `{"jenis":"jawab","bahan":["x","y"],"jawaban":"Bisa."}`, `{"jenis":"admin","bahan":["a"],"jawaban":"x"}`, `bebas`} {
		if out, err := readGuide([]byte(raw), found); err == nil {
			t.Error("tetap diterima:", raw, out.Text)
		}
	}
}
