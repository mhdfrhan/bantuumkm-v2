package reporting

import (
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

// Jejak yang belum punya kalimat akan muncul sebagai "Perubahan lain", dan pemilik tidak tahu apa yang berubah.
func TestEveryActionHasText(t *testing.T) {
	found := map[string]bool{"approval.approved": true, "approval.rejected": true, "board.tables": true, "board.gap": true, "board.peaks": true, "class.restore": true, "class.purge": true}
	for _, a := range []string{"billing.review", "billing.paid", "billing.failed", "billing.expired", "billing.cancelled", "billing.refunded", "billing.disputed", "billing.trial_plan", "support.agree", "support.reject", "billing.extra", "billing.refund", "billing.refund_sent", "billing.refund_process", "billing.refund_cancelled", "billing.back_ask", "billing.back_cancel", "billing.back_again", "billing.back_target", "billing.withdraw_cancel", "billing.withdraw_approved", "billing.withdraw_sent", "billing.withdraw_refused", "billing.withdraw_failed", "billing.custom_start", "hardware.claim_send", "hardware.claim_working", "hardware.claim_again", "hardware.cancel", "hardware.receive", "hardware.test_print", "team.open", "team.profile", "team.account", "account.help_used", "account.help_refused", "team.active", "team.suspended", "team.closed", "store.team"} {
		found[a] = true
	}
	written := regexp.MustCompile(`(?:Action: |(?:Log|audit)\(ctx, )"([a-z]+\.[a-z_]*[a-z])"`)
	err := filepath.WalkDir("..", func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return err
		}
		raw, err := os.ReadFile(path)
		for _, m := range written.FindAllStringSubmatch(string(raw), -1) {
			found[m[1]] = true
		}
		return err
	})
	if err != nil || len(found) < 50 {
		t.Fatal(err, len(found))
	}
	e := entry{Before: map[string]any{"name": "Kopi", "price": "1"}, After: map[string]any{"name": "Teh", "price": "2", "varian": true, "kind": "leave", "decision": "setuju"}, person: "Rina"}
	for a := range found {
		if a == "store.team" {
			e.After["decision"] = "setuju"
		}
		if a == "module.set" {
			e.After = map[string]any{"varian": true}
		}
		if s := e.text(a); s == "Perubahan lain" || strings.TrimSpace(s) == "" {
			t.Errorf("%s belum punya kalimat", a)
		}
	}
}

func TestCostStaysHidden(t *testing.T) {
	e := entry{After: map[string]any{"supplier": "Pak Budi", "total": "90000", "amount": "50000", "value": "1000"}}
	for _, a := range []string{"purchase.add", "purchase.pay", "purchase.return"} {
		if s := e.text(a); strings.ContainsAny(s, "0123456789") {
			t.Errorf("%s membocorkan harga beli: %s", a, s)
		}
		e.cost = true
		if s := e.text(a); !strings.Contains(s, "Rp") {
			t.Errorf("%s tidak menyebut uangnya untuk yang boleh: %s", a, s)
		}
		e.cost = false
	}
}
