//go:build integration

package integration

import (
	"fmt"
	"net/http/httptest"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func (s shop) plan(c client) contract.PurchasePlan {
	s.t.Helper()
	return read[contract.PurchasePlan](s.t, s.as(c, "GET", "/purchase-plan", nil))
}

func (s shop) top() shop {
	s.t.Helper()
	if w := s.do("PUT", "~/billing/trial-plan", m{"plan": "maju"}); w.Code != 200 && w.Code != 204 {
		s.t.Fatal(w.Body)
	}
	return s
}

// aged memundurkan semua gerakan stok, seolah-olah penjualannya sudah berjalan sekian hari.
func aged(t *testing.T, s shop, days int) {
	force(t, `UPDATE stock_movements SET created_at = created_at - make_interval(days => $2) WHERE tenant_id = $1`, s.tenant, days)
}

func TestPurchasePlan(t *testing.T) {
	s := newShop(t, "kelontong", 2).open("0")
	if w := s.do("PUT", "~/billing/trial-plan", m{"plan": "tumbuh"}); w.Code >= 300 {
		t.Fatal(w.Body)
	}
	want(t, "paket Tumbuh", s.do("GET", "/purchase-plan", nil), 403, "PLAN_REQUIRED")
	s = s.top()
	tea := s.add("Teh kotak", "pcs", "5000", "100", m{"cost": "3000", "other_units": []m{{"name": "dus", "factor": "24", "price": "110000"}}})
	s.add("Sabun", "pcs", "4000", "10", nil)
	s.branch(1).add("teh KOTAK", "pcs", "5000", "200", nil)
	s.sold(sell(cart(line(tea, 0, "90", nil)), "cash", "450000", nil))
	is(t, "baru laku hari ini belum disarankan", len(s.plan(s.client).Items), 0)
	aged(t, s, 10)
	// 90 dalam 10 hari = 9 sehari. Butuh 9 x 9 - 10 = 71, dan cabang lain kelebihan 200.
	i := s.plan(s.client).Items
	is(t, "cuma yang laku", len(i), 1)
	is(t, "saran bawaan", []string{i[0].Name, i[0].Quantity.String(), i[0].Daily.String(), fmt.Sprint(*i[0].DaysLeft), i[0].Estimate.String(), *i[0].SpareOutlet, i[0].Spare.String()}, []string{"Teh kotak", "71", "9", "1", "213000", scalar[string](t, `SELECT name FROM outlets WHERE id = $1`, s.outlets[1]), "71"})
	rule := func(c client, body m) *httptest.ResponseRecorder {
		return s.as(c, "PUT", "/purchase-plan/products/"+tea.Id.String(), body)
	}
	dus := tea.Units[1].Id
	for name, bad := range map[string]m{"hari kejauhan": {"low_stock": "0", "unit_id": dus, "lead_days": 61}, "hari minus": {"low_stock": "0", "unit_id": dus, "lead_days": -1}, "batas minus": {"low_stock": "-1", "unit_id": dus, "lead_days": 1}, "satuan barang lain": {"low_stock": "0", "unit_id": uuid.New(), "lead_days": 1}} {
		want(t, name, rule(s.client, bad), 400, "INVALID_INPUT")
	}
	if w := rule(s.client, m{"low_stock": "12", "unit_id": dus, "lead_days": 3}); w.Code != 204 {
		t.Fatal(w.Body)
	}
	// 9 x (3 + 7) + 12 - 10 = 92, jadi 4 dus isi 24.
	x := s.plan(s.client)
	is(t, "sesudah diatur", []string{x.Items[0].Quantity.String(), x.Items[0].BuyUnit, x.Items[0].BuyCount.String(), fmt.Sprint(len(x.Rules))}, []string{"96", "dus", "4", "1"})

	stocker := s.hire(t, "Tono", s.role(t, "inventory"), s.out)
	ask := func(c client, body m) *httptest.ResponseRecorder {
		return s.as(c, "POST", "/purchase-requests", body)
	}
	lines := []m{{"product_id": tea.Id, "quantity": "96"}}
	stocker.key = uuid.NewString()
	r := read[contract.PurchaseRequest](t, ask(stocker.client, m{"note": "Hampir habis", "lines": lines}))
	is(t, "ditekan dua kali tetap satu", read[contract.PurchaseRequest](t, ask(stocker.client, m{"note": "Hampir habis", "lines": lines})).Id, r.Id)
	stocker.key = ""
	is(t, "stoknya belum berubah", s.stock("Teh kotak"), "10")
	approve := func(c client, id uuid.UUID, body m) *httptest.ResponseRecorder {
		return s.as(c, "POST", "/purchase-requests/"+id.String()+"/approve", body)
	}
	buy := m{"supplier": "Toko Grosir", "lines": []m{{"product_id": tea.Id, "quantity": "96", "total": "288000"}}}
	want(t, "menyetujui pengajuan sendiri", approve(stocker.client, r.Id, buy), 422, "NOT_ALLOWED")
	soap := s.products()["Sabun"]
	want(t, "barang selundupan", approve(s.client, r.Id, m{"supplier": "X", "lines": []m{{"product_id": soap.Id, "quantity": "1", "total": "1"}}}), 400, "INVALID_INPUT")
	want(t, "barang dobel", approve(s.client, r.Id, m{"supplier": "X", "lines": []m{{"product_id": tea.Id, "quantity": "1", "total": "1"}, {"product_id": tea.Id, "quantity": "1", "total": "1"}}}), 400, "INVALID_INPUT")

	boss := s.hire(t, "Mira", s.role(t, "manager"), s.out)
	done := map[int]int{}
	for _, w := range together(4, func(i int) *httptest.ResponseRecorder {
		if i%2 == 0 {
			return approve(s.client, r.Id, buy)
		}
		return approve(boss.client, r.Id, buy)
	}) {
		done[w.Code]++
	}
	is(t, "disetujui bersamaan", done, map[int]int{200: 1, 422: 3})
	is(t, "belanjaannya satu", scalar[int](t, `SELECT count(*) FROM purchases WHERE tenant_id = $1`, s.tenant), 1)
	x = s.plan(s.client)
	is(t, "yang lagi dipesan bikin sarannya hilang", []string{fmt.Sprint(len(x.Items)), string(x.Requests[0].Status), fmt.Sprint(x.Requests[0].PurchaseId != nil)}, []string{"0", "approved", "true"})
	want(t, "menolak yang udah disetujui", s.do("POST", "/purchase-requests/"+r.Id.String()+"/reject", m{"note": "Nggak jadi"}), 422, "ALREADY_DONE")

	mine := read[contract.PurchaseRequest](t, ask(s.client, m{"note": "", "lines": lines}))
	want(t, "tanpa alasan", s.do("POST", "/purchase-requests/"+mine.Id.String()+"/reject", m{"note": " "}), 400, "INVALID_INPUT")
	want(t, "pengajuan cabang lain", s.branch(1).do("POST", "/purchase-requests/"+mine.Id.String()+"/reject", m{"note": "x"}), 404, "NOT_FOUND")
	want(t, "barang cabang lain", s.branch(1).do("POST", "/purchase-requests", m{"note": "", "lines": lines}), 400, "INVALID_INPUT")
	read[contract.Purchase](t, approve(s.client, mine.Id, buy))
	cashier := s.hire(t, "Kiki", s.role(t, "cashier"), s.out)
	for name, w := range map[string]*httptest.ResponseRecorder{"kasir mengajukan": ask(cashier.client, m{"note": "", "lines": lines}), "kasir mengatur": rule(cashier.client, m{"low_stock": "0", "unit_id": dus, "lead_days": 1})} {
		if w.Code != 403 {
			t.Errorf("%s: %d %s", name, w.Code, w.Body)
		}
	}
	for _, i := range s.plan(stocker.client).Items {
		if i.Estimate != nil {
			t.Error("orang gudang lihat modal")
		}
	}
	s.balanced()
}
