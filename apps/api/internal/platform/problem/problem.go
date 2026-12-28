// Package problem berisi penolakan yang aman ditampilkan ke pengguna.
package problem

import (
	"net/http"
	"time"
)

type Problem struct {
	Status        int
	Code, Message string
	Fields        map[string]string
	RetryAfter    time.Duration
}

func (p *Problem) Error() string { return p.Code }

func New(status int, code, message string) *Problem {
	return &Problem{Status: status, Code: code, Message: message}
}

// Rule dipakai saat permintaannya terbaca, tapi melanggar aturan usaha.
func Rule(code, message string) *Problem { return New(http.StatusUnprocessableEntity, code, message) }

// RuleField melanggar aturan usaha, dan ada isian yang bisa membereskannya.
func RuleField(code, message, field, hint string) *Problem {
	p := Rule(code, message)
	p.Fields = map[string]string{field: hint}
	return p
}

// Fields kosong berarti semua isian benar.
func Input(fields map[string]string) error {
	if len(fields) == 0 {
		return nil
	}
	return &Problem{Status: http.StatusBadRequest, Code: "INVALID_INPUT", Message: "Ada isian yang perlu dibetulin.", Fields: fields}
}

// TooFast dipakai saat permintaannya terlalu rapat. Yang menebak sandi atau kode punya kalimat sendiri di internal/identity.
func TooFast(wait time.Duration) *Problem {
	p := New(http.StatusTooManyRequests, "TOO_MANY_REQUESTS", "Kecepetan. Tunggu sebentar, terus coba lagi.")
	p.RetryAfter = wait
	return p
}

func Field(name, message string) error { return Input(map[string]string{name: message}) }

var (
	Forbidden = New(http.StatusForbidden, "FORBIDDEN", "Akunmu belum punya akses untuk ini. Hubungi pemilik.")
	Conflict  = New(http.StatusConflict, "VERSION_CONFLICT", "Datanya baru diubah orang lain. Muat ulang dulu.")
	ReadOnly  = New(http.StatusForbidden, "SUBSCRIPTION_ENDED", "Masa paketnya habis, jadi catatannya cuma bisa dilihat dan diunduh.")
	Closing   = New(http.StatusForbidden, "BUSINESS_CLOSING", "Usahamu lagi ditutup, jadi catatannya cuma bisa dilihat dan diunduh. Berubah pikiran? Batalin di Akunku.")
)

// SignupClosed dipakai semua jalur yang cuma berguna buat pendaftar.
var SignupClosed = New(http.StatusForbidden, "SIGNUP_CLOSED", "Pendaftaran lagi ditutup. Coba lagi nanti, ya.")
