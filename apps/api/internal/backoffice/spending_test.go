package backoffice

import (
	"strings"
	"testing"
	"time"

	"bantuumkm/api/internal/money"
)

func TestSpendingMonths(t *testing.T) {
	now, stop := time.Now(), money.Day("2026-03-30")
	for name, c := range map[string]struct {
		x     Spending
		today money.Day
		want  string
	}{
		"sekali":                {Spending{Date: "2026-01-31"}, "2026-12-29", "2026-01"},
		"tanggal 31":            {Spending{Date: "2026-01-31", Monthly: true}, "2026-04-30", "2026-01 2026-02 2026-03 2026-04"},
		"belum tanggalnya":      {Spending{Date: "2026-01-31", Monthly: true}, "2026-04-29", "2026-01 2026-02 2026-03"},
		"berhenti":              {Spending{Date: "2026-01-31", Monthly: true, Until: &stop}, "2026-12-29", "2026-01 2026-02"},
		"lewat tahun":           {Spending{Date: "2025-12-05", Monthly: true}, "2026-01-05", "2025-12 2026-01"},
		"dibatalkan":            {Spending{Date: "2026-01-31", Monthly: true, CancelledAt: &now}, "2026-12-29", ""},
		"dicatat buat besoknya": {Spending{Date: "2026-05-02"}, "2026-05-01", ""},
	} {
		if got := strings.Join(c.x.months(c.today), " "); got != c.want {
			t.Errorf("%s: %q, harusnya %q", name, got, c.want)
		}
	}
}
