package settings

import (
	_ "embed"
	"regexp"
	"strconv"
	"testing"
)

//go:embed bawaan.json
var promised string

// Halaman Privasi menjanjikan cadangan dibuang paling lama 90 hari. Batas di admin tidak boleh melewatinya.
func TestBackupsAreNotKeptPastThePromise(t *testing.T) {
	m := regexp.MustCompile(`"id":"cadangan_simpan"[^}]*"maks":(\d+)`).FindStringSubmatch(promised)
	if m == nil {
		t.Fatal("pengaturannya tidak ketemu")
	}
	if n, _ := strconv.Atoi(m[1]); n < 1 || n > 90 {
		t.Error("batasnya", n, "hari")
	}
}
