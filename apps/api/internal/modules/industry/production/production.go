// Package production berisi semua yang khas untuk kategori Produksi sederhana.
package production

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "production",
	Migrations: migrations,
	Flows:      map[string]industry.Flow{"produksi": {Taken: "Keluarkan bahan", Made: "Masukkan stok jadi"}, "pesanan": {Taken: "Dikemas", Paid: "Selesai"}},
	Desk:       desk{},
	Tabs: []industry.Tab{
		{Key: "production", Needs: []string{"orders.read"}},
		{Key: "materials", Needs: []string{"inventory.read_available"}, WhilePaused: true},
		{Key: "results", Needs: []string{"catalog.read"}, WhilePaused: true},
		{Key: "more", WhilePaused: true},
	},
}
