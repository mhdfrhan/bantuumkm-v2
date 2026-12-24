package identity

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"regexp"
	"strings"

	"bantuumkm/api/internal/platform/problem"
)

var phonePattern = regexp.MustCompile(`^\+628[0-9]{8,11}$`)

// NormalizePhone menyeragamkan nomor WA Indonesia. 0812..., 62812..., dan +62 812... jadi satu bentuk.
func NormalizePhone(s string) (string, error) {
	s = strings.NewReplacer(" ", "", "-", "", ".", "", "(", "", ")", "").Replace(s)
	switch {
	case strings.HasPrefix(s, "0"):
		s = "+62" + s[1:]
	case strings.HasPrefix(s, "62"):
		s = "+" + s
	case strings.HasPrefix(s, "8"):
		s = "+62" + s
	}
	if !phonePattern.MatchString(s) {
		return "", problem.Field("phone", "Nomornya belum benar.")
	}
	return s, nil
}

var emailPattern = regexp.MustCompile(`^[a-z0-9.!#$%&'*+/=?^_{|}~-]{1,64}@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$`)

// NormalizeEmail menolak spasi dan baris baru, jadi alamat tidak bisa menyisipkan penerima lain.
func NormalizeEmail(s string) (string, error) {
	s = strings.ToLower(strings.TrimSpace(s))
	if len(s) > 254 || !emailPattern.MatchString(s) {
		return "", problem.Field("email", "Emailnya belum benar.")
	}
	return s, nil
}

// Token hanya dipegang browser. Database menyimpan sidiknya.
type Token string

func NewToken() Token {
	b := make([]byte, 32)
	rand.Read(b)
	return Token(base64.RawURLEncoding.EncodeToString(b))
}

func (t Token) hash() []byte { h := sha256.Sum256([]byte(t)); return h[:] }

// CSRF diturunkan satu arah dari token sesi, jadi tidak perlu disimpan dan ikut berganti saat masuk ulang.
func (t Token) CSRF() string {
	h := sha256.Sum256([]byte("bantu-csrf:" + string(t)))
	return base64.RawURLEncoding.EncodeToString(h[:])
}

func (t Token) CheckCSRF(got string) bool {
	return subtle.ConstantTimeCompare([]byte(got), []byte(t.CSRF())) == 1
}
