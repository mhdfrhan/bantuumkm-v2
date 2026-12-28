package workspace

import (
	"context"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"fmt"
	"slices"
	"time"
	_ "time/tzdata" // zona waktu cabang tetap ada di server yang tidak memasangnya

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
)

// Place adalah satu cabang yang izinnya sudah diperiksa, atau daftar bersama satu usaha kalau Outlet.ID kosong.
type Place struct {
	*Space
	Business Business
	Outlet   dbgen.FindOutletRow
	duties   []access.Assignment
	codes    []string
}

func (p *Place) Can(code string) bool { return slices.Contains(p.codes, code) }

// On menjawab apakah satu fitur benar-benar hidup di usaha ini.
func (p *Place) On(module string) bool { return slices.Contains(p.Business.Active, module) }

// Runs sama dengan On, tapi tidak untuk fitur yang tinggal diselesaikan.
func (p *Place) Runs(module string) bool {
	return p.On(module) && !slices.Contains(p.Business.Settling, module)
}

// Flows adalah alur yang dipakai cabang ini, yang pertama jadi alur utama. Kosong berarti usahanya belum pernah memilih.
func (p *Place) Flows() (out []catalog.Flow) {
	keys := p.Outlet.Flows
	if keys == nil {
		keys = p.Business.Flows
	}
	keys, _ = p.Business.Template.PickFlows(keys)
	for _, k := range keys {
		f, _ := catalog.FindFlow(k)
		out = append(out, f)
	}
	return out
}

var NotOurFlow = problem.Field("flow", "Cara ini nggak dipakai di cabangmu.")

// Sells menahan catatan baru di alur yang butuh fitur tambahan. Yang sudah terjual tetap dilayani, jadi tidak diperiksa di sini.
// Haknya dibaca dari transaksi yang sama dengan catatannya. outlet kosong berarti buat seluruh usaha.
func (s *Space) Sells(b Business, outlet *uuid.UUID, f catalog.Flow) error {
	if f.Addon == "" || s.Plan.Owns(f.Addon, b.ID, outlet, b.Template) {
		return nil
	}
	e := problem.New(403, "ADDON_REQUIRED", f.Name+" butuh fitur tambahan. Yang udah terjual tetap bisa dipakai.")
	e.Fields = map[string]string{"addon": f.Addon}
	return e
}

func (p *Place) Sells(f catalog.Flow) error { return p.Space.Sells(p.Business, &p.Outlet.ID, f) }

func (p *Place) till(key *string, first func(catalog.Flow) bool) (*catalog.Flow, error) {
	for _, f := range p.Flows() {
		if f.AtTill() && (Str(key) == f.Key || (Str(key) == "" && first(f))) {
			return &f, nil
		}
	}
	if Str(key) != "" {
		return nil, NotOurFlow
	}
	return nil, nil
}

// TillFlow adalah cara jualan yang dipilih di kasir, atau yang utama kalau tidak dipilih.
func (p *Place) TillFlow(key *string) (*catalog.Flow, error) {
	return p.till(key, func(catalog.Flow) bool { return true })
}

// LaterFlow sama, tapi cuma yang boleh dibikin sebelum dibayar.
func (p *Place) LaterFlow(key *string) (*catalog.Flow, error) {
	f, err := p.till(key, catalog.Flow.PayLater)
	if err == nil && ((f == nil && len(p.Flows()) > 0) || (f != nil && !f.PayLater())) {
		err = problem.Rule("NOT_PAID", "Di cara ini bayar dulu, baru dibikin.")
	}
	return f, err
}

func (p *Place) IsOwner() bool {
	return slices.ContainsFunc(p.duties, func(a access.Assignment) bool { return a.Grant.Owner })
}

// Special selalu benar untuk pemilik.
func (p *Place) Special(name string) bool {
	return p.IsOwner() || slices.ContainsFunc(p.duties, func(a access.Assignment) bool { return slices.Contains(a.Grant.Specials, name) })
}

func (p *Place) MaxDiscountPct() (n int) {
	for _, a := range p.duties {
		n = max(n, a.Grant.MaxDiscountPct)
	}
	return n
}

