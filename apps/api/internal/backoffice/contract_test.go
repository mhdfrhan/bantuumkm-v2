package backoffice

import (
	"os"
	"regexp"
	"strings"
	"testing"
)

// Kontrak yang ditulis dan izin yang benar-benar dijalankan tidak boleh beda.
func TestContractMatchesCalls(t *testing.T) {
	raw, err := os.ReadFile("../../../../contracts/openapi-admin.yaml")
	if err != nil {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	text := strings.ReplaceAll(string(raw), "\r", "")
	for _, block := range strings.Split(text, "\n  /v1/admin/")[1:] {
		name, body, _ := strings.Cut(block, ":\n")
		if strings.Contains(name, "/") {
			continue
		}
		c, ok := calls[name]
		if !ok {
			t.Errorf("%s ada di kontrak tapi tidak ada di server", name)
			continue
		}
		seen[name] = true
		field := func(key string) string {
			if m := regexp.MustCompile(`\n      ` + key + `: '?([^'\n]+)'?`).FindStringSubmatch("\n" + body); m != nil {
				return m[1]
			}
			return ""
		}
		if field("x-menu") != c.menu || field("x-hak") != c.need || field("x-khusus") != c.special || (field("x-kode") == "true") != c.code {
			t.Errorf("izin %s beda dari kontrak", name)
		}
	}
	for name, c := range calls {
		if !seen[name] {
			t.Errorf("%s belum ada di kontrak", name)
		}
		if (c.open == nil) == (c.run == nil) {
			t.Errorf("%s harus punya tepat satu cara jalan", name)
		}
	}
}
