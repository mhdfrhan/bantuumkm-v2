//go:build integration

package integration

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/settings"
)

// Harga yang sudah dijual naik paling cepat 30 hari sesudah diumumkan, dan yang memakai dikabari.
func TestPriceRiseNeedsNotice(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	// run menjalankan jadwal server seolah sudah sekian hari kemudian.
	run := func(days int) {
		t.Helper()
		o.svc.Now = func() time.Time { return time.Now().Add(time.Duration(days) * 24 * time.Hour) }
		ctx, stop := context.WithTimeout(context.Background(), 2*time.Second)
		defer stop()
		o.svc.Watch(ctx)
		o.svc.Now = func() time.Time { return o.clock }
	}
	next := func(plan string) (price, start string) {
		settings.Use(nil)
		for _, p := range read[contract.PublicConfig](t, client{ip: newIP()}.do("GET", "/v1/config", "")).Plans {
			if p.Id == plan {
				if p.Next == nil {
					return p.Price1, ""
				}
				return p.Price1, p.Next.Price1
			}
		}
		return "", ""
	}
	raise := m{"harga": m{"1": "179000", "6": "959000", "12": "1699000"}}
	at := func(days int) m {
		return m{"mulai": o.clock.Add(time.Duration(days) * 24 * time.Hour).UTC().Format(time.RFC3339)}
	}

	a.fresh()
	a.no("dilarang", "simpan", "paket", "tumbuh", raise)
	a.no("dilarang", "simpan", "paket", "tumbuh", raise, at(1))
	a.no("dilarang", "simpan", "paket", "tumbuh", raise, at(29))
	// Satu masa saja yang naik tetap naik, walau yang lain turun.
	a.no("dilarang", "simpan", "paket", "tumbuh", m{"harga": m{"1": "100000", "6": "859000", "12": "1500000"}})
	price, later := next("tumbuh")
	is(t, "harganya masih lama", price+later, "159000")

	// Dijadwalkan: kelihatan di halaman Paket, harganya belum berubah, dan pemakainya dikabari sekali.
	user, other := newNews(t, newShop(t, "restoran", 1)), newNews(t, newShop(t, "kelontong", 1))
	read[any](t, user.do("PUT", "~/billing/trial-plan", m{"plan": "tumbuh"}))
	read[any](t, other.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	got[any](a, "simpan", "paket", "tumbuh", raise, at(31))
	price, later = next("tumbuh")
	is(t, "harga lama dan baru", price+" "+later, "159000 179000")
	told := func(n news) int {
		return scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND kind = 'harga_naik'`, n.tenant)
	}
	for range 2 {
		user.sweep(noon())
		other.sweep(noon())
	}
	is(t, "pemakai dikabari sekali", told(user), 1)
	is(t, "bukan pemakai tidak diganggu", told(other), 0)

	// Dibatalkan: pengumumannya hilang dan harganya tidak jadi naik.
	queue := got[[]struct{ ID uuid.UUID }](a, "antrean")
	is(t, "satu antrean", len(queue), 1)
	got[any](a, "putuskan", queue[0].ID, false)
	price, later = next("tumbuh")
	is(t, "batal naik", price+later, "159000")
	run(32)
	price, _ = next("tumbuh")
	is(t, "yang batal tidak terpasang", price, "159000")

	// Pengumuman yang dimundurkan dari luar tidak bisa memotong 30 harinya.
	a.fresh()
	got[any](a, "simpan", "paket", "tumbuh", raise, at(31))
	admin.Exec(context.Background(), `UPDATE backoffice.queue SET starts_at = now() + interval '1 day' WHERE item = 'tumbuh'`)
	run(2)
	price, later = next("tumbuh")
	is(t, "belum 30 hari", price+later, "159000")

	got[any](a, "simpan", "paket", "tumbuh", raise, at(31))
	run(32)
	price, later = next("tumbuh")
	is(t, "sudah berlaku dan pengumumannya hilang", price+later, "179000")

	// Turun boleh langsung. Salah ketik bisa dibalikin hari itu juga, besoknya tidak.
	a.fresh()
	low := got[struct {
		Catatan *uuid.UUID `json:"catatan"`
	}](a, "simpan", "paket", "tumbuh", m{"harga": m{"1": "159000", "6": "859000", "12": "1499000"}})
	price, _ = next("tumbuh")
	is(t, "turun langsung", price, "159000")
	admin.Exec(context.Background(), `UPDATE backoffice.log SET at = at - interval '2 days' WHERE id = $1`, low.Catatan)
	a.no("dilarang", "kembalikan", low.Catatan, false)

	// Fitur tambahan: isi yang dikecilkan sama dengan harga naik. Jasa boleh langsung.
	a.no("dilarang", "simpan", "tambahan", "staff5", m{"harga": "990000"})
	a.no("dilarang", "simpan", "tambahan", "staff5", m{"isi": 1})
	got[any](a, "simpan", "tambahan", "setup", m{"harga": "175000"})
}
