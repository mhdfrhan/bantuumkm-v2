// Package workspace membuka satu ruang usaha: siapa orangnya, paketnya, dan menu yang hidup, semuanya dari transaksi yang sama.
package workspace

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
)

type Caller struct {
	User      uuid.UUID
	RequestID string
	// Admit membatasi permintaan per ruang usaha. Dipanggil setelah keanggotaannya terbukti, jadi orang luar tidak bisa menghabiskan jatahnya.
	Admit func(tenant uuid.UUID) error
}

func (c Caller) admit(tenant uuid.UUID) error {
	if c.Admit == nil {
		return nil
	}
	return c.Admit(tenant)
}

// Space hanya berlaku di dalam Open.
type Space struct {
	*dbgen.Queries
	Caller
	Tenant uuid.UUID
	Actor  access.Actor
	Plan   plan.Current
	tx     pgx.Tx
}

// Tx cuma untuk internal/modules/industry dan internal/billing, yang perlu berganti akun database di tengah transaksi ini.
func (s *Space) Tx() pgx.Tx { return s.tx }

// Open memeriksa keanggotaan sebelum membaca apa pun.
func Open(ctx context.Context, d *db.DB, c Caller, tenant uuid.UUID, fn func(context.Context, *Space) error) error {
	return d.InTenantTx(ctx, c.User, tenant, func(tx pgx.Tx, q *dbgen.Queries) error {
		s, err := Enter(ctx, q, c, tenant)
		if err != nil {
			return err
		}
		s.tx = tx
		return fn(ctx, s)
	})
}

// Enter dipakai yang sudah punya transaksi sendiri. Transaksinya harus sudah berada di ruang usaha itu.
func Enter(ctx context.Context, q *dbgen.Queries, c Caller, tenant uuid.UUID) (*Space, error) {
	s := &Space{Queries: q, Caller: c, Tenant: tenant}
	var err error
	if s.Actor, err = access.Load(ctx, q, c.User, tenant); err != nil {
		return nil, err
	}
	if err = c.admit(tenant); err != nil {
		return nil, err
	}
	s.Plan, err = plan.Load(ctx, q, tenant, time.Now())
	return s, err
}

// Behind membuka ruang usaha buat petugas latar. Tidak ada orangnya, jadi Actor-nya kosong dan semua pemeriksaan izin orang pasti gagal.
func Behind(ctx context.Context, d *db.DB, tenant uuid.UUID, fn func(context.Context, *Space) error) error {
	return d.InTenantTx(ctx, uuid.Nil, tenant, func(tx pgx.Tx, q *dbgen.Queries) (err error) {
		s := &Space{Queries: q, Tenant: tenant, tx: tx}
		if s.Plan, err = plan.Load(ctx, q, tenant, time.Now()); err != nil {
			return err
		}
		return fn(ctx, s)
	})
}

// OpenToChange sama dengan Open, tapi perubahan di satu ruang usaha berjalan bergantian.
// Izin dibaca sesudah antre, jadi orang yang baru dicabut di antrean depannya tidak ikut lolos.
func OpenToChange(ctx context.Context, d *db.DB, c Caller, tenant uuid.UUID, fn func(context.Context, *Space) error) error {
	return d.InTenantTx(ctx, c.User, tenant, func(tx pgx.Tx, q *dbgen.Queries) error {
		if _, err := access.Load(ctx, q, c.User, tenant); err != nil {
			return err
		}
		if err := q.LockTenant(ctx, tenant); err != nil {
			return err
		}
		s, err := Enter(ctx, q, c, tenant)
		if err != nil {
			return err
		}
		s.tx = tx
		return fn(ctx, s)
	})
}

type Business struct {
	dbgen.FindBusinessRow
	Template catalog.Template
	// Chosen adalah fitur yang dinyalakan pemilik, Active yang benar-benar hidup setelah kunci paket.
	Chosen, Active []string
	// Settling adalah fitur yang sebenarnya sudah mati, tapi masih dibuka karena ada hak orang yang belum dibayar. Tidak ada catatan baru yang lahir di sana.
	Settling []string
}

// Charges adalah aturan tambahan di nota usaha ini.
func (b Business) Charges() money.ChargeRules {
	return money.ChargeRules{Service: int(b.ServiceRate), Tax: int(b.TaxRate), TaxName: b.TaxName, Round: money.Rupiah(b.CashRounding), Nearest: b.CashNearest}
}

