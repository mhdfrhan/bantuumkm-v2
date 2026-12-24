package access

import (
	"slices"
	"strings"
)

// Level adalah pilihan akses satu menu.
type Level int

const (
	None   Level = iota
	View         // lihat aja
	Own          // punya sendiri
	Edit         // catat dan ubah
	Manage       // atur semuanya
)

var levelNames = []string{"", "view", "own", "edit", "manage"}

func (l Level) String() string { return levelNames[l] }

func ParseLevel(s string) Level { return Level(max(slices.Index(levelNames, s), 0)) }

// Covers menjawab apakah orang dengan l boleh memberi o. "Lihat aja" dan "punya sendiri" tidak saling mencakup.
func (l Level) Covers(o Level) bool { return l == o || l == Manage || (l == Edit && o != Manage) }

// CanWrite tetap perlu dibatasi ke catatan sendiri kalau Level-nya Own.
func (l Level) CanWrite() bool { return l >= Own }

const (
	Revenue = "revenue" // lihat total uang masuk
	Cost    = "cost"    // lihat modal dan untung
	Price   = "price"   // ganti harga jadi
	Export  = "export"  // unduh laporan
)

var Specials = []string{Revenue, Cost, Price, Export}

// Grant adalah isi satu peran.
type Grant struct {
	Owner          bool
	Levels         map[string]Level
	Specials       []string
	MaxDiscountPct int
}

// Covers menjaga supaya tidak ada yang memberi akses melebihi miliknya. Peran pemilik tidak pernah bisa diberikan.
func (g Grant) Covers(o Grant) bool {
	if o.Owner {
		return false
	}
	if g.Owner {
		return true
	}
	for m, l := range o.Levels {
		if !g.Levels[m].Covers(l) {
			return false
		}
	}
	for _, s := range o.Specials {
		if !slices.Contains(g.Specials, s) {
			return false
		}
	}
	return o.MaxDiscountPct <= g.MaxDiscountPct
}

// Within membuang menu yang fiturnya mati atau terkunci paket.
func (g Grant) Within(active []string) Grant {
	out := g
	out.Levels = map[string]Level{}
	for _, m := range active {
		if l := g.Levels[m]; l != None {
			out.Levels[m] = l
		}
	}
	return out
}

func ParseGrant(owner bool, modules, specials []string, discount int16) Grant {
	g := Grant{Owner: owner, Levels: map[string]Level{}, Specials: specials, MaxDiscountPct: int(discount)}
	for _, x := range modules {
		m, l, _ := strings.Cut(x, ":")
		g.Levels[m] = ParseLevel(l)
	}
	if owner {
		g.MaxDiscountPct = 100
	}
	return g
}

// Kode izin yang diperiksa server dan dikirim ke layar. Tidak ada kode yang memeriksa nama peran.
const (
	BusinessManage = "business.manage"
	BillingManage  = "billing.manage"
	OutletManage   = "outlet.manage"
	ModuleManage   = "module.manage"
	RoleManage     = "role.manage"
	StaffRead      = "staff.read"
	StaffManage    = "staff.manage"
	OrdersRead     = "orders.read"
	OrdersCreate   = "orders.create"
	OrdersProcess  = "orders.process"
	OrdersHandover = "orders.handover"
)

var ownerOnly = []string{BusinessManage, BillingManage, OutletManage, ModuleManage, RoleManage}

type rule struct {
	module, code string
	levels       []Level
}

var (
	any_   = []Level{View, Own, Edit, Manage}
	writes = []Level{Own, Edit, Manage}
	shared = []Level{Edit, Manage}
	rules  = []rule{
		{"ringkasan", "overview.read", any_},
		{"kasir", "sales.create", writes},
		{"transaksi", "sales.read_own", []Level{Own}},
		{"transaksi", "sales.read_all", []Level{View, Edit, Manage}},
		{"transaksi", "receipt.reprint", writes},
		{"kas", "cash.read", any_},
		{"kas", "cash.operate", writes},
		{"pengeluaran", "expenses.read", any_},
		{"pengeluaran", "expenses.create", writes},
		{"pelanggan", "customers.read", any_},
		{"pelanggan", "customers.write", writes},
		{"laporan", "reports.read", any_},
		{"karyawan", StaffRead, any_},
		{"karyawan", StaffManage, shared},
		{"absensi", "attendance.read", any_},
		{"absensi", "attendance.manage", []Level{Manage}},
		{"katalog", "catalog.read", any_},
		{"katalog", "catalog.write", shared},
		{"stok", "inventory.read_available", any_},
		{"stok", "inventory.adjust", shared},
		{"pembelian", "purchases.read", any_},
		{"pembelian", "purchases.write", shared},
	}
	// Papan kerja tiap kategori memakai kode yang sama, karena satu usaha cuma punya satu papan.
	boards     = []string{"pesanan", "produksi", "dapur", "pekerjaan", "jadwal", "servis", "sewa", "proyek"}
	boardRules = []rule{{"", OrdersRead, any_}, {"", OrdersCreate, shared}, {"", OrdersProcess, writes}, {"", OrdersHandover, shared}}
	specialFor = map[string]string{Revenue: "revenue.read", Cost: "cost.read", Price: "price.override", Export: "reports.export"}
)

// Permissions menerjemahkan isi peran jadi kode izin, urut dan tanpa kembar.
func (g Grant) Permissions() []string {
	out := []string{}
	if g.Owner {
		out = append(out, ownerOnly...)
	}
	for _, r := range rules {
		if slices.Contains(r.levels, g.Levels[r.module]) {
			out = append(out, r.code)
		}
	}
	for _, b := range boards {
		for _, r := range boardRules {
			if slices.Contains(r.levels, g.Levels[b]) {
				out = append(out, r.code)
			}
		}
	}
	for _, s := range g.Specials {
		out = append(out, specialFor[s])
	}
	slices.Sort(out)
	return slices.Compact(out)
}