// Level adalah akses orang ini di satu menu. Menu yang fiturnya mati tidak punya akses, juga untuk pemilik.
func (p *Place) Level(module string) (l access.Level) {
	if !p.On(module) {
		return access.None
	}
	if p.IsOwner() {
		return access.Manage
	}
	for _, a := range p.duties {
		l = max(l, a.Grant.Levels[module])
	}
	return l
}

// Zone adalah zona waktu cabangnya.
func (p *Place) Zone() *time.Location {
	zone, err := time.LoadLocation(p.Outlet.Timezone)
	if err != nil {
		return time.UTC
	}
	return zone
}

func (p *Place) Me() uuid.UUID { return p.Actor.MembershipID }

// Today adalah tanggal di cabangnya, bukan tanggal server.
func (p *Place) Today() money.Day {
	return money.DayOf(time.Now().In(p.Zone()))
}

// Log mencatat jejak perubahan. Jangan memasukkan nomor WA atau alamat orang.
func (p *Place) Log(ctx context.Context, action string, object uuid.UUID, before, after any) error {
	c := Change{Action: action, Object: object, Business: &p.Business.ID, Before: before, After: after}
	if p.Outlet.ID != uuid.Nil {
		c.Outlet = &p.Outlet.ID
	}
	return p.Audit(ctx, c)
}

// Need adalah syarat membuka satu cabang. Cukup punya salah satu kodenya.
type Need struct {
	Codes []string
	Write bool
}

func Read(codes ...string) Need  { return Need{Codes: codes} }
func Write(codes ...string) Need { return Need{Codes: codes, Write: true} }

func (p *Place) check(n Need) error {
	for _, a := range p.duties {
		p.codes = append(p.codes, a.Grant.Permissions()...)
	}
	if !slices.ContainsFunc(n.Codes, p.Can) {
		return problem.Forbidden
	}
	if !n.Write {
		return nil
	}
	return p.Writable()
}

// Writable memeriksa masa paket dan keadaan cabangnya. Dipakai juga waktu yang mencatat bukan orang yang masuk akun.
func (p *Place) Writable() error {
	if err := p.NotEnded(); err != nil {
		return err
	}
	if p.Outlet.RestingAt != nil {
		return problem.Rule("OUTLET_RESTING", "Cabang ini lagi diistirahatin. Buka lagi dulu di menu Cabang.")
	}
	if p.Outlet.Kind == "branch" && p.Outlet.Ahead >= int64(p.Plan.OutletLimit) {
		return problem.Rule("OUTLET_PAUSED", fmt.Sprintf("Paket %s cuma buat %d cabang, jadi cabang ini belum bisa nyatet. Pemilik bisa istirahatin cabang lain, nambah jatah cabang, atau naik paket.", p.Plan.Name, p.Plan.OutletLimit))
	}
	return nil
}

// enter mengunci lalu memuat izin. Kunci dipasang sesudah keanggotaannya terbukti, jadi orang luar tidak bisa menahan antrean.
func enter(ctx context.Context, d *db.DB, c Caller, tenant, lock uuid.UUID, n Need, fn func(context.Context, *Space) error) error {
	if !n.Write {
		return Open(ctx, d, c, tenant, fn)
	}
	return d.InTenantTx(ctx, c.User, tenant, func(tx pgx.Tx, q *dbgen.Queries) error {
		if _, err := access.Load(ctx, q, c.User, tenant); err != nil {
			return err
		}
		if err := q.LockShared(ctx, tenant); err != nil {
			return err
		}
		if err := q.LockPlace(ctx, lock); err != nil {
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

// Alone membuka satu cabang buat petugas latar, atas nama orang yang dulu menyuruhnya. Tidak ada izin yang ikut, jadi semua pemeriksaan izin pasti gagal.
func (s *Space) Alone(ctx context.Context, business, outlet, by uuid.UUID) (*Place, error) {
	s.Actor = access.Actor{MembershipID: by, TenantID: s.Tenant, Name: "BantuUMKM", Ahead: -1}
	p := &Place{Space: s}
	var err error
	if p.Business, err = s.Alive(ctx, business); err != nil {
		return nil, err
	}
	p.Outlet, err = s.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: s.Tenant, BusinessID: business, ID: outlet})
	return p, err
}

// At adalah alamat satu cabang di permintaan.
type At struct{ Tenant, Business, Outlet uuid.UUID }

// OpenOutlet memeriksa orangnya, cabangnya, izinnya, masa paket, lalu keadaan cabangnya, dalam urutan itu.
func OpenOutlet(ctx context.Context, d *db.DB, c Caller, at At, n Need, fn func(context.Context, *Place) error) error {
	return enter(ctx, d, c, at.Tenant, at.Outlet, n, func(ctx context.Context, s *Space) error {
		p := &Place{Space: s}
		var err error
		if p.Business, err = s.Business(ctx, at.Business); err != nil {
			return err
		}
		duty, ok := s.At(p.Business, at.Outlet)
		if !ok {
			return access.ErrNotFound
		}
		if p.Outlet, err = s.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: at.Tenant, BusinessID: at.Business, ID: at.Outlet}); err != nil {
			return err
		}
		p.duties = []access.Assignment{duty}
		if err = p.check(n); err != nil {
			return err
		}
		return fn(ctx, p)
	})
}

