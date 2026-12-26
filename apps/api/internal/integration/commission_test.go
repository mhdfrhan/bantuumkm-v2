//go:build integration

package integration

import (
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func (s shop) commissionRules(c client, rules ...m) *httptest.ResponseRecorder {
	s.t.Helper()
	if rules == nil {
		rules = []m{}
	}
	return s.as(c, "PUT", "~/commission-rules", m{"rules": rules, "expected_version": s.business().Version})
}

// grown memindah masa coba ke Tumbuh, tempat komisi berada.
func (s shop) grown() shop {
	s.t.Helper()
	read[any](s.t, s.do("PUT", "~/billing/trial-plan", m{"plan": "tumbuh"}))
	return s
}

func (s shop) sellAs(k worker, p contract.Product, n, money string) contract.Sale {
	s.t.Helper()
	return read[contract.SaleResult](s.t, s.as(k.client, "POST", "/sales", sell(cart(line(p, 0, n, nil)), "cash", money, nil))).Sale
}

func (s shop) commissions(c client) contract.CommissionList {
	s.t.Helper()
	return read[contract.CommissionList](s.t, s.as(c, "GET", "/commissions", nil))
}

// owed membaca komisi satu orang, sekalian memastikan saldonya tidak pernah beda dari jumlah catatannya.
func (s shop) owed(id uuid.UUID) string {
	s.t.Helper()
	is(s.t, "saldo komisi yang beda dari catatannya", scalar[int](s.t, `SELECT count(*) FROM commission_balances b WHERE b.tenant_id = $1
		AND b.balance <> (SELECT coalesce(sum(amount), 0) FROM commission_entries e WHERE e.tenant_id = b.tenant_id AND e.outlet_id = b.outlet_id AND e.member_id = b.member_id)`, s.tenant), 0)
	for _, x := range s.commissions(s.client).People {
		if x.Id == id {
			return x.Balance.String()
		}
	}
	return "tidak ada"
}

func (s shop) payCommission(c client, id uuid.UUID, balance, method string) *httptest.ResponseRecorder {
	s.t.Helper()
	return s.as(c, "POST", "/commissions/"+id.String()+"/payments", m{"balance": balance, "method": method})
}

func (s shop) giveBack(id uuid.UUID, n string) {
	s.t.Helper()
	read[contract.Sale](s.t, s.do("POST", "/sales/"+id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": n}}, "sellable": true, "reason": "Salah beli"}))
}

// Nota kasir: dari uang yang benar-benar dibayar, aturan paling khusus yang menang, dan retur menurunkannya persis.
func TestCommissionSales(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0").grown().turnOn("bayar_nanti")
	beras, kopi := s.add("Beras", "kg", "33333", "100", nil), s.add("Kopi", "pcs", "2000", "100", nil)
	budi, tono := s.hire(t, "Budi", s.role(t, "cashier"), s.out), s.hire(t, "Tono", s.role(t, "cashier"), s.out)
	want(t, "fiturnya mati", s.do("GET", "/commissions", nil), 403, "FORBIDDEN")
	want(t, "aturan waktu fiturnya mati", s.commissionRules(s.client, m{"source": "sale", "percent_bp": 1000}), 422, "FEATURE_OFF")
	s.grown().turnOn("komisi")
	early := s.sellAs(budi, beras, "1", "33333")
	ok204(t, "aturan", s.commissionRules(s.client,
		m{"source": "sale", "percent_bp": 1000},
		m{"source": "sale", "staff_id": tono.id, "percent_bp": 500},
		m{"source": "sale", "product_id": kopi.Id, "amount": "700"},
		m{"source": "sale", "product_id": kopi.Id, "staff_id": tono.id, "amount": "5000"}))
	is(t, "nota sebelum ada aturan", s.owed(budi.id), "0")
	s.giveBack(early.Id, "1")
	is(t, "retur nota lama tidak bikin minus", s.owed(budi.id), "0")

	a := s.sellAs(budi, beras, "3", "99999")
	is(t, "10 persen dibulatkan ke bawah", s.owed(budi.id), "9999")
	s.sellAs(budi, kopi, "3", "6000")
	is(t, "rupiah tiap barang mengalahkan yang buat semua", s.owed(budi.id), "12099")
	s.sellAs(tono, beras, "1", "33333")
	is(t, "aturan orangnya", s.owed(tono.id), "1666")
	s.sellAs(tono, kopi, "1", "2000")
	is(t, "tidak pernah lebih dari harga barangnya", s.owed(tono.id), "3666")
	s.sold(sell(cart(line(beras, 0, "1", nil)), "cash", "33333", nil))
	is(t, "jualan pemilik tidak dihitung", s.owed(s.overview(t).MembershipId), "tidak ada")

	s.giveBack(a.Id, "1")
	is(t, "retur satu", s.owed(budi.id), "8766")
	s.giveBack(a.Id, "2")
	is(t, "retur semuanya", s.owed(budi.id), "2100")

	// Aturan baru cuma berlaku buat nota sesudahnya, juga waktu nota lamanya dihitung ulang.
	b := s.sellAs(budi, beras, "2", "66666")
	ok204(t, "ganti aturan", s.commissionRules(s.client, m{"source": "sale", "percent_bp": 5000}))
	is(t, "yang sudah masuk tidak berubah", s.owed(budi.id), "8766")
	s.giveBack(b.Id, "1")
	is(t, "dihitung ulang pakai aturan lamanya", s.owed(budi.id), "5433")

	// Utang: baru dihitung waktu lunas, pakai aturan waktu dijual.
	tini := s.customer("Bu Tini", nil)
	read[contract.SaleResult](t, s.as(budi.client, "POST", "/sales", sell(m{"lines": []m{line(kopi, 0, "10", nil)}, "customer_id": tini.Id}, "credit", "", nil)))
	is(t, "belum dibayar", s.owed(budi.id), "5433")
	ok204(t, "hapus semua aturan", s.commissionRules(s.client))
	due := func(n string) {
		read[contract.Customer](t, s.do("POST", "/customers/"+tini.Id.String()+"/payments", m{"amount": n, "method": "cash"}))
	}
	due("19999")
	is(t, "kurang serupiah", s.owed(budi.id), "5433")
	due("1")
	is(t, "lunas", s.owed(budi.id), "15433")
	s.sellAs(budi, kopi, "1", "2000")
	is(t, "tanpa aturan tidak ada komisi", s.owed(budi.id), "15433")
	s.balanced()
}

// Kerjaan: masuk waktu beres dan lunas, ikut hilang waktu dibuka lagi, dan tidak pernah dua kali.
func TestCommissionWork(t *testing.T) {
	s := newShop(t, "barber", 1).open("0").grown().turnOn("komisi")
	cut, wax := s.add("Potong", "orang", "40000", "", m{"kind": "service"}), s.add("Pomade", "pcs", "50000", "20", nil)
	op := s.role(t, "operator")
	budi, tono := s.hire(t, "Budi", op, s.out), s.hire(t, "Tono", op, s.out)
	boss := s.hire(t, "Manda", s.role(t, "manager"), s.out)
	ok204(t, "aturan", s.commissionRules(s.client, m{"source": "work", "percent_bp": 4000}, m{"source": "work", "product_id": wax.Id, "amount": "3000"}, m{"source": "work", "staff_id": tono.id, "percent_bp": 1000}))
	hour := 8
	book := func(who *uuid.UUID, lines ...m) contract.Order {
		hour++
		at := slot(1, hour, 0)
		b := m{"module": "jadwal", "customer": "Ari", "title": "", "lines": lines, "starts_at": at, "ends_at": at.Add(30 * time.Minute)}
		if who != nil {
			b["assignee_id"] = *who
		}
		o := s.order(b)
		s.move(&o, "Cari slot", "Tahan sementara", "Konfirmasi", "Hadir")
		return o
	}
	a := book(&budi.id, line(cut, 0, "1", nil), line(wax, 0, "2", nil))
	s.next(&a, "payments", pay("140000"))
	is(t, "lunas tapi belum beres", s.owed(budi.id), "0")
	s.move(&a, "Selesai")
	is(t, "40 persen potong dan 3.000 tiap pomade", s.owed(budi.id), "22000")

	b := book(&tono.id, line(cut, 0, "1", nil))
	s.move(&b, "Selesai")
	is(t, "beres tapi belum dibayar", s.owed(tono.id), "0")
	s.next(&b, "payments", pay("39999"))
	is(t, "kurang serupiah", s.owed(tono.id), "0")
	s.next(&b, "payments", pay("1"))
	is(t, "lunas", s.owed(tono.id), "4000")

	// Dibuka lagi lalu diselesaikan ulang: turun, lalu naik persis segitu lagi, walau aturannya sudah diganti.
	ok204(t, "ganti aturan", s.commissionRules(s.client, m{"source": "work", "percent_bp": 9000}))
	s.next(&a, "move", m{"to": "Hadir"})
	is(t, "dibuka lagi", s.owed(budi.id), "0")
	s.move(&a, "Selesai")
	is(t, "beres lagi, aturannya tetap yang pertama", s.owed(budi.id), "22000")

	// Belum ada orangnya, lalu dibagi.
	c := book(nil, line(cut, 0, "1", nil))
	s.next(&c, "payments", pay("40000"))
	s.move(&c, "Selesai")
	todo := s.commissions(s.client).Unassigned
	is(t, "muncul di yang belum ada orangnya", []any{len(todo), todo[0].Id}, []any{1, c.Id})
	split := func(k client, id uuid.UUID, version int32, people ...m) *httptest.ResponseRecorder {
		t.Helper()
		return s.as(k, "PUT", "/commission-jobs/"+id.String(), m{"people": people, "expected_version": version})
	}
	part := func(who uuid.UUID, n int) m { return m{"staff_id": who, "percent": n} }
	want(t, "kurang dari 100", split(s.client, c.Id, 1, part(budi.id, 50), part(tono.id, 49)), 400, "INVALID_INPUT")
	want(t, "lebih dari 100", split(s.client, c.Id, 1, part(budi.id, 100), part(tono.id, 100)), 400, "INVALID_INPUT")
	want(t, "minus", split(s.client, c.Id, 1, part(budi.id, 150), part(tono.id, -50)), 400, "INVALID_INPUT")
	want(t, "orangnya dobel", split(s.client, c.Id, 1, part(budi.id, 50), part(budi.id, 50)), 400, "INVALID_INPUT")
	want(t, "orang yang tidak ada", split(s.client, c.Id, 1, part(uuid.New(), 100)), 400, "INVALID_INPUT")
	want(t, "manajer membagi ke dirinya", split(boss.client, c.Id, 1, part(boss.id, 100)), 422, "OWN_COMMISSION")
	want(t, "petugas membagi sendiri", split(budi.client, c.Id, 1, part(budi.id, 100)), 403, "FORBIDDEN")
	want(t, "petugas mengintip pembagian", s.as(budi.client, "GET", "/commission-jobs/"+c.Id.String(), nil), 403, "FORBIDDEN")
	job := read[contract.CommissionJob](t, split(boss.client, c.Id, 1, part(budi.id, 67), part(tono.id, 33)))
	is(t, "bagiannya", []any{job.People[0].Amount, job.People[1].Amount}, []any{"24120", "11880"})
	is(t, "sesudah dibagi", []any{s.owed(budi.id), s.owed(tono.id)}, []any{"46120", "15880"})
	want(t, "versi lama", split(boss.client, c.Id, 1, part(budi.id, 100)), 409, "VERSION_CONFLICT")
	is(t, "sudah ada orangnya", len(s.commissions(s.client).Unassigned), 0)
	read[contract.CommissionJob](t, split(s.client, c.Id, job.Version, part(boss.id, 100)))
	is(t, "pindah semua, tidak ada yang tercecer", []any{s.owed(budi.id), s.owed(tono.id), s.owed(boss.id)}, []any{"22000", "4000", "36000"})
	want(t, "manajer mengubah kerjaan yang ada dirinya", split(boss.client, c.Id, job.Version+1, part(budi.id, 100)), 422, "OWN_COMMISSION")
	s.settled()
}

// Membayar: satu kali, sebesar yang dilihat, tercatat di pengeluaran dan laci, dan bisa dibatalkan tanpa menghapus catatan.
func TestCommissionPay(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("100000").grown().turnOn("komisi")
	p := s.add("Gula", "kg", "10000", "500", nil)
	budi, boss := s.hire(t, "Budi", s.role(t, "cashier"), s.out), s.hire(t, "Manda", s.role(t, "manager"), s.out)
	ok204(t, "aturan", s.commissionRules(s.client, m{"source": "sale", "percent_bp": 1000}))
	a := s.sellAs(budi, p, "20", "200000")
	is(t, "modalnya", s.owed(budi.id), "20000")
	mine := func() contract.CommissionPerson {
		for _, x := range s.commissions(s.client).People {
			if x.Id == budi.id {
				return x
			}
		}
		return contract.CommissionPerson{}
	}
	check := func(c client, id uuid.UUID, n string) *httptest.ResponseRecorder {
		return s.as(c, "POST", "/commissions/"+id.String()+"/check", m{"balance": n})
	}
	want(t, "cek angka lama", check(boss.client, budi.id, "19999"), 422, "COMMISSION_CHANGED")
	want(t, "cek punya sendiri", check(boss.client, boss.id, "0"), 422, "OWN_COMMISSION")
	want(t, "kasir mengecek", check(budi.client, budi.id, "20000"), 403, "FORBIDDEN")
	ok204(t, "cek", check(boss.client, budi.id, "20000"))
	is(t, "tandanya", []any{mine().Check.By, mine().Check.Current}, []any{"Manda", true})

	for name, c := range map[string]client{"manajer": boss.client, "kasir": budi.client} {
		want(t, name+" membayar", s.payCommission(c, budi.id, "20000", "cash"), 403, "FORBIDDEN")
	}
	want(t, "lebih dari haknya", s.payCommission(s.client, budi.id, "2000000", "cash"), 422, "COMMISSION_CHANGED")
	want(t, "minus", s.payCommission(s.client, budi.id, "-20000", "cash"), 422, "COMMISSION_CHANGED")
	want(t, "cara bayar aneh", s.payCommission(s.client, budi.id, "20000", "credit"), 400, "INVALID_INPUT")
	want(t, "yang tidak ada komisinya", s.payCommission(s.client, boss.id, "0", "cash"), 422, "NOTHING_DUE")
	s.sellAs(budi, p, "1", "10000")
	is(t, "tanda ceknya tidak berlaku lagi", mine().Check.Current, false)

	// Enam kali ditekan bersamaan dengan kunci berbeda, lalu diulang dengan kunci yang sama.
	var wg sync.WaitGroup
	var mu sync.Mutex
	paid := 0
	for range 6 {
		wg.Go(func() {
			c := s.client
			c.on = busy()
			w := s.payCommission(c, budi.id, "21000", "cash")
			mu.Lock()
			defer mu.Unlock()
			if w.Code == 204 {
				paid++
			}
		})
	}
	wg.Wait()
	is(t, "cuma sekali terbayar", []any{paid, s.owed(budi.id), s.drawer()}, []any{1, "0", "289000"})
	spent := read[contract.ExpensePage](t, s.do("GET", "/expenses", nil)).Items
	is(t, "pengeluarannya", []any{len(spent), spent[0].Description, spent[0].Category, spent[0].Amount}, []any{1, "Komisi Budi", "Gaji", "21000"})

	// Retur sesudah dibayar bikin minus, dan minusnya dipotong dari komisi berikutnya.
	s.giveBack(a.Id, "5")
	is(t, "minus", s.owed(budi.id), "-5000")
	want(t, "minus tidak bisa dibayar", s.payCommission(s.client, budi.id, "-5000", "cash"), 422, "NOTHING_DUE")
	s.sellAs(budi, p, "12", "120000")
	is(t, "dipotong", s.owed(budi.id), "7000")
	c := s.client
	c.key = uuid.NewString()
	for range 3 {
		ok204(t, "kunci yang sama", s.payCommission(c, budi.id, "7000", "transfer"))
	}
	is(t, "tiga kali tekan, satu pengeluaran", len(read[contract.ExpensePage](t, s.do("GET", "/expenses", nil)).Items), 2)

	cancel := func(c client) *httptest.ResponseRecorder {
		return s.as(c, "POST", "/expenses/"+spent[0].Id.String()+"/cancel", m{"reason": "Salah orang"})
	}
	want(t, "manajer membatalkan bayaran komisi", cancel(boss.client), 422, "OWNER_ONLY")
	was := s.drawer()
	if w := cancel(s.client); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "balik jadi belum dibayar, uangnya balik ke laci", []any{s.owed(budi.id), s.drawer() - was}, []any{"21000", "21000"})
	if w := cancel(s.client); w.Code < 400 {
		t.Error("bayaran yang sama dibatalkan dua kali:", w.Code)
	}
	is(t, "tetap segitu", s.owed(budi.id), "21000")
	kinds := ""
	for _, x := range read[contract.CommissionEntryList](t, s.as(budi.client, "GET", "/commissions/"+budi.id.String(), nil)).Items {
		kinds += string(x.Kind) + " "
	}
	is(t, "semua catatannya masih ada", kinds, "void pay earn take pay earn earn ")

	// Fiturnya mati atau paketnya turun: yang lama tetap bisa dibayar, yang baru tidak dihitung.
	read[any](t, s.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	s.sellAs(budi, p, "10", "100000")
	x := s.commissions(s.client)
	is(t, "tinggal menyelesaikan", []any{x.Stopped, s.owed(budi.id)}, []any{true, "21000"})
	want(t, "aturan baru waktu fiturnya terkunci", s.commissionRules(s.client, m{"source": "sale", "percent_bp": 9000}), 422, "FEATURE_OFF")
	ok204(t, "bayar sisanya", s.payCommission(s.client, budi.id, "21000", "cash"))
	want(t, "sesudah lunas, terkunci", s.do("GET", "/commissions", nil), 403, "FORBIDDEN")
	s.balanced()
}

func TestCommissionAttacks(t *testing.T) {
	s, other := newShop(t, "kelontong", 2).open("0").grown().turnOn("komisi"), newShop(t, "kelontong", 1).open("0").grown().turnOn("komisi")
	p, foreign := s.add("Gula", "kg", "10000", "500", nil), other.add("Gula", "kg", "10000", "5", nil)
	raw := s.add("Tepung", "kg", "1", "5", m{"kind": "ingredient"})
	cashier := s.role(t, "cashier")
	budi, tono := s.hire(t, "Budi", cashier, s.out), s.hire(t, "Tono", cashier, s.out)
	far := s.hire(t, "Manda", s.role(t, "manager"), s.outlets[1])
	near := s.hire(t, "Mira", s.role(t, "manager"), s.out)
	books := s.hire(t, "Keke", s.role(t, "finance"), s.out)
	alien := other.hire(t, "Asing", other.role(t, "cashier"), other.out)
	all := m{"source": "sale", "percent_bp": 1000}
	for name, r := range map[string][]m{
		"nol persen": {{"source": "sale", "percent_bp": 0}}, "minus": {{"source": "sale", "percent_bp": -100}}, "lewat 100 persen": {{"source": "sale", "percent_bp": 10001}},
		"rupiah nol": {{"source": "sale", "amount": "0"}}, "rupiah minus": {{"source": "sale", "amount": "-1"}}, "rupiah pecahan": {{"source": "sale", "amount": "10.5"}}, "rupiah kebesaran": {{"source": "sale", "amount": "10000001"}},
		"dua-duanya": {{"source": "sale", "percent_bp": 100, "amount": "100"}}, "kosong": {{"source": "sale"}}, "sumber aneh": {{"source": "gaji", "percent_bp": 100}},
		"dobel": {all, {"source": "sale", "amount": "100"}}, "karyawan usaha lain": {{"source": "sale", "staff_id": alien.id, "percent_bp": 100}},
		"barang usaha lain": {{"source": "sale", "product_id": foreign.Id, "percent_bp": 100}}, "bahan baku": {{"source": "sale", "product_id": raw.Id, "percent_bp": 100}},
		"pemilik": {{"source": "sale", "staff_id": s.overview(t).MembershipId, "percent_bp": 100}},
	} {
		want(t, "aturan "+name, s.commissionRules(s.client, r...), 400, "INVALID_INPUT")
	}
	want(t, "tambahan yang tidak dikenal", s.do("PUT", "~/commission-rules", m{"rules": []m{}, "expected_version": 1, "balance": "9"}), 400, "INVALID_INPUT")
	is(t, "tidak ada yang tersimpan", len(read[contract.CommissionRuleList](t, s.do("GET", "~/commission-rules", nil)).Items), 0)
	for name, c := range map[string]client{"kasir": budi.client, "manajer": near.client, "keuangan": books.client} {
		want(t, name+" mengatur aturan", s.commissionRules(c, all), 403, "FORBIDDEN")
	}
	want(t, "usaha lain mengatur aturan", s.commissionRules(other.client, all), 404, "NOT_FOUND")
	ok204(t, "aturan", s.commissionRules(s.client, all))
	want(t, "versi lama", s.do("PUT", "~/commission-rules", m{"rules": []m{}, "expected_version": s.business().Version - 1}), 409, "VERSION_CONFLICT")
	s.sellAs(budi, p, "10", "100000")

	see := func(c client) (out []string) {
		for _, x := range s.commissions(c).People {
			out = append(out, x.Name)
		}
		return out
	}
	is(t, "kasir cuma melihat miliknya", []any{see(budi.client), see(tono.client)}, "[[Budi] [Tono]]")
	is(t, "keuangan melihat semua", len(see(books.client)), 5-1)
	want(t, "kasir mengintip punya temannya", s.as(tono.client, "GET", "/commissions/"+budi.id.String(), nil), 404, "NOT_FOUND")
	want(t, "kasir mengintip aturannya", s.as(tono.client, "GET", "~/commission-rules", nil), 403, "FORBIDDEN")
	want(t, "manajer cabang lain", s.as(far.client, "GET", "/commissions", nil), 404, "NOT_FOUND")
	two := s.branch(1)
	want(t, "orang cabang ini dibuka lewat cabang lain", two.as(far.client, "GET", "/commissions/"+budi.id.String(), nil), 404, "NOT_FOUND")
	want(t, "dibayar lewat cabang lain", two.payCommission(s.client, budi.id, "10000", "qris"), 404, "NOT_FOUND")
	want(t, "keuangan menandai dicek", s.as(books.client, "POST", "/commissions/"+budi.id.String()+"/check", m{"balance": "10000"}), 403, "FORBIDDEN")
	want(t, "nota kasir dibagi", s.do("PUT", "/commission-jobs/"+scalar[uuid.UUID](t, `SELECT id FROM commission_sources WHERE tenant_id = $1`, s.tenant).String(), m{"people": []m{{"staff_id": tono.id, "percent": 100}}, "expected_version": 1}), 404, "NOT_FOUND")

	// Catatannya tidak bisa diubah lewat database aplikasi, dan barisnya tidak terlihat dari usaha lain.
	for _, q := range []string{`UPDATE commission_entries SET amount = 1`, `DELETE FROM commission_entries`, `DELETE FROM commission_rules`, `UPDATE commission_rules SET percent_bp = 10000`, `UPDATE commission_sources SET rules_at = now()`, `UPDATE commission_payments SET amount = 1`} {
		if _, err := runtime.Exec(t.Context(), q); err == nil || !strings.Contains(err.Error(), "permission denied") {
			t.Error("boleh dijalankan aplikasi:", q)
		}
	}
	// Orangnya keluar sebelum dibayar: haknya tetap kelihatan dan tetap bisa dibayar.
	if w := s.owner.do("DELETE", s.owner.at("/staff/%s", budi.id), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "masih ada haknya", s.owed(budi.id), "10000")
	ok204(t, "dibayar", s.payCommission(s.client, budi.id, "10000", "qris"))
	is(t, "sesudah itu hilang dari daftar", s.owed(budi.id), "tidak ada")
}
