package backoffice

import (
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
)

// Pengeluaran BantuUMKM yang bukan modal satu barang. Tidak pernah dihapus atau diubah, cuma dihentikan atau dibatalkan dengan alasan.

var spendingKinds = []string{"server", "gaji", "layanan", "promosi", "pajak", "lain"}

type Spending struct {
	ID          uuid.UUID    `json:"id"`
	Date        money.Day    `json:"tanggal"`
	Kind        string       `json:"kelompok"`
	Name        string       `json:"nama"`
	Amount      money.Rupiah `json:"jumlah"`
	Note        string       `json:"catatan"`
	Monthly     bool         `json:"tiap_bulan"`
	Until       *money.Day   `json:"sampai"`
	By          string       `json:"oleh"`
	At          time.Time    `json:"dicatat"`
	CancelledAt *time.Time   `json:"dibatalkan"`
	CancelledBy *string      `json:"dibatalkan_oleh"`
	Why         *string      `json:"alasan"`
	// Count dan Total dihitung sampai hari ini.
	Count int          `json:"kali"`
	Total money.Rupiah `json:"total"`
}

// months menyebut tiap bulan yang kena sampai hari ini, misalnya 2026-12. Tanggal 31 di bulan yang pendek jatuh di hari terakhirnya.
func (x Spending) months(today money.Day) (out []string) {
	if x.CancelledAt != nil {
		return nil
	}
	start, err := time.Parse(time.DateOnly, string(x.Date))
	if err != nil {
		return nil
	}
	for n := 0; n == 0 || x.Monthly; n++ {
		last := time.Date(start.Year(), start.Month()+time.Month(n)+1, 0, 0, 0, 0, 0, time.UTC)
		day := money.DayOf(time.Date(last.Year(), last.Month(), min(start.Day(), last.Day()), 0, 0, 0, 0, time.UTC))
		if day > today || (x.Until != nil && day > *x.Until) {
			break
		}
		out = append(out, string(day)[:7])
	}
	return out
}

func (d *Desk) spendings() ([]Spending, error) {
	rows, err := d.ListSpendings(d.ctx)
	if err != nil {
		return nil, err
	}
	today, out := money.Day(d.today()), make([]Spending, 0, len(rows))
	for _, r := range rows {
		x := Spending{ID: r.ID, Date: r.SpentOn, Kind: r.Kind, Name: r.Name, Amount: r.Amount, Note: r.Note, Monthly: r.Monthly, Until: r.LastOn, By: r.MemberName, At: r.At, CancelledAt: r.CancelledAt, CancelledBy: r.CancelledBy, Why: r.CancelReason}
		x.Count = len(x.months(today))
		x.Total = x.Amount * money.Rupiah(x.Count)
		out = append(out, x)
	}
	return out, nil
}

func (d *Desk) spendingList() (any, error) { return d.spendings() }

type spendingInput struct {
	ID      uuid.UUID     `json:"id"`
	Date    string        `json:"tanggal"`
	Kind    string        `json:"kelompok"`
	Name    string        `json:"nama"`
	Amount  *money.Rupiah `json:"jumlah"`
	Note    string        `json:"catatan"`
	Monthly bool          `json:"tiap_bulan"`
}

func (d *Desk) addSpending(in spendingInput) (any, error) {
	f := faults{}
	f.must("nama", in.Name)
	if len([]rune(in.Name)) > 80 {
		f["nama"] = "Paling panjang 80 huruf."
	}
	if in.ID == uuid.Nil {
		return nil, noThing
	}
	if !slices.Contains(spendingKinds, in.Kind) {
		f["kelompok"] = "Pilih salah satu."
	}
	if in.Amount == nil || *in.Amount < 1 || *in.Amount > 1_000_000_000 {
		f["jumlah"] = "Isi Rp1 sampai Rp1.000.000.000."
	}
	day, err := money.ParseDay(in.Date)
	switch {
	case err != nil:
		f["tanggal"] = "Pilih tanggalnya."
	case day > money.Day(d.today()):
		f["tanggal"] = "Catat sesudah uangnya keluar, jadi tanggalnya paling lambat hari ini."
	case day < money.DayOf(d.now.In(jakarta).AddDate(-2, 0, 0)):
		f["tanggal"] = "Paling lama dua tahun ke belakang."
	}
	if err = wrongs(f); err != nil {
		return nil, err
	}
	name, note := cut(in.Name, 80), cut(in.Note, 200)
	n, err := d.InsertSpending(d.ctx, dbgen.InsertSpendingParams{ID: in.ID, SpentOn: day, Kind: in.Kind, Name: name, Amount: *in.Amount, Note: note, Monthly: in.Monthly, MemberID: d.me.ID, MemberName: d.me.Name})
	if err != nil {
		return nil, err
	}
	if n == 0 {
		// Kiriman ulang dari tombol yang sama dianggap berhasil. Isi yang beda dengan nomor yang sama ditolak.
		was, err := d.spending(in.ID)
		if err != nil {
			return nil, err
		}
		if was.Date != day || was.Kind != in.Kind || was.Name != name || was.Amount != *in.Amount || was.Monthly != in.Monthly {
			return nil, forbid("Pengeluaran ini udah kecatat dengan isi lain. Muat ulang halamannya ya.")
		}
		return nil, nil
	}
	text := "Pengeluaran " + name + " " + in.Amount.Text()
	if in.Monthly {
		text += " tiap bulan"
	}
	_, err = d.log(line{menu: "tagihan", action: "tambah", item: in.ID.String(), text: text, reason: note, after: in})
	return nil, err
}

func (d *Desk) spending(id uuid.UUID) (Spending, error) {
	all, err := d.spendings()
	if err != nil {
		return Spending{}, err
	}
	if i := slices.IndexFunc(all, func(x Spending) bool { return x.ID == id }); i >= 0 {
		return all[i], nil
	}
	return Spending{}, noThing
}

// stopSpending menghentikan yang tiap bulan. Bulan yang sudah lewat tetap dihitung.
func (d *Desk) stopSpending(id uuid.UUID) (any, error) {
	x, err := d.spending(id)
	if err != nil {
		return nil, err
	}
	today := money.Day(d.today())
	n, err := d.StopSpending(d.ctx, dbgen.StopSpendingParams{ID: id, LastOn: &today})
	if err != nil {
		return nil, err
	}
	if n == 0 {
		return nil, forbid("Pengeluaran ini nggak bisa dihentikan. Muat ulang halamannya ya.")
	}
	_, err = d.log(line{menu: "tagihan", action: "ubah", item: id.String(), text: "Pengeluaran " + x.Name + " berhenti", after: map[string]any{"sampai": today}})
	return nil, err
}

// cancelSpending buat yang salah catat, jadi laporan bulan lamanya ikut benar.
func (d *Desk) cancelSpending(id uuid.UUID, why string) (any, error) {
	if err := needReason(why); err != nil {
		return nil, err
	}
	x, err := d.spending(id)
	if err != nil {
		return nil, err
	}
	reason := cut(why, 200)
	n, err := d.CancelSpending(d.ctx, dbgen.CancelSpendingParams{ID: id, CancelledBy: &d.me.Name, CancelReason: &reason})
	if err != nil {
		return nil, err
	}
	if n == 0 {
		return nil, forbid("Pengeluaran ini udah dibatalkan.")
	}
	_, err = d.log(line{menu: "tagihan", action: "ubah", item: id.String(), text: "Pengeluaran " + x.Name + " dibatalkan", reason: reason, before: x})
	return nil, err
}