// OpenShared membuka daftar yang dipakai bersama semua cabang, misalnya pelanggan. Izinnya cukup dari salah satu tugasnya di usaha itu.
func OpenShared(ctx context.Context, d *db.DB, c Caller, tenant, business uuid.UUID, n Need, fn func(context.Context, *Place) error) error {
	return enter(ctx, d, c, tenant, business, n, func(ctx context.Context, s *Space) error {
		p := &Place{Space: s}
		var err error
		if p.Business, err = s.Business(ctx, business); err != nil {
			return err
		}
		p.duties = s.shared(p.Business)
		if err = p.check(n); err != nil {
			return err
		}
		return fn(ctx, p)
	})
}

// LockShared menahan daftar bersama dari dalam pekerjaan satu cabang. Urutannya selalu cabang dulu, baru daftar bersama.
func (p *Place) LockShared(ctx context.Context) error { return p.LockPlace(ctx, p.Business.ID) }

// Once menjalankan satu perintah sekali saja. Kiriman ulang menerima hasil yang sama.
func Once[T any](ctx context.Context, p *Place, operation string, key uuid.UUID, request any, fn func() (T, error)) (T, error) {
	cmd := idempotency.Command{Tenant: p.Tenant, User: p.User, Business: p.Business.ID, Outlet: p.Outlet.ID, Operation: operation, Key: key}
	out, _, err := idempotency.Do(ctx, p.Queries, cmd, request, fn)
	return out, err
}

// Page menunjuk tempat berhenti di daftar yang urut dari yang terbaru.
type Page struct {
	Before time.Time
	ID     uuid.UUID
}

var first = Page{time.Date(9999, 1, 1, 0, 0, 0, 0, time.UTC), uuid.Max}

func ParsePage(s *string) (Page, error) {
	if s == nil || *s == "" {
		return first, nil
	}
	raw, err := base64.RawURLEncoding.DecodeString(*s)
	if err != nil || len(raw) != 24 {
		return first, problem.Field("cursor", "Muat ulang daftarnya.")
	}
	at := time.UnixMicro(int64(binary.BigEndian.Uint64(raw)))
	if at.Year() < 2000 || at.Year() > 9999 {
		return first, problem.Field("cursor", "Muat ulang daftarnya.")
	}
	return Page{at, uuid.UUID(raw[8:])}, nil
}

// Next kosong kalau halamannya tidak penuh, berarti sudah habis.
func Next(full bool, at time.Time, id uuid.UUID) *string {
	if !full {
		return nil
	}
	s := base64.RawURLEncoding.EncodeToString(append(binary.BigEndian.AppendUint64(nil, uint64(at.UnixMicro())), id[:]...))
	return &s
}

// Trashed menunjuk barang di Sampah yang mau dipulihkan atau dihapus permanen.
type Trashed struct {
	Tenant, Business, ID uuid.UUID
	Code                 string // izin yang diperlukan untuk memulihkan
	Purge                bool   // cuma pemilik
}