// ChargeRules adalah bentuk yang sama buat layar.
func (b Business) ChargeRules() contract.ChargeRules {
	return contract.ChargeRules{ServiceRate: int(b.ServiceRate), TaxName: b.TaxName, TaxRate: int(b.TaxRate), Delivery: b.DeliveryOn, Rounding: int(b.CashRounding), Nearest: b.CashNearest}
}

// Delivery membaca ongkir yang diketik. Kosong berarti tidak ada. had adalah yang sudah tercatat, jadi tetap boleh walau fiturnya dimatikan.
func (p *Place) Delivery(in *string, had money.Rupiah) (money.Rupiah, error) {
	if in == nil || *in == "" {
		return 0, nil
	}
	f := Form{}
	n := f.Money("delivery", *in, "Isi ongkirnya pakai angka.")
	if n > 100_000_000 {
		f.Wrong("delivery", "Ongkirnya kegedean.")
	} else if n > had && !p.Business.DeliveryOn {
		f.Wrong("delivery", "Ongkir belum dinyalain di Pengaturan.")
	}
	return n, f.Err()
}

// FlowModules adalah fitur yang dibutuhkan alur yang dipakai sekarang, ditambah alur lama yang kerjaannya belum beres.
func (b Business) FlowModules() []string {
	return catalog.FlowModules(slices.Concat(b.Flows, b.OutletFlows, b.OpenFlows))
}

// BusinessFor membaca usahanya tanpa melihat siapa yang meminta. Cuma untuk kabar dari penyedia bayar dan nota yang dibuka pembeli.
func BusinessFor(ctx context.Context, q *dbgen.Queries, tenant, id uuid.UUID) (b Business, err error) {
	b.FindBusinessRow, err = q.FindBusiness(ctx, dbgen.FindBusinessParams{TenantID: tenant, ID: id})
	if errors.Is(err, pgx.ErrNoRows) {
		return b, access.ErrNotFound
	}
	if err != nil {
		return b, err
	}
	var ok bool
	if b.Template, ok = catalog.FindTemplate(b.TemplateID); !ok {
		return b, errors.New("jenis usaha tidak ada di peta: " + b.TemplateID)
	}
	return b, nil
}

// Commission adalah nama fitur komisi di menu Fitur.
const Commission = "komisi"

// Storefront membuka pesanan yang tercatat dan chat di toko online. Halaman tokonya sendiri ada di semua paket.
const Storefront = "storefront"

// StandardReceipt selalu bisa dipakai. Gaya nota lainnya butuh lisensi BrandReceipt.
const (
	StandardReceipt = "standard"
	BrandReceipt    = "brand_receipt"
)

// Design adalah gaya nota yang benar-benar boleh tampil sekarang. Pilihan pemiliknya tetap tersimpan waktu paketnya habis.
func (b Business) Design(cur plan.Current) string {
	if !b.Brands(cur) {
		return StandardReceipt
	}
	return b.ReceiptDesign
}

// Brands berarti logo, tagline, sosmed, dan desain notanya boleh dipakai sekarang.
func (b Business) Brands(cur plan.Current) bool {
	return cur.Owns(BrandReceipt, b.ID, nil, b.Template)
}

// Identity adalah hiasan nota yang boleh tampil sekarang. Sama seperti gaya, isinya tetap tersimpan waktu paketnya habis.
func (b Business) Identity(cur plan.Current) (contract.ReceiptIdentity, string) {
	if !b.Brands(cur) {
		return contract.ReceiptIdentity{Shape: contract.Soft}, ""
	}
	return b.ReceiptIdentity, b.LogoTag
}

// Business menjawab tidak ada kalau orang ini tidak bekerja di sana.
func (s *Space) Business(ctx context.Context, id uuid.UUID) (b Business, err error) {
	if !s.Actor.Belongs(id) {
		return b, access.ErrNotFound
	}
	return s.Alive(ctx, id)
}

