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
	Tabs: []industry.Tab{
		{Key: "orders", Needs: []string{"orders.read"}},
		{Key: "warehouse", Needs: []string{"inventory.read_available"}, WhilePaused: true},
		{Key: "invoices", Needs: []string{"orders.read"}},
		{Key: "more", WhilePaused: true},
	},
}