// OpenTrash menjalankan satu perubahan dari tab Sampah. find mengembalikan cabangnya, atau nomor kosong kalau dipakai bersama.
func OpenTrash(ctx context.Context, d *db.DB, c Caller, t Trashed, find func(context.Context, *Space) (uuid.UUID, error), fn func(context.Context, *Place) error) error {
	return OpenToChange(ctx, d, c, t.Tenant, func(ctx context.Context, s *Space) error {
		p := &Place{Space: s}
		var err error
		if p.Business, err = s.Business(ctx, t.Business); err != nil {
			return err
		}
		outlet, err := find(ctx, s)
		if err != nil {
			return err
		}
		if outlet == uuid.Nil {
			p.duties = s.shared(p.Business)
		} else {
			duty, ok := s.At(p.Business, outlet)
			if !ok {
				return access.ErrNotFound
			}
			p.duties = []access.Assignment{duty}
		}
		if t.Purge {
			if !p.IsOwner() {
				return problem.Forbidden
			}
			p.Outlet.ID = outlet
			return fn(ctx, p)
		}
		if outlet != uuid.Nil {
			p.Outlet, err = s.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: t.Tenant, BusinessID: t.Business, ID: outlet})
			if errors.Is(err, pgx.ErrNoRows) {
				return problem.Rule("RESTORE_FIRST", "Cabangnya juga ada di Sampah. Pulihin cabangnya dulu, ya.")
			}
			if err != nil {
				return err
			}
		}
		if err = p.check(Write(t.Code)); err != nil {
			return err
		}
		return fn(ctx, p)
	})
}

// shared adalah semua tugas orang ini di satu usaha, dipakai untuk daftar yang tidak terikat cabang.
func (s *Space) shared(b Business) (out []access.Assignment) {
	for _, a := range s.Actor.Assignments {
		if a.BusinessID == nil || *a.BusinessID == b.ID {
			a.Grant = a.Grant.Within(b.Active)
			out = append(out, a)
		}
	}
	return out
}

// Number memberi nomor urut berikutnya di cabang ini, contoh A012. Dipanggil sesudah cabangnya dikunci, jadi tidak ada yang bolong atau kembar.
func Number(ctx context.Context, p *Place, prefix string) (string, error) {
	n, err := p.NextNumber(ctx, dbgen.NextNumberParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID})
	return fmt.Sprintf("%s%03d", prefix, n), err
}

// Run menjalankan banyak tulisan dalam sekali kirim dan mengembalikan kesalahan pertamanya.
func Run(batch func(func(int, error))) (err error) {
	batch(func(_ int, e error) {
		if err == nil {
			err = e
		}
	})
	return err
}

// OwnOnly berarti orang ini cuma boleh melihat catatannya sendiri di menu itu.
func (p *Place) OwnOnly(module string) bool {
	return !slices.ContainsFunc(p.duties, func(a access.Assignment) bool {
		l, ok := a.Grant.Levels[module]
		return a.Grant.Owner || (ok && l != access.Own)
	})
}

// View adalah satu bagian catatan yang boleh dilihat. Outlet kosong berarti semua cabang, OnlyBy diisi kalau cuma miliknya sendiri.
type View struct{ Outlet, OnlyBy *uuid.UUID }

// Views memakai tugas yang berlaku di tiap cabang, jadi tidak ada cabang yang terlihat lebih atau terhitung dua kali.
func (p *Place) Views(ctx context.Context, all, own string) ([]View, error) {
	outlets, err := p.ListOutlets(ctx, p.Tenant)
	if err != nil {
		return nil, err
	}
	me, out, whole := p.Me(), []View{}, true
	for _, o := range outlets {
		if o.BusinessID != p.Business.ID {
			continue
		}
		duty, _ := p.At(p.Business, o.ID)
		codes, v := duty.Grant.Permissions(), View{Outlet: &o.ID}
		if !slices.Contains(codes, all) {
			whole = false
			if !slices.Contains(codes, own) {
				continue
			}
			v.OnlyBy = &me
		}
		out = append(out, v)
	}
	if whole {
		return []View{{}}, nil
	}
	return out, nil
}
