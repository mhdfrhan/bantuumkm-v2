// Package booking berisi semua yang khas untuk kategori Jasa reservasi.
package booking

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "booking",
	Migrations: migrations,
	Flows:      map[string]industry.Flow{"jadwal": {Taken: "Selesai", Fee: true}},
	Desk:       desk{},
	Tabs: []industry.Tab{
		{Key: "schedule", Needs: []string{"orders.read"}},
		{Key: "queue", Needs: []string{"orders.read"}},
		{Key: "services", Needs: []string{"catalog.read"}, WhilePaused: true},
		{Key: "more", WhilePaused: true},
	},
}
