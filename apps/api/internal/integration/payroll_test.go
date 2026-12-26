//go:build integration

package integration

import (
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func (s shop) payroll(month string) contract.Payroll {
	s.t.Helper()
	return read[contract.Payroll](s.t, s.do("GET", "/payroll?month="+month, nil))
}

func (s shop) salary(c client, id uuid.UUID, kind, amount string) *httptest.ResponseRecorder {
	return s.as(c, "PUT", "/payroll/"+id.String(), m{"kind": kind, "amount": amount})
}

func (s shop) paySlip(c client, id uuid.UUID, month, total string, more m) *httptest.ResponseRecorder {
	body := m{"month": month, "lines": []m{}, "total": total, "method": "transfer"}
	for k, v := range more {
		body[k] = v
	}
	return s.as(c, "POST", "/payroll/"+id.String()+"/payslips", body)
}

func passed(t *testing.T, w *httptest.ResponseRecorder) {
	t.Helper()
	if w.Code >= 300 {
		t.Fatal(w.Code, w.Body)
	}
}

func present(t *testing.T, s shop, id uuid.UUID, status string, days ...string) {
	for _, d := range days {
		force(t, `INSERT INTO attendance_records (tenant_id, business_id, outlet_id, membership_id, day, kind, clock_in, status, decided_by) VALUES ($1, $2, $3, $4, $5::text::date, 'present', now(), $6::text, CASE WHEN $6::text = 'rejected' THEN gen_random_uuid() END)`, s.tenant, s.owner.business, s.out, id, d, status)
	}
}

func TestPayroll(t *testing.T) {
	s := newShop(t, "kelontong", 2).open("100000")
	now := time.Now().In(time.FixedZone("WIB", 7*3600))
	first := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	last, before := first.AddDate(0, -1, 0).Format("2006-01"), first.AddDate(0, -2, 0).Format("2006-01")
	s = s.grown().turnOn("absensi", "komisi")
	k := s.hire(t, "Kiki", s.role(t, "cashier"), s.out)
	g := s.hire(t, "Tono", s.role(t, "inventory"), s.out)
	for name, body := range map[string][2]string{"minus": {"monthly", "-1"}, "nol": {"monthly", "0"}, "pecahan": {"daily", "1.5"}, "kebesaran": {"monthly", "1000000001"}, "jenis ngawur": {"weekly", "1"}} {
		want(t, name, s.salary(s.client, k.id, body[0], body[1]), 400, "INVALID_INPUT")
	}
	want(t, "belum diatur gajinya", s.paySlip(s.client, k.id, last, "1", nil), 404, "NOT_FOUND")
	for _, w := range []*httptest.ResponseRecorder{s.salary(s.client, k.id, "daily", "80000"), s.salary(s.client, g.id, "monthly", "2000000")} {
		if w.Code != 204 {
			t.Fatal(w.Body)
		}
	}
	present(t, s, k.id, "ok", last+"-01", last+"-02", last+"-03", before+"-28")
	present(t, s, k.id, "pending", last+"-04")
	present(t, s, k.id, "rejected", last+"-05")
	tea := s.add("Teh", "pcs", "10000", "100", nil)
	if w := s.commissionRules(s.client, m{"source": "sale", "percent_bp": 1000}); w.Code >= 300 {
		t.Fatal(w.Body)
	}
	s.sellAs(k, tea, "5", "50000")
	var kiki contract.PayrollPerson
	for _, x := range s.payroll(last).People {
		if x.Id == k.id {
			kiki = x
		}
	}
	is(t, "yang kehitung", []string{fmt.Sprint(*kiki.Days), fmt.Sprint(kiki.Pending), kiki.Commission.String(), kiki.Amount.String()}, []string{"3", "1", "5000", "80000"})

	// 3 x 80.000 + komisi 5.000 + 20.000 - 10.000
	extra := m{"lines": []m{{"label": "Lembur", "amount": "20000", "cut": false}, {"label": "Kasbon", "amount": "10000", "cut": true}}}
	want(t, "total dari layar beda", s.paySlip(s.client, k.id, last, "999999", extra), 422, "TOTAL_CHANGED")
	want(t, "potongan kebesaran", s.paySlip(s.client, k.id, last, "0", m{"lines": []m{{"label": "Kasbon", "amount": "245000", "cut": true}}}), 400, "INVALID_INPUT")
	want(t, "potongan minus", s.paySlip(s.client, k.id, last, "255000", m{"lines": []m{{"label": "X", "amount": "-10000", "cut": true}}}), 400, "INVALID_INPUT")
	want(t, "baris tanpa nama", s.paySlip(s.client, k.id, last, "255000", m{"lines": []m{{"label": " ", "amount": "10000", "cut": false}}}), 400, "INVALID_INPUT")
	want(t, "hari kebanyakan", s.paySlip(s.client, k.id, last, "1", m{"days": 32}), 400, "INVALID_INPUT")
	want(t, "hari minus", s.paySlip(s.client, k.id, last, "1", m{"days": -1}), 400, "INVALID_INPUT")
	want(t, "bulan depan", s.paySlip(s.client, k.id, first.AddDate(0, 1, 0).Format("2006-01"), "1", nil), 400, "INVALID_INPUT")
	want(t, "kelamaan", s.paySlip(s.client, k.id, first.AddDate(0, -13, 0).Format("2006-01"), "1", nil), 400, "INVALID_INPUT")
	want(t, "bulan ngawur", s.paySlip(s.client, k.id, "2026-1", "1", nil), 400, "INVALID_INPUT")

	done := map[int]int{}
	var slip contract.Payslip
	for _, w := range together(4, func(i int) *httptest.ResponseRecorder {
		if i%2 == 0 {
			return s.paySlip(s.client, k.id, last, "255000", extra)
		}
		// Dari cabang lain, tanpa komisi cabang pertama.
		return s.branch(1).paySlip(s.client, k.id, last, "250000", extra)
	}) {
		done[w.Code]++
		if w.Code == 201 {
			slip = read[contract.Payslip](t, w)
		}
	}
	is(t, "dibayar bersamaan", done[201], 1)
	is(t, "slip yang jadi", scalar[int](t, `SELECT count(*) FROM payslips WHERE tenant_id = $1`, s.tenant), 1)
	is(t, "isi slip", []string{slip.Total.String(), slip.Base.String(), slip.Commission.String(), fmt.Sprint(*slip.Days), slip.Lines[1].Amount.String()}, []string{"255000", "240000", "5000", "3", "-10000"})
	is(t, "komisinya ikut lunas", s.owed(k.id), "0")
	want(t, "komisi dibayar lagi", s.payCommission(s.client, k.id, "0", "cash"), 422, "NOTHING_DUE")
	want(t, "bulan yang sama", s.paySlip(s.client, k.id, last, "250000", extra), 422, "ALREADY_DONE")

	// Pengeluarannya nggak menyebut nama siapa pun.
	x := read[contract.ExpensePage](t, s.do("GET", "/expenses", nil)).Items
	is(t, "satu pengeluaran", []string{fmt.Sprint(len(x)), x[0].Amount.String(), x[0].Category}, []string{"1", "255000", "Gaji"})
	if strings.Contains(x[0].Description, "Kiki") {
		t.Error("pengeluaran membuka gaji siapa:", x[0].Description)
	}

	mine := func(c client) []contract.Payslip {
		return read[contract.PayslipList](t, s.as(c, "GET", "~/payslips", nil)).Items
	}
	is(t, "karyawan lihat miliknya", []int{len(mine(k.client)), len(mine(g.client)), len(mine(s.client))}, []int{1, 0, 0})
	boss := s.hire(t, "Mira", s.role(t, "manager"), s.out)
	finance := s.hire(t, "Fani", s.role(t, "finance"), s.out)
	for name, c := range map[string]client{"kasir": k.client, "manajer": boss.client, "keuangan": finance.client} {
		want(t, name+" mengintip", s.as(c, "GET", "/payroll?month="+last, nil), 403, "FORBIDDEN")
		want(t, name+" mengatur", s.salary(c, k.id, "monthly", "9000000"), 403, "FORBIDDEN")
		want(t, name+" membayar", s.paySlip(c, g.id, last, "2000000", nil), 403, "FORBIDDEN")
	}
	want(t, "manajer membatalkan", s.as(boss.client, "POST", "/expenses/"+x[0].Id.String()+"/cancel", m{"reason": "coba"}), 422, "OWNER_ONLY")
	is(t, "slipnya tetap ada", mine(k.client)[0].Void, false)

	other := newShop(t, "kelontong", 1).open("0").grown()
	for name, w := range map[string]*httptest.ResponseRecorder{"gaji orang usaha lain": other.salary(other.client, k.id, "monthly", "1"), "bayar orang usaha lain": other.paySlip(other.client, k.id, last, "1", nil), "intip slip usaha lain": s.as(other.client, "GET", "~/payslips", nil)} {
		if w.Code != 404 && w.Code != 403 {
			t.Errorf("%s: %d %s", name, w.Code, w.Body)
		}
	}
	if _, err := admin.Exec(t.Context(), `UPDATE payslips SET total = total + 1, extra = extra + 1 WHERE tenant_id = $1`, s.tenant); err == nil {
		t.Error("slip yang sudah dibayar bisa diubah")
	}

	read[any](t, s.do("POST", "/expenses/"+x[0].Id.String()+"/cancel", m{"reason": "Salah hari"}))
	is(t, "komisinya balik", s.owed(k.id), "5000")
	is(t, "slip lama kelihatan batal", mine(k.client)[0].Void, true)
	// Harinya dibetulin, tapi catatan absennya tetap ditulis.
	again := read[contract.Payslip](t, s.paySlip(s.client, k.id, last, "325000", m{"days": 4}))
	is(t, "hari dibetulin", []string{fmt.Sprint(*again.Days), fmt.Sprint(*again.RecordedDays)}, []string{"4", "3"})

	s.giveBack(read[contract.SalePage](t, s.do("GET", "/sales", nil)).Items[0].Id, "5")
	is(t, "komisi jadi minus", s.owed(k.id), "-5000")
	present(t, s, k.id, "ok", first.Format("2006-01")+"-01")
	next := read[contract.Payslip](t, s.paySlip(s.client, k.id, first.Format("2006-01"), "80000", m{"method": "cash"}))
	is(t, "komisi minus nggak memotong gaji", []string{next.Commission.String(), s.owed(k.id)}, []string{"0", "-5000"})

	small := newShop(t, "kelontong", 1).open("0")
	read[any](t, small.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	want(t, "paket Mulai", small.do("GET", "/payroll?month="+last, nil), 403, "PLAN_REQUIRED")
	passed(t, s.do("DELETE", "~/staff/"+boss.id.String()+"", nil))
	is(t, "yang udah keluar nggak ikut", len(s.payroll(last).People), 3)
	passed(t, s.do("PUT", "~/outlets/"+s.outlets[1].String()+"/rest", m{"resting": true, "expected_version": 1}))
	passed(t, s.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	is(t, "turun paket tetap bisa baca", []any{s.payroll(last).Stopped, len(mine(k.client))}, []any{true, 3})
	want(t, "turun paket nggak bisa bayar", s.paySlip(s.client, g.id, last, "2000000", nil), 403, "PLAN_REQUIRED")
	s.balanced()
}
