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
	OverviewRead   = "overview.read"
	CartsRead      = "carts.read"
	SalesCreate    = "sales.create"
	SalesReadOwn   = "sales.read_own"
	SalesReadAll   = "sales.read_all"
	RefundsCreate  = "refunds.create"
	CashRead       = "cash.read"
	CashOperate    = "cash.operate"
	ExpensesRead   = "expenses.read"
	ExpensesCreate = "expenses.create"
	CustomersRead  = "customers.read"
	CustomersWrite = "customers.write"
	CatalogRead    = "catalog.read"
	CatalogWrite   = "catalog.write"
	StockRead      = "inventory.read_available"
	StockWrite     = "inventory.adjust"
	PurchasesRead  = "purchases.read"
	PurchasesWrite = "purchases.write"
	ReportsRead    = "reports.read"

	AttendanceRead   = "attendance.read"
	AttendanceManage = "attendance.manage"
	CommissionsRead  = "commissions.read"
	CommissionsOwn   = "commissions.read_own"
	CommissionsWrite = "commissions.manage"
	StoreRead        = "store.read"
	StoreAnswer      = "store.answer"
	StoreManage      = "store.manage"
	RevenueRead      = "revenue.read"
	CostRead         = "cost.read"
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
		{"ringkasan", OverviewRead, any_},
		{"kasir", CartsRead, any_},
		{"kasir", SalesCreate, writes},
		{"transaksi", SalesReadOwn, []Level{Own}},
		{"transaksi", SalesReadAll, []Level{View, Edit, Manage}},
		{"transaksi", "receipt.reprint", writes},
		{"transaksi", RefundsCreate, shared},
		{"kas", CashRead, any_},
		{"kas", CashOperate, writes},
		{"pengeluaran", ExpensesRead, any_},
		{"pengeluaran", ExpensesCreate, writes},
		{"pelanggan", CustomersRead, any_},
		{"pelanggan", CustomersWrite, writes},
		{"laporan", ReportsRead, any_},
		{"karyawan", StaffRead, any_},
		{"karyawan", StaffManage, shared},
		{"absensi", AttendanceRead, any_},
		{"absensi", AttendanceManage, []Level{Manage}},
		{"komisi", CommissionsOwn, any_},
		{"komisi", CommissionsRead, []Level{View, Edit, Manage}},
		{"komisi", CommissionsWrite, shared},
		{"toko_online", StoreRead, any_},
		{"toko_online", StoreAnswer, shared},
		{"toko_online", StoreManage, []Level{Manage}},
		{"katalog", CatalogRead, any_},
		{"katalog", CatalogWrite, shared},
		{"stok", StockRead, any_},
		{"stok", StockWrite, shared},
		{"pembelian", PurchasesRead, any_},
		{"pembelian", PurchasesWrite, shared},
	}
	// Papan kerja tiap kategori memakai kode yang sama, karena satu usaha cuma punya satu papan.
	boards     = []string{"pesanan", "produksi", "dapur", "pekerjaan", "jadwal", "servis", "sewa", "proyek"}
	boardRules = []rule{{"", OrdersRead, any_}, {"", OrdersCreate, shared}, {"", OrdersProcess, writes}, {"", OrdersHandover, shared}}
	specialFor = map[string]string{Revenue: RevenueRead, Cost: CostRead, Price: "price.override", Export: "reports.export"}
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
