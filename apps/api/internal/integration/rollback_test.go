//go:build integration

package integration

import (
	"context"
	"io/fs"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/migrations"
)

// Migrasi mundur harus menolak selama masih ada catatan. Penjaganya dijalankan oleh pemilik tabel, yang juga kena kunci per usaha.
func TestRollbackKeepsRecords(t *testing.T) {
	s := newShop(t, "camera", 1).open("0").flows("S1")
	p := s.add("Kamera", "unit", "150000", "2", nil)
	s.order(m{"module": "sewa", "customer": "Raka", "title": "", "lines": []m{line(p, 0, "1", nil)}, "starts_at": time.Now().Add(time.Hour), "ends_at": time.Now().Add(25 * time.Hour)})
	ctx := context.Background()
	owner, err := pgx.Connect(ctx, as("bantu_migrator"))
	if err != nil {
		t.Fatal(err)
	}
	defer owner.Close(ctx)
	refused := func(files fs.FS, name string) {
		t.Helper()
		b, err := fs.ReadFile(files, name)
		if err != nil {
			t.Fatal(err)
		}
		_, down, _ := strings.Cut(strings.ReplaceAll(string(b), "\r\n", "\n"), "-- +goose Down\n")
		if _, guard, ok := strings.Cut(down, "-- +goose StatementBegin\n"); ok {
			down, _, _ = strings.Cut(guard, "-- +goose StatementEnd")
		}
		tx, err := owner.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer tx.Rollback(ctx)
		if _, err := tx.Exec(ctx, down); err == nil || !strings.Contains(strings.ReplaceAll(err.Error(), "_", " "), "tidak bisa mundur") {
			t.Errorf("%s mundur padahal ada isinya: %v", name, err)
		}
	}
	refused(migrations.FS, "00004_shop.sql")
	refused(migrations.FS, "00007_orders.sql")
	refused(migrations.FS, "00012_business_flows.sql")
	k := newShop(t, "kelontong", 1).open("0").grown().turnOn("komisi")
	budi := k.hire(t, "Budi", k.role(t, "cashier"), k.out)
	ok204(t, "aturan", k.commissionRules(k.client, m{"source": "sale", "percent_bp": 1000}))
	k.sellAs(budi, k.add("Gula", "kg", "10000", "5", nil), "1", "10000")
	refused(migrations.FS, "00024_commissions.sql")
	for _, x := range all.Modules {
		if x.ID == "rental" {
			refused(x.Migrations, "migrations/00002_orders.sql")
		}
	}
}
