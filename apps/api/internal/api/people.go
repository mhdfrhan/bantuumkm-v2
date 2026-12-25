package api

import (
	"context"
	"net/http"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/staff"
	"bantuumkm/api/internal/workspace"

	. "bantuumkm/api/internal/contract"
)

func (s server) ListAssignees(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	rows, err := s.staff.Assignees(r.Context(), s.caller(r), tenantId, businessId, outletId)
	out := AssigneeList{Assignees: make([]struct {
		Id   OutletId `json:"id"`
		Name string   `json:"name"`
	}, len(rows))}
	for i, x := range rows {
		out.Assignees[i].Id, out.Assignees[i].Name = x.ID, x.Name
	}
	respond(w, r, err, out)
}

func (s server) ListRoles(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	rows, err := s.staff.Roles(r.Context(), s.caller(r), tenantId, businessId)
	out := RoleList{Roles: make([]Role, len(rows))}
	for i, x := range rows {
		out.Roles[i] = Role{Id: x.ID, Code: x.Code, Name: x.Name, Description: x.Description, IsOwner: x.Grant.Owner, Modules: levels(x.Grant), Specials: list(x.Grant.Specials), MaxDiscountPct: x.Grant.MaxDiscountPct, UsedBy: x.UsedBy, Version: x.Version}
	}
	respond(w, r, err, out)
}

func roleInput(in RoleInput) staff.RoleInput {
	return staff.RoleInput{Name: in.Name, Description: in.Description, Modules: in.Modules, Specials: in.Specials, MaxDiscountPct: in.MaxDiscountPct}
}

func (s server) AddRole(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params AddRoleParams) {
	var in RoleInput
	if !decode(w, r, &in) {
		return
	}
	id, err := s.staff.AddRole(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, roleInput(in))
	s.created(w, r, id, err)
}

func (s server) UpdateRole(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, roleId RoleId) {
	var in UpdateRoleRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.staff.EditRole(r.Context(), s.caller(r), tenantId, businessId, roleId, in.ExpectedVersion, roleInput(in.Role)))
}

func (s server) DeleteRole(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, roleId RoleId) {
	s.done(w, r, s.staff.RemoveRole(r.Context(), s.caller(r), tenantId, businessId, roleId))
}

func (s server) ListStaff(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	rows, err := s.staff.List(r.Context(), s.caller(r), tenantId, businessId)
	out := StaffList{Staff: make([]Staff, len(rows))}
	for i, p := range rows {
		out.Staff[i] = Staff{Id: p.ID, Name: p.Name, Phone: p.Phone, Title: p.Title, RoleId: p.RoleID, OutletId: p.OutletID, Active: p.Active, JoinedAt: p.JoinedAt, InvitedUntil: p.InvitedUntil, Version: p.Version}
		if p.Schedule != nil {
			out.Staff[i].Schedule = &WorkSchedule{Days: p.Schedule.Days, Start: p.Schedule.Start, End: p.Schedule.End}
		}
	}
	respond(w, r, err, out)
}

func (s server) AddStaff(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params AddStaffParams) {
	var in AddStaffRequest
	if !decode(w, r, &in) {
		return
	}
	id, err := s.staff.Add(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, staff.Input{Name: in.Name, Phone: in.Phone, Title: in.Title, OutletID: in.OutletId, RoleID: in.RoleId})
	s.created(w, r, id, err)
}

func (s server) UpdateStaff(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, staffId StaffId) {
	var in UpdateStaffRequest
	if !decode(w, r, &in) {
		return
	}
	u := staff.Update{Name: in.Name, Phone: in.Phone, OutletID: in.OutletId, Active: in.Active, ExpectedVersion: in.ExpectedVersion}
	if x := in.Schedule; x != nil {
		u.Schedule = &staff.Schedule{Days: x.Days, Start: x.Start, End: x.End}
	}
	s.done(w, r, s.staff.Edit(r.Context(), s.caller(r), tenantId, businessId, staffId, u))
}

func (s server) DeleteStaff(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, staffId StaffId) {
	s.done(w, r, s.staff.Remove(r.Context(), s.caller(r), tenantId, businessId, staffId))
}

func (s server) SetStaffRole(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, staffId StaffId) {
	var in SetStaffRoleRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.staff.SetRole(r.Context(), s.caller(r), tenantId, businessId, staffId, in.RoleId, in.ExpectedVersion))
}

func (s server) InviteStaff(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, staffId StaffId) {
	i, err := s.staff.Invite(r.Context(), s.caller(r), tenantId, businessId, staffId)
	respond(w, r, err, Invitation{Code: i.Code, ExpiresAt: i.ExpiresAt})
}

func (s server) ListTrash(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, q ListTrashParams) {
	section := ""
	if q.Section != nil {
		section = string(*q.Section)
	}
	if section != "" && section != "team" && section != "shop" {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Isian tidak bisa dibaca.", nil)
		return
	}
	rows, err := s.staff.Trash(r.Context(), s.caller(r), tenantId, businessId, section != "shop", section != "team")
	out := TrashList{Items: make([]TrashItem, len(rows))}
	for i, x := range rows {
		out.Items[i] = TrashItem{Kind: TrashKind(x.Kind), Id: x.ID, Name: x.Name, DeletedAt: x.DeletedAt, DeletedBy: x.DeletedBy, Outlet: x.Outlet}
	}
	respond(w, r, err, out)
}

func (s server) RestoreTrash(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, trashKind TrashKind, trashId TrashId) {
	restore := map[TrashKind]trashAction{"staff": s.staff.Restore, "role": s.staff.RestoreRole, "outlet": s.tenants.RestoreOutlet,
		"product": s.products.Restore, "customer": s.customers.Restore, "supplier": s.purchasing.RestoreSupplier, "recurring": s.cash.RestoreRecurring, "held": s.sales.RestoreHeld,
		"order": s.orders.Restore, "class": s.orders.RestoreClass}[trashKind]
	s.trash(w, r, restore, tenantId, businessId, trashId)
}

func (s server) PurgeTrash(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, trashKind TrashKind, trashId TrashId) {
	purge := map[TrashKind]trashAction{"staff": s.staff.Purge, "role": s.staff.PurgeRole, "outlet": s.tenants.PurgeOutlet,
		"product": s.products.Purge, "customer": s.customers.Purge, "supplier": s.purchasing.PurgeSupplier, "recurring": s.cash.PurgeRecurring, "held": s.sales.PurgeHeld,
		"order": s.orders.Purge, "class": s.orders.PurgeClass}[trashKind]
	s.trash(w, r, purge, tenantId, businessId, trashId)
}

func (s server) trash(w http.ResponseWriter, r *http.Request, do trashAction, tenant TenantId, business BusinessId, id TrashId) {
	if do == nil {
		respond(w, r, access.ErrNotFound, nil)
		return
	}
	s.done(w, r, do(r.Context(), s.caller(r), tenant, business, id))
}

type trashAction func(context.Context, workspace.Caller, uuid.UUID, uuid.UUID, uuid.UUID) error
