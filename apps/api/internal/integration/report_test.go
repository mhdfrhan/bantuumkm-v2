//go:build integration

package integration

import (
	"context"
	"fmt"
	"strings"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
)

func (s shop) branch(i int) shop { s.out = s.outlets[i]; return s }

func (s shop) report(c client, query string) contract.Report {
	s.t.Helper()
	r := read[contract.Report](s.t, s.as(c, "GET", "~/report?"+query, nil))
	s.sameInDetail(c, query, r)
	return r
}

// sameInDetail memastikan laporan detail tidak pernah beda dengan laporan biasa. Dipanggil di tiap uji yang membuka laporan.
func (s shop) sameInDetail(c client, query string, r contract.Report) {
	s.t.Helper()
	w := s.as(c, "GET", "~/report/detail?"+query, nil)
	if w.Code == 403 {
		want(s.t, "detail di paket kecil", w, 403, "PLAN_REQUIRED")
		return
	}
	d := read[contract.ReportDetail](s.t, w)
	near := func(what string, a, b money.Rupiah) {
		s.t.Helper()
		// Sewa yang masih jalan bertambah tiap detik, jadi dua permintaan boleh beda sedikit.
		if diff := a - b; diff < -200 || diff > 200 || (diff != 0 && a%100 == 0 && b%100 == 0) {
			s.t.Errorf("detail %s %s: %s, di laporan %s", query, what, a, b)
		}
	}
	near("hasil jualan", d.Total.Sales, r.Sales)
	near("pengeluaran", d.Total.Spent, r.Spent)
	near("tanpa modal", d.Total.WithoutCost, r.WithoutCost)
	is(s.t, "modal sama-sama boleh dilihat", d.Total.Cost != nil, r.Cost != nil)
	var sales, spent, cost, products money.Rupiah
	for _, x := range d.Days {
		sales, spent = sales+x.Sales, spent+x.Spent
		if x.Cost != nil {
			cost += *x.Cost
		}
	}
	near("jumlah harinya", sales, d.Total.Sales)
	near("keluar tiap hari", spent, d.Total.Spent)
	for _, x := range d.Products {
		products += x.Total
		is(s.t, "modal barang", x.Cost != nil, r.Cost != nil)
	}
	if len(r.Top) > 0 && (len(d.Products) == 0 || d.Products[0].Name != r.Top[0].Name) {
		s.t.Error("detail barang paling laku beda", d.Products)
	}
	if r.Cost != nil {
		near("modal", *d.Total.Cost, *r.Cost)
		near("modal tiap hari", cost, *r.Cost)
		var left money.Rupiah
		for _, o := range r.Outlets {
			left += *o.Left
		}
		if len(r.Outlets) == 1 {
			near("sisa", *d.Total.Left, left)
		}
	}
}

func (s shop) zone(name string) {
	s.t.Helper()
	x := s.outlet(s.t, s.out)
	if w := s.do("PUT", "/settings", m{"timezone": name, "opens_at": nil, "closes_at": nil, "devices": []m{{"id": nil, "name": "HP kasir", "printer_mm": nil}}, "expected_version": x.Version}); w.Code != 204 {
		s.t.Fatal(w.Code, w.Body)
	}
}

// row menulis beberapa nilai dengan spasi di antaranya.
func row(v ...any) string { return strings.TrimSpace(fmt.Sprintln(v...)) }

func rp(r *money.Rupiah) money.Rupiah {
	if r == nil {
		return -999
	}
	return *r
}

// Selesainya Fase 4: angka dua cabang cocok dengan notanya.
// Bandingin cabang mulai dari Tumbuh. Jumlah cabang waktu daftar menentukan paket masa cobanya.
func TestCompareOutletsByPlan(t *testing.T) {
	for _, c := range []struct {
		plan    string
		outlets int
		open    bool
	}{{"mulai", 1, false}, {"tumbuh", 3, true}, {"maju", 5, true}} {
		s := newShop(t, "kelontong", c.outlets)
		is(t, "paket coba", scalar[string](t, `SELECT v.plan FROM subscriptions b JOIN plan_versions v ON v.id = b.plan_version_id WHERE b.tenant_id = $1`, s.tenant), c.plan)
		for _, o := range s.report(s.client, "period=day").Outlets {
			is(t, "bandingin cabang di "+c.plan, o.Notes != nil, c.open)
		}
	}
}

