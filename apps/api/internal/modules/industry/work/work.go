// Package work berisi semua yang khas untuk kategori Jasa pengerjaan.
package work

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "work",
	Migrations: migrations,
	Tabs: []industry.Tab{
		{Key: "orders", Needs: []string{"orders.read"}},
		{Key: "process", Needs: []string{"orders.read"}},
		{Key: "ready", Needs: []string{"orders.read"}},
		{Key: "more", WhilePaused: true},
	},
}
