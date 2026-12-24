package staff

import (
	"context"
	"maps"
	"slices"
	"strconv"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

func itoa[T ~int32 | ~int64](n T) string { return strconv.FormatInt(int64(n), 10) }

type Role struct {
	ID                uuid.UUID
	Code              *string
	Name, Description string
	Grant             access.Grant
	UsedBy            int64
	Version           int32
}

type RoleInput struct {
	Name, Description string
	Modules           map[string]string
	Specials          []string
	MaxDiscountPct    int
}

const maxRoles = 50

var tooManyRoles = problem.Rule("TOO_MANY", "Perannya udah 50. Hapus yang nggak dipakai dulu.")

func roleNamed(roles []dbgen.ListRolesRow, except uuid.UUID, name string) bool {
	return slices.ContainsFunc(roles, func(r dbgen.ListRolesRow) bool { return r.ID != except && strings.EqualFold(r.Name, name) })
}

func toRole(r dbgen.ListRolesRow) Role {
	return Role{r.ID, r.Code, r.Name, r.Description, grantOf(r), r.UsedBy, r.Version}
}

// Roles boleh dilihat siapa pun yang mengatur karyawan, karena dia perlu memilih perannya.
func (s Service) Roles(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out []Role, err error) {
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		outlets, err := w.ListOutlets(ctx, tenant)
		if err != nil {
			return err
		}
		if !slices.ContainsFunc(outlets, func(o dbgen.ListOutletsRow) bool {
			_, err := at(w, b, o.ID, access.StaffRead)
			return o.BusinessID == business && err == nil
		}) {
			return problem.Forbidden
		}
		if err := w.NeedMFA(); err != nil {
			return err
		}
		rows, err := w.ListRoles(ctx, tenant)
		for _, r := range rows {
			out = append(out, toRole(r))
		}
		return err
	})
	return out, err
}

type cleanRole struct {
	name, description string
	modules, levels   []string
	specials          []string
	discount          int16
}

// check merapikan isi peran dengan aturan yang sama seperti rapikanHak di packages/data/src/peran.ts.
func (in RoleInput) check(roles []dbgen.ListRolesRow, self uuid.UUID) (out cleanRole, err error) {
	fields := map[string]string{}
	name, m := workspace.Text(in.Name, 40, "Namanya belum diisi.", "Paling panjang 40 huruf.")
	if m == "" && roleNamed(roles, self, name) {
		m = "Nama peran ini udah ada."
	}
	if m != "" {
		fields["name"] = m
	}
	if in.MaxDiscountPct < 0 || in.MaxDiscountPct > 100 {
		fields["max_discount_pct"] = "Isi 0 sampai 100."
	}
	if err := problem.Input(fields); err != nil {
		return out, err
	}
	levels := map[string]access.Level{}
	for module, text := range in.Modules {
		l := access.ParseLevel(text)
		if !catalog.CanHold(module, l) {
			return out, problem.New(400, "INVALID_INPUT", "Pilihan aksesnya ada yang nggak dikenal.")
		}
		levels[module] = l
	}
	for _, x := range in.Specials {
		if !slices.Contains(access.Specials, x) {
			return out, problem.New(400, "INVALID_INPUT", "Pilihan aksesnya ada yang nggak dikenal.")
		}
	}
	for _, module := range []string{"ringkasan", "absensi"} {
		if levels[module] == access.None {
			levels[module] = access.Own
		}
	}
	if (levels["kasir"] != access.None || levels["stok"] != access.None) && levels["katalog"] == access.None {
		levels["katalog"] = access.View
	}
	out = cleanRole{name: name, description: workspace.Tidy(in.Description), specials: []string{}, discount: int16(in.MaxDiscountPct)}
	if r := []rune(out.description); len(r) > 120 {
		out.description = string(r[:120])
	}
	for _, k := range slices.Sorted(maps.Keys(levels)) {
		out.modules, out.levels = append(out.modules, k), append(out.levels, levels[k].String())
	}
	for _, x := range access.Specials {
		if slices.Contains(in.Specials, x) && (x != access.Export || levels["laporan"] != access.None) {
			out.specials = append(out.specials, x)
		}
	}
	return out, nil
}

func (r cleanRole) audit() map[string]any {
	m := map[string]string{}
	for i, k := range r.modules {
		m[k] = r.levels[i]
	}
	return map[string]any{"name": r.name, "modules": m, "specials": r.specials, "max_discount_pct": r.discount}
}

func auditRole(r dbgen.ListRolesRow) map[string]any {
	m := map[string]string{}
	for _, x := range r.Modules {
		k, l, _ := strings.Cut(x, ":")
		m[k] = l
	}
	return map[string]any{"name": r.Name, "modules": m, "specials": r.Specials, "max_discount_pct": r.MaxDiscountPct}
}

