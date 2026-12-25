// Package project berisi semua yang khas untuk kategori Jasa profesional & lapangan.
package project

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "project",
	Migrations: migrations,
	Flows:      map[string]industry.Flow{"proyek": {Taken: "Kerjakan", Sold: "Serahkan", Fee: true}},
	Desk:       desk{},
	Tabs: []industry.Tab{
		{Key: "projects", Needs: []string{"orders.read"}},
		{Key: "tasks", Needs: []string{"orders.read"}},
		{Key: "invoices", Needs: []string{"orders.read"}},
		{Key: "more", WhilePaused: true},
	},
}
