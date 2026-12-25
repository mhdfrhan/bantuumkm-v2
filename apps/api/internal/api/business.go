package api

import (
	"net/http"

	"github.com/google/uuid"

	"bantuumkm/api/internal/tenant"

	. "bantuumkm/api/internal/contract"
)

func (s server) created(w http.ResponseWriter, r *http.Request, id uuid.UUID, err error) {
	respondAs(w, r, http.StatusCreated, err, Created{Id: id})
}

func (s server) UpdateBusiness(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in UpdateBusinessRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.tenants.EditBusiness(r.Context(), s.caller(r), tenantId, businessId, tenant.BusinessInput{Name: in.Name, ReceiptAddress: in.ReceiptAddress, ReceiptPhone: in.ReceiptPhone, ReceiptFooter: in.ReceiptFooter, Design: (*string)(in.ReceiptDesign), Identity: in.ReceiptIdentity, ExpectedVersion: in.ExpectedVersion}))
}

func (s server) GetLogo(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	out, err := s.tenants.Logo(r.Context(), s.caller(r), tenantId, businessId)
	respond(w, r, err, out)
}

func (s server) SetLogo(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in Logo
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.tenants.SetLogo(r.Context(), s.caller(r), tenantId, businessId, in))
}

func (s server) DropLogo(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	s.done(w, r, s.tenants.DropLogo(r.Context(), s.caller(r), tenantId, businessId))
}

func (s server) SetModule(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, moduleKey ModuleKey) {
	var in SetModuleRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.tenants.SetModule(r.Context(), s.caller(r), tenantId, businessId, moduleKey, in.Enabled))
}

func (s server) SetFlows(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in SetFlowsRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.tenants.SetFlows(r.Context(), s.caller(r), tenantId, businessId, in.OutletId, in.Flows, in.ExpectedVersion))
}

func (s server) PreviewTemplate(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in PreviewTemplateRequest
	if !decode(w, r, &in) {
		return
	}
	p, err := s.tenants.PreviewTemplate(r.Context(), s.caller(r), tenantId, businessId, in.TemplateId)
	respond(w, r, err, TemplateChange{Added: list(p.Added), Removed: list(p.Removed), Stopped: list(p.Stopped), Blocked: text(p.Blocked)})
}

func (s server) ChangeTemplate(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in ChangeTemplateRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.tenants.ChangeTemplate(r.Context(), s.caller(r), tenantId, businessId, in.TemplateId, in.ExpectedVersion))
}

func (s server) AddOutlet(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params AddOutletParams) {
	var in AddOutletRequest
	if !decode(w, r, &in) {
		return
	}
	id, err := s.tenants.AddOutlet(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, in.Name, in.CopyFrom)
	s.created(w, r, id, err)
}

func (s server) RenameOutlet(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in RenameOutletRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.tenants.RenameOutlet(r.Context(), s.caller(r), tenantId, businessId, outletId, in.Name, in.ExpectedVersion))
}

func (s server) DeleteOutlet(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params DeleteOutletParams) {
	s.done(w, r, s.tenants.RemoveOutlet(r.Context(), s.caller(r), tenantId, businessId, outletId, params.ExpectedVersion))
}

func (s server) SetOutletSettings(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in OutletSettingsRequest
	if !decode(w, r, &in) {
		return
	}
	set := tenant.OutletSettings{Zone: in.Timezone, OpensAt: in.OpensAt, ClosAt: in.ClosesAt, ExpectedVersion: in.ExpectedVersion}
	for _, d := range in.Devices {
		set.Devices = append(set.Devices, tenant.DeviceInput{ID: d.Id, Name: d.Name, PrinterMM: d.PrinterMm})
	}
	s.done(w, r, s.tenants.SetOutlet(r.Context(), s.caller(r), tenantId, businessId, outletId, set))
}

func (s server) RestOutlet(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in RestOutletRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.tenants.RestOutlet(r.Context(), s.caller(r), tenantId, businessId, outletId, in.Resting, in.ExpectedVersion))
}
