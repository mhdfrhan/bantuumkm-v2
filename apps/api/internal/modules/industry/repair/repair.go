// Package repair berisi semua yang khas untuk kategori Bengkel & perbaikan.
package repair

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "repair",
	Migrations: migrations,
	Flows:      map[string]industry.Flow{"servis": {Taken: "Perbaiki", Fee: true}},
	Desk:       desk{},
	Tabs: []industry.Tab{
		{Key: "jobs", Needs: []string{"orders.read"}},
		{Key: "parts", Needs: []string{"inventory.read_available"}, WhilePaused: true},
		{Key: "history", Needs: []string{"sales.read_own", "sales.read_all"}, WhilePaused: true},
		{Key: "more", WhilePaused: true},
	},
}
