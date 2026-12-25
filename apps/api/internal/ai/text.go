package ai

import (
	"math/big"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
)

var (
	phone  = regexp.MustCompile(`(?:\+?62|\b0)[\s.-]?8\d(?:[\s.-]?\d){6,11}`)
	email  = regexp.MustCompile(`[^\s@]+@[^\s@]+\.[^\s@]+`)
	longNo = regexp.MustCompile(`\d{13,}`)
	number = regexp.MustCompile(`(\d[\d.,]*)(?:\s*(rb|ribu|k|jt|juta|miliar)\b)?`)
	zeros  = regexp.MustCompile(`^\d{1,3}(?:[.,]\d{3})+$`)
)

// redact membuang nomor HP, email, dan deretan angka panjang sebelum tulisannya keluar dari server kita.
func redact(s string) string {
	s = email.ReplaceAllString(s, "(email)")
	s = phone.ReplaceAllString(s, "(nomor)")
	return longNo.ReplaceAllString(s, "(nomor)")
}

// numbers mengumpulkan semua angka di tulisan: "3.500", "15rb", dan "1,5 juta" jadi 3500, 15000, dan 1500000.
func numbers(s string) map[string]bool {
	out := map[string]bool{}
	for _, m := range number.FindAllStringSubmatch(strings.ToLower(s), -1) {
		digits := strings.Trim(m[1], ".,")
		times := map[string]int64{"rb": 1e3, "ribu": 1e3, "k": 1e3, "jt": 1e6, "juta": 1e6, "miliar": 1e9}[m[2]]
		plain := strings.NewReplacer(".", "", ",", "").Replace(digits)
		if times == 0 {
			times = 1
		}
		// "3.500" itu tiga ribu lima ratus, tapi "1,250 kg" bisa juga satu seperempat. Dua-duanya dianggap ada di tulisan.
		if zeros.MatchString(digits) || plain == digits {
			add(out, plain, times)
		}
		if plain != digits {
			add(out, strings.Replace(digits, ",", ".", 1), times)
		}
	}
	return out
}

func add(out map[string]bool, s string, times int64) {
	if r, ok := new(big.Rat).SetString(s); ok {
		out[key(r.Mul(r, big.NewRat(times, 1)))] = true
	}
}

func key(r *big.Rat) string { return r.RatString() }

func has(set map[string]bool, s string) bool {
	r, ok := new(big.Rat).SetString(s)
	return ok && set[key(r)]
}

func words(s string) []string {
	return strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
}

// written menjawab apakah semua kata di nama ini memang ditulis orangnya. Singkatan boleh dipanjangkan, misalnya "grg" jadi "goreng".
// Karena ini, AI tidak bisa dipakai buat menjawab hal lain lewat kolom nama.
func written(name string, source []string) bool {
	list := words(name)
	return len(list) > 0 && !slices.ContainsFunc(list, func(w string) bool {
		return !slices.ContainsFunc(source, func(s string) bool { return s == w || (len(s) >= 2 && len(w) <= 4*len(s) && shortens(s, w)) })
	})
}

// shortens benar kalau s berawalan sama dan semua hurufnya berurutan ada di w.
func shortens(s, w string) bool {
	if s[0] != w[0] || len(s) >= len(w) {
		return false
	}
	if _, err := strconv.Atoi(s); err == nil {
		return false
	}
	rest := []rune(w)
	for _, r := range s {
		i := slices.Index(rest, r)
		if i < 0 {
			return false
		}
		rest = rest[i+1:]
	}
	return true
}

// clean merapikan tulisan satu baris dan membuang huruf yang tidak kelihatan.
func clean(s string, limit int) string {
	s = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) || r == '<' || r == '>' {
			return ' '
		}
		return r
	}, s)
	r := []rune(strings.Join(strings.Fields(s), " "))
	return strings.TrimSpace(string(r[:min(len(r), limit)]))
}
