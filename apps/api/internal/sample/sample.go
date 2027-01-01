// Package sample berisi dua ruang usaha rekaan untuk uji dan pengembangan lokal.
package sample

import (
	"context"
	"fmt"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/identity"
)

func id(n string) uuid.UUID { return uuid.MustParse("0b0e7a52-7f0e-4b0e-9a56-2a3a8a0c" + n) }

var (
	TenantA, TenantB = id("0001"), id("0002")
	Toko, Laundry    = id("0011"), id("0012")
	A1, A2, B1       = id("0101"), id("0102"), id("0103")
	OwnerA, CashierA = id("1001"), id("1002")
	ManagerA, OwnerB = id("1003"), id("1004")

	StaffOwnerA, StaffCashierA = id("3001"), id("3002")
	StaffManagerA, StaffOwnerB = id("3003"), id("3004")
)

const (
	PhoneOwnerA, PhoneCashierA = "+6281200000001", "+6281200000002"
	PhoneManagerA, PhoneOwnerB = "+6281200000003", "+6281200000004"
)

// RoleID menyebut peran bawaan di ruang A (0) atau B (1).
func RoleID(tenant int, code string) uuid.UUID {
	i := slices.IndexFunc(catalog.DefaultRoles(), func(r catalog.Role) bool { return r.Code == code })
	return id(fmt.Sprintf("2%d%02d", tenant, i+1))
}

// Release membuka jenis usaha di database lokal supaya pendaftaran bisa dicoba. Di produksi, yang belum lulus uji tetap tertutup.
func Release(ctx context.Context, conn *pgx.Conn) error {
	_, err := conn.Exec(ctx, `UPDATE business_templates SET status = 'pilot' WHERE status = 'draft'`)
	return err
}

// OpenSignup membuka pendaftaran dan kode WA serta email di database lokal. Bawaannya tertutup, dan di produksi cuma tim yang membukanya dari admin.
func OpenSignup(ctx context.Context, conn *pgx.Conn) error {
	_, err := conn.Exec(ctx, `INSERT INTO backoffice.documents (collection, id, body) VALUES ('sistem', 'daftar_buka', '{"nilai":"ya"}'), ('sistem', 'kode_kirim', '{"nilai":"ya"}') ON CONFLICT (collection, id) DO NOTHING`)
	return err
}

// Insert memakai koneksi admin supaya nomor ID-nya bisa ditentukan sendiri.
func Insert(ctx context.Context, conn *pgx.Conn, password string) error {
	hash, err := identity.HashPassword(ctx, password)
	if err != nil {
		return err
	}
	return pgx.BeginFunc(ctx, conn, func(tx pgx.Tx) error {
		b := &pgx.Batch{}
		for _, u := range []struct {
			id          uuid.UUID
			phone, name string
		}{{OwnerA, PhoneOwnerA, "Sari"}, {CashierA, PhoneCashierA, "Rina"}, {ManagerA, PhoneManagerA, "Dewi"}, {OwnerB, PhoneOwnerB, "Bayu"}} {
			b.Queue(`INSERT INTO identity.users (id, phone_e164, display_name, password_hash) VALUES ($1,$2,$3,$4)`, u.id, u.phone, u.name, hash)
		}
		b.Queue(`INSERT INTO tenants (id, name) VALUES ($1,'Usaha Bu Sari'), ($2,'Laundry Bersih')`, TenantA, TenantB)
		b.Queue(`INSERT INTO businesses (tenant_id, id, name, template_id) VALUES ($1,$2,'Toko Bu Sari','kelontong'), ($3,$4,'Laundry Bersih','laundry')`, TenantA, Toko, TenantB, Laundry)
		b.Queue(`INSERT INTO outlets (tenant_id, business_id, id, name, timezone) VALUES
			($1,$2,$3,'Pasar','Asia/Jakarta'), ($1,$2,$4,'Terminal','Asia/Jakarta'), ($5,$6,$7,'Pusat','Asia/Makassar')`, TenantA, Toko, A1, A2, TenantB, Laundry, B1)
		b.Queue(`INSERT INTO enabled_modules (tenant_id, business_id, module_key, enabled) VALUES ($1,$2,'timbang',true), ($1,$2,'satuan',true), ($3,$4,'timbang',true)`, TenantA, Toko, TenantB, Laundry)
		b.Queue(`INSERT INTO subscriptions (tenant_id, plan_version_id, kind, start_at, end_at) VALUES ($1,'tumbuh-1','trial',now(),now() + interval '14 days'), ($2,'mulai-1','trial',now(),now() + interval '14 days')`, TenantA, TenantB)
		for _, m := range []struct {
			tenant, id, user   uuid.UUID
			name, phone, title string
		}{
			{TenantA, StaffOwnerA, OwnerA, "Sari", PhoneOwnerA, "Pemilik"}, {TenantA, StaffCashierA, CashierA, "Rina", PhoneCashierA, "Kasir"},
			{TenantA, StaffManagerA, ManagerA, "Dewi", PhoneManagerA, "Manajer"}, {TenantB, StaffOwnerB, OwnerB, "Bayu", PhoneOwnerB, "Pemilik"},
		} {
			b.Queue(`INSERT INTO memberships (tenant_id, id, user_id, display_name, phone_e164, title, joined_at) VALUES ($1,$2,$3,$4,$5,$6,now())`, m.tenant, m.id, m.user, m.name, m.phone, m.title)
		}
		for i, tenant := range []uuid.UUID{TenantA, TenantB} {
			for _, r := range catalog.DefaultRoles() {
				role := RoleID(i, r.Code)
				b.Queue(`INSERT INTO roles (tenant_id, id, code, name, description, max_discount_pct) VALUES ($1,$2,$3,$4,$5,$6)`, tenant, role, r.Code, r.Name, r.Description, r.Grant.MaxDiscountPct)
				for m, l := range r.Grant.Levels {
					b.Queue(`INSERT INTO role_modules (tenant_id, role_id, module_key, level) VALUES ($1,$2,$3,$4)`, tenant, role, m, l.String())
				}
				b.Queue(`INSERT INTO role_specials (tenant_id, role_id, special) SELECT $1, $2, unnest($3::text[])`, tenant, role, r.Grant.Specials)
			}
		}
		b.Queue(`INSERT INTO role_assignments (tenant_id, membership_id, role_id, business_id, outlet_id) VALUES
			($1,$2,$3,NULL,NULL), ($1,$4,$5,$6,$7), ($1,$8,$9,$6,$10), ($11,$12,$13,NULL,NULL)`,
			TenantA, StaffOwnerA, RoleID(0, "owner"), StaffCashierA, RoleID(0, "cashier"), Toko, A1, StaffManagerA, RoleID(0, "manager"), A2, TenantB, StaffOwnerB, RoleID(1, "owner"))
		return tx.SendBatch(ctx, b).Close()
	})
}
