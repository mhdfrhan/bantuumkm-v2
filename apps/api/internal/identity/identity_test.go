package identity

import (
	"context"
	"encoding/json"
	"net/url"
	"os"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestPassword(t *testing.T) {
	ctx := context.Background()
	a, err := HashPassword(ctx, "contoh-sandi-uji")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := HashPassword(ctx, "contoh-sandi-uji")
	if a == b || strings.Contains(a, "contoh") {
		t.Error("salt harus unik dan sandi tidak boleh terbaca")
	}
	if ok, err := VerifyPassword(ctx, "contoh-sandi-uji", a); !ok || err != nil {
		t.Error("sandi benar ditolak", err)
	}
	for _, x := range []string{"", "contoh-sandi-ujI", "contoh-sandi-uji "} {
		if ok, _ := VerifyPassword(ctx, x, a); ok {
			t.Errorf("sandi salah diterima: %q", x)
		}
	}
	for _, x := range []string{"", "contoh-sandi-uji", "$argon2i$v=19$m=65536,t=2,p=1$AAAA$AAAA", strings.Replace(a, "t=2", "t=0", 1), strings.Replace(a, "m=65536", "m=99999999", 1)} {
		if ok, err := VerifyPassword(ctx, "contoh-sandi-uji", x); ok || err == nil {
			t.Errorf("hash rusak diterima: %q", x)
		}
	}
	if ok, err := VerifyPassword(ctx, "apa saja", dummyHash); ok || err != nil {
		t.Error("hash pengganti harus sah dan selalu gagal", err)
	}
	if _, err := HashPassword(ctx, "pendek"); err == nil {
		t.Error("sandi pendek diterima")
	}
	stopped, cancel := context.WithCancel(ctx)
	cancel()
	for range cap(slots) {
		slots <- struct{}{}
	}
	if _, err := VerifyPassword(stopped, "x", a); err == nil {
		t.Error("harus berhenti menunggu saat permintaan dibatalkan")
	}
	for range cap(slots) {
		<-slots
	}
}

func TestToken(t *testing.T) {
	a, b := NewToken(), NewToken()
	if a == b || len(a) != 43 || len(a.hash()) != 32 {
		t.Fatal("token harus acak dan tetap panjangnya")
	}
	if !a.CheckCSRF(a.CSRF()) || a.CheckCSRF(b.CSRF()) || a.CheckCSRF("") || a.CSRF() == string(a) {
		t.Error("CSRF harus terikat ke satu sesi")
	}
}

func TestNormalizePhone(t *testing.T) {
	for _, s := range []string{"081200000001", "0812-0000-0001", "62812 0000 0001", "+62 812 0000 0001"} {
		if got, err := NormalizePhone(s); err != nil || got != "+6281200000001" {
			t.Errorf("%q: %q %v", s, got, err)
		}
	}
	for _, s := range []string{"", "0812", "halo", "+0812000000", "0812'; DROP TABLE users", "+628120000000012345"} {
		if got, err := NormalizePhone(s); err == nil {
			t.Errorf("%q diterima jadi %q", s, got)
		}
	}
}

// Contoh resmi RFC 6238 lampiran B, dipotong ke enam angka.
func TestTOTP(t *testing.T) {
	key := []byte("12345678901234567890")
	for at, want := range map[int64]string{59: "287082", 1111111109: "081804", 1111111111: "050471", 1234567890: "005924", 2000000000: "279037", 20000000000: "353130"} {
		if got := totpCode(key, at/30); got != want {
			t.Errorf("%d: %s, harusnya %s", at, got, want)
		}
	}
	now := time.Unix(1111111111, 0)
	step := now.Unix() / 30
	for shift, want := range map[int64]bool{-2: false, -1: true, 0: true, 1: true, 2: false} {
		if _, ok := matchTOTP(key, totpCode(key, step+shift), now, 0); ok != want {
			t.Errorf("geser %d: %v", shift, ok)
		}
	}
	got, ok := matchTOTP(key, totpCode(key, step), now, 0)
	if !ok || got != step {
		t.Error("langkahnya salah", got, ok)
	}
	if _, ok := matchTOTP(key, totpCode(key, step), now, step); ok {
		t.Error("kode yang sudah dipakai diterima lagi")
	}
	if _, ok := matchTOTP(key, "", now, 0); ok {
		t.Error("kode kosong diterima")
	}
	uri, err := url.Parse(totpURI(key, "Bu Sari & Co"))
	if err != nil || uri.Scheme != "otpauth" || uri.Host != "totp" || uri.Path != "/BantuUMKM:Bu Sari & Co" || uri.Query().Get("secret") != "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" || uri.Query().Get("issuer") != "BantuUMKM" {
		t.Error("alamat untuk aplikasi kode salah:", uri, err)
	}
}

func TestNormalizeEmail(t *testing.T) {
	if got, err := NormalizeEmail(" Sari@Contoh.co.id "); err != nil || got != "sari@contoh.co.id" {
		t.Error(got, err)
	}
	for _, s := range []string{"", "sari", "sari@", "sari@contoh", "a@b.c\nBcc: x@y.z", "a b@c.id", "a@b..id", "a@-b.id", strings.Repeat("a", 65) + "@b.id", "a,b@c.id", "\"a\"@c.id"} {
		if got, err := NormalizeEmail(s); err == nil {
			t.Errorf("%q diterima jadi %q", s, got)
		}
	}
}

// Layar dan server memakai aturan sandi yang sama, supaya orang tidak ditolak setelah layarnya bilang boleh.
func TestPasswordPolicyMatchesScreen(t *testing.T) {
	raw, err := os.ReadFile("../../../../packages/data/src/hitung.ts")
	if err != nil {
		t.Fatal(err)
	}
	line := regexp.MustCompile(`const UMUM = \[([^\]]+)\]`).FindSubmatch(raw)
	var screen []string
	if line == nil || json.Unmarshal([]byte("["+strings.ReplaceAll(string(line[1]), "'", `"`)+"]"), &screen) != nil || !slices.Equal(screen, common) {
		t.Error("daftar sandi gampang di layar beda:", screen)
	}
	for _, c := range []struct{ password, want string }{
		{"pendek7", "Minimal 8 karakter ya."}, {strings.Repeat("ab", 65), "Kepanjangan. Maksimal 128 karakter."},
		{"Password", "Ini gampang ditebak. Coba yang lain."}, {"aaaaaaaaa", "Ini gampang ditebak. Coba yang lain."},
		{"toko-0000-0001", "Jangan pakai nomor WA kamu, gampang ditebak."}, {"contoh-sandi-uji", ""},
	} {
		if got := passwordProblem(c.password, "+6281200000001"); got != c.want {
			t.Errorf("%q: %q", c.password, got)
		}
		if c.want != "" && !strings.Contains(string(raw), c.want) {
			t.Errorf("kalimat di layar beda: %q", c.want)
		}
	}
}
