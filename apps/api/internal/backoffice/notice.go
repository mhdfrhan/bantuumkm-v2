package backoffice

import (
	"time"

	"bantuumkm/api/internal/platform/dbgen"
)

// noticeDays adalah jarak paling pendek antara harga naik diumumkan dan berlaku.
const noticeDays = 30

// quickUndo memberi waktu buat membetulkan harga yang salah ketik. Sesudahnya, membalikkan ke harga lebih mahal ikut aturan pengumuman.
const quickUndo = 24 * time.Hour

func priceKind(collection string) string {
	return map[string]string{"paket": "plan", "tambahan": "addon"}[collection]
}

// raised menilai apakah pemakainya jadi bayar lebih mahal. Isi yang dikecilkan atau cakupan yang dipersempit dihitung naik juga.
func raised(was, now any) bool {
	switch x := was.(type) {
	case *Plan:
		y := now.(*Plan)
		return y.Prices.One > x.Prices.One || y.Prices.Six > x.Prices.Six || y.Prices.Twelve > x.Prices.Twelve
	case *Addon:
		y := now.(*Addon)
		// Jasa dan yang sekali bayar tidak punya tagihan berikutnya.
		if x.Billing == "jasa" || x.Billing == "sekali" {
			return false
		}
		return int64(y.Price)*int64(max(x.Pack, 1)) > int64(x.Price)*int64(max(y.Pack, 1)) || (y.Price > 0 && (x.Billing != y.Billing || x.Scope != y.Scope))
	}
	return false
}

// needsNotice berarti kenaikan ini harus diumumkan dulu: sudah dijual, atau masih ada yang memakai.
func (d *Desk) needsNotice(collection, item string, was, now any) (bool, error) {
	kind := priceKind(collection)
	if kind == "" || was == nil || now == nil || !raised(was, now) {
		return false, nil
	}
	if p, ok := was.(*Plan); ok && p.OnSale {
		return true, nil
	}
	if a, ok := was.(*Addon); ok && a.OnSale && a.Release == "umum" {
		return true, nil
	}
	return d.PriceInUse(d.ctx, dbgen.PriceInUseParams{Kind: kind, Item: item})
}

func earliest(from time.Time) time.Time { return from.Add(noticeDays * 24 * time.Hour) }

func (d *Desk) tooSoon() error {
	return forbid("Harga yang udah dijual cuma bisa naik paling cepat 30 hari lagi, biar pemakainya sempat siap-siap. Nyalain Berlaku nanti, lalu pilih mulai " + earliest(d.now).Add(24*time.Hour).In(jakarta).Format("02/01/2006") + " atau sesudahnya.")
}

// announce menulis pengumumannya. Pemilik yang memakai dikabari oleh pemeriksa notifikasi, dan halaman Paket menampilkannya.
func (d *Desk) announce(collection, item string, now any, start time.Time) error {
	p := dbgen.SavePriceNoticeParams{Kind: priceKind(collection), Item: item, StartsAt: start, AnnouncedAt: d.now}
	switch x := now.(type) {
	case *Plan:
		p.Price1, p.Price6, p.Price12 = x.Prices.One, &x.Prices.Six, &x.Prices.Twelve
	case *Addon:
		p.Price1 = x.Price
	}
	d.dirty = true
	return d.SavePriceNotice(d.ctx, p)
}

// dropQueue membuang antreannya sekalian pengumumannya.
func (d *Desk) dropQueue(collection, item string) error {
	if err := d.DropQueue(d.ctx, dbgen.DropQueueParams{Collection: collection, Item: item}); err != nil {
		return err
	}
	return d.unannounce(collection, item)
}

func (d *Desk) unannounce(collection, item string) error {
	kind := priceKind(collection)
	if kind == "" {
		return nil
	}
	n, err := d.DropPriceNotice(d.ctx, dbgen.DropPriceNoticeParams{Kind: kind, Item: item})
	d.dirty = d.dirty || n > 0
	return err
}

// approveLater memasang waktunya sesudah disetujui. 30 harinya dihitung dari sekarang, bukan dari waktu diajukan.
func (d *Desk) approveLater(q dbgen.BackofficeQueue) (bool, error) {
	was, now, err := d.queued(q)
	if err != nil {
		return false, err
	}
	need, err := d.needsNotice(q.Collection, q.Item, was, now)
	if err != nil {
		return false, err
	}
	start := d.now
	if q.StartsAt != nil {
		start = *q.StartsAt
	}
	if need && start.Before(earliest(d.now)) {
		start = earliest(d.now)
	}
	if !start.After(d.now) {
		return false, nil
	}
	if need {
		if err = d.announce(q.Collection, q.Item, now, start); err != nil {
			return false, err
		}
	}
	return true, d.QueueApproved(d.ctx, dbgen.QueueApprovedParams{ID: q.ID, StartsAt: start})
}

// announced memastikan kenaikannya memang sudah diumumkan 30 hari dengan harga yang sama.
func (d *Desk) announced(collection, item string, now any) (bool, error) {
	rows, err := d.ListPriceNotices(d.ctx)
	if err != nil {
		return false, err
	}
	for _, n := range rows {
		if n.Kind != priceKind(collection) || n.Item != item || earliest(n.AnnouncedAt).After(d.now) {
			continue
		}
		if x, ok := now.(*Plan); ok {
			return n.Price6 != nil && n.Price12 != nil && x.Prices.One <= n.Price1 && x.Prices.Six <= *n.Price6 && x.Prices.Twelve <= *n.Price12, nil
		}
		return now.(*Addon).Price <= n.Price1, nil
	}
	return false, nil
}
