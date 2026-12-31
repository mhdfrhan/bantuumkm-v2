//go:build integration

package integration

import (
	"testing"
	"time"

	"bantuumkm/api/internal/contract"
	nt "bantuumkm/api/internal/notify"
)

// Janji bayar bon: tanggalnya diperiksa server, yang paling dekat tampil di pelanggan, dan dikabari sekali di harinya.
func TestDebtDue(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 2).open("0").turnOn("bayar_nanti"))
	mira, tukang := n.hire(t, "Mira", n.role(t, "manager"), n.outlets[0]), n.hire(t, "Doni", n.role(t, "operator"), n.outlets[0])
	p := n.add("Minyak", "liter", "18000", "50", nil)
	tini, budi := n.customer("Bu Tini", nil), n.customer("Pak Budi", nil)
	wib := time.FixedZone("WIB", 7*3600)
	in := func(d int) string { return time.Now().In(wib).AddDate(0, 0, d).Format(time.DateOnly) }
	bon := func(who contract.Customer, method string, more m) m {
		return sell(m{"lines": []m{line(p, 0, "1", nil)}, "customer_id": who.Id}, method, "18000", more)
	}
	for _, d := range []string{in(-1), in(400), "2027-02-31", "besok"} {
		want(t, "tanggal "+d, n.do("POST", "/sales", bon(tini, "credit", m{"due_on": d})), 400, "INVALID_INPUT")
	}
	is(t, "yang ditolak tidak tercatat", scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1`, n.tenant), 0)
	is(t, "yang lunas tidak punya janji", n.sold(bon(tini, "cash", m{"due_on": in(3)})).Sale.DueOn == nil, true)
	is(t, "tanpa tanggal tetap boleh", n.sold(bon(tini, "credit", nil)).Sale.DueOn == nil, true)

	due := func(who contract.Customer) string {
		for _, c := range read[contract.CustomerPage](t, n.do("GET", "~/customers", nil)).Items {
			if c.Id == who.Id && c.DebtDueOn != nil {
				return string(*c.DebtDueOn)
			}
		}
		return ""
	}
	is(t, "belum dijanjiin", due(tini), "")
	n.sold(bon(tini, "credit", m{"due_on": in(9)}))
	near := n.sold(bon(tini, "credit", m{"due_on": in(2)})).Sale
	is(t, "tanggalnya balik ke layar", string(*near.DueOn), in(2))
	is(t, "yang paling dekat", due(tini), in(2))
	other := n.sold(bon(budi, "credit", m{"due_on": in(2)})).Sale

	n.sweep(noon())
	is(t, "belum harinya", n.kinds(n.client), "")
	sql(t, `UPDATE sales SET due_on = $1 WHERE id = ANY($2)`, in(0), []any{near.Id, other.Id})
	n.sweep(noon().Add(-9 * time.Hour))
	is(t, "malam tidak diganggu", n.kinds(n.client), "")
	// Yang sudah dilunasi sebelum dikabari tidak ikut ditagih.
	if w := n.do("POST", "/customers/"+budi.Id.String()+"/payments", m{"amount": "18000", "method": "cash"}); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	n.sweep(noon())
	n.sweep(noon())
	x := n.inbox(n.client).Items
	is(t, "sekali saja", row(len(x), x[0].Kind, x[0].Title), row(1, nt.DebtDue, "Bon Bu Tini waktunya dibayar"))
	is(t, "sisanya", valueOf(x[0], "Belum dibayar"), "Rp18.000")
	is(t, "yang ngurus pelanggan tahu, yang tidak ngurus tidak", row(n.kinds(mira.client), "|", n.kinds(tukang.client)), row(nt.DebtDue, "|", ""))
	// Pembayaran memotong bon paling lama dulu. Begitu semuanya lunas, janjinya hilang.
	n.do("POST", "/customers/"+tini.Id.String()+"/payments", m{"amount": "54000", "method": "cash"})
	is(t, "lunas semua", due(tini), "")
}
