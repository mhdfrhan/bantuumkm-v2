// Package money menghitung uang dan jumlah barang tanpa pecahan float.
//
// Aturannya sama persis dengan packages/data/src/harga.ts dan hitung.ts. contracts/hitungan.json menguji keduanya.
package money

import (
	"errors"
	"math/big"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// Rupiah selalu bulat. Qty dihitung per seribu, jadi 0,25 kg adalah 250.
type (
	Rupiah int64
	Qty    int64
)

// Max menjaga angkanya tetap utuh saat dibaca JavaScript.
const Max = 999_999_999_999_999

var (
	ErrFormat   = errors.New("angka tidak bisa dibaca")
	ErrTooLarge = errors.New("angka terlalu besar")
	ErrDiscount = errors.New("potongan salah atau melewati harganya")
	ErrRefund   = errors.New("jumlah retur melewati yang dibeli")

	rupiahText  = regexp.MustCompile(`^\d{1,12}$`)
	qtyText     = regexp.MustCompile(`^\d{1,9}(\.\d{1,3})?$`)
	percentText = regexp.MustCompile(`^\d{1,3}(\.\d{1,2})?$`)
)

func ParseRupiah(s string) (Rupiah, error) {
	if !rupiahText.MatchString(s) {
		return 0, ErrFormat
	}
	n, err := strconv.ParseInt(s, 10, 64)
	return Rupiah(n), err
}

func (r Rupiah) String() string { return strconv.FormatInt(int64(r), 10) }

func ParseQty(s string) (Qty, error) {
	if !qtyText.MatchString(s) {
		return 0, ErrFormat
	}
	return thousandths(s)
}

func thousandths(s string) (Qty, error) {
	whole, part, _ := strings.Cut(s, ".")
	n, err := strconv.ParseInt(whole+(part + "000")[:3], 10, 64)
	return Qty(n), err
}

// String menulis bentuk baku tanpa nol di belakang, contoh 0.25.
func (q Qty) String() string {
	sign, n := "", int64(q)
	if n < 0 {
		sign, n = "-", -n
	}
	part := strings.TrimRight(strconv.FormatInt(1000+n%1000, 10)[1:], "0")
	if part != "" {
		part = "." + part
	}
	return sign + strconv.FormatInt(n/1000, 10) + part
}

// MulDiv menghitung a x b / c. Setengah dibulatkan menjauhi nol.
func MulDiv(a, b, c int64) (int64, error) {
	if c <= 0 {
		return 0, errors.New("pembagi harus lebih dari nol")
	}
	x, y := new(big.Int).Mul(big.NewInt(a), big.NewInt(b)), big.NewInt(c)
	negative := x.Sign() < 0
	x.Abs(x).Lsh(x, 1).Add(x, y).Quo(x, y.Lsh(y, 1))
	if !x.IsInt64() || x.Int64() > Max {
		return 0, ErrTooLarge
	}
	if negative {
		return -x.Int64(), nil
	}
	return x.Int64(), nil
}

// Times menghitung harga satuan dikali jumlah.
func (r Rupiah) Times(q Qty) (Rupiah, error) {
	n, err := MulDiv(int64(r), int64(q), 1000)
	return Rupiah(n), err
}

type Discount struct {
	Percent bool
	Value   string
}

// Of mengembalikan nilai potongan dari sebuah harga. Tidak pernah lebih besar dari harganya.
func (d *Discount) Of(from Rupiah) (Rupiah, error) {
	if d == nil || d.Value == "" || d.Value == "0" {
		return 0, nil
	}
	if d.Percent {
		if !percentText.MatchString(d.Value) {
			return 0, ErrDiscount
		}
		p, err := thousandths(d.Value)
		if err != nil || p > 100_000 {
			return 0, ErrDiscount
		}
		n, err := MulDiv(int64(from), int64(p), 100_000)
		return Rupiah(n), err
	}
	n, err := ParseRupiah(d.Value)
	if err != nil || n > from {
		return 0, ErrDiscount
	}
	return n, nil
}

// Split membagi potongan sebanding nilai tiap baris. Jumlah bagiannya selalu sama dengan yang dibagi.
// Sisa pembulatan jatuh ke pecahan terbesar, lalu ke baris paling atas.
func Split(amount Rupiah, weights []Rupiah) ([]Rupiah, error) {
	out := make([]Rupiah, len(weights))
	var all Rupiah
	for _, w := range weights {
		if w < 0 || w > Max || all > Max-w {
			return nil, ErrTooLarge
		}
		all += w
	}
	if amount <= 0 || all == 0 {
		return out, nil
	}
	if amount > all {
		return nil, ErrDiscount
	}
	type rest struct {
		line int
		left int64
	}
	rests, missing := make([]rest, len(weights)), amount
	for i, w := range weights {
		whole, left := new(big.Int).QuoRem(new(big.Int).Mul(big.NewInt(int64(amount)), big.NewInt(int64(w))), big.NewInt(int64(all)), new(big.Int))
		out[i], rests[i] = Rupiah(whole.Int64()), rest{i, left.Int64()}
		missing -= out[i]
	}
	slices.SortStableFunc(rests, func(a, b rest) int {
		switch {
		case a.left > b.left:
			return -1
		case a.left < b.left:
			return 1
		}
		return 0
	})
	for _, r := range rests[:missing] {
		out[r.line]++
	}
	return out, nil
}

// Line adalah satu baris nota. Amount diisi kalau pembeli meminta senilai uang tertentu, jadi nilainya pas.
type Line struct {
	Price    Rupiah
	Qty      Qty
	Amount   *Rupiah
	Discount *Discount
}

type NoteLine struct {
	Total Rupiah
	// NoteDiscount adalah bagian baris ini dari diskon satu nota.
	NoteDiscount Rupiah
}

type Note struct {
	Lines    []NoteLine
	Discount Rupiah
	Total    Rupiah
}

// NewNote menghitung seluruh nota. Total selalu sama dengan jumlah barisnya.
func NewNote(lines []Line, discount *Discount) (Note, error) {
	net := make([]Rupiah, len(lines))
	var all Rupiah
	for i, l := range lines {
		if l.Price < 0 || l.Qty < 0 || (l.Amount != nil && *l.Amount < 0) {
			return Note{}, ErrFormat
		}
		gross, err := l.Price.Times(l.Qty)
		if l.Amount != nil {
			gross, err = *l.Amount, nil
		}
		if err != nil {
			return Note{}, err
		}
		cut, err := l.Discount.Of(gross)
		if err != nil {
			return Note{}, err
		}
		net[i] = gross - cut
		if all += net[i]; all > Max {
			return Note{}, ErrTooLarge
		}
	}
	cut, err := discount.Of(all)
	if err != nil {
		return Note{}, err
	}
	parts, err := Split(cut, net)
	if err != nil {
		return Note{}, err
	}
	n := Note{Lines: make([]NoteLine, len(lines)), Discount: cut, Total: all - cut}
	for i := range lines {
		n.Lines[i] = NoteLine{net[i] - parts[i], parts[i]}
	}
	return n, nil
}

// Refund menghitung uang kembali untuk sebagian baris. Dihitung menumpuk, jadi retur sedikit-sedikit tetap pas dengan yang dibayar.
func Refund(total Rupiah, bought, returned, now Qty) (Rupiah, error) {
	if total < 0 || returned < 0 || now <= 0 || bought <= 0 || returned > bought-now {
		return 0, ErrRefund
	}
	after, err := MulDiv(int64(total), int64(returned+now), int64(bought))
	if err != nil {
		return 0, err
	}
	before, err := MulDiv(int64(total), int64(returned), int64(bought))
	return Rupiah(after - before), err
}

// Ratio menghitung a x b x c / (d x e) sekali bulat, untuk takaran yang punya hasil dan susut.
func Ratio(a, b, c, d, e int64) (int64, error) {
	under := new(big.Int).Mul(big.NewInt(d), big.NewInt(e))
	if a < 0 || b < 0 || c < 0 || under.Sign() <= 0 {
		return 0, ErrFormat
	}
	over := new(big.Int).Mul(new(big.Int).Mul(big.NewInt(a), big.NewInt(b)), big.NewInt(c))
	over.Lsh(over, 1).Add(over, under).Quo(over, under.Lsh(under, 1))
	if !over.IsInt64() || over.Int64() > Max {
		return 0, ErrTooLarge
	}
	return over.Int64(), nil
}

// Average meratakan modal: yang lama sekian dengan modal cost, ditambah n senilai value. value minus dipakai waktu barangnya dibalikin.
func Average(cost Rupiah, old Qty, value Rupiah, n Qty) (Rupiah, error) {
	if old+n <= 0 {
		return cost, nil
	}
	x := new(big.Int).Mul(big.NewInt(int64(cost)), big.NewInt(int64(old)))
	x.Add(x, new(big.Int).Mul(big.NewInt(int64(value)), big.NewInt(1000)))
	if x.Sign() <= 0 {
		return 0, nil
	}
	y := big.NewInt(int64(old + n))
	x.Lsh(x, 1).Add(x, y).Quo(x, y.Lsh(y, 1))
	if !x.IsInt64() || x.Int64() > Max {
		return 0, ErrTooLarge
	}
	return Rupiah(x.Int64()), nil
}

// Part adalah nilai sebagian barang, dihitung menumpuk supaya datang sedikit-sedikit tetap pas dengan totalnya.
func Part(total Rupiah, all, until Qty) (Rupiah, error) {
	n, err := MulDiv(int64(total), int64(until), int64(all))
	return Rupiah(n), err
}

// Text menulis rupiah seperti yang dibaca orang, contoh Rp12.500.
func (r Rupiah) Text() string {
	s, sign := r.String(), ""
	if r < 0 {
		s, sign = s[1:], "-"
	}
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "." + s[i:]
	}
	return sign + "Rp" + s
}

// Text menulis jumlah dengan koma, contoh 2,5.
func (q Qty) Text() string { return strings.Replace(q.String(), ".", ",", 1) }

// CeilDiv menghitung a x b / c dan selalu dibulatkan ke atas.
func CeilDiv(a, b, c int64) (int64, error) {
	if a < 0 || b < 0 || c <= 0 {
		return 0, ErrFormat
	}
	x, y := new(big.Int).Mul(big.NewInt(a), big.NewInt(b)), big.NewInt(c)
	x.Add(x, y).Sub(x, big.NewInt(1)).Quo(x, y)
	if !x.IsInt64() || x.Int64() > Max {
		return 0, ErrTooLarge
	}
	return x.Int64(), nil
}
