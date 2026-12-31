// Package fnb berisi semua yang khas untuk kategori Makanan & minuman.
package fnb

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "fnb",
	Migrations: migrations,
	Flows:      map[string]industry.Flow{"dapur": {Taken: "Siapkan", Paid: "Tutup pesanan", Loose: true}, "pesanan": {Taken: "Dikemas", Paid: "Selesai"}},
	Desk:       desk{},
	Tabs: []industry.Tab{
		{Key: "order", Needs: []string{"sales.create"}},
		{Key: "kitchen", Needs: []string{"orders.read"}},
		{Key: "cash", Needs: []string{"cash.read"}, WhilePaused: true},
		{Key: "more", WhilePaused: true},
	},
}
