package notify

import (
	"os"
	"regexp"
	"slices"
	"strings"
	"testing"

	"bantuumkm/api/internal/access"
)

// Layar dan server memakai tabel yang sama. Yang beda satu huruf pun ketahuan di sini.
func TestKindsMatchTheScreen(t *testing.T) {
	raw, err := os.ReadFile("../../../../packages/data/src/notifikasi.ts")
	if err != nil {
		t.Fatal(err)
	}
	rows := regexp.MustCompile(`(?m)^  \{ kunci: .*\},\r?$`).FindAllString(string(raw), -1)
	if len(rows) != len(Kinds) || len(rows) != 22 {
		t.Fatalf("layar punya %d jenis, server %d", len(rows), len(Kinds))
	}
	text := func(s, key string) string {
		m := regexp.MustCompile(key + `: '([^']*)'`).FindStringSubmatch(s)
		if m == nil {
			return ""
		}
		return m[1]
	}
	level := map[string]access.Level{"sendiri": access.Own, "lihat": access.View, "buat": access.Edit, "kelola": access.Manage}
	sets := map[string][]access.Level{"UBAH": change, "ATUR": manage, "SENDIRI": own}
	for i, r := range rows {
		k := Kinds[i]
		var levels []access.Level
		if m := regexp.MustCompile(`hak: (\w+|\[[^\]]*\])`).FindStringSubmatch(r); m != nil {
			if levels = sets[m[1]]; levels == nil {
				for _, x := range regexp.MustCompile(`'(\w+)'`).FindAllStringSubmatch(m[1], -1) {
					levels = append(levels, level[x[1]])
				}
			}
		}
		who := map[string]who{"": anyone, "pemilik": owners, "karyawan": employees}[text(r, "cuma")]
		if text(r, "kunci") != k.Key || text(r, "nama") != k.Name || text(r, "modul") != k.Menu || text(r, "sebab") != k.Reason || who != k.Who || strings.Contains(r, "penting: true") != k.Important || !slices.Equal(levels, k.Levels) {
			t.Errorf("beda dengan layar:\n%s\n%+v", r, k)
		}
	}
}

// Yang sampai ke layar terkunci tidak pernah memuat angka atau nama.
func TestPushTextIsPlain(t *testing.T) {
	for _, k := range Kinds {
		if p := text(k.Key, [16]byte{}); strings.ContainsAny(p.Title+p.Body, "0123456789") || p.Body == "" {
			t.Error(k.Key, p)
		}
	}
}
