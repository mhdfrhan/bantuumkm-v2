package identity

import "strings"

// IsPIN memeriksa bentuknya saja: enam angka.
func IsPIN(s string) bool { return len(s) == 6 && strings.Trim(s, "0123456789") == "" }

// WeakPIN menolak yang paling sering ditebak orang duluan: angka kembar semua, berurutan, dan pola yang diulang.
func WeakPIN(s string) bool {
	up, down := true, true
	for i := 1; i < len(s); i++ {
		up, down = up && s[i] == s[i-1]+1, down && s[i] == s[i-1]-1
	}
	return up || down || s == strings.Repeat(s[:1], 6) || s == strings.Repeat(s[:2], 3) || s == strings.Repeat(s[:3], 2)
}
