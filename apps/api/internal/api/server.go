// Package api menghubungkan kontrak OpenAPI dengan aturan usaha.
package api

import (
	"context"
	"net/http"
	"slices"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/attendance"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/cash"
	"bantuumkm/api/internal/chat"
	"bantuumkm/api/internal/closing"
	"bantuumkm/api/internal/commission"
	"bantuumkm/api/internal/customer"
	"bantuumkm/api/internal/hardware"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/inventory"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/orders"
	"bantuumkm/api/internal/payroll"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/limit"
	"bantuumkm/api/internal/platform/live"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/purchasing"
	"bantuumkm/api/internal/reporting"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/staff"
	"bantuumkm/api/internal/storefront"
	"bantuumkm/api/internal/support"
	"bantuumkm/api/internal/tenant"
	"bantuumkm/api/internal/workspace"

	. "bantuumkm/api/internal/contract"
)

type server struct {
	chat                      *chat.Service
	shops                     storefront.Service
	ai                        ai.Service
	cfg                       config.Config
	db                        *db.DB
	live                      *live.Hub
	closing                   closing.Service
	identity                  identity.Service
	staff                     staff.Service
	tenants                   tenant.Service
	products                  product.Service
	inventory                 inventory.Service
	purchasing                purchasing.Service
	cash                      cash.Service
	sales                     sales.Service
	orders                    orders.Service
	customers                 customer.Service
	reports                   reporting.Service
	attendance                attendance.Service
	commissions               commission.Service
	payroll                   payroll.Service
	billing                   billing.Service
	support                   support.Service
	notify                    notify.Service
	hardware                  hardware.Service
	industries                *industry.Set
	perIP, perUser, perTenant *limit.Limiter
	slots                     chan struct{}
}

func (s server) done(w http.ResponseWriter, r *http.Request, err error) {
	respondAs(w, r, http.StatusNoContent, err, nil)
}

func (s server) ListBusinesses(w http.ResponseWriter, r *http.Request, tenantId TenantId) {
	o, err := s.tenants.Overview(r.Context(), s.caller(r), tenantId)
	if err != nil {
		respond(w, r, err, nil)
		return
	}
	out := Workspace{
		Name: o.Name, MembershipId: o.MembershipID, AccessVersion: o.AccessVersion, Businesses: []Business{}, Duties: []Duty{},
		Plan: planOf(o.Plan),
	}
	if o.Usage != nil {
		out.Usage = &struct {
			Outlets int64 `json:"outlets"`
			Staff   int64 `json:"staff"`
		}{o.Usage.Outlets, o.Usage.Staff}
	}
	for _, b := range o.Businesses {
		x := Business{Id: b.ID, Name: b.Name, TemplateId: b.TemplateID, ReceiptAddress: b.ReceiptAddress, ReceiptPhone: b.ReceiptPhone, ReceiptFooter: b.ReceiptF, ReceiptDesign: BusinessReceiptDesign(b.Design), ReceiptIdentity: b.Identity, ReceiptLogo: b.Logo, ChosenModules: list(b.Chosen), Flows: list(b.Flows), PriceGroups: b.Groups, Sales: b.Sales, Containers: b.Containers, Points: b.Points, Charges: b.Charges, Outlets: []Outlet{}, Version: b.Version}
		for _, o := range b.Outlets {
			x.Outlets = append(x.Outlets, outlet(o))
		}
		out.Businesses = append(out.Businesses, x)
	}
	for _, d := range o.Duties {
		x := Duty{BusinessId: d.BusinessID, OutletId: d.OutletID, Modules: levels(d.Grant), Specials: list(d.Grant.Specials), MaxDiscountPct: d.Grant.MaxDiscountPct, ActiveModules: list(d.Active), Permissions: d.Grant.Permissions()}
		x.Role.Id, x.Role.Code, x.Role.Name, x.Role.IsOwner = d.RoleID, d.RoleCode, d.RoleName, d.Grant.Owner
		out.Duties = append(out.Duties, x)
	}
	reply(w, http.StatusOK, out)
}

// list menjaga supaya daftar kosong dikirim sebagai [], bukan null.
func list(s []string) []string {
	if s == nil {
		return []string{}
	}
	return s
}

func levels(g access.Grant) map[string]string {
	out := map[string]string{}
	for m, l := range g.Levels {
		out[m] = l.String()
	}
	return out
}

func text(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func outlet(o tenant.Outlet) Outlet {
	x := Outlet{Id: o.ID, Name: o.Name, Kind: OutletKind(o.Kind), Timezone: o.Zone, Resting: o.Resting, OpensAt: text(o.OpensAt), ClosesAt: text(o.ClosAt), Devices: []Device{}, Version: o.Version}
	if len(o.Flows) > 0 {
		x.Flows = &o.Flows
	}
	for _, d := range o.Devices {
		x.Devices = append(x.Devices, Device{Id: d.ID, Name: d.Name, PrinterMm: d.PrinterMM, CreatedAt: d.CreatedAt})
	}
	return x
}

func (s server) GetOutletContext(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var out OutletContext
	err := workspace.Open(r.Context(), s.db, s.caller(r), tenantId, func(ctx context.Context, sp *workspace.Space) error {
		b, err := sp.Business(ctx, businessId)
		if err != nil {
			return err
		}
		here, ok := sp.At(b, outletId)
		if !ok {
			return access.ErrNotFound
		}
		o, err := sp.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: tenantId, BusinessID: businessId, ID: outletId})
		if err != nil {
			return err
		}
		permissions, state := here.Grant.Permissions(), s.industries.State(o.GroupID, o.SchemaVersion, o.Paused)
		out = OutletContext{
			TemplateId: o.TemplateID, AccessVersion: sp.Actor.AccessVersion,
			Industry: Industry{Id: o.GroupID, State: IndustryState(state)},
			Outlet:   outlet(tenant.Outlet{ID: o.ID, Name: o.Name, Kind: o.Kind, Zone: o.Timezone, Resting: o.RestingAt != nil, OpensAt: workspace.ClockText(o.OpensAt), ClosAt: workspace.ClockText(o.ClosesAt), Version: o.Version}),
			Menu:     s.industries.Menu(o.GroupID, state, permissions), Actions: permissions,
			CanManageBilling: slices.Contains(permissions, access.BillingManage),
		}
		return nil
	})
	respond(w, r, err, out)
}
