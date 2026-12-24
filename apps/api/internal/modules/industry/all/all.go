// Package all adalah satu-satunya tempat yang mengenal kesepuluh kategori.
package all

import (
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/booking"
	"bantuumkm/api/internal/modules/industry/digital"
	"bantuumkm/api/internal/modules/industry/fnb"
	"bantuumkm/api/internal/modules/industry/production"
	"bantuumkm/api/internal/modules/industry/project"
	"bantuumkm/api/internal/modules/industry/rental"
	"bantuumkm/api/internal/modules/industry/repair"
	"bantuumkm/api/internal/modules/industry/retail"
	"bantuumkm/api/internal/modules/industry/wholesale"
	"bantuumkm/api/internal/modules/industry/work"
)

var Modules = []industry.Module{
	retail.Module,
	fnb.Module,
	work.Module,
	booking.Module,
	repair.Module,
	rental.Module,
	wholesale.Module,
	production.Module,
	project.Module,
	digital.Module,
}
