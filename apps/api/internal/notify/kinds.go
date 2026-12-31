// Package notify mencatat kejadian yang perlu diketahui orang, memilih siapa yang dapat dari izinnya, dan mengantarnya ke HP.
//
// Riwayat ditulis di transaksi yang sama dengan kejadiannya. Kiriman ke HP cuma pengantar: boleh gagal, boleh telat, dan isinya tidak pernah memuat uang atau nama orang.
package notify

import (
	"slices"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/workspace"
)

const (
	LowStock     = "stok_menipis"
	LatePurchase = "belanja_datang"
	NewOrder     = "kerja_baru"
	LateOrder    = "kerja_telat"
	YourOrder    = "kerja_untukmu"
	CashGap      = "kas_selisih"
	ShiftOpen    = "kas_belum_tutup"
	Returned     = "nota_batal"
	DebtDue      = "bon_tempo"
	BigExpense   = "biaya_besar"
	DayDone      = "ringkas_harian"
	LateStaff    = "absen_telat"
	LeaveAsked   = "izin_minta"
	LeaveDecided = "izin_dijawab"
	PlanEnding   = "paket_habis"
	PriceRise    = "harga_naik"
	HelpAnswer   = "bantuan_dibalas"
	NewDevice    = "masuk_baru"
	WrongPass    = "masuk_salah"
	HelpAsked    = "bantuan_masuk"
	StoreOrder   = "toko_pesan"
	StoreChat    = "toko_chat"
	StoreTeam    = "toko_dicek"
)

// board berarti menu kerja usaha itu: pesanan, dapur, jadwal, dan lainnya. Menu persisnya ikut kejadiannya.
const board = "papan"

type who int

const (
	anyone who = iota
	owners
	employees
)

type Kind struct {
	Key, Name, Menu string
	Levels          []access.Level // kosong berarti akses apa pun di menu itu
	Who             who
	Reason          string
	Important       bool
	// Idle berarti datanya belum ada di sistem, jadi kejadiannya tidak pernah lahir dan pilihannya tidak ditampilkan.
	Idle bool
}

var (
	change = []access.Level{access.Edit, access.Manage}
	manage = []access.Level{access.Manage}
	own    = []access.Level{access.Own}
)

// Kinds harus sama dengan JENIS_NOTIF di packages/data/src/notifikasi.ts. Dijaga kinds_test.go.
var Kinds = []Kind{
	{Key: StoreOrder, Name: "Pesanan online", Menu: "toko_online", Levels: change, Reason: "Kamu ngurus toko online.", Important: true},
	{Key: StoreChat, Name: "Chat pembeli", Menu: "toko_online", Levels: change, Reason: "Kamu ngurus toko online.", Important: true},
	{Key: StoreTeam, Name: "Kabar dari tim soal tokomu", Menu: "toko_online", Levels: manage, Reason: "Kamu ngelola toko online.", Important: true},
	{Key: LowStock, Name: "Barang mau habis", Menu: "stok", Levels: change, Reason: "Kamu ngurus stok.", Important: true},
	{Key: LatePurchase, Name: "Belanjaan belum datang", Menu: "pembelian", Levels: change, Reason: "Kamu ngurus belanja."},
	{Key: NewOrder, Name: "Pesanan baru", Menu: board, Levels: change, Reason: "Kamu ngurus pesanan."},
	{Key: LateOrder, Name: "Pesanan lewat waktu", Menu: board, Levels: change, Reason: "Kamu ngurus pesanan.", Important: true},
	{Key: YourOrder, Name: "Tugas buatmu", Menu: board, Levels: own, Reason: "Tugas ini dikasih ke kamu.", Important: true},
	{Key: CashGap, Name: "Uang laci selisih", Menu: "kas", Levels: manage, Reason: "Kamu ngatur kas.", Important: true},
	{Key: ShiftOpen, Name: "Kasir belum ditutup", Menu: "kas", Levels: own, Reason: "Kasir ini kamu yang buka."},
	{Key: Returned, Name: "Barang dikembaliin", Menu: "transaksi", Levels: manage, Reason: "Kamu ngatur transaksi.", Important: true},
	// Bon pelanggan belum punya tanggal jatuh tempo di mana pun, jadi belum ada yang bisa dikabari.
	{Key: DebtDue, Name: "Bon jatuh tempo", Menu: "pelanggan", Levels: change, Reason: "Kamu ngurus pelanggan.", Idle: true},
	{Key: BigExpense, Name: "Pengeluaran besar", Menu: "pengeluaran", Levels: manage, Reason: "Kamu ngatur pengeluaran."},
	{Key: DayDone, Name: "Ringkasan hari ini", Menu: "laporan", Reason: "Kamu boleh lihat laporan."},
	{Key: LateStaff, Name: "Karyawan telat", Menu: "absensi", Levels: manage, Reason: "Kamu ngatur absensi."},
	{Key: LeaveAsked, Name: "Minta izin", Menu: "absensi", Levels: manage, Reason: "Kamu ngatur absensi.", Important: true},
	{Key: LeaveDecided, Name: "Izinmu dijawab", Menu: "absensi", Who: employees, Levels: []access.Level{access.Own, access.View, access.Edit}, Reason: "Ini izin yang kamu ajukan."},
	{Key: PlanEnding, Name: "Paket mau habis", Who: owners, Reason: "Kamu pemilik usaha ini.", Important: true},
	{Key: PriceRise, Name: "Harga paket naik", Who: owners, Reason: "Kamu pemilik usaha ini.", Important: true},
	{Key: HelpAnswer, Name: "Bantuan dibalas", Who: owners, Reason: "Kamu pemilik usaha ini."},
	{Key: NewDevice, Name: "Masuk dari perangkat baru", Reason: "Ini akunmu sendiri.", Important: true},
	{Key: WrongPass, Name: "Ada yang salah kata sandi", Reason: "Ini akunmu sendiri.", Important: true},
	{Key: HelpAsked, Name: "Minta bantuan masuk", Who: owners, Reason: "Ini akunmu sendiri.", Important: true},
}

func find(key string) (Kind, bool) {
	i := slices.IndexFunc(Kinds, func(k Kind) bool { return k.Key == key })
	if i < 0 {
		return Kind{}, false
	}
	return Kinds[i], true
}

// reaches menjawab apakah orang dengan izin ini dapat kejadian ini. g harus sudah dibuang menu matinya lewat Within.
func (k Kind) reaches(g access.Grant, active []string, module string) bool {
	if (k.Who == owners && !g.Owner) || (k.Who == employees && g.Owner) {
		return false
	}
	menu := k.Menu
	if menu == "" {
		return true
	}
	if menu == board {
		menu = module
	}
	if menu == "" || !slices.Contains(active, menu) {
		return false
	}
	l := g.Levels[menu]
	if g.Owner {
		l = access.Manage
	}
	return l != access.None && (len(k.Levels) == 0 || slices.Contains(k.Levels, l))
}

// grantAt adalah izin orang ini di tempat kejadiannya. Yang ditugaskan di satu cabang tidak dapat kejadian cabang lain.
func grantAt(a access.Actor, b workspace.Business, outlet *uuid.UUID) (access.Grant, bool) {
	at := uuid.Nil
	if outlet != nil {
		at = *outlet
	}
	x, ok := a.At(b.ID, at)
	return x.Grant.Within(b.Active), ok
}
