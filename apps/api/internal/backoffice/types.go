package backoffice

import (
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/money"
)

// Bentuk di berkas ini sama dengan contracts/data-admin.ts. Isian yang tidak ada di sini dibuang waktu dibaca.

type Role struct {
	ID       string            `json:"id"`
	Name     string            `json:"nama"`
	About    string            `json:"keterangan"`
	BuiltIn  bool              `json:"bawaan"`
	Rights   map[string]string `json:"hak"`
	Specials []string          `json:"khusus"`
}

type Member struct {
	ID     uuid.UUID  `json:"id"`
	Name   string     `json:"nama"`
	Email  string     `json:"email"`
	Role   string     `json:"peran"`
	Active bool       `json:"aktif"`
	Last   *time.Time `json:"terakhir"`
}

type Limits struct {
	Outlets int `json:"cabang"`
	Staff   int `json:"karyawan"`
}

type Mark struct {
	At     time.Time `json:"waktu"`
	Reason string    `json:"alasan"`
}

type Tenant struct {
	ID       uuid.UUID    `json:"id"`
	Plan     string       `json:"paket"`
	Cycle    string       `json:"siklus"`
	Price    money.Rupiah `json:"harga"`
	Trial    bool         `json:"coba"`
	EndAt    time.Time    `json:"berakhir"`
	Stopped  *Mark        `json:"henti"`
	Limits   *Limits      `json:"batas"`
	Created  time.Time    `json:"dibuat"`
	Note     string       `json:"catatan"`
	Removed  *time.Time   `json:"terhapus"`
	Closing  *time.Time   `json:"tutup_pada"`
	SignedOf *time.Time   `json:"sesi_dicabut"`
}

type Profile struct {
	ID       uuid.UUID `json:"id"`
	Name     string    `json:"nama"`
	Owner    string    `json:"pemilik"`
	Phone    string    `json:"nomor_wa"`
	Email    string    `json:"email"`
	Template string    `json:"jenis"`
}

