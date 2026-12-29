package backoffice

import (
	"testing"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/settings"
)

// Semua harga bawaan harus di atas batas amannya, jadi tidak ada fitur yang diam-diam dijual rugi.
func TestAddonPricesAreSafe(t *testing.T) {
	own := map[string]Addon{}
	for _, a := range settings.Items[Addon](settings.Now(), "tambahan") {
		own[a.ID] = a
	}
	want := map[string]money.Rupiah{"pay_auto": 15000, "ai_message": 11000, "wa_credits": 47500, "scale_link": 92000, "setup": 119000, "multichannel": 43500}
	for id, f := range floors {
		a, ok := own[id]
		if !ok {
			t.Error("tidak ada di katalog:", id)
			continue
		}
		cost := f.guess(a.Pack)
		if a.Pack != f.Pack {
			t.Errorf("%s: isinya %d, modalnya dihitung buat %d", id, a.Pack, f.Pack)
		}
		least := f.safe(cost)
		if w := want[id]; w != 0 && w != least {
			t.Errorf("%s: batas aman %d, harusnya %d", id, least, w)
		}
		if a.Price < least {
			t.Errorf("%s dijual %d, di bawah batas aman %d", id, a.Price, least)
		}
		if gain := a.Price - cost - f.Reserve - saleCost(a.Price); gain*100 < a.Price*money.Rupiah(f.Least) {
			t.Errorf("%s: untungnya %d, kurang dari %d%%", id, gain, f.Least)
		}
	}
	if got := floors["wa_credits"].guess(200); got != 79176 {
		t.Error("isi dua kali lipat, modalnya", got)
	}
}
