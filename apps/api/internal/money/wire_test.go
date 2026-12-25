package money

import (
	"encoding/json"
	"math"
	"math/big"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgtype"
)

func TestWire(t *testing.T) {
	type both struct {
		R Rupiah
		Q Qty
	}
	for _, x := range []both{{0, 0}, {1, 1}, {-7250, -500}, {999_999_999_999, 999_999_999_999}, {-1, 2_500}} {
		raw, err := json.Marshal(x)
		var back both
		if err != nil || json.Unmarshal(raw, &back) != nil || back != x {
			t.Errorf("%+v lewat %s jadi %+v", x, raw, back)
		}
	}
	for _, s := range []string{`12000`, `"1.5"`, `""`, `"-"`, `"1e3"`, `"0x10"`, `" 1"`, `"+1"`, `"--1"`, `"1.2.3"`, `"999999999999999999999999"`, `null1`} {
		var r Rupiah
		if json.Unmarshal([]byte(s), &r) == nil {
			t.Error("rupiah menerima", s, r)
		}
	}
	for _, s := range []string{`1.5`, `"1.2345"`, `".5"`, `"1,5"`, `"NaN"`} {
		var q Qty
		if json.Unmarshal([]byte(s), &q) == nil {
			t.Error("jumlah menerima", s, q)
		}
	}
}

func TestQtyFromDatabase(t *testing.T) {
	for _, c := range []struct {
		n    int64
		exp  int32
		want Qty
	}{{25, -1, 2500}, {2500, -3, 2500}, {5, 0, 5000}, {3, 2, 300_000}, {-15, -1, -1500}, {12_000, -4, 1200}, {0, -9, 0}} {
		var q Qty
		if err := q.ScanNumeric(pgtype.Numeric{Int: big.NewInt(c.n), Exp: c.exp, Valid: true}); err != nil || q != c.want {
			t.Errorf("%d e%d: %d %v, seharusnya %d", c.n, c.exp, q, err, c.want)
		}
	}
	for name, n := range map[string]pgtype.Numeric{
		"kosong": {}, "bukan angka": {NaN: true, Valid: true}, "tak hingga": {InfinityModifier: pgtype.Infinity, Valid: true},
		"empat angka di belakang koma": {Int: big.NewInt(12345), Exp: -4, Valid: true}, "kebesaran": {Int: big.NewInt(math.MaxInt64), Valid: true},
	} {
		var q Qty
		if q.ScanNumeric(n) == nil {
			t.Error("menerima", name, q)
		}
	}
	n, err := Qty(1234).NumericValue()
	var q Qty
	if err != nil || q.ScanNumeric(n) != nil || q != 1234 {
		t.Error("bolak-balik", n, q)
	}
}

func TestDays(t *testing.T) {
	for _, s := range []string{"", "2026-2-1", "2026-02-30", "24-12-2026", "1999-12-31", "2201-01-01", "2026-12-24T00:00:00Z", "2026-12-24 "} {
		if d, err := ParseDay(s); err == nil {
			t.Error("menerima", s, d)
		}
	}
	for _, c := range []struct {
		from  Day
		month bool
		want  Day
	}{{"2027-01-31", true, "2027-02-28"}, {"2028-01-31", true, "2028-02-29"}, {"2026-12-24", true, "2027-01-24"}, {"2026-11-30", true, "2026-12-30"}, {"2026-12-29", false, "2027-01-05"}} {
		if got := c.from.Next(c.month); got != c.want {
			t.Errorf("%s maju jadi %s, seharusnya %s", c.from, got, c.want)
		}
	}
	// Tanggal ikut jam cabangnya. Lewat tengah malam di Jayapura masih kemarin di Jakarta.
	now := time.Date(2026, 12, 24, 16, 30, 0, 0, time.UTC)
	if a, b := DayOf(now.In(time.FixedZone("WIT", 9*3600))), DayOf(now.In(time.FixedZone("WIB", 7*3600))); a != "2026-12-25" || b != "2026-12-24" {
		t.Error(a, b)
	}
	v, err := Day("2026-12-24").DateValue()
	var d Day
	if err != nil || d.ScanDate(v) != nil || d != "2026-12-24" {
		t.Error("bolak-balik", v, d)
	}
	if d.ScanDate(pgtype.Date{}) == nil || d.ScanDate(pgtype.Date{InfinityModifier: pgtype.Infinity, Valid: true}) == nil {
		t.Error("menerima tanggal kosong atau tak hingga")
	}
}
