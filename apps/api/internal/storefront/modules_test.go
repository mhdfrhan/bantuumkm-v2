package storefront

import (
	"bytes"
	"os"
	"testing"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/workspace"
)

// Aturan di server dan di layar satu isi, dan semua template bawaan lolos aturannya sendiri.
func TestRulesMatchTheScreen(t *testing.T) {
	raw, err := os.ReadFile("../../../../contracts/toko.json")
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(raw, rawRules) {
		t.Error("toko.json beda dari contracts/toko.json. Salin ulang.")
	}
	for _, s := range rules.Templates {
		c := first("Warung Uji")
		c.Theme, c.Blocks = s.Theme, s.Blocks
		out, err := clean(c, nil)
		if err != nil {
			t.Error(s.Key, err)
		}
		if !same(c, out) {
			t.Error(s.Key, "berubah sesudah diperiksa, jadi layar bakal bilang belum disimpan")
		}
	}
}

func TestBorrowedNames(t *testing.T) {
	for _, s := range []string{"Bank BCA", "bca-resmi", "Sh0pee Murah", "S H O P E E", "Tokopedia Official", "0v0 promo", "BantuUMKM Pusat", "Whats-App CS"} {
		if !borrowed(s) {
			t.Error("lolos:", s)
		}
	}
	for _, s := range []string{"Living Decor", "Toko Farhan", "Jaya Mandiri", "Kopi Briliant", "Dokumen Kilat", "Warung Bu Danarti", "Obral 88", "Bunga Melati"} {
		if borrowed(s) {
			t.Error("ditolak:", s)
		}
	}
}

func TestLinksStayOnTheirSites(t *testing.T) {
	for _, l := range []contract.StoreLink{
		{Kind: "shopee", Value: "http://shopee.co.id/a"}, {Kind: "shopee", Value: "https://shopee.co.id"}, {Kind: "shopee", Value: "https://shopee.co.id:8443/a"}, {Kind: "shopee", Value: "https://tokopedia.com/a"},
		{Kind: "shopee", Value: "https://shopee.co.id@jahat.com/a"}, {Kind: "shopee", Value: "//jahat.com/a"}, {Kind: "instagram", Value: "data:text/html,x"}, {Kind: "whatsapp", Value: "wa.me/1"}, {Kind: "lain", Value: "https://shopee.co.id/a"},
	} {
		if out, m := cleanLink(l); m == "" {
			t.Error("lolos:", l, out)
		}
	}
	f := workspace.Form{}
	if out := cleanLinks(f, "links", []contract.StoreLink{{Kind: "instagram", Value: "INSTAGRAM.com/farhan#x"}, {Kind: "shopee", Value: ""}}); f.Err() != nil || len(out) != 1 || out[0].Value != "https://instagram.com/farhan" {
		t.Error(out, f.Err())
	}
}

// Alamat toko peraga di situs tidak boleh diambil toko sungguhan, karena halamannya akan tertutup contoh.
func TestSampleShopNamesAreReserved(t *testing.T) {
	for _, s := range []string{"contoh", "contoh-berani", "Contoh-Toko"} {
		if _, message := cleanSlug(s); message == "" {
			t.Errorf("%q lolos", s)
		}
	}
	// Alamat toko jadi nama.domain, jadi nama yang dipakai sistem sekarang atau nanti tidak boleh diambil.
	for _, s := range []string{"api-admin", "admin", "app", "kode", "send", "kabar", "percobaan", "API-Admin", " www ", "xn-abc", "a--b"} {
		if _, message := cleanSlug(s); message == "" {
			t.Errorf("%q lolos", s)
		}
	}
	if _, message := cleanSlug("tokocontoh"); message != "" {
		t.Errorf("tokocontoh ikut ditolak: %s", message)
	}
}
