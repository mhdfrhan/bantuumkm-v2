//go:build integration

package integration

import (
	"net/http/httptest"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
)

func (s shop) charge(c client, more m) *httptest.ResponseRecorder {
	s.t.Helper()
	return s.as(c, "PUT", "~/charges", with(m{"service_rate": 0, "tax_name": "PB1", "tax_rate": 0, "delivery": false, "rounding": 0, "nearest": false, "expected_version": s.business().Version}, more))
}

// charged menulis tambahannya jadi satu baris supaya gampang dibandingkan.
func charged(c *[]money.Charge) string {
	if c == nil {
		return ""
	}
	out := []any{}
	for _, x := range *c {
		out = append(out, x.Kind, x.Amount)
	}
	return row(out...)
}

// Tiap rupiah tambahan harus balik lagi persis waktu barangnya dikembalikan, dan pajak tidak pernah dihitung sebagai hasil jualan.
func TestChargesAtTheTill(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Kopi", "pcs", "12350", "100", m{"cost": "9000"})
	two := func(more m) m { return with(m{"lines": []m{line(p, 0, "2", nil)}}, more) }
	plain := s.sold(sell(two(nil), "cash", "24700", m{"billed": "24700"})).Sale
	is(t, "bawaannya mati", row(plain.Total, plain.Charges == nil), "24700 true")
	want(t, "ongkir belum dinyalakan", s.do("POST", "/sales", sell(two(m{"delivery": "5000"}), "qris", "", nil)), 400, "INVALID_INPUT")

	ok204(t, "aturan", s.charge(s.client, m{"service_rate": 500, "tax_rate": 1000, "delivery": true, "rounding": 500}))
	is(t, "tersimpan", s.business().Charges, contract.ChargeRules{ServiceRate: 500, TaxName: "PB1", TaxRate: 1000, Delivery: true, Rounding: 500})
	q := read[contract.Quote](t, s.do("POST", "/quotes", two(m{"delivery": "5000"})))
	is(t, "kelihatan sebelum bayar", row(q.Total, charged(&q.Charges), q.Due, q.CashDue), "24700 service 1235 delivery 5000 tax 2594 33529 33500")
	want(t, "totalnya tanpa pajak", s.do("POST", "/sales", sell(two(m{"delivery": "5000"}), "cash", "50000", m{"billed": "29700"})), 422, "PRICE_CHANGED")
	want(t, "uangnya pas barangnya saja", s.do("POST", "/sales", sell(two(nil), "cash", "24700", nil)), 422, "NOT_ENOUGH")
	is(t, "yang gagal tidak mengubah stok", s.stock("Kopi"), "98")

	a := s.sold(sell(two(m{"delivery": "5000"}), "cash", "50000", m{"billed": "33500"}))
	is(t, "tunai dibulatkan", row(a.Sale.Total, a.Change, charged(a.Sale.Charges)), "33500 16500 service 1235 delivery 5000 tax 2594 rounding -29")
	is(t, "yang lewat QRIS tidak", s.sold(sell(two(m{"delivery": "5000"}), "qris", "", m{"billed": "33529"})).Sale.Total, "33529")
	mixed := s.sold(sell(two(nil), "cash", "20000", m{"payments": []m{{"method": "cash", "amount": "20000"}, {"method": "qris", "amount": "8529"}}})).Sale
	is(t, "bayar campur tidak dibulatkan", charged(mixed.Charges), "service 1235 tax 2594")
	is(t, "isi laci", s.drawer(), 24700+33500+20000)
	r := s.report(s.client, "period=day")
	is(t, "pajak bukan hasil jualan", row(r.Sales, r.CashIn), row(24700+33500+33529+28529-3*2594, 24700+33500+33529+28529))
	is(t, "rinciannya", row(len(r.Charges), r.Charges[0].Kind, r.Charges[0].Amount, r.Charges[1].Amount, r.Charges[2].Amount, r.Charges[3].Name, r.Charges[3].Amount), "4 delivery 10000 -29 3705 PB1 7782")
	s.sameInDetail(s.client, "period=day", r)

	code := read[contract.ReceiptLink](t, s.do("PUT", "/sales/"+a.Sale.Id.String()+"/link", nil)).Code
	open := read[contract.PublicReceipt](t, s.client.do("POST", "/v1/receipts", `{"code":"`+code+`"}`))
	is(t, "nota pembeli", row(open.Total, open.Lines[0].Value, charged(open.Charges), open.Other == nil), "33500 24700 service 1235 delivery 5000 tax 2594 rounding -29 true")

	// Aturannya diganti, nota lama tetap dikembalikan memakai persennya sendiri.
	ok204(t, "ganti aturan", s.charge(s.client, m{"tax_rate": 1500, "tax_name": "PPN"}))
	back := func(n string) contract.Sale {
		return read[contract.Sale](t, s.do("POST", "/sales/"+a.Sale.Id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": n}}, "sellable": true, "reason": "Salah beli"}))
	}
	x, y := back("1"), back("1")
	is(t, "ongkir belum balik", row(x.Total, charged(x.Charges)), "-14253 service -618 tax -1297 rounding 12")
	is(t, "habis pas", x.Total+y.Total, "-33500")
	is(t, "sisa titipannya", scalar[int](t, `SELECT sum(tax)::int FROM sales WHERE tenant_id = $1 AND (id = $2 OR origin_id = $2)`, s.tenant, a.Sale.Id), 0)
	is(t, "isi laci sesudah retur", s.drawer(), 24700+20000)
	s.balanced()
}

// Poin, utang, dan hak sales dihitung dari barangnya saja.
func TestChargesLeaveRightsAlone(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Beras", "kg", "10000", "100", m{"cost": "8000"})
	for _, x := range []string{"poin", "bayar_nanti"} {
		ok204(t, x, s.do("PUT", "~/modules/"+x, m{"enabled": true}))
	}
	ok204(t, "poin", s.rules(s.client, 100, 1000, 12))
	ok204(t, "aturan", s.charge(s.client, m{"service_rate": 1000, "tax_rate": 1000}))
	tini := s.customer("Bu Tini", nil)
	who := m{"lines": []m{line(p, 0, "10", nil)}, "customer_id": tini.Id}
	a := s.sold(sell(who, "credit", "", nil)).Sale
	is(t, "utangnya termasuk pajak", row(a.Total, a.Debt, s.points(tini.Id)), "121000 121000 0")
	passed(t, s.do("POST", "/customers/"+tini.Id.String()+"/payments", m{"amount": "121000", "method": "qris"}))
	is(t, "poin dari barangnya", s.points(tini.Id), 10000)
	b := s.sold(sell(who, "qris", "", m{"points": "10000", "billed": "108900"})).Sale
	is(t, "poin dipotong sebelum pajak", row(b.Total, *b.Points, charged(b.Charges)), "108900 10000 service 9000 tax 9900")
	is(t, "poin baru", s.points(tini.Id), 9000)
	x := read[contract.Sale](t, s.do("POST", "/sales/"+b.Id.String()+"/returns", m{"sellable": true, "reason": "Batal"}))
	is(t, "batal semua", row(x.Total, s.points(tini.Id)), "-108900 10000")
	s.balanced()
}

func TestChargesAttacks(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	p := s.add("Beras", "kg", "10000", "100", nil)
	boss, till := s.hire(t, "Wati", s.role(t, "manager"), s.out), s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	other := newShop(t, "kelontong", 1)
	for name, c := range map[string]client{"manajer": boss.client, "kasir": till.client} {
		want(t, name+" mengatur pajak", s.charge(c, m{"tax_rate": 1000}), 403, "FORBIDDEN")
	}
	want(t, "usaha lain mengatur pajak", s.charge(other.client, m{"tax_rate": 1000}), 404, "NOT_FOUND")
	want(t, "belum masuk", s.charge(client{ip: newIP()}, m{"tax_rate": 1000}), 401, "LOGIN_REQUIRED")
	for name, x := range map[string]m{"pajak minus": {"tax_rate": -1}, "pajak kelewat": {"tax_rate": 1501}, "layanan kelewat": {"service_rate": 2001}, "bulat aneh": {"rounding": 50}, "nama kosong": {"tax_name": " "}} {
		want(t, name, s.charge(s.client, x), 400, "INVALID_INPUT")
	}
	want(t, "versi lama", s.charge(s.client, m{"tax_rate": 1000, "expected_version": s.business().Version + 7}), 409, "VERSION_CONFLICT")
	ok204(t, "aturan", s.charge(s.client, m{"tax_rate": 1000, "delivery": true}))
	for name, x := range map[string]string{"ongkir minus": "-5000", "ongkir pecahan": "500.5", "ongkir raksasa": "999999999"} {
		want(t, name, s.as(till.client, "POST", "/sales", sell(m{"lines": []m{line(p, 0, "1", nil)}, "delivery": x}, "qris", "", nil)), 400, "INVALID_INPUT")
	}
	want(t, "layar mengirim tambahannya sendiri", s.do("POST", "/sales", sell(m{"lines": []m{line(p, 0, "1", nil)}, "charges": []m{}}, "qris", "", nil)), 400, "INVALID_INPUT")
	is(t, "tidak ada nota yang lahir", scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1`, s.tenant), 0)
}

func TestBuyGetFree(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	day := func(n int) string { return time.Now().AddDate(0, 0, n).Format(time.DateOnly) }
	gift := func(buy, free, from, until int) m {
		return m{"buy": buy, "free": free, "from": day(from), "until": day(until)}
	}
	p := s.add("Sabun", "pcs", "5000", "100", m{"gift": gift(2, 1, -2, 2), "cost": "3000"})
	is(t, "tersimpan", row(p.Gift.Buy, p.Gift.Free), "2 1")
	till := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	a := read[contract.SaleResult](t, s.as(till.client, "POST", "/sales", sell(cart(line(p, 0, "7", nil)), "cash", "25000", m{"billed": "25000"}))).Sale
	is(t, "bayar lima bawa tujuh", row(a.Total, a.Lines[0].PriceKind, *a.Lines[0].BilledQuantity, a.Lines[0].Quantity, a.Approver == nil), "25000 gift 5 7 true")
	is(t, "stoknya keluar tujuh", s.stock("Sabun"), "93")
	is(t, "bukan diskon kasir", s.report(s.client, "period=day").Discount, 0)
	back := func(n string) money.Rupiah {
		return read[contract.Sale](t, s.do("POST", "/sales/"+a.Id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": n}}, "sellable": true, "reason": "Rusak"})).Total
	}
	is(t, "retur habis pas", back("3")+back("4"), "-25000")
	is(t, "stoknya balik", s.stock("Sabun"), "100")
	for name, x := range map[string]m{"gratis lebih banyak": gift(1, 2, 0, 1), "nol": gift(0, 0, 0, 1), "tanggal kebalik": gift(2, 1, 1, 0)} {
		want(t, name, s.do("POST", "/products", m{"kind": "goods", "name": name, "base_unit": "pcs", "price": "1000", "gift": x}), 400, "INVALID_INPUT")
	}
	q := s.add("Teh", "pcs", "5000", "100", m{"gift": gift(2, 1, 1, 9)})
	is(t, "belum mulai", s.sold(sell(cart(line(q, 0, "3", nil)), "cash", "15000", nil)).Sale.Total, "15000")
	s.balanced()
}

// Nota yang dicetak waktu internet putus harus sama persis dengan hitungan server, atau menunggu pemilik.
func TestChargesOffline(t *testing.T) {
	k := newTill(t)
	p := k.add("Kopi", "pcs", "12350", "100", nil)
	ok204(t, "aturan", k.charge(k.client, m{"service_rate": 500, "tax_rate": 1000, "delivery": true, "rounding": 500}))
	added := func(tax string) []m {
		return []m{{"kind": "service", "name": "Biaya layanan", "rate": 500, "amount": "1235"}, {"kind": "delivery", "name": "Ongkir", "rate": 0, "amount": "5000"}, {"kind": "tax", "name": "PB1", "rate": 1000, "amount": tax}, {"kind": "rounding", "name": "Pembulatan", "rate": 0, "amount": "-29"}}
	}
	c := k.cashier.client
	is(t, "cocok", k.results(k.send(c, k.paper(p, "2", "12350", "33500", m{"charges": added("2594")}))), "posted")
	is(t, "ada yang dobel jenisnya", k.send(c, k.paper(p, "2", "12350", "33500", m{"charges": append(added("2594")[:3], added("1")[2])})).Code, 400)
	k.seq--
	is(t, "tanpa pajak ditahan", k.results(k.send(c, k.paper(p, "2", "12350", "24700", nil))), "review PRICE_CHANGED")
	// Aturannya diganti sesudah notanya tercetak. Pemilik yang memutuskan, dan yang dicatat angka yang benar-benar dibayar.
	ok204(t, "matikan", k.charge(k.client, m{}))
	is(t, "aturan lama ditahan", k.results(k.send(c, k.paper(p, "2", "12350", "33500", m{"charges": added("2594")}))), "review INVALID_INPUT")
	list := read[contract.ApprovalList](t, k.do("GET", "/approvals", nil))
	for _, x := range list.Items {
		want(t, "kasir menyetujui sendiri", k.as(c, "POST", "/approvals/"+x.Id.String(), m{"approve": true, "note": ""}), 403, "FORBIDDEN")
		passed(t, k.do("POST", "/approvals/"+x.Id.String(), m{"approve": true, "note": ""}))
	}
	is(t, "semuanya tercatat sebesar yang dibayar", scalar[int](t, `SELECT sum(total)::int FROM sales WHERE tenant_id = $1`, k.tenant), 33500+24700+33500)
	is(t, "pajaknya ikut notanya", scalar[int](t, `SELECT sum(tax)::int FROM sales WHERE tenant_id = $1`, k.tenant), 2*2594)
	is(t, "isi laci", k.drawer(), 33500+24700+33500)
}

// Kerjaan memakai pajak dan ongkir. Persennya ikut waktu kerjaannya dicatat.
func TestChargesOnOrders(t *testing.T) {
	s := newShop(t, "laundry_item", 1).open("0")
	coat := s.add("Jas", "pcs", "25000", "", m{"kind": "service"})
	ok204(t, "aturan", s.charge(s.client, m{"service_rate": 1000, "tax_rate": 1100, "delivery": true, "rounding": 1000}))
	base := m{"module": "pekerjaan", "customer": "Bu Sari", "title": "", "lines": []m{line(coat, 0, "3", nil)}}
	o := s.order(with(base, m{"delivery": "7000"}))
	is(t, "tanpa biaya layanan", row(o.Total, charged(o.Charges)), "90250 delivery 7000 tax 8250")
	ok204(t, "pajak naik", s.charge(s.client, m{"tax_rate": 1500}))
	s.next(&o, "discount", m{"discount": m{"kind": "amount", "value": "5000"}})
	is(t, "tetap persen lama", row(o.Total, charged(o.Charges)), "84700 delivery 7000 tax 7700")
	edit := func(more m) m {
		return with(m{"title": "Cuci jas", "customer": "Bu Sari", "lines": []m{line(coat, 0, "3", nil)}}, more)
	}
	s.next(&o, "", edit(m{"delivery": ""}))
	is(t, "ongkirnya dibuang", charged(o.Charges), "tax 7700")
	s.refuse("ongkir sudah dimatikan", o, "", edit(m{"delivery": "9000"}), 400, "INVALID_INPUT")
	s.next(&o, "", edit(m{"total": "80000"}))
	is(t, "harga sepakat sebelum pajak", row(o.Total, o.Extra, charged(o.Charges)), "88800 10000 tax 8800")
	s.refuse("bayar lebih", o, "payments", pay("88801"), 400, "INVALID_INPUT")
	s.refuse("dibulatkan bukan buat kerjaan ini", o, "payments", pay("89000"), 400, "INVALID_INPUT")
	s.next(&o, "payments", pay("88800"))
	s.move(&o, "Hitung tarif", "Konfirmasi", "Kerjakan", "Periksa", "Siap diambil")
	s.next(&o, "pickups", m{"quantities": []string{"3"}})
	r := s.report(s.client, "period=day")
	is(t, "laporan", row(r.Sales, r.CashIn, r.Charges[0].Name, r.Charges[0].Amount), "80000 88800 PB1 8800")
	s.sameInDetail(s.client, "period=day", r)
	s.settled()
}

// Pembeli di meja melihat total yang sama dengan yang ditagih, dan bayar tunai sekaligus dibulatkan.
func TestChargesAtTheTable(t *testing.T) {
	s := newShop(t, "restoran", 1).open("0").grown()
	ok204(t, "aturan", s.charge(s.client, m{"service_rate": 500, "tax_rate": 1000, "rounding": 500}))
	rice := s.add("Nasi goreng", "porsi", "21300", "10", nil)
	passed(t, s.do("PUT", "/table-orders/open", m{"open": true}))
	code := s.tableCodes(1)[1]
	menu := read[contract.TableMenu](t, guest("POST", "/v1/table-menu", m{"code": code}))
	is(t, "aturannya kelihatan", row(menu.Charges.ServiceRate, menu.Charges.TaxRate), "500 1000")
	id := uuid.New()
	want(t, "total tanpa pajak", guest("POST", "/v1/table-orders", tableOrder(code, id, "42600", dish(rice, 2, ""))), 422, "TOTAL_CHANGED")
	sent := read[contract.TableOrderState](t, guest("POST", "/v1/table-orders", tableOrder(code, id, "49203", dish(rice, 2, ""))))
	is(t, "yang dilihat pembeli", sent.Total, "49203")
	want(t, "disetujui dengan harga lama", s.answer(s.client, id, "42600"), 422, "TOTAL_CHANGED")
	done := read[contract.TableOrderResult](t, s.answer(s.client, id, "49203"))
	o := read[contract.Order](t, s.do("GET", "/orders/"+done.OrderId.String(), nil))
	is(t, "tagihannya sama", row(o.Total, charged(o.Charges)), "49203 service 2130 tax 4473")
	s.refuse("bulat lewat QRIS", o, "payments", m{"amount": "49204", "method": "qris"}, 400, "INVALID_INPUT")
	s.next(&o, "payments", pay("49000"))
	is(t, "tunai dibulatkan", row(o.Total, o.Paid, charged(o.Charges)), "49000 49000 service 2130 tax 4473 rounding -203")
	s.settled()
}
