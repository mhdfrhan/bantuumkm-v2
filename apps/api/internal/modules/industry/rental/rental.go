// Package rental berisi semua yang khas untuk kategori Penyewaan aset.
package rental

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "rental",
	Migrations: migrations,
	Flows:      map[string]industry.Flow{"sewa": {}},
	Desk:       desk{},
	Tabs: []industry.Tab{
		{Key: "calendar", Needs: []string{"orders.read"}},
		{Key: "out", Needs: []string{"orders.read"}},
		{Key: "returns", Needs: []string{"orders.read"}},
		{Key: "more", WhilePaused: true},
	},
}
