package secret

import (
	"bytes"
	"encoding/base64"
	"strings"
	"testing"
)

func TestBox(t *testing.T) {
	key := base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{7}, 32))
	b, err := New(key)
	if err != nil {
		t.Fatal(err)
	}
	x := b.Seal("totp:1", []byte("rahasia"))
	if bytes.Contains(x, []byte("rahasia")) || bytes.Equal(x, b.Seal("totp:1", []byte("rahasia"))) {
		t.Error("isinya terbaca atau hasilnya selalu sama")
	}
	if got, err := b.Open("totp:1", x); err != nil || string(got) != "rahasia" {
		t.Error("tidak bisa dibuka lagi", err)
	}
	if _, err := b.Open("totp:2", x); err == nil {
		t.Error("rahasia bisa dipindah ke orang lain")
	}
	for i := range x {
		y := bytes.Clone(x)
		y[i] ^= 1
		if _, err := b.Open("totp:1", y); err == nil {
			t.Fatal("isi yang diubah tetap diterima di byte", i)
		}
	}
	if _, err := b.Open("totp:1", nil); err == nil {
		t.Error("isi kosong diterima")
	}
	other, _ := New(base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{8}, 32)))
	if bytes.Equal(b.Fingerprint("a", "123456"), other.Fingerprint("a", "123456")) || bytes.Equal(b.Fingerprint("a", "123456"), b.Fingerprint("b", "123456")) {
		t.Error("sidik tidak terikat ke kunci dan kegunaannya")
	}
	for _, bad := range []string{"", "pendek", base64.StdEncoding.EncodeToString([]byte("kurang")), key + "x"} {
		if _, err := New(bad); err == nil || (bad != "" && strings.Contains(err.Error(), bad)) {
			t.Errorf("kunci %q diterima atau bocor di pesan", bad)
		}
	}
}

func TestCodes(t *testing.T) {
	seen := map[string]bool{}
	for range 2000 {
		c, d := Code(10), Digits(8)
		if len(c) != 10 || len(d) != 8 || strings.Trim(c, letters) != "" || strings.Trim(d, "0123456789") != "" || seen[c] {
			t.Fatal("kode salah bentuk atau berulang:", c, d)
		}
		seen[c] = true
	}
}
