package access

import (
	"slices"
	"testing"

	"github.com/google/uuid"
)

func grant(levels map[string]Level, specials ...string) Grant {
	return Grant{Levels: levels, Specials: specials}
}

func TestAtKeepsOutletsApart(t *testing.T) {
	toko, lain, a1, a2, x1 := uuid.New(), uuid.New(), uuid.New(), uuid.New(), uuid.New()
	actor := Actor{Assignments: []Assignment{
		{BusinessID: &toko, OutletID: &a1, Grant: grant(map[string]Level{"kasir": Own, "kas": Own})},
		{BusinessID: &toko, OutletID: &a2, Grant: grant(map[string]Level{"laporan": View})},
	}}
	if got, ok := actor.At(toko, a1); !ok || !slices.Equal(got.Grant.Permissions(), []string{"carts.read", "cash.operate", "cash.read", "sales.create"}) {
		t.Errorf("A1: %v %v", got.Grant.Permissions(), ok)
	}
	if got, ok := actor.At(toko, a2); !ok || !slices.Equal(got.Grant.Permissions(), []string{"reports.read"}) {
		t.Errorf("izin A1 terbawa ke A2: %v", got.Grant.Permissions())
	}
	for name, at := range map[string][2]uuid.UUID{"bisnis lain": {lain, x1}, "cabang di bisnis yang salah": {lain, a1}, "cabang tak dikenal": {toko, x1}} {
		if got, ok := actor.At(at[0], at[1]); ok || len(got.Grant.Permissions()) != 0 {
			t.Errorf("%s: %v %v", name, got, ok)
		}
	}
	if _, ok := actor.In(toko); ok {
		t.Error("karyawan satu cabang dianggap bertugas di seluruh usaha")
	}
	if !actor.Belongs(toko) || actor.Belongs(lain) {
		t.Error("tempat kerja salah")
	}
	if _, ok := (Actor{}).At(toko, a1); ok {
		t.Error("tanpa penugasan harus ditolak")
	}
	if _, ok := (Actor{Assignments: []Assignment{{BusinessID: &toko}}}).At(lain, x1); ok {
		t.Error("penugasan satu bisnis bocor ke bisnis lain")
	}
	if _, ok := (Actor{Assignments: []Assignment{{}}}).At(lain, x1); !ok {
		t.Error("penugasan seluruh ruang usaha harus berlaku")
	}
	narrow := Actor{Assignments: []Assignment{{BusinessID: &toko, Grant: grant(map[string]Level{"kas": Manage})}, {BusinessID: &toko, OutletID: &a1, Grant: grant(map[string]Level{"kas": View})}}}
	if got, _ := narrow.At(toko, a1); got.Grant.Levels["kas"] != View {
		t.Error("penugasan cabang harus mengalahkan yang umum")
	}
}

func TestCovers(t *testing.T) {
	// Barisnya yang memberi, kolomnya yang diberi: view, own, edit, manage.
	for from, want := range map[Level][4]bool{None: {}, View: {true}, Own: {false, true}, Edit: {true, true, true}, Manage: {true, true, true, true}} {
		for i, w := range want {
			if to := Level(i + 1); from.Covers(to) != w {
				t.Errorf("%q memberi %q: harusnya %v", from, to, w)
			}
		}
	}
	owner := Grant{Owner: true, MaxDiscountPct: 100}
	hr := Grant{Levels: map[string]Level{"karyawan": Manage, "kasir": Edit}, Specials: []string{Revenue}, MaxDiscountPct: 10}
	for name, c := range map[string]struct {
		from, to Grant
		want     bool
	}{
		"pemilik memberi apa saja":      {owner, hr, true},
		"tidak ada yang memberi owner":  {owner, owner, false},
		"hr menunjuk pemilik":           {hr, owner, false},
		"hr memberi yang sama":          {hr, hr, true},
		"hr memberi lebih kecil":        {hr, grant(map[string]Level{"kasir": Own}), true},
		"hr memberi menu lain":          {hr, grant(map[string]Level{"kas": View}), false},
		"hr memberi level lebih tinggi": {hr, grant(map[string]Level{"kasir": Manage}), false},
		"hr memberi izin modal":         {hr, grant(nil, Cost), false},
		"hr memberi izin uang":          {hr, grant(nil, Revenue), true},
		"hr memberi diskon lebih besar": {hr, Grant{MaxDiscountPct: 11}, false},
	} {
		if got := c.from.Covers(c.to); got != c.want {
			t.Errorf("%s: %v", name, got)
		}
	}
}

func TestPermissions(t *testing.T) {
	staff := grant(map[string]Level{"karyawan": Manage, "cabang": Manage, "fitur": Manage, "pengaturan": Manage})
	for _, p := range staff.Permissions() {
		if slices.Contains(ownerOnly, p) {
			t.Error("yang bukan pemilik memegang", p)
		}
	}
	if got := grant(map[string]Level{"servis": Own}).Permissions(); !slices.Equal(got, []string{"orders.process", "orders.read"}) {
		t.Error("pelaksana cuma boleh mengerjakan:", got)
	}
	g := grant(map[string]Level{"kasir": Edit, "absensi": Manage}, Cost).Within([]string{"kasir"})
	if g.Levels["absensi"] != None || g.Levels["kasir"] != Edit || len(g.Specials) != 1 {
		t.Error("fitur yang mati harusnya hilang:", g)
	}
	if ParseLevel("dewa") != None || ParseLevel("") != None || ParseLevel("manage") != Manage {
		t.Error("tulisan akses yang tidak dikenal harus dianggap tidak bisa")
	}
}
