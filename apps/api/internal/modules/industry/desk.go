package industry

import (
	"context"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Flow adalah aturan uang dan stok satu papan kerja. Intinya yang menjalankan, kategorinya yang menentukan tahapnya.
type Flow struct {
	Taken string // stok atau bahan keluar waktu masuk tahap ini
	Made  string // hasil produksi masuk stok waktu masuk tahap ini
	Paid  string // harus lunas sebelum masuk tahap ini
	Sold  string // dihitung terjual waktu masuk tahap ini, kosong berarti tahap terakhir
	// Credit adalah tahap yang cuma boleh dilewati kalau tagihan pelanggannya belum lewat batas.
	Credit string
	// Loose berarti boleh mundur walau stoknya sudah keluar, karena yang sudah keluar tidak pernah dipotong lagi.
	Loose bool
	Fee   bool // waktu dibatalkan boleh ada biaya yang tetap ditagih
}

type Line struct {
	Position         int
	Product          uuid.UUID
	Name, Unit       string
	Quantity, Factor money.Qty
	Owned            *money.Qty // jumlah unit yang dipunya, kosong kalau stoknya tidak dihitung
}

// Base adalah jumlahnya dalam satuan dasar.
func (l Line) Base(n money.Qty) (money.Qty, error) {
	v, err := money.MulDiv(int64(n), int64(l.Factor), 1000)
	return money.Qty(v), err
}

// Move adalah satu kali barang bergerak, jumlahnya urut sesuai barisnya.
type Move struct {
	At         time.Time
	Actor      uuid.UUID
	Quantity   []money.Qty
	Care, Lost bool
}

// Moves mengumpulkan baris per kiriman. Barisnya harus sudah urut menurut nomor kirimannya.
type Moves struct {
	All  []Move
	last int16
}

func (m *Moves) Add(seq int16, at time.Time, actor uuid.UUID, n money.Qty, care, lost bool) {
	if seq != m.last {
		m.All, m.last = append(m.All, Move{At: at, Actor: actor, Care: care, Lost: lost}), seq
	}
	x := &m.All[len(m.All)-1]
	x.Quantity = append(x.Quantity, n)
}

// Left adalah sisa tiap baris sesudah dikurangi gerakan yang dihitung.
func (j *Job) Left(moves []Move, counts func(Move) bool) []money.Qty {
	out := make([]money.Qty, len(j.Lines))
	for i, l := range j.Lines {
		out[i] = l.Quantity
		for _, m := range moves {
			if i < len(m.Quantity) && (counts == nil || counts(m)) {
				out[i] -= m.Quantity[i]
			}
		}
		out[i] = max(out[i], 0)
	}
	return out
}

// None berarti tidak ada yang tersisa.
func None(q []money.Qty) bool {
	for _, n := range q {
		if n > 0 {
			return false
		}
	}
	return true
}

type Term struct {
	Name   string
	Amount money.Rupiah
}

type Round struct {
	At           time.Time
	First, Lines int
}

type Deposit struct {
	Amount   money.Rupiah
	Method   string
	Returned *money.Rupiah
}

// Facts adalah catatan khas kategori untuk satu kerjaan.
type Facts struct {
	Rounds                      []Round
	Shipments, Pickups, Returns []Move
	Deposit                     *Deposit
	Class                       *uuid.UUID
	Attended                    []money.Day
	Terms                       []Term
	Revisions                   int
	Origin                      *uuid.UUID
}

// Job adalah kerjaan yang dilihat kamar. Kamar cuma bisa menolak atau mencatat miliknya sendiri, uang dan stoknya tetap di inti.
type Job struct {
	Facts
	ID           uuid.UUID
	Module       string
	Stage        string
	Last         string // tahap terakhir di papannya
	Total, Paid  money.Rupiah
	Start, End   *time.Time
	Hold         *time.Time
	Staff        *uuid.UUID
	Lines        []Line
	Details      map[string]string
	Meetings     int
	Package      bool      // paket beberapa kali datang, tanpa kelas
	Until        money.Day // hari terakhir paketnya boleh dipakai
	Expired      bool
	StockMoved   bool
	Now          time.Time
	Zone         *time.Location
	On           func(module string) bool
	OnSpot       bool // harganya disetujui di tempat, jadi alurnya tidak punya tahap persetujuan sendiri
	SkipConflict bool // jamnya tidak berubah, jadi tidak perlu dicek ulang
}

// Effect adalah yang harus dikerjakan inti sesudah kamar mencatat bagiannya.
type Effect struct {
	To         string // maju sampai tahap ini
	Reset      string // balik ke tahap ini tanpa menggerakkan stok
	Drop       []string
	Start, End *time.Time
	Unschedule bool         // jadwalnya dikosongkan
	Deposit    money.Rupiah // plus berarti jaminan masuk, minus berarti dikembalikan
	Method     string
	Penalty    money.Rupiah
	Reason     string
	Lost       []money.Qty // unit yang tidak pernah balik
	Received   []money.Qty // jumlah yang benar-benar diterima pelanggan
	Made       []Made
}

// Made adalah hasil satu baris produksi. Modalnya ditanggung yang lolos.
type Made struct {
	Position int
	Good     money.Qty
	Cost     *money.Rupiah
}

// Class dan Peak memakai menit sejak tengah malam di zona waktu cabangnya. Hari 0 adalah Minggu.
type Class struct {
	ID         uuid.UUID
	Name       string
	Capacity   int
	Teacher    *uuid.UUID
	Days       []int16
	From, To   int16
	Version    int32
	Members    []uuid.UUID
	Start, End *time.Time // pertemuan terdekat
}

type Peak struct {
	Days     []int16
	From, To int16
	Percent  bool
	Value    int64
}

// Area adalah bagian tempat makan, misalnya Lantai 1 atau Teras, beserta nomor mejanya. Satu nomor cuma ada di satu area.
type Area struct {
	Name   string `json:"name"`
	Tables []int  `json:"tables"`
}

// Setup adalah pengaturan khas satu usaha.
type Setup struct {
	Areas      []Area
	GapMinutes int
	Peaks      []Peak
	Classes    []Class
}

func (s Setup) Class(id uuid.UUID) *Class {
	for i := range s.Classes {
		if s.Classes[i].ID == id {
			return &s.Classes[i]
		}
	}
	return nil
}

/* Perintah yang cuma ada di satu kategori. */

type (
	AddLines struct{ First, Lines int }
	PickUp   struct{ Quantity []money.Qty }
	Ship     struct{ Quantity []money.Qty }
	Receive  struct {
		Quantity []money.Qty
		Reason   string
	}
	HandOver struct {
		Deposit money.Rupiah
		Method  string
	}
	TakeBack struct {
		Quantity   []money.Qty // kosong berarti semuanya
		Lost, Care bool
		Penalty    money.Rupiah
		Method     string
		Reason     string
	}
	CareDone struct{}
	Attend   struct {
		Day   money.Day
		Undo  bool
		Today money.Day
	}
	Revise struct{ Used int }
	// Issue mencatat bahan yang keluar untuk produksi, Finish mengesahkan hasilnya.
	Issue  struct{ Cost []*money.Rupiah }
	Finish struct{ Spoiled money.Qty }

	SetAreas    struct{ Areas []Area }
	SetGap      struct{ Minutes int }
	SetPeaks    struct{ Peaks []Peak }
	SaveClass   struct{ Class }
	RemoveClass struct {
		ID      uuid.UUID
		State   string // trash, restore, atau purge
		Outlet  uuid.UUID
		Version int32
	}
)

// Desk adalah aturan khas satu kategori. Semuanya jalan di dalam transaksi yang sama dengan uang dan stoknya.
type Desk interface {
	Save(ctx context.Context, r Room, old, now *Job) (Effect, error)
	Enter(ctx context.Context, r Room, j *Job, to string) error
	Back(ctx context.Context, r Room, j *Job, to string) error
	Act(ctx context.Context, r Room, j *Job, act any) (Effect, error)
	Cancel(ctx context.Context, r Room, j *Job) error
	Facts(ctx context.Context, r Room, ids []uuid.UUID) (map[uuid.UUID]*Facts, error)
	Setup(ctx context.Context, r Room) (Setup, error)
	Change(ctx context.Context, r Room, change any) error
}

// Plain dipakai kategori yang tidak punya aturan khas di satu bagian.
type Plain struct{}

func (Plain) Save(context.Context, Room, *Job, *Job) (Effect, error) { return Effect{}, nil }
func (Plain) Enter(context.Context, Room, *Job, string) error        { return nil }
func (Plain) Back(context.Context, Room, *Job, string) error         { return nil }
func (Plain) Cancel(context.Context, Room, *Job) error               { return nil }
func (Plain) Setup(context.Context, Room) (Setup, error)             { return Setup{}, nil }
func (Plain) Change(context.Context, Room, any) error                { return NotHere() }
func (Plain) Act(context.Context, Room, *Job, any) (Effect, error)   { return Effect{}, NotHere() }
func (Plain) Facts(context.Context, Room, []uuid.UUID) (map[uuid.UUID]*Facts, error) {
	return nil, nil
}

// NotHere menolak perintah milik kategori lain.
func NotHere() error { return problem.Forbidden }

// Refuse menolak karena aturan usahanya, RefuseField karena isiannya belum benar.
func Refuse(code, message string) error       { return problem.Rule(code, message) }
func RefuseField(field, message string) error { return problem.Field(field, message) }
func Changed(n int64, err error) error        { return workspace.Changed(n, err) }
func Text(n money.Qty, name string) string    { return n.Text() + " " + name }
func Rupiahs(all []Term) (sum money.Rupiah) {
	for _, t := range all {
		sum += t.Amount
	}
	return sum
}
func Same(a, b *time.Time) bool    { return (a == nil) == (b == nil) && (a == nil || a.Equal(*b)) }
func Minutes(t time.Time) int16    { return int16(t.Hour()*60 + t.Minute()) }
func ClockOf(minutes int16) string { return fmt.Sprintf("%02d:%02d", minutes/60, minutes%60) }

// Flow mengembalikan aturan satu papan di kategori itu. ok bernilai false kalau papannya tidak dipakai di sana.
func (s *Set) Flow(id, module string) (Flow, bool) {
	r := s.rooms[id]
	if r == nil {
		return Flow{}, false
	}
	f, ok := r.Flows[module]
	return f, ok
}

// NextSession adalah pertemuan terdekat yang belum selesai sejak satu waktu.
func NextSession(days []int16, from, to int16, since time.Time, zone *time.Location) (start, end *time.Time) {
	today := since.In(zone)
	for n := range 8 {
		at := func(m int16) time.Time {
			return time.Date(today.Year(), today.Month(), today.Day()+n, int(m)/60, int(m)%60, 0, 0, zone)
		}
		s, e := at(from), at(to)
		if e.After(since) && slices.Contains(days, int16(s.Weekday())) {
			return &s, &e
		}
	}
	return nil, nil
}

// Surcharge adalah tambahan harga per satuan. Slot yang cuma sebagian kena jam ramai dihitung per menitnya, dan aturan yang bertumpuk dipakai yang paling besar.
func Surcharge(price money.Rupiah, peaks []Peak, start, end time.Time, zone *time.Location) money.Rupiah {
	length := int64(end.Sub(start).Round(time.Minute) / time.Minute)
	if len(peaks) == 0 || length <= 0 || length > 7*1440 {
		return 0
	}
	value := make([]money.Rupiah, len(peaks))
	for i, x := range peaks {
		value[i] = money.Rupiah(x.Value)
		if x.Percent {
			n, err := money.MulDiv(int64(price), x.Value, 100)
			if err != nil {
				return 0
			}
			value[i] = money.Rupiah(n)
		}
	}
	var all int64
	for m := range length {
		at := start.Add(time.Duration(m) * time.Minute).In(zone)
		day, now, most := int16(at.Weekday()), Minutes(at), money.Rupiah(0)
		for i, x := range peaks {
			if now >= x.From && now < x.To && slices.Contains(x.Days, day) {
				most = max(most, value[i])
			}
		}
		all += int64(most)
	}
	n, err := money.MulDiv(all, 1, length)
	if err != nil {
		return 0
	}
	return money.Rupiah(n)
}

// Moved memeriksa jumlah yang mau digerakkan terhadap sisanya. over adalah baris pertama yang kelebihan.
func Moved(n, left []money.Qty) (over int, ok bool) {
	over = -1
	if len(n) != len(left) {
		return over, false
	}
	any := false
	for i := range n {
		if n[i] < 0 {
			return over, false
		}
		any = any || n[i] > 0
		if n[i] > left[i] && over < 0 {
			over = i
		}
	}
	return over, any
}

// Maybe mengubah tulisan kosong jadi tidak ada.
func Maybe(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// Blank menyiapkan catatan kosong untuk tiap kerjaan yang diminta.
func Blank(ids []uuid.UUID) map[uuid.UUID]*Facts {
	out := make(map[uuid.UUID]*Facts, len(ids))
	for _, id := range ids {
		out[id] = &Facts{}
	}
	return out
}

// GivenBack dan GivenCancel menolak mundur atau batal sesudah ada barang yang diserahkan.
var (
	GivenBack   = problem.Rule("ALREADY_DONE", "Barangnya udah ada yang diserahin, jadi nggak bisa mundur.")
	GivenCancel = problem.Rule("ALREADY_DONE", "Barangnya udah ada yang diserahin. Beresin sisanya dulu.")
)
