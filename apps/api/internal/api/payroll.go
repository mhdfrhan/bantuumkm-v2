package api

import (
	"net/http"

	. "bantuumkm/api/internal/contract"
)

func (s server) GetPayroll(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params GetPayrollParams) {
	out, err := s.payroll.List(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.Month)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetSalary(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, staffId StaffId) {
	var in SalaryRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.payroll.SetSalary(r.Context(), s.caller(r), at(tenantId, businessId, outletId), staffId, in))
}

func (s server) PayPayslip(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, staffId StaffId, params PayPayslipParams) {
	var in PayPayslipRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.payroll.Pay(r.Context(), s.caller(r), at(tenantId, businessId, outletId), staffId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) ListMyPayslips(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	out, err := s.payroll.Mine(r.Context(), s.caller(r), tenantId, businessId)
	respondAs(w, r, http.StatusOK, err, out)
}