// Alive membaca usahanya beserta fitur yang hidup, tanpa memeriksa siapa yang meminta. Yang memanggil wajib sudah memeriksanya, atau memang petugas latar.
func (s *Space) Alive(ctx context.Context, id uuid.UUID) (b Business, err error) {
	if b, err = BusinessFor(ctx, s.Queries, s.Tenant, id); err != nil {
		return b, err
	}
	rows, err := s.ListEnabledModules(ctx, s.Tenant)
	if err != nil {
		return b, err
	}
	for _, r := range rows {
		if r.BusinessID == id {
			b.Chosen = append(b.Chosen, r.ModuleKey)
		}
	}
	// Fitur yang dibutuhkan alurnya ikut nyala. Itu bukan pilihan pemilik di menu Fitur, jadi tidak dicatat di sana.
	need := append(slices.Clone(b.Chosen), b.FlowModules()...)
	if slices.Contains(b.Chosen, catalog.OnlineStore) && b.Template.SellsOnline() && !slices.Contains(need, catalog.OnlineModules()[0]) {
		// Papannya tetap terbuka sesudah fitur tambahannya habis, selama masih ada pesanan toko yang belum beres.
		open := s.Plan.Owns(Storefront, b.ID, nil, b.Template)
		if !open {
			if open, err = s.HasOpenStoreOrder(ctx, dbgen.HasOpenStoreOrderParams{TenantID: s.Tenant, BusinessID: id}); err != nil {
				return b, err
			}
		}
		if open {
			need = append(need, catalog.OnlineModules()...)
		}
	}
	b.Active = s.Plan.Active(b.Template, need)
	// Fitur yang ditutup tim dari admin ikut mati di sini, jadi menu, izin, dan semua jalurnya menurut.
	set := settings.Now()
	b.Active = slices.DeleteFunc(b.Active, func(m string) bool { return !set.Allows(m, s.Tenant.String()) })
	if !slices.Contains(b.Active, Commission) {
		left, err := s.HasCommissionLeft(ctx, dbgen.HasCommissionLeftParams{TenantID: s.Tenant, BusinessID: id})
		if err != nil {
			return b, err
		}
		if left {
			b.Active, b.Settling = append(b.Active, Commission), []string{Commission}
		}
	}
	return b, err
}

// At mengembalikan akses orang ini di satu cabang, tanpa menu yang fiturnya mati.
func (s *Space) At(b Business, outlet uuid.UUID) (access.Assignment, bool) {
	a, ok := s.Actor.At(b.ID, outlet)
	a.Grant = a.Grant.Within(b.Active)
	return a, ok
}

// Boards adalah papan kerja yang boleh dilihat dengan izin ini. Yang di own cuma terlihat kerjaannya sendiri.
func (b Business) Boards(g access.Grant) (all, own []string) {
	all, own = []string{}, []string{}
	for _, m := range b.Active {
		l := g.Levels[m]
		if len(b.Template.Stages(m)) == 0 || (!g.Owner && l == access.None) {
			continue
		}
		all = append(all, m)
		if !g.Owner && l == access.Own {
			own = append(own, m)
		}
	}
	return all, own
}

// Owner memastikan yang memanggil adalah pemilik untuk seluruh usaha ini.
func (s *Space) Owner(ctx context.Context, business uuid.UUID) (Business, error) {
	b, err := s.Business(ctx, business)
	if err != nil {
		return b, err
	}
	if a, ok := s.Actor.In(business); !ok || !a.Grant.Owner {
		return b, problem.Forbidden
	}
	return b, nil
}

// NotEnded menahan catatan baru setelah masa paket habis. Mengurangi akses dan keluar tetap boleh, jadi tidak memakai ini.
func (s *Space) NotEnded() error {
	if s.Plan.Closing != nil {
		return problem.Closing
	}
	if s.Plan.Status == plan.ReadOnly {
		return problem.ReadOnly
	}
	// Jatahnya bisa menyusut waktu turun paket atau tambahan karyawannya habis. Yang ditahan yang paling baru, dan tidak ada yang dihapus.
	if !s.Actor.Owner() && s.Actor.Ahead >= int64(s.Plan.StaffLimit) {
		return problem.New(403, "STAFF_PAUSED", "Jatah karyawan di paket usahamu lagi penuh, jadi kamu belum bisa nyatet. Kabarin pemiliknya, ya.")
	}
	return nil
}

type Change struct {
	Action           string
	Object           uuid.UUID
	Business, Outlet *uuid.UUID
	Before, After    any
}

// Audit menyimpan sebelum dan sesudahnya. Jangan memasukkan sandi, kode, atau nomor WA.
func (s *Space) Audit(ctx context.Context, c Change) error {
	raw, err := json.Marshal(map[string]any{"before": c.Before, "after": c.After})
	if err != nil {
		return err
	}
	return s.InsertAudit(ctx, dbgen.InsertAuditParams{TenantID: s.Tenant, ActorUserID: &s.User, BusinessID: c.Business, OutletID: c.Outlet, Action: c.Action, ObjectID: c.Object, Changes: raw, RequestID: s.RequestID})
}

// None berarti barisnya memang tidak ada, bukan gagal dibaca.
func None(err error) bool { return errors.Is(err, pgx.ErrNoRows) }

// Changed mengubah nol baris menjadi bentrok versi.
func Changed(n int64, err error) error {
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && n == 0) {
		return problem.Conflict
	}
	return err
}
