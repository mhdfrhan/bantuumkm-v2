package billing

import (
	"time"

	"bantuumkm/api/internal/money"
)

// addMonths memajukan bulan tanpa kehilangan tanggal jangkarnya: 31 Jan jadi akhir Feb, lalu balik ke 31 Mar.
// Dihitung di jam usahanya, supaya habisnya selalu di tanggal dan jam yang sama menurut pemiliknya.
func addMonths(from time.Time, months, anchor int, zone *time.Location) time.Time {
	t := from.In(zone)
	first := time.Date(t.Year(), t.Month()+time.Month(months), 1, t.Hour(), t.Minute(), t.Second(), t.Nanosecond(), zone)
	last := time.Date(first.Year(), first.Month()+1, 0, 0, 0, 0, 0, zone).Day()
	return first.AddDate(0, 0, min(anchor, last)-1).UTC()
}

// leftover adalah nilai waktu yang belum kepakai, dibulatkan ke bawah sampai rupiah.
func leftover(price money.Rupiah, from, end, now time.Time) money.Rupiah {
	if now.Before(from) {
		return price
	}
	all, left := int64(end.Sub(from)/time.Second), int64(end.Sub(now)/time.Second)
	if left <= 0 || all <= 0 {
		return 0
	}
	// Dipecah supaya perkaliannya tidak pernah meluap: harga dibagi dulu, sisanya baru dikali.
	p := int64(price)
	return money.Rupiah(p/all*left + p%all*left/all)
}
