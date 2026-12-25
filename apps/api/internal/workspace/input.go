package workspace

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgtype"
)

// Tidy merapikan spasi dan membuang huruf yang tidak terlihat, supaya dua nama yang tampak sama memang sama.
func Tidy(s string) string {
	s = strings.Map(func(r rune) rune {
		if unicode.IsSpace(r) {
			return ' '
		}
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) {
			return -1
		}
		return r
	}, s)
	return strings.Join(strings.Fields(s), " ")
}

// Text merapikan lalu memeriksa panjangnya. Kalimatnya kosong kalau isiannya benar.
func Text(s string, limit int, empty, long string) (string, string) {
	s = Tidy(s)
	switch n := utf8.RuneCountInString(s); {
	case n == 0:
		return s, empty
	case n > limit:
		return s, long
	}
	return s, ""
}

var clock = regexp.MustCompile(`^([01][0-9]|2[0-3]):([0-5][0-9])$`)

// Clock membaca jam "08:30". ok bernilai false kalau bentuknya salah.
func Clock(s string) (t pgtype.Time, ok bool) {
	m := clock.FindStringSubmatch(s)
	if m == nil {
		return t, false
	}
	n := func(x string) int64 { return int64(x[0]-'0')*10 + int64(x[1]-'0') }
	return pgtype.Time{Microseconds: (n(m[1])*60 + n(m[2])) * 60_000_000, Valid: true}, true
}

func ClockText(t pgtype.Time) string {
	if !t.Valid {
		return ""
	}
	min := t.Microseconds / 60_000_000
	two := func(n int64) string { return string([]byte{byte('0' + n/10), byte('0' + n%10)}) }
	return two(min/60) + ":" + two(min%60)
}

// Cut memotong teks yang dibuat server supaya muat di kolomnya. Isian orang tidak dipotong, tapi ditolak lewat Text.
func Cut(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}
