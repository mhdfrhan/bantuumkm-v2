//go:build integration

package integration

import (
	"testing"

	"bantuumkm/api/internal/contract"
)

// Area meja diatur per cabang, dan server yang mencatat areanya di pesanan.
func TestTableAreas(t *testing.T) {
	s := newShop(t, "restoran", 2).open("0").turnOn("meja")
	p := s.add("Nasi", "porsi", "20000", "", nil)
	set := func(areas ...m) m { return m{"areas": areas} }
	area := func(name string, tables ...int) m { return m{"name": name, "tables": tables} }
	board := func(s shop) contract.Board { return read[contract.Board](t, s.do("GET", "/board", nil)) }
	is(t, "bawaan", len(board(s).Areas[0].Tables), 8)
	b := read[contract.Board](t, s.do("PUT", "/board/tables", set(area("Lantai 1", 2, 1, 3), area("Teras", 9, 10))))
	is(t, "nama area", b.Areas[1].Name, "Teras")
	is(t, "nomornya urut", b.Areas[0].Tables[0], 1)
	is(t, "cabang lain tidak ikut berubah", len(board(s.branch(1)).Areas), 1)
	for name, body := range map[string]m{
		"nomor kembar":    set(area("A", 1, 2), area("B", 2)),
		"nama kembar":     set(area("Teras", 1), area("teras", 2)),
		"tanpa nama":      set(area("A", 1), area("", 2)),
		"tanpa meja":      set(area("A")),
		"nomor nol":       set(area("A", 0)),
		"nomor kebesaran": set(area("A", 1000)),
		"kosong":          set(),
	} {
		if w := s.do("PUT", "/board/tables", body); w.Code != 400 {
			t.Error(name, w.Code, w.Body)
		}
	}
	order := func(details m) contract.Order {
		return read[contract.Order](t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil)), "details": details}))
	}
	// Area kiriman layar diabaikan, yang dipakai pengaturan server.
	o := order(m{"meja": "9", "area_meja": "Ruang bohong"})
	is(t, "area pesanan", o.Details["area_meja"], "Teras")
	s.next(&o, "notes", detail("meja", "2"))
	is(t, "pindah meja ikut ganti area", o.Details["area_meja"], "Lantai 1")
	want(t, "buang meja yang masih dipakai", s.do("PUT", "/board/tables", set(area("Lantai 1", 1, 3))), 422, "STILL_USED")
	s.next(&o, "notes", detail("meja", "77"))
	if a, ok := o.Details["area_meja"]; ok {
		t.Error("meja di luar denah punya area:", a)
	}
	if w := s.do("PUT", "/board/tables", set(area("", 1, 2, 3))); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	paid := sell(cart(line(p, 0, "1", nil)), "cash", "20000", nil)
	paid["details"] = m{"meja": "1"}
	s.sold(paid)
	s.settled()
}
