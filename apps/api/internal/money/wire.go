package money

import (
	"database/sql/driver"
	"encoding/json"
	"errors"
	"math/big"
	"time"

	"github.com/jackc/pgx/v5/pgtype"
)

// Uang dan jumlah dikirim sebagai teks, supaya tidak ada program di tengah jalan yang mengubahnya jadi pecahan float.

func (r Rupiah) MarshalJSON() ([]byte, error) { return json.Marshal(r.String()) }

func (q Qty) MarshalJSON() ([]byte, error) { return json.Marshal(q.String()) }

func (r *Rupiah) UnmarshalJSON(b []byte) error {
	n, err := signed(b)
	*r = Rupiah(n / 1000)
	if n%1000 != 0 {
		return ErrFormat
	}
	return err
}

func (q *Qty) UnmarshalJSON(b []byte) error {
	n, err := signed(b)
	*q = Qty(n)
	return err
}

// signed cuma membaca angka yang ditulis server sendiri. Isian orang selalu lewat ParseRupiah dan ParseQty.
func signed(b []byte) (int64, error) {
	var s string
	if err := json.Unmarshal(b, &s); err != nil {
		return 0, err
	}
	sign := int64(1)
	if len(s) > 1 && s[0] == '-' {
		sign, s = -1, s[1:]
	}
	if len(s) == 0 || len(s) > 20 {
		return 0, ErrFormat
	}
	for i, c := range s {
		if c != '.' && (c < '0' || c > '9') || c == '.' && (i == 0 || len(s)-i > 4) {
			return 0, ErrFormat
		}
	}
	n, err := thousandths(s)
	return sign * int64(n), err
}

func (q *Qty) ScanNumeric(n pgtype.Numeric) error {
	if !n.Valid || n.NaN || n.InfinityModifier != pgtype.Finite {
		return errors.New("jumlah di database tidak terbaca")
	}
	x, ten := new(big.Int).Set(n.Int), big.NewInt(10)
	for e := n.Exp + 3; e != 0; {
		if e > 0 {
			x.Mul(x, ten)
			e--
			continue
		}
		rest := new(big.Int)
		if x.QuoRem(x, ten, rest); rest.Sign() != 0 {
			return errors.New("jumlah di database lebih dari tiga angka di belakang koma")
		}
		e++
	}
	if !x.IsInt64() {
		return ErrTooLarge
	}
	*q = Qty(x.Int64())
	return nil
}

func (q Qty) NumericValue() (pgtype.Numeric, error) {
	return pgtype.Numeric{Int: big.NewInt(int64(q)), Exp: -3, Valid: true}, nil
}

// Value dipakai waktu tipe kolomnya buatan sendiri, yang tidak dikenal pgx.
func (q Qty) Value() (driver.Value, error) { return q.String(), nil }

// Day adalah satu tanggal di kalender cabang, contoh 2026-12-24. Bisa langsung dibandingkan sebagai teks.
type Day string

const dayLayout = "2006-01-02"

func ParseDay(s string) (Day, error) {
	t, err := time.Parse(dayLayout, s)
	if err != nil || t.Year() < 2000 || t.Year() > 2200 {
		return "", ErrFormat
	}
	return Day(s), nil
}

func DayOf(t time.Time) Day { return Day(t.Format(dayLayout)) }

// Next maju seminggu atau sebulan. Tanggal 31 di bulan yang pendek jatuh di hari terakhirnya, bukan meloncat ke bulan berikutnya.
func (d Day) Next(month bool) Day {
	t, _ := time.Parse(dayLayout, string(d))
	if !month {
		return DayOf(t.AddDate(0, 0, 7))
	}
	last := time.Date(t.Year(), t.Month()+2, 0, 0, 0, 0, 0, time.UTC)
	return DayOf(time.Date(last.Year(), last.Month(), min(t.Day(), last.Day()), 0, 0, 0, 0, time.UTC))
}

func (d *Day) ScanDate(v pgtype.Date) error {
	if !v.Valid || v.InfinityModifier != pgtype.Finite {
		return ErrFormat
	}
	*d = DayOf(v.Time)
	return nil
}

func (d Day) DateValue() (pgtype.Date, error) {
	t, err := time.Parse(dayLayout, string(d))
	return pgtype.Date{Time: t, Valid: true}, err
}
