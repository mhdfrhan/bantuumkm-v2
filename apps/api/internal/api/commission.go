package api

import (
	"net/http"

	. "bantuumkm/api/internal/contract"
)

func (s server) ListCommissionRules(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	out, err := s.commissions.Rules(r.Context(), s.caller(r), tenantId, businessId)
	respond(w, r, err, out)
}

func (s server) SetCommissionRules(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in CommissionRulesRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.commissions.SetRules(r.Context(), s.caller(r), tenantId, businessId, in))
}

func (s server) ListCommissions(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.commissions.List(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respond(w, r, err, out)
}

func (s server) ListCommissionEntries(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, staffId StaffId) {
	out, err := s.commissions.Entries(r.Context(), s.caller(r), at(tenantId, businessId, outletId), staffId)
	respond(w, r, err, out)
}

func (s server) CheckCommission(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, staffId StaffId) {
	var in CommissionCheckRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.commissions.Check(r.Context(), s.caller(r), at(tenantId, businessId, outletId), staffId, in))
}

func (s server) PayCommission(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, staffId StaffId, params PayCommissionParams) {
	var in CommissionPayRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.commissions.Pay(r.Context(), s.caller(r), at(tenantId, businessId, outletId), staffId, params.IdempotencyKey, in))
}

func (s server) GetCommissionJob(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId) {
	out, err := s.commissions.Job(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId)
	respond(w, r, err, out)
}

func (s server) SplitCommission(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId) {
	var in CommissionSplitRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.commissions.Split(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, in)
	respond(w, r, err, out)
}