type Branch struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"nama"`
}

type TenantRow struct {
	Tenant
	Profile      Profile      `json:"profil"`
	Status       string       `json:"status"`
	Outlets      int64        `json:"cabang"`
	Staff        int64        `json:"karyawan"`
	Quota        Limits       `json:"jatah"`
	TemplateName string       `json:"nama_jenis"`
	PlanName     string       `json:"nama_paket"`
	Unpaid       money.Rupiah `json:"belum_dibayar"`
	First        bool         `json:"didahulukan"`
	Addons       []string     `json:"tambahan"`
	Branches     []Branch     `json:"daftar_cabang"`
}

type Message struct {
	ID       string    `json:"id"`
	At       time.Time `json:"waktu"`
	From     string    `json:"dari"`
	By       string    `json:"oleh"`
	Body     string    `json:"isi"`
	Internal bool      `json:"dalam,omitempty"`
}

type Ticket struct {
	ID       uuid.UUID  `json:"id"`
	Number   string     `json:"nomor"`
	Tenant   *uuid.UUID `json:"usaha_id"`
	Title    string     `json:"judul"`
	Group    string     `json:"kelompok"`
	Level    string     `json:"tingkat"`
	Status   string     `json:"status"`
	Assignee *uuid.UUID `json:"petugas"`
	Created  time.Time  `json:"dibuat"`
	Messages []Message  `json:"pesan"`
	Setups   []Setup    `json:"sesi"`
}

// Setup adalah satu sesi Bantuan atur usaha. Cuma diubah lewat aturSesi.
type Setup struct {
	ID       uuid.UUID   `json:"id"`
	Number   int32       `json:"urut"`
	Status   string      `json:"status"`
	Options  []time.Time `json:"pilihan"`
	StartsAt *time.Time  `json:"mulai"`
	Team     string      `json:"tim"`
	Ticks    []string    `json:"beres"`
	Note     string      `json:"catatan"`
	Moves    int32       `json:"ganti"`
	Paid     bool        `json:"dibayar"`
	Refund   bool        `json:"minta_balik"`
	Finished *time.Time  `json:"beres_pada"`
	Version  int32       `json:"versi"`
}

type Request struct {
	ID       uuid.UUID `json:"id"`
	At       time.Time `json:"waktu"`
	Business string    `json:"nama_usaha"`
	Story    string    `json:"cerita"`
	Template string    `json:"sementara"`
	Status   string    `json:"status"`
	Answer   string    `json:"jawaban"`
}

type Category struct {
	ID    string `json:"id"`
	Name  string `json:"nama"`
	About string `json:"keterangan"`
	Show  bool   `json:"tampil"`
}

type Kind struct {
	ID        string   `json:"id"`
	Name      string   `json:"nama"`
	Pattern   string   `json:"pola"`
	Stage     string   `json:"tahap"`
	Warehouse string   `json:"gudang"`
	Special   string   `json:"khas"`
	PriceBy   string   `json:"harga_per"`
	Included  []string `json:"modul_tambahan"`
	Optional  []string `json:"modul_opsional"`
	Words     []string `json:"kata_kunci"`
	Attention *string  `json:"perhatian"`
	Abilities []string `json:"kemampuan"`
	Suggested []string `json:"disarankan"`
	Category  string   `json:"kategori"`
	Show      bool     `json:"tampil"`
}

type MenuItem struct {
	Label  string   `json:"label"`
	Module string   `json:"modul"`
	Stages []string `json:"tahap,omitempty"`
}
type Question struct {
	Module string `json:"modul"`
	Text   string `json:"teks"`
}
type Job struct {
	Name string `json:"nama"`
	Role string `json:"peran"`
}

type Pattern struct {
	ID      string     `json:"id"`
	Name    string     `json:"nama"`
	Stage   string     `json:"tahap"`
	Board   *string    `json:"papan"`
	Steps   []string   `json:"alur"`
	Modules []string   `json:"modul"`
	Menu    []MenuItem `json:"menu_utama"`
	Asks    []Question `json:"tanya"`
	Jobs    []Job      `json:"jabatan"`
}

type FieldText struct {
	Label   string   `json:"label"`
	Example string   `json:"contoh"`
	Kind    string   `json:"jenis"`
	At      []string `json:"di"`
}

type Module struct {
	ID       string             `json:"id"`
	Name     string             `json:"nama"`
	Group    string             `json:"kelompok"`
	Stage    string             `json:"tahap"`
	Page     bool               `json:"halaman"`
	Use      string             `json:"guna"`
	Features []string           `json:"fitur"`
	Screens  []string           `json:"layar"`
	Needs    []string           `json:"butuh"`
	Note     *string            `json:"catatan"`
	Field    *FieldText         `json:"isian"`
	Rights   map[string]*string `json:"hak"`
	Steps    []string           `json:"alur,omitempty"`
	On       bool               `json:"nyala"`
	Only     []string           `json:"hanya"`
	Own      bool               `json:"buatan"`
}

type Prices struct {
	One    money.Rupiah `json:"1"`
	Six    money.Rupiah `json:"6"`
	Twelve money.Rupiah `json:"12"`
}

type Plan struct {
	ID      string `json:"id"`
	Name    string `json:"nama"`
	Prices  Prices `json:"harga"`
	Outlets int    `json:"cabang"`
	Staff   int    `json:"karyawan"`
	OnSale  bool   `json:"dijual"`
}

type PlanFeature struct {
	ID   string `json:"id"`
	Name string `json:"nama"`
	Use  string `json:"guna"`
	Plan string `json:"paket"`
}

type Offer struct {
	ID      uuid.UUID    `json:"id"`
	Tenant  uuid.UUID    `json:"usaha_id"`
	Ticket  *uuid.UUID   `json:"tiket"`
	Name    string       `json:"nama"`
	Items   []string     `json:"isi"`
	Rent    money.Rupiah `json:"sewa"`
	Outlets int          `json:"cabang"`
	Staff   int          `json:"karyawan"`
	Status  string       `json:"status"`
	Created time.Time    `json:"dibuat"`
	Note    string       `json:"catatan"`
	// Yang ditulis tim sebelum menawarkan, dan terkunci sesudah disetujui.
	Flow     string     `json:"alur"`
	Excludes []string   `json:"tidak_termasuk"`
	Due      *money.Day `json:"tanggal_jadi"`
	// Yang diisi server.
	Expires *time.Time `json:"berlaku"`
	Late    bool       `json:"lewat"`
	Least   int        `json:"min_bulan"`
	Prepaid bool       `json:"bayar_dulu"`
	Built   []int32    `json:"jadi"`
	News    string     `json:"kabar"`
	NewsAt  *time.Time `json:"kabar_pada"`
	Trial   *time.Time `json:"dicoba_sampai"`
	Deposit *uuid.UUID `json:"titipan"`
	Months  int        `json:"bulan_jalan"`
}

type Addon struct {
	ID        string       `json:"id"`
	Name      string       `json:"nama"`
	Use       string       `json:"guna"`
	Billing   string       `json:"tagihan"`
	Price     money.Rupiah `json:"harga"`
	Unit      string       `json:"per"`
	Release   string       `json:"rilis"`
	OnSale    bool         `json:"dijual"`
	Testers   []uuid.UUID  `json:"peserta"`
	Scope     string       `json:"lingkup"`
	Pack      int          `json:"isi"`
	Quota     *string      `json:"jatah"`
	Most      int          `json:"maks"`
	Refund    *int         `json:"balik_hari"`
	Needs     []string     `json:"butuh"`
	Plans     []string     `json:"paket"`
	Templates []string     `json:"jenis"`
	Roles     []string     `json:"peran"`
	Place     string       `json:"letak"`
	Result    string       `json:"hasil"`
	After     string       `json:"berhenti"`
}

type Owned struct {
	ID       uuid.UUID    `json:"id"`
	Tenant   uuid.UUID    `json:"usaha_id"`
	Addon    string       `json:"tambahan"`
	Outlet   *uuid.UUID   `json:"cabang_id"`
	Since    time.Time    `json:"sejak"`
	Until    *time.Time   `json:"sampai"`
	Anchor   int          `json:"jangkar"`
	Free     bool         `json:"gratis"`
	Price    money.Rupiah `json:"harga"`
	Held     *Mark        `json:"tahan"`
	Dropped  *Mark        `json:"lepas"`
	Invoices []uuid.UUID  `json:"tagihan"`
}

type OwnedRow struct {
	Owned
	TenantName string  `json:"nama_usaha"`
	OutletName *string `json:"nama_cabang"`
	Status     string  `json:"status"`
}

type CreditLine struct {
	ID      string     `json:"id"`
	Tenant  uuid.UUID  `json:"usaha_id"`
	Addon   string     `json:"tambahan"`
	At      time.Time  `json:"waktu"`
	Kind    string     `json:"jenis"`
	Amount  int32      `json:"jumlah"`
	By      string     `json:"oleh"`
	Note    string     `json:"ket"`
	Invoice *uuid.UUID `json:"tagihan"`
}

type Wallet struct {
	Tenant     uuid.UUID    `json:"usaha_id"`
	TenantName string       `json:"nama_usaha"`
	Addon      string       `json:"tambahan"`
	Balance    int32        `json:"saldo"`
	Frozen     bool         `json:"beku"`
	Lines      []CreditLine `json:"buku"`
}

type PriceChange struct {
	At   time.Time    `json:"waktu"`
	By   string       `json:"oleh"`
	From money.Rupiah `json:"dari"`
	To   money.Rupiah `json:"ke"`
}

type AddonWatch struct {
	Owned   []OwnedRow               `json:"punya"`
	Wallets []Wallet                 `json:"dompet"`
	Money   map[string]money.Rupiah  `json:"uang"`
	Prices  map[string][]PriceChange `json:"harga"`
}

type Device struct {
	ID       string        `json:"id"`
	Name     string        `json:"nama"`
	Use      string        `json:"guna"`
	Price    *money.Rupiah `json:"harga"`
	Stock    *int          `json:"stok"`
	OnSale   bool          `json:"dijual"`
	Fits     []string      `json:"cocok"`
	Warranty int           `json:"garansi_bulan"`
	Serial   bool          `json:"berseri"`
	Supplier string        `json:"pemasok"`
	Permit   string        `json:"sertifikat"`
	// Tests dicentang satu-satu sebelum dikirim. Guide dan Fixes yang dibaca pelanggan waktu alatnya sampai.
	Tests []string `json:"uji"`
	Guide []string `json:"panduan"`
	Fixes []string `json:"macet"`
	Asks  bool     `json:"minta"`
}

type Bundle struct {
	ID     string         `json:"id"`
	Name   string         `json:"nama"`
	For    string         `json:"untuk"`
	Items  map[string]int `json:"isi"`
	Price  *money.Rupiah  `json:"harga"`
	Kinds  []string       `json:"pola"`
	OnSale bool           `json:"dijual"`
	Asks   bool           `json:"minta"`
}

type OrderLine struct {
	Name  string         `json:"nama"`
	Qty   int            `json:"jumlah"`
	Price money.Rupiah   `json:"harga"`
	Items map[string]int `json:"isi"`
}

type Serial struct {
	Device string `json:"perangkat"`
	Number string `json:"nomor"`
}

type Wish struct {
	Items   map[string]int `json:"barang"`
	Bundles map[string]int `json:"set"`
}

type OrderStep struct {
	At     time.Time `json:"waktu"`
	By     string    `json:"oleh"`
	Status string    `json:"status"`
	Note   string    `json:"ket"`
}

type Claim struct {
	ID        uuid.UUID `json:"id"`
	At        time.Time `json:"waktu"`
	Device    string    `json:"perangkat"`
	Serial    string    `json:"seri"`
	Problem   string    `json:"masalah"`
	Status    string    `json:"status"`
	Answer    string    `json:"jawaban"`
	NewSerial string    `json:"seri_baru"`
	Kind      string    `json:"jenis"`
	Fault     string    `json:"rusaknya"`
	OutBy     string    `json:"kurir_pergi"`
	OutCode   string    `json:"resi_pergi"`
	HomeBy    string    `json:"kurir_pulang"`
	HomeCode  string    `json:"resi_pulang"`
	Again     bool      `json:"ulang"`
	AgainNote string    `json:"catatan_ulang"`
}

// OrderCheck adalah satu hal yang dites. Device kosong berarti berlaku buat seluruh pesanan.
type OrderCheck struct {
	Device string `json:"perangkat"`
	Text   string `json:"teks"`
	Done   bool   `json:"beres"`
}

type Warranty struct {
	Device string `json:"perangkat"`
	Until  string `json:"sampai"`
}

type Order struct {
	Wish       *Wish        `json:"minta,omitempty"`
	ID         uuid.UUID    `json:"id"`
	Number     string       `json:"nomor"`
	Tenant     uuid.UUID    `json:"usaha_id"`
	Invoice    *uuid.UUID   `json:"tagihan_id"`
	Created    time.Time    `json:"dibuat"`
	Lines      []OrderLine  `json:"baris"`
	Address    string       `json:"alamat"`
	Shipping   money.Rupiah `json:"ongkir"`
	Total      money.Rupiah `json:"total"`
	Status     string       `json:"status"`
	Courier    string       `json:"kurir"`
	Tracking   string       `json:"resi"`
	Serials    []Serial     `json:"seri"`
	Warranties []Warranty   `json:"garansi"`
	Claims     []Claim      `json:"klaim"`
	History    []OrderStep  `json:"riwayat"`
	Supplier   string       `json:"pemasok"`
	// Cost adalah modal aslinya dari pemasok. Kosong berarti memakai modal umum.
	Cost    *money.Rupiah `json:"modal"`
	Arrives *money.Day    `json:"datang"`
	ETA     *money.Day    `json:"perkiraan"`
	Track   string        `json:"lacak"`
	Checks  []OrderCheck  `json:"uji"`
	devices map[string]int
}

type Promo struct {
	ID    string       `json:"id"`
	Name  string       `json:"nama"`
	Kind  string       `json:"jenis"`
	Value money.Rupiah `json:"nilai"`
	Plans []string     `json:"paket"`
	From  string       `json:"mulai"`
	Until string       `json:"selesai"`
	Quota *int         `json:"jatah"`
	On    bool         `json:"nyala"`
}

type Provider struct {
	Name   string    `json:"nama"`
	Status string    `json:"status"`
	Method string    `json:"cara"`
	Ref    string    `json:"nomor"`
	At     time.Time `json:"waktu"`
	// Fee dibayar pelanggan ke penyedianya, di luar total tagihan. Cuma ada di tagihan lama.
	Fee money.Rupiah `json:"biaya"`
	// Cost dipotong penyedianya dari uang yang masuk, jadi beban BantuUMKM. Estimate berarti angkanya dari tarif.
	Cost     money.Rupiah `json:"ditanggung"`
	Estimate bool         `json:"perkiraan"`
	// Check berarti keadaannya bisa ditanyakan langsung ke penyedianya.
	Check bool `json:"bisa_dicek"`
}

// PayWay adalah satu pilihan penyedia bayar di admin. Kuncinya sendiri tidak pernah ikut.
type PayWay struct {
	ID        string `json:"id"`
	Name      string `json:"nama"`
	Ready     bool   `json:"terpasang"`
	Test      bool   `json:"uji"`
	Used      bool   `json:"dipakai"`
	SelfCheck bool   `json:"cek_sendiri"`
	// Hook adalah alamat webhook-nya, sesudah alamat server.
	Hook string `json:"webhook"`
	// News kosong berarti belum pernah ada kabar yang masuk.
	News *time.Time `json:"kabar_terakhir"`
	// Waiting adalah kode bayar yang masih ditunggu lewat penyedia ini.
	Waiting int64 `json:"menunggu"`
}

// Return adalah perjalanan uang balik: proses berarti belum ditransfer, dikirim berarti sudah ada nomor buktinya.
type Return struct {
	ID     uuid.UUID  `json:"id"`
	Status string     `json:"status"`
	Whole  bool       `json:"semua"`
	Method string     `json:"cara"`
	Proof  string     `json:"bukti"`
	By     *string    `json:"oleh"`
	At     *time.Time `json:"waktu"`
}

type InvoiceLine struct {
	Name   string       `json:"nama"`
	Amount money.Rupiah `json:"jumlah"`
}

type Paid struct {
	At  time.Time `json:"waktu"`
	How string    `json:"cara"`
	By  string    `json:"oleh"`
}

type Voided struct {
	At     time.Time `json:"waktu"`
	Reason string    `json:"alasan"`
	By     string    `json:"oleh"`
}

// Gets adalah yang didapat setelah lunas. Isinya ikut Kind.
type Gets struct {
	Kind    string        `json:"jenis"`
	Plan    string        `json:"paket,omitempty"`
	Cycle   string        `json:"siklus,omitempty"`
	Credit  *money.Rupiah `json:"potong,omitempty"`
	Offer   *uuid.UUID    `json:"khusus,omitempty"`
	Addon   string        `json:"tambahan,omitempty"`
	Outlets *[]uuid.UUID  `json:"cabang,omitempty"`
	Count   int           `json:"jumlah,omitempty"`
	Pack    int           `json:"isi,omitempty"`
	Grant   *uuid.UUID    `json:"punya,omitempty"`
	Order   *uuid.UUID    `json:"pesanan,omitempty"`
}

type AskRef struct {
	ID     uuid.UUID `json:"id"`
	Status string    `json:"status"`
}

type Invoice struct {
	Provider *Provider     `json:"bayar"`
	Held     *string       `json:"ditahan"`
	ID       string        `json:"id"`
	Number   string        `json:"nomor"`
	Tenant   uuid.UUID     `json:"usaha_id"`
	Issued   time.Time     `json:"terbit"`
	Due      string        `json:"jatuh_tempo"`
	Lines    []InvoiceLine `json:"baris"`
	Total    money.Rupiah  `json:"total"`
	Promo    *string       `json:"promo"`
	Gets     Gets          `json:"dapat"`
	Status   string        `json:"status"`
	Paid     *Paid         `json:"dibayar"`
	Void     *Voided       `json:"batal"`
	Against  *string       `json:"lawan"`
	Return   *Return       `json:"balik"`
	// Ask adalah pengajuan uang balik yang belum diputuskan.
	Ask *AskRef `json:"ajuan"`
	// Extra adalah uang yang kebayar dobel dan belum dibalikin. Left adalah paling banyak yang masih bisa dibalikin.
	Extra money.Rupiah `json:"lebih"`
	Left  money.Rupiah `json:"sisa"`
	// Income adalah yang dihitung jadi pemasukan. Uang kelebihan tidak pernah dihitung, jadi mengembalikannya juga bukan pengurangan.
	Income money.Rupiah `json:"-"`
	// Deposit: uang Paket Khusus yang modulnya belum jalan. Belum dihitung pemasukan.
	Deposit bool      `json:"titipan"`
	earned  time.Time // kapan dihitung jadi pemasukan
	// Buat hitungan untung: lama paketnya, banyaknya yang dibeli, dan bulan paket dasar yang ikut kebeli.
	months, units int
	gate          string // penyedia dari nomor bayarnya
	base          *baseMonths
}

type Text struct {
	ID    string `json:"id"`
	Page  string `json:"halaman"`
	Name  string `json:"nama"`
	Value string `json:"nilai"`
	Max   int    `json:"maks"`
}

type Faq struct {
	ID       string `json:"id"`
	Page     string `json:"halaman"`
	Group    string `json:"kelompok"`
	Question string `json:"tanya"`
	Answer   string `json:"jawab"`
}

// GuideText adalah bahan jawaban AI yang ditulis tim.
type GuideText struct {
	ID    string `json:"id"`
	Group string `json:"kelompok"`
	Title string `json:"judul"`
	Ask   string `json:"kata"`
	Text  string `json:"isi"`
	Exact bool   `json:"apa_adanya"`
}

type Announcement struct {
	ID    uuid.UUID `json:"id"`
	Title string    `json:"judul"`
	Body  string    `json:"isi"`
	Tone  string    `json:"nada"`
	For   []string  `json:"untuk"`
	From  string    `json:"mulai"`
	Until string    `json:"selesai"`
	On    bool      `json:"nyala"`
}

type AutoMessage struct {
	ID      string   `json:"id"`
	Name    string   `json:"nama"`
	Via     string   `json:"lewat"`
	Subject string   `json:"subjek"`
	Body    string   `json:"isi"`
	Must    []string `json:"wajib"`
	On      bool     `json:"nyala"`
}

type Choice struct {
	Value string `json:"nilai"`
	Text  string `json:"teks"`
}

type Setting struct {
	ID        string   `json:"id"`
	Group     string   `json:"kelompok"`
	Name      string   `json:"nama"`
	About     string   `json:"keterangan"`
	Kind      string   `json:"jenis"`
	Value     string   `json:"nilai"`
	First     string   `json:"awal"`
	Min       *int     `json:"min,omitempty"`
	Max       *int     `json:"maks,omitempty"`
	Unit      string   `json:"akhiran,omitempty"`
	Choices   []Choice `json:"opsi,omitempty"`
	Sensitive bool     `json:"sensitif,omitempty"`
}

type Connection struct {
	ID       string     `json:"id"`
	Name     string     `json:"nama"`
	Use      string     `json:"guna"`
	Options  []string   `json:"calon"`
	Fallback string     `json:"cadangan"`
	Provider string     `json:"penyedia"`
	Status   string     `json:"status"`
	KeyAt    *time.Time `json:"kunci_diganti"`
}

type News struct {
	At   time.Time `json:"waktu"`
	By   string    `json:"oleh"`
	Body string    `json:"isi"`
}

type Incident struct {
	ID     string     `json:"id"`
	Title  string     `json:"judul"`
	Level  string     `json:"tingkat"`
	Status string     `json:"status"`
	Start  time.Time  `json:"mulai"`
	End    *time.Time `json:"selesai"`
	News   []News     `json:"kabar"`
}

type Entry struct {
	ID         uuid.UUID `json:"id"`
	At         time.Time `json:"waktu"`
	By         string    `json:"oleh"`
	Menu       string    `json:"menu"`
	Collection *string   `json:"koleksi"`
	Item       *string   `json:"item"`
	Action     string    `json:"aksi"`
	Text       string    `json:"teks"`
	Reason     string    `json:"alasan"`
	Before     any       `json:"sebelum"`
	After      any       `json:"sesudah"`
	CanUndo    bool      `json:"bisa_balik"`
}

type Queued struct {
	ID         uuid.UUID  `json:"id"`
	Collection string     `json:"koleksi"`
	Item       string     `json:"item"`
	Body       any        `json:"isi"`
	Text       string     `json:"teks"`
	By         string     `json:"oleh"`
	ByID       uuid.UUID  `json:"oleh_id"`
	Created    time.Time  `json:"dibuat"`
	Start      *time.Time `json:"mulai"`
	Waits      string     `json:"menunggu"`
}

type Trashed struct {
	Collection string    `json:"koleksi"`
	ID         string    `json:"id"`
	Name       string    `json:"nama"`
	At         time.Time `json:"waktu"`
	By         string    `json:"oleh"`
	CanPurge   bool      `json:"bisa_buang"`
}

type SessionInfo struct {
	Member  Member `json:"anggota"`
	Role    Role   `json:"peran"`
	Locked  bool   `json:"terkunci"`
	Minutes int    `json:"kunci_menit"`
}
