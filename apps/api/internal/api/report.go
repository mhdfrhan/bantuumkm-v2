package api

import (
	"net/http"

	"bantuumkm/api/internal/reporting"

	. "bantuumkm/api/internal/contract"
)

func (s server) GetOverview(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params GetOverviewParams) {
	out, err := s.reports.Overview(r.Context(), s.caller(r), reporting.Ask{Tenant: tenantId, Business: businessId, Outlet: params.OutletId, Period: string(params.Period)})
	respond(w, r, err, out)
}

func (s server) GetReport(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params GetReportParams) {
	out, err := s.reports.Report(r.Context(), s.caller(r), reporting.Ask{Tenant: tenantId, Business: businessId, Outlet: params.OutletId, Period: string(params.Period)})
	respond(w, r, err, out)
}

func (s server) GetReportDetail(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params GetReportDetailParams) {
	out, err := s.reports.Detail(r.Context(), s.caller(r), reporting.Ask{Tenant: tenantId, Business: businessId, Outlet: params.OutletId, Period: string(params.Period)})
	respond(w, r, err, out)
}

func (s server) AskReport(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in AskReportRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.ai.Ask(r.Context(), s.caller(r), s.reports, reporting.Ask{Tenant: tenantId, Business: businessId, Outlet: in.OutletId, Period: string(in.Period)}, in)
	respond(w, r, err, out)
}

func (s server) ListActivity(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params ListActivityParams) {
	out, err := s.reports.Activity(r.Context(), s.caller(r), tenantId, businessId, params.Cursor)
	respond(w, r, err, out)
}

func (s server) GetAttendance(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params GetAttendanceParams) {
	out, err := s.attendance.Month(r.Context(), s.caller(r), tenantId, businessId, params.Month)
	respond(w, r, err, out)
}

func (s server) ClockAttendance(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params ClockAttendanceParams) {
	var in ClockRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.attendance.Clock(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, ClientIP(r, s.cfg.TrustedProxies), in)
	respond(w, r, err, out)
}

func (s server) RequestLeave(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params RequestLeaveParams) {
	var in LeaveRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.attendance.Leave(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) DecideAttendance(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, recordId RecordId) {
	var in AttendanceDecision
	if !decode(w, r, &in) {
		return
	}
	out, err := s.attendance.Decide(r.Context(), s.caller(r), tenantId, businessId, recordId, in.Approve)
	respond(w, r, err, out)
}

func (s server) FixAttendance(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params FixAttendanceParams) {
	var in AttendanceFixRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.attendance.Fix(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, in)
	respond(w, r, err, out)
}

func (s server) UpdateAttendanceSettings(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in AttendanceSettingsRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.attendance.SetSettings(r.Context(), s.caller(r), tenantId, businessId, in))
}

func (s server) SetAttendancePin(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in AttendancePinRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.attendance.SetPIN(r.Context(), s.caller(r), tenantId, businessId, ClientIP(r, s.cfg.TrustedProxies), in))
}

func (s server) ResetAttendancePin(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, staffId StaffId) {
	s.done(w, r, s.attendance.ResetPIN(r.Context(), s.caller(r), tenantId, businessId, staffId))
}

func (s server) GetAttendancePhoto(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, recordId RecordId, photoMoment PhotoMoment) {
	out, err := s.attendance.Photo(r.Context(), s.caller(r), tenantId, businessId, recordId, string(photoMoment))
	respond(w, r, err, out)
}

func (s server) CreateOfflinePermit(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in OfflinePermitRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.sales.Permit(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) SendOfflineSales(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in OfflineSalesRequest
	if !decodeBig(w, r, &in) {
		return
	}
	out, err := s.sales.SendOffline(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respond(w, r, err, out)
}
