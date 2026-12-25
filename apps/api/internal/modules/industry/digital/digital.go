// Package digital berisi semua yang khas untuk kategori Produk digital.
package digital

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "digital",
	Migrations: migrations,
	Flows:      map[string]industry.Flow{"pesanan": {Taken: "Proses", Paid: "Proses"}},
	Desk:       desk{},
	Tabs: []industry.Tab{
		{Key: "orders", Needs: []string{"orders.read"}},
		{Key: "processing", Needs: []string{"orders.read"}},
		{Key: "history", Needs: []string{"sales.read_own", "sales.read_all"}, WhilePaused: true},
		{Key: "more", WhilePaused: true},
	},
}