func TestReportMatchesTheNotes(t *testing.T) {
	s := newShop(t, "kelontong", 5)
	a, b := s.branch(0), s.branch(1)
	b.zone("Asia/Jayapura")
	a, b = a.open("100000"), b.open("50000")
	tea := a.add("Teh", "pcs", "5000", "100", m{"cost": "3000"})
	rice := b.add("Beras", "kg", "16000", "50", m{"cost": "14000"})
	free := b.add("Titipan", "pcs", "2000", "50", nil)

	first := a.sold(sell(cart(line(tea, 0, "4", nil)), "cash", "20000", nil)).Sale
	a.sold(sell(m{"lines": []m{line(tea, 0, "2", nil)}, "discount": m{"kind": "amount", "value": "1000"}}, "qris", "", nil))
	read[contract.Sale](t, a.do("POST", "/sales/"+first.Id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": "1"}}, "sellable": true, "reason": "Salah ambil"}))
	b.sold(sell(cart(line(rice, 0, "2.5", nil), line(free, 0, "3", nil)), "cash", "50000", nil))
	read[contract.Expense](t, a.do("POST", "/expenses", m{"description": "Listrik", "category": "Listrik", "amount": "3000", "method": "cash"}))
	wrong := read[contract.Expense](t, b.do("POST", "/expenses", m{"description": "Salah catat", "category": "Listrik", "amount": "7000", "method": "cash"}))
	read[contract.Expense](t, b.do("POST", "/expenses/"+wrong.Id.String()+"/cancel", m{"reason": "Salah catat"}))
	read[contract.Product](t, b.do("POST", "/products/"+rice.Id.String()+"/damage", m{"quantity": "1", "reason": "Tumpah"}))

	all := s.report(s.client, "period=day")
	is(t, "penjualan semua", all.Sales, 15000+9000+46000)
	is(t, "sama dengan jumlah notanya", all.Sales, scalar[int](t, `SELECT sum(total)::bigint FROM sales WHERE tenant_id = $1`, s.tenant))
	is(t, "uang masuk", all.CashIn, 70000)
	is(t, "uang keluar", all.CashOut, 3000)
	is(t, "modal", rp(all.Cost), 3*3000+2*3000+35000)
	is(t, "tanpa modal", row(all.MissingCost, all.WithoutCost), "1 6000")
	is(t, "hilang", rp(all.Lost), 14000)
	is(t, "diskon", all.Discount, 1000)
	var sales, left, spent money.Rupiah
	notes := 0
	for i, o := range all.Outlets {
		one := s.report(s.client, "period=day&outlet_id="+o.Id.String())
		is(t, o.Name+" sendirian", row(one.Sales, one.Spent, rp(one.Outlets[0].Left)), row(o.Sales, o.Spent, rp(o.Left)))
		is(t, o.Name+" cocok dengan notanya", o.Sales, scalar[int](t, `SELECT coalesce(sum(total), 0)::bigint FROM sales WHERE tenant_id = $1 AND outlet_id = $2`, s.tenant, s.outlets[i]))
		sales, left, spent, notes = sales+o.Sales, left+*o.Left, spent+o.Spent, notes+*o.Notes
	}
	is(t, "jumlah cabang", row(sales, spent, notes), row(all.Sales, all.Spent, 3))
	is(t, "jumlah sisa cabang", left, all.Sales-all.WithoutCost-*all.Cost-all.Spent-*all.Lost)
	is(t, "barang terlaris", row(all.Top[0].Name, all.Top[0].Total), "Beras 40000")

	home := func(period string) contract.Overview {
		return read[contract.Overview](t, s.do("GET", "~/overview?period="+period, nil))
	}
	for _, period := range []string{"day", "week", "month"} {
		x := home(period)
		var sum money.Rupiah
		for _, y := range x.Trend {
			sum += y.Amount
		}
		is(t, "beranda "+period, row(x.Income.Amount, sum, *x.SalesToday), "70000 70000 3")
	}

	// Batas harinya ikut jam cabang masing-masing, bukan jam server dan bukan jam HP.
	ctx := context.Background()
	for i, out := range []uuid.UUID{a.out, b.out} {
		shift := func(minutes int) {
			if _, err := admin.Exec(ctx, `UPDATE sales s SET created_at = day_start(o.timezone, 0) + make_interval(mins => $3) FROM outlets o WHERE o.id = s.outlet_id AND s.tenant_id = $1 AND s.outlet_id = $2`, s.tenant, out, minutes); err != nil {
				t.Fatal(err)
			}
		}
		at := "&outlet_id=" + out.String()
		shift(1)
		is(t, row("semenit sesudah tengah malam di cabang ", i), s.report(s.client, "period=day"+at).Sales, []int{24000, 46000}[i])
		shift(-1)
		is(t, row("semenit sebelum tengah malam di cabang ", i), s.report(s.client, "period=day"+at).Sales, 0)
		is(t, "tetap ada di 7 hari", s.report(s.client, "period=week"+at).Sales, []int{24000, 46000}[i])
		x := read[contract.Overview](t, s.do("GET", "~/overview?period=week"+at, nil))
		is(t, "masuk batang kemarin", x.Trend[5].Amount, []int{24000, 46000}[i])
		is(t, "hari ini kosong", row(x.Trend[6].Amount, *x.SalesToday), "0 0")
		is(t, "pembanding kemarin", read[contract.Overview](t, s.do("GET", "~/overview?period=day"+at, nil)).Income.Previous, []int{24000, 46000}[i])
	}
}

// Uang jaminan galon masih milik pelanggan, jadi tidak boleh terlihat sebagai pemasukan.
func TestDepositIsNotIncome(t *testing.T) {
	s := newShop(t, "depot", 1).open("0")
	tini := read[contract.Customer](t, s.do("POST", "~/customers", m{"name": "Bu Tini"}))
	if w := s.do("POST", "/container-moves", m{"customer_id": tini.Id, "name": "Galon", "given": 1, "back": 0, "lost": 0, "deposit": "40000", "method": "cash"}); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	x, home := s.report(s.client, "period=day"), read[contract.Overview](t, s.do("GET", "~/overview?period=day", nil))
	is(t, "laporan dan beranda", row(x.Sales, x.CashIn, x.Outlets[0].Sales, home.Income.Amount, *home.SalesToday), "0 0 0 0 0")
}

func TestReportShowsOnlyWhatTheRoleMay(t *testing.T) {
	s := newShop(t, "kelontong", 5)
	a, b := s.branch(0).open("0"), s.branch(1).open("0")
	tea, rice := a.add("Teh", "pcs", "5000", "9", m{"cost": "3000", "low_stock": "20"}), b.add("Beras", "kg", "16000", "9", m{"cost": "14000"})
	a.sold(sell(cart(line(tea, 0, "1", nil)), "cash", "5000", nil))
	b.sold(sell(cart(line(rice, 0, "1", nil)), "cash", "16000", nil))
	manager, cashier := s.hire(t, "Mira", s.role(t, "manager"), a.out), s.hire(t, "Rina", s.role(t, "cashier"), a.out)

	x := s.report(manager.client, "period=day")
	is(t, "manajer cuma cabangnya", row(len(x.Outlets), x.Sales), "1 5000")
	if s.outlets[0] != x.Outlets[0].Id {
		t.Error("cabang orang lain ikut")
	}
	blind := read[contract.Created](t, s.do("POST", "~/roles", m{"name": "Pencatat", "description": "", "modules": m{"laporan": "view", "ringkasan": "view", "karyawan": "view", "pembelian": "view"}, "specials": []string{}, "max_discount_pct": 0})).Id
	clerk := s.hire(t, "Sari", blind, a.out)
	w := s.as(clerk.client, "GET", "~/report?period=day", nil)
	for _, key := range []string{`"cost"`, `"left"`, `"lost"`, `"wages_in_cost"`} {
		if strings.Contains(w.Body.String(), key) {
			t.Errorf("modal bocor lewat %s: %s", key, w.Body)
		}
	}
	home := s.as(clerk.client, "GET", "~/overview?period=day", nil)
	for _, key := range []string{`"income"`, `"drawer"`, `"sales_today"`, `"debt"`, "Teh"} {
		if strings.Contains(home.Body.String(), key) {
			t.Errorf("beranda membocorkan %s: %s", key, home.Body)
		}
	}
	mine := read[contract.Overview](t, s.as(cashier.client, "GET", "~/overview?period=day", nil))
	is(t, "laci kasir", rp(mine.Drawer), 5000)
	if mine.Income != nil || mine.Debt != nil {
		t.Error("kasir melihat omzet")
	}
	want(t, "cabang lain", s.as(manager.client, "GET", "~/report?period=day&outlet_id="+b.out.String(), nil), 404, "NOT_FOUND")
	want(t, "beranda cabang lain", s.as(cashier.client, "GET", "~/overview?period=day&outlet_id="+b.out.String(), nil), 404, "NOT_FOUND")
	want(t, "laporan dari kasir", s.as(cashier.client, "GET", "~/report?period=day", nil), 403, "FORBIDDEN")
	want(t, "periode ngawur", s.do("GET", "~/report?period=year", nil), 400, "INVALID_INPUT")
	want(t, "cabang ngawur", s.do("GET", "~/report?period=day&outlet_id=x", nil), 400, "INVALID_INPUT")
	is(t, "stok tipis", read[contract.Overview](t, s.do("GET", "~/overview?period=day", nil)).LowStock[0].Name, "Teh")

	// Yang memegang satu cabang tidak melihat kejadian cabang lain atau setingkat usaha, dan harga belinya tidak ikut.
	read[contract.Purchase](t, a.do("POST", "/purchases", m{"supplier": "Pak Teh", "lines": []m{{"product_id": tea.Id, "quantity": "2", "total": "77777"}}}))
	log := s.as(clerk.client, "GET", "~/activity", nil).Body.String()
	if !strings.Contains(log, "Pesan ke Pak Teh") || strings.Contains(log, "77.777") || strings.Contains(log, "Tambah peran") || strings.Contains(log, "Beras") {
		t.Error("aktivitas:", log)
	}
	if all := s.do("GET", "~/activity", nil).Body.String(); !strings.Contains(all, "77.777") || !strings.Contains(all, "Tambah peran Pencatat") || !strings.Contains(all, "Beras") || strings.Contains(all, "Perubahan lain") {
		t.Error("aktivitas pemilik:", all)
	}
}
