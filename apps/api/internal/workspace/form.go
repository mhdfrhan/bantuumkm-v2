package workspace

import (
	"strconv"
	"strings"
	"unicode/utf8"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/problem"
)

// Form mengumpulkan semua isian yang salah, supaya orangnya tahu sekaligus. Yang pertama untuk satu isian yang dipakai.
type Form map[string]string

func (f Form) Wrong(key, message string) {
	if _, ok := f[key]; !ok {
		f[key] = message
	}
}

func (f Form) Err() error { return problem.Input(f) }

// Text wajib diisi kalau empty ada kalimatnya.
func (f Form) Text(key, s string, limit int, empty string) string {
	s, m := Text(s, limit, empty, "Paling panjang "+strconv.Itoa(limit)+" huruf.")
	if m != "" {
		f.Wrong(key, m)
	}
	return s
}

// Maybe mengembalikan nil untuk isian yang kosong.
func (f Form) Maybe(key string, s *string, limit int) *string {
	if s == nil {
		return nil
	}
	if t := f.Text(key, *s, limit, ""); t != "" {
		return &t
	}
	return nil
}

// Lines sama dengan Maybe, tapi ganti barisnya dipertahankan. Dipakai syarat dan catatan yang panjang.
func (f Form) Lines(key string, s *string, limit int) *string {
	if s == nil {
		return nil
	}
	rows := strings.Split(*s, "\n")
	for i := range rows {
		rows[i] = Tidy(rows[i])
	}
	t := strings.TrimSpace(strings.Join(rows, "\n"))
	if utf8.RuneCountInString(t) > limit {
		f.Wrong(key, "Paling panjang "+strconv.Itoa(limit)+" huruf.")
	}
	if t == "" {
		return nil
	}
	return &t
}

// Money menerima nol. Price tidak.
func (f Form) Money(key, s, message string) money.Rupiah {
	n, err := money.ParseRupiah(s)
	if err != nil {
		f.Wrong(key, message)
	}
	return n
}

// Cost membaca modal satu satuan, boleh pakai pecahan rupiah.
func (f Form) Cost(key, s, message string) money.Cost {
	n, err := money.ParseCost(s)
	if err != nil {
		f.Wrong(key, message)
	}
	return n
}

func (f Form) Price(key, s, message string) money.Rupiah {
	n := f.Money(key, s, message)
	if n == 0 {
		f.Wrong(key, message)
	}
	return n
}

// Count menerima nol. Qty tidak.
func (f Form) Count(key, s, message string) money.Qty {
	n, err := money.ParseQty(s)
	if err != nil {
		f.Wrong(key, message)
	}
	return n
}

func (f Form) Qty(key, s, message string) money.Qty {
	n := f.Count(key, s, message)
	if n == 0 {
		f.Wrong(key, message)
	}
	return n
}

func (f Form) Day(key string, s *string, message string) *money.Day {
	if s == nil || *s == "" {
		return nil
	}
	d, err := money.ParseDay(*s)
	if err != nil {
		f.Wrong(key, message)
	}
	return &d
}

// Method dipakai untuk uang yang benar-benar pindah, jadi bayar nanti tidak termasuk.
func (f Form) Method(key, s string) string {
	switch s {
	case "cash", "qris", "transfer":
	default:
		f.Wrong(key, "Pilih cara bayarnya.")
	}
	return s
}

// Str membaca isian yang boleh tidak dikirim.
func Str(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