// ownerRoles: hanya pemilik yang mengubah isi peran.
func ownerRoles(ctx context.Context, w *workspace.Space, business uuid.UUID) (b workspace.Business, roles []dbgen.ListRolesRow, err error) {
	if b, err = w.Owner(ctx, business); err != nil {
		return
	}
	if err = w.NeedMFA(); err != nil {
		return
	}
	roles, err = w.ListRoles(ctx, w.Tenant)
	return
}

func writeRole(ctx context.Context, w *workspace.Space, id uuid.UUID, r cleanRole) error {
	if err := w.InsertRoleModules(ctx, dbgen.InsertRoleModulesParams{TenantID: w.Tenant, RoleID: id, Modules: r.modules, Levels: r.levels}); err != nil {
		return err
	}
	return w.InsertRoleSpecials(ctx, dbgen.InsertRoleSpecialsParams{TenantID: w.Tenant, RoleID: id, Specials: r.specials})
}

func (s Service) AddRole(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, in RoleInput) (id uuid.UUID, err error) {
	err = workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, roles, err := ownerRoles(ctx, w, business)
		if err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Operation: "role.add", Key: key}
		id, _, err = idempotency.Do(ctx, w.Queries, cmd, in, func() (uuid.UUID, error) {
			if p := w.Plan.Locked(plan.CustomRole, b.Template); p != nil {
				return uuid.Nil, plan.NeedsPlan(p)
			}
			r, err := in.check(roles, uuid.Nil)
			if err != nil {
				return uuid.Nil, err
			}
			if len(roles) >= maxRoles {
				return uuid.Nil, tooManyRoles
			}
			id := uuid.New()
			if err := w.InsertRole(ctx, dbgen.InsertRoleParams{TenantID: tenant, ID: id, Name: r.name, Description: r.description, MaxDiscountPct: r.discount}); err != nil {
				return id, err
			}
			if err := writeRole(ctx, w, id, r); err != nil {
				return id, err
			}
			return id, w.Audit(ctx, workspace.Change{Action: "role.add", Object: id, Business: &business, After: r.audit()})
		})
		return err
	})
	return id, err
}

// EditRole langsung berlaku untuk semua pemegangnya, karena izin dibaca ulang di tiap permintaan.
func (s Service) EditRole(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, version int32, in RoleInput) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		_, roles, err := ownerRoles(ctx, w, business)
		if err != nil {
			return err
		}
		old := findRole(roles, id)
		if old == nil {
			return access.ErrNotFound
		}
		if grantOf(*old).Owner {
			return problem.Forbidden
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		r, err := in.check(roles, id)
		if err != nil {
			return err
		}
		if err := workspace.Changed(w.UpdateRole(ctx, dbgen.UpdateRoleParams{TenantID: tenant, ID: id, Name: r.name, Description: r.description, MaxDiscountPct: r.discount, ExpectedVersion: version})); err != nil {
			return err
		}
		if err := clearRole(ctx, w, id); err != nil {
			return err
		}
		if err := writeRole(ctx, w, id, r); err != nil {
			return err
		}
		if err := w.BumpAccessForRole(ctx, dbgen.BumpAccessForRoleParams{TenantID: tenant, RoleID: id}); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "role.edit", Object: id, Business: &business, Before: auditRole(*old), After: r.audit()})
	})
}

func clearRole(ctx context.Context, w *workspace.Space, id uuid.UUID) error {
	if err := w.ClearRoleModules(ctx, dbgen.ClearRoleModulesParams{TenantID: w.Tenant, RoleID: id}); err != nil {
		return err
	}
	return w.ClearRoleSpecials(ctx, dbgen.ClearRoleSpecialsParams{TenantID: w.Tenant, RoleID: id})
}

func (s Service) RemoveRole(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		_, roles, err := ownerRoles(ctx, w, business)
		if err != nil {
			return err
		}
		r := findRole(roles, id)
		switch {
		case r == nil:
			return access.ErrNotFound
		case r.Code != nil:
			return problem.Forbidden
		case r.UsedBy > 0:
			return problem.Rule("STILL_USED", "Masih dipakai "+itoa(r.UsedBy)+" orang. Pindahin dulu ke peran lain.")
		}
		if err := workspace.Changed(w.DeleteRole(ctx, dbgen.DeleteRoleParams{TenantID: tenant, ID: id, DeletedBy: &c.User})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "role.delete", Object: id, Business: &business, Before: auditRole(*r)})
	})
}
