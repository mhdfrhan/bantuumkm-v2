package money

import (
	"database/sql/driver"
	"encoding/json"
	"math/big"
	"regexp"

	"github.com/jackc/pgx/v5/pgtype"
)

// Cost adalah modal satu satuan, dihitung per seribu rupiah. Rp12.500 per kg jadi Rp12,5 per gram tanpa ada yang hilang.
// Hasilnya baru jadi Rupiah lewat Times, supaya dibulatkan satu kali di akhir.
type Cost int64

const maxCost = Max * 1000

var costText = regexp.MustCompile(`^\d{1,12}(\.\d{1,3})?$`)

func ParseCost(s string) (Cost, error) {
	if !costText.MatchString(s) {
		return 0, ErrFormat
	}
	n, err := thousandths(s)
	return Cost(n), err
}

// CostOf mengubah rupiah bulat jadi modal.
func CostOf(r Rupiah) Cost { return Cost(r) * 1000 }

func (c Cost) String() string { return Qty(c).String() }

// Times adalah modal sekian barang, dibulatkan ke rupiah.
func (c Cost) Times(q Qty) (Rupiah, error) {
	n, err := MulDiv(int64(c), int64(q), 1_000_000)
	return Rupiah(n), err
}

// Scale adalah modal satuan yang isinya sekian satuan dasar, atau modal bahan di satu resep. Belum dibulatkan ke rupiah.
func (c Cost) Scale(q Qty) (Cost, error) {
	n, err := div(big.NewInt(int64(c)), big.NewInt(int64(q)), 1000)
	return Cost(n), err
}

// Ratio adalah c x a / b.
func (c Cost) Ratio(a, b int64) (Cost, error) {
	n, err := div(big.NewInt(int64(c)), big.NewInt(a), b)
	return Cost(n), err
}

// div mengalikan lalu membagi dua angka yang tidak minus. Setengah dibulatkan ke atas.
func div(a, b *big.Int, c int64) (int64, error) {
	if a.Sign() < 0 || b.Sign() < 0 || c <= 0 {
		return 0, ErrFormat
	}
	y := big.NewInt(c)
	x := new(big.Int).Mul(a, b)
	x.Lsh(x, 1).Add(x, y).Quo(x, y.Lsh(y, 1))
	if !x.IsInt64() || x.Int64() > maxCost {
		return 0, ErrTooLarge
	}
	return x.Int64(), nil
}

// Average meratakan modal: yang lama sekian dengan modal cost, ditambah n senilai value. value minus dipakai waktu barangnya dibalikin.
func Average(cost Cost, old Qty, value Rupiah, n Qty) (Cost, error) {
	if old+n <= 0 {
		return cost, nil
	}
	x := new(big.Int).Mul(big.NewInt(int64(cost)), big.NewInt(int64(old)))
	x.Add(x, new(big.Int).Mul(big.NewInt(int64(value)), big.NewInt(1_000_000)))
	if x.Sign() <= 0 {
		return 0, nil
	}
	v, err := div(x, big.NewInt(1), int64(old+n))
	return Cost(v), err
}

func (c Cost) MarshalJSON() ([]byte, error) { return json.Marshal(c.String()) }

func (c *Cost) UnmarshalJSON(b []byte) error {
	n, err := signed(b)
	*c = Cost(n)
	return err
}

func (c *Cost) ScanNumeric(n pgtype.Numeric) error {
	var q Qty
	err := q.ScanNumeric(n)
	*c = Cost(q)
	return err
}

func (c Cost) NumericValue() (pgtype.Numeric, error) { return Qty(c).NumericValue() }

func (c Cost) Value() (driver.Value, error) { return c.String(), nil }
