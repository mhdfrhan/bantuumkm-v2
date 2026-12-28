// Package tenant mengurus ruang usaha, usaha, cabang, dan fitur yang menyala.
package tenant

import (
	"context"
	"slices"
	"strconv"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/customer"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/workspace"
)

type Service struct{ DB *db.DB }

type Device struct {
	ID        uuid.UUID
	Name      string
	PrinterMM *int
	CreatedAt time.Time
}

type Outlet struct {
	ID               uuid.UUID
	Name, Kind, Zone string
	Resting          bool
	OpensAt, ClosAt  string
	Devices          []Device
	Flows            []string
	Version          int32
}

type Business struct {
	ID                                     uuid.UUID
	Name, TemplateID                       string
	ReceiptAddress, ReceiptPhone, ReceiptF string
	// Design adalah gaya nota yang boleh tampil sekarang.
	Design        string
	Chosen, Flows []string
	Groups        []contract.PriceGroup
	Sales         contract.SalesRule
	Points        contract.PointRules
	Charges       contract.ChargeRules
	Containers    []contract.Container
	Outlets       []Outlet
	Version       int32
	Identity      contract.ReceiptIdentity
	Logo          string
}

type Duty struct {
	BusinessID uuid.UUID
	OutletID   *uuid.UUID
	access.Assignment
	// Active termasuk fitur tanpa halaman, misalnya satuan bertingkat.
	Active []string
}

type Usage struct{ Outlets, Staff int64 }

type Overview struct {
	Name          string
	MembershipID  uuid.UUID
	AccessVersion int32
	Businesses    []Business
	Duties        []Duty
	Plan          plan.Current
	Usage         *Usage
}

// Overview berisi semua yang dibutuhkan layar waktu dibuka. Cabang di luar penugasan tidak disebut, dan pemakaian jatah hanya untuk pemilik.
func (s Service) Overview(ctx context.Context, c workspace.Caller, tenant uuid.UUID) (out Overview, err error) {
	out = Overview{Businesses: []Business{}, Duties: []Duty{}}
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		out.Name, out.MembershipID, out.AccessVersion, out.Plan = w.Actor.Name, w.Actor.MembershipID, w.Actor.AccessVersion, w.Plan
		rows, err := w.ListBusinesses(ctx, tenant)
		if err != nil {
			return err
		}
		outlets, err := w.ListOutlets(ctx, tenant)
		if err != nil {
			return err
		}
		devices, err := w.ListDevices(ctx, tenant)
		if err != nil {
			return err
		}
		groups, err := w.ListPriceGroups(ctx, tenant)
		if err != nil {
			return err
		}
		owner := false
		for _, r := range rows {
			if !w.Actor.Belongs(r.ID) {
				continue
			}
			b, err := w.Business(ctx, r.ID)
			if err != nil {
				return err
			}
			o := Business{ID: b.ID, Name: b.Name, TemplateID: b.TemplateID, ReceiptAddress: b.ReceiptAddress, ReceiptPhone: b.ReceiptPhone, ReceiptF: b.ReceiptFooter, Design: b.Design(w.Plan), Chosen: b.Chosen, Flows: b.Flows, Outlets: []Outlet{}, Version: b.Version,
				Groups: []contract.PriceGroup{}, Sales: contract.SalesRule{Mode: contract.SalesRuleMode(b.SalesMode), Pct: int(b.SalesPct)}, Points: contract.PointRules{Spend: b.PointsSpend, Each: int(b.PointsEach), Worth: int(b.PointsWorth), Min: int(b.PointsMin), Months: int(b.PointsMonths)}, Charges: b.ChargeRules()}
			o.Identity, o.Logo = b.Identity(w.Plan)
			if o.Containers, err = customer.Containers(b.Containers, b.Template.Containers()); err != nil {
				return err
			}
			for _, g := range groups {
				if g.BusinessID == b.ID {
					o.Groups = append(o.Groups, contract.PriceGroup{Id: g.ID, Name: g.Name, IsChannel: g.IsChannel})
				}
			}
			whole, everywhere := w.Actor.In(b.ID)
			if everywhere {
				whole.Grant = whole.Grant.Within(b.Active)
				out.Duties = append(out.Duties, Duty{b.ID, nil, whole, b.Active})
				owner = owner || whole.Grant.Owner
			}
			for _, x := range outlets {
				if x.BusinessID != b.ID {
					continue
				}
				a, ok := w.At(b, x.ID)
				if !ok {
					continue
				}
				if a.OutletID != nil {
					out.Duties = append(out.Duties, Duty{b.ID, &x.ID, a, b.Active})
				}
				o.Outlets = append(o.Outlets, outlet(x, devices, a.Grant.Owner))
			}
			if len(o.Outlets) > 0 {
				out.Businesses = append(out.Businesses, o)
			}
		}
		if !owner {
			return nil
		}
		out.Usage = &Usage{}
		if out.Usage.Outlets, err = w.CountOpenOutlets(ctx, tenant); err != nil {
			return err
		}
		out.Usage.Staff, err = w.CountActiveStaff(ctx, tenant)
		return err
	})
	return out, err
}

func outlet(x dbgen.ListOutletsRow, devices []dbgen.ListDevicesRow, withDevices bool) Outlet {
	o := Outlet{ID: x.ID, Name: x.Name, Kind: x.Kind, Zone: x.Timezone, Resting: x.RestingAt != nil, OpensAt: workspace.ClockText(x.OpensAt), ClosAt: workspace.ClockText(x.ClosesAt), Devices: []Device{}, Flows: x.Flows, Version: x.Version}
	for _, d := range devices {
		if d.OutletID == x.ID && withDevices {
			v := Device{ID: d.ID, Name: d.Name, CreatedAt: d.CreatedAt}
			if d.PrinterMm != nil {
				mm := int(*d.PrinterMm)
				v.PrinterMM = &mm
			}
			o.Devices = append(o.Devices, v)
		}
	}
	return o
}

// Released adalah jenis usaha yang sudah boleh dipakai pendaftar.
func (s Service) Released(ctx context.Context) (out []dbgen.BusinessTemplate, err error) {
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error { out, err = q.ListReleasedTemplates(ctx); return err })
	set := settings.Now()
	return slices.DeleteFunc(out, func(t dbgen.BusinessTemplate) bool { return set.Hidden(t.ID) }), err
}

func released(ctx context.Context, q *dbgen.Queries, id string) (catalog.Template, bool, error) {
	rows, err := q.ListReleasedTemplates(ctx)
	if err != nil {
		return catalog.Template{}, false, err
	}
	t, ok := catalog.FindTemplate(id)
	return t, ok && !settings.Now().Hidden(id) && slices.ContainsFunc(rows, func(r dbgen.BusinessTemplate) bool { return r.ID == id }), nil
}

func itoa(n int32) string { return strconv.Itoa(int(n)) }
