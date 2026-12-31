// Package retail berisi semua yang khas untuk kategori Toko & perdagangan eceran.
package retail

import (
	"embed"

	"bantuumkm/api/internal/modules/industry"
)

//go:embed migrations/*.sql
var migrations embed.FS

var Module = industry.Module{
	ID:         "retail",
	Migrations: migrations,
	Flows: map[string]industry.Flow{
		"pesanan": {Taken: "Dikemas", Paid: "Selesai"},
		"jadwal":  {Taken: "Selesai", Fee: true},
	},
	Tabs: []industry.Tab{
		{Key: "sell", Needs: []string{"sales.create"}},
		{Key: "history", Needs: []string{"sales.read_own", "sales.read_all"}, WhilePaused: true},
		{Key: "cash", Needs: []string{"cash.read"}, WhilePaused: true},
		{Key: "more", WhilePaused: true},
	},
}
