package identity

import (
	"slices"
	"strings"
	"unicode"
	"unicode/utf16"

	"bantuumkm/api/internal/platform/problem"
)

// Daftar ini sama dengan packages/data/src/hitung.ts dan dijaga oleh TestPasswordPolicyMatchesScreen.
var common = []string{"12345678", "123456789", "1234567890", "password", "katasandi", "qwertyui", "qwerty123", "11111111", "00000000", "indonesia", "bismillah", "sayang123", "rahasia123", "password123", "bantuumkm"}

func digits(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, s)
}

// passwordProblem mengembalikan kalimat yang sama dengan layar, atau kosong kalau boleh dipakai. Panjangnya dihitung seperti JavaScript.
func passwordProblem(password, phone string) string {
	n := len(utf16.Encode([]rune(password)))
	lower := strings.Map(unicode.ToLower, password)
	runes := []rune(lower)
	phone = digits(phone)
	switch {
	case n < 8:
		return "Minimal 8 karakter ya."
	case n > 128:
		return "Kepanjangan. Maksimal 128 karakter."
	case slices.Contains(common, lower), !slices.ContainsFunc(runes, func(r rune) bool { return r != runes[0] }):
		return "Ini gampang ditebak. Coba yang lain."
	case len(phone) >= 8 && strings.Contains(digits(lower), phone[len(phone)-8:]):
		return "Jangan pakai nomor WA kamu, gampang ditebak."
	}
	return ""
}

func checkPassword(password, phone string) error {
	if m := passwordProblem(password, phone); m != "" {
		return problem.Field("password", m)
	}
	return nil
}

// PasswordProblem dipakai akun tim, yang tidak punya nomor WA. Kosong kalau boleh dipakai.
func PasswordProblem(password string) string { return passwordProblem(password, "") }
