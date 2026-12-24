package money

import (
	"encoding/json"
	"errors"
	"os"
	"testing"
)

type potongan struct{ Jenis, Nilai string }

func (p *potongan) discount() *Discount {
	if p == nil {
		return nil
	}
	return &Discount{Percent: p.Jenis == "persen", Value: p.Nilai}
}

// Angkanya dibuat oleh mesin hitung tampilan, lihat packages/data/src/uji-hitungan-server.mjs.
func TestSameAsScreens(t *testing.T) {
	raw, err := os.ReadFile("../../../../contracts/hitungan.json")
	if err != nil {
		t.Fatal(err)
	}
	var v struct {
		Kali []struct{ Harga, Jumlah, Hasil string }
		Nota []struct {
			Baris []struct {
				Harga, Jumlah string
				Senilai       *string
				Diskon        *potongan
			}
			Diskon *potongan
			Hasil  *struct {
				Total, PotongNota string
				Baris             [][2]string
			}
		}
		Retur []struct {
			Total, Jumlah  string
			Langkah, Hasil []string
		}
	}
	if err := json.Unmarshal(raw, &v); err != nil {
		t.Fatal(err)
	}
	if len(v.Kali) < 200 || len(v.Nota) < 200 || len(v.Retur) < 100 {
		t.Fatal("contoh hitungannya kurang:", len(v.Kali), len(v.Nota), len(v.Retur))
	}
	rp := func(s string) Rupiah {
		n, err := ParseRupiah(s)
		if err != nil {
			t.Fatal(s, err)
		}
		return n
	}
	qty := func(s string) Qty {
		n, err := ParseQty(s)
		if err != nil {
			t.Fatal(s, err)
		}
		return n
	}
	for _, c := range v.Kali {
		if got, err := rp(c.Harga).Times(qty(c.Jumlah)); err != nil || got.String() != c.Hasil {
			t.Errorf("%s x %s = %v, tampilan %s (%v)", c.Harga, c.Jumlah, got, c.Hasil, err)
		}
	}
	for i, c := range v.Nota {
		var lines []Line
		for _, b := range c.Baris {
			l := Line{Price: rp(b.Harga), Qty: qty(b.Jumlah), Discount: b.Diskon.discount()}
			if b.Senilai != nil {
				a := rp(*b.Senilai)
				l.Amount = &a
			}
			lines = append(lines, l)
		}
		n, err := NewNote(lines, c.Diskon.discount())
		if c.Hasil == nil {
			if !errors.Is(err, ErrDiscount) {
				t.Errorf("nota %d harusnya ditolak: %v %v", i, n, err)
			}
			continue
		}
		if err != nil || n.Total.String() != c.Hasil.Total || n.Discount.String() != c.Hasil.PotongNota {
			t.Errorf("nota %d: %v %v, tampilan %v", i, n, err, *c.Hasil)
			continue
		}
		var sum Rupiah
		for j, l := range n.Lines {
			sum += l.Total
			if got := [2]string{l.Total.String(), l.NoteDiscount.String()}; got != c.Hasil.Baris[j] {
				t.Errorf("nota %d baris %d: %v, tampilan %v", i, j, got, c.Hasil.Baris[j])
			}
		}
		if sum != n.Total {
			t.Errorf("nota %d: jumlah baris %v bukan total %v", i, sum, n.Total)
		}
	}
	for i, c := range v.Retur {
		var back, returned = Rupiah(0), Qty(0)
		for j, s := range c.Langkah {
			got, err := Refund(rp(c.Total), qty(c.Jumlah), returned, qty(s))
			if err != nil || got.String() != c.Hasil[j] {
				t.Errorf("retur %d.%d: %v %v, tampilan %s", i, j, got, err, c.Hasil[j])
			}
			back, returned = back+got, returned+qty(s)
		}
		if returned == qty(c.Jumlah) && back != rp(c.Total) {
			t.Errorf("retur %d: kembali %v dari %s", i, back, c.Total)
		}
	}
}

func TestRejectsBadNumbers(t *testing.T) {
	for _, s := range []string{"", " 1", "-1", "+1", "1.5", "1e3", "1_000", "1234567890123", "٣"} {
		if n, err := ParseRupiah(s); err == nil {
			t.Errorf("rupiah %q diterima jadi %v", s, n)
		}
	}
	for _, s := range []string{"", ".5", "1.", "-1", "1,5", "0.0001", "1234567890", "1e3", "NaN"} {
		if n, err := ParseQty(s); err == nil {
			t.Errorf("jumlah %q diterima jadi %v", s, n)
		}
	}
	for in, want := range map[string]string{"0.250": "0.25", "007": "7", "1.000": "1", "0": "0", "0.001": "0.001"} {
		if n, err := ParseQty(in); err != nil || n.String() != want {
			t.Errorf("%s jadi %v %v", in, n, err)
		}
	}
}

func TestLimits(t *testing.T) {
	if _, err := Rupiah(999_999_999_999).Times(999_999_999_999); !errors.Is(err, ErrTooLarge) {
		t.Error("hasil kali raksasa tidak ditolak:", err)
	}
	huge := Line{Price: 999_999_999_999, Qty: 900_000}
	if _, err := NewNote([]Line{huge, huge}, nil); !errors.Is(err, ErrTooLarge) {
		t.Error("total raksasa tidak ditolak:", err)
	}
	if _, err := MulDiv(1, 1, 0); err == nil {
		t.Error("bagi nol diterima")
	}
	for _, c := range [][3]Qty{{3000, 0, 3001}, {3000, 2000, 1001}, {3000, 3000, 1}, {3000, 0, 0}, {3000, 0, -1}, {0, 0, 1}, {3000, -1, 1}} {
		if n, err := Refund(10_000, c[0], c[1], c[2]); !errors.Is(err, ErrRefund) {
			t.Errorf("retur %v dibayar %v", c, n)
		}
	}
	if _, err := Split(11, []Rupiah{5, 5}); err == nil {
		t.Error("potongan melewati nilainya")
	}
}
