// Package wholesale berisi semua yang khas untuk kategori Grosir & distribusi.
package wholesale

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "wholesale",
	Migrations: migrations,
	Flows:      map[string]industry.Flow{"pesanan": {Credit: "Periksa batas kredit", Taken: "Alokasikan stok", Sold: "Terima", Paid: "Lunas"}},
	Desk:       desk{},
	Tabs: []industry.Tab{
		{Key: "orders", Needs: []string{"orders.read"}},
		{Key: "warehouse", Needs: []string{"inventory.read_available"}, WhilePaused: true},
		{Key: "invoices", Needs: []string{"orders.read"}},
		{Key: "more", WhilePaused: true},
	},
}
