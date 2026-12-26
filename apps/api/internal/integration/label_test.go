//go:build integration

package integration

import (
	"regexp"
	"sync"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func TestLabelCodes(t *testing.T) {
	s := newShop(t, "kelontong", 2).open("0")
	rice := s.add("Beras", "kg", "16000", "10", m{"other_units": []m{{"name": "karung", "factor": "25", "price": "390000"}}})
	soap := s.add("Sabun", "pcs", "5000", "3", m{"barcode": "899100210"})
	ids := []uuid.UUID{rice.Units[0].Id, rice.Units[1].Id, soap.Units[0].Id}
	codes := func(r contract.MakeCodesResult) map[uuid.UUID]string {
		out := map[uuid.UUID]string{}
		for _, c := range r.Codes {
			out[c.UnitId] = c.Barcode
		}
		return out
	}
	got := codes(read[contract.MakeCodesResult](t, s.do("POST", "/product-codes", m{"unit_ids": ids})))
	is(t, "kode dari kemasannya nggak diganti", got[ids[2]], "899100210")
	for _, id := range ids[:2] {
		if !regexp.MustCompile(`^2\d{11}$`).MatchString(got[id]) {
			t.Errorf("kode buatan %q", got[id])
		}
	}
	if got[ids[0]] == got[ids[1]] {
		t.Error("eceran dan karung kodenya sama")
	}
	is(t, "diminta lagi kodenya tetap", codes(read[contract.MakeCodesResult](t, s.do("POST", "/product-codes", m{"unit_ids": ids}))), got)
	is(t, "tersimpan di barangnya", *s.products()["Beras"].Units[1].Barcode, got[ids[1]])
	want(t, "layar lama nggak menghapus kodenya", s.edit(rice, m{"name": "Beras pandan"}), 409, "VERSION_CONFLICT")

	// Beberapa orang mencetak barang yang sama bersamaan.
	oil := s.add("Minyak", "liter", "18000", "5", nil)
	var wg sync.WaitGroup
	seen := make([]string, 6)
	for i := range seen {
		wg.Go(func() {
			w := s.do("POST", "/product-codes", m{"unit_ids": []uuid.UUID{oil.Units[0].Id}})
			seen[i] = codes(read[contract.MakeCodesResult](t, w))[oil.Units[0].Id]
		})
	}
	wg.Wait()
	for _, c := range seen {
		is(t, "semua dapat kode yang sama", c, seen[0])
	}

	cashier := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	want(t, "kasir bikin kode", s.as(cashier.client, "POST", "/product-codes", m{"unit_ids": ids}), 403, "FORBIDDEN")
	want(t, "satuan yang nggak ada", s.do("POST", "/product-codes", m{"unit_ids": []uuid.UUID{uuid.New()}}), 400, "INVALID_INPUT")
	want(t, "kosong", s.do("POST", "/product-codes", m{"unit_ids": []uuid.UUID{}}), 400, "INVALID_INPUT")
	other := newShop(t, "kelontong", 1).open("0")
	theirs := other.add("Kopi", "pcs", "2000", "3", nil)
	want(t, "barang usaha lain", s.do("POST", "/product-codes", m{"unit_ids": []uuid.UUID{theirs.Units[0].Id}}), 400, "INVALID_INPUT")
	is(t, "barang usaha lain tetap tanpa kode", other.products()["Kopi"].Units[0].Barcode == nil, true)
	s.do("DELETE", "/products/"+oil.Id.String(), nil)
	want(t, "barang di Sampah", s.do("POST", "/product-codes", m{"unit_ids": []uuid.UUID{oil.Units[0].Id}}), 400, "INVALID_INPUT")
}
