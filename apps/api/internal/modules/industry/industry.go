// Package industry menjaga supaya sepuluh kategori usaha tidak bisa saling merusak.
// Kategori hanya bekerja lewat Set.Do. Uang dan stok tetap milik modul inti. Lihat docs/decisions/0005-kamar-kategori.md.
package industry

import (
	"context"
	"errors"
	"io/fs"
	"log/slog"
	"path"
	"runtime/debug"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

var (
	ErrPaused   = errors.New("kategori sedang dijeda")
	ErrUpdating = errors.New("tabel kategori belum diperbarui")
	ErrBusy     = errors.New("jatah kategori penuh")
	ErrBroken   = errors.New("kode kategori berhenti mendadak")
)

const (
	waitForSlot = 2 * time.Second
	workLimit   = 5 * time.Second
)

// Tab muncul kalau orangnya punya salah satu izin di Needs. WhilePaused hanya untuk yang tidak memakai kode kategori.
type Tab struct {
	Key         string
	Needs       []string
	WhilePaused bool
}

type Module struct {
	ID         string
	Tabs       []Tab
	Migrations fs.FS
	Flows      map[string]Flow // aturan uang dan stok per papan kerja
	Desk       Desk            // kosong kalau kategorinya tidak menyimpan apa pun sendiri
}

func (m Module) Schema() string { return "industry_" + m.ID }
func (m Module) DBRole() string { return "bantu_industry_" + m.ID }

// Version adalah nomor migrasi terakhir yang dibutuhkan kodenya.
func (m Module) Version() int64 {
	files, _ := fs.Glob(m.Migrations, "migrations/*.sql")
	var last int64
	for _, f := range files {
		number, _, _ := strings.Cut(path.Base(f), "_")
		n, err := strconv.ParseInt(number, 10, 64)
		if err != nil {
			panic("nama migrasi salah: " + m.ID + "/" + f)
		}
		last = max(last, n)
	}
	return last
}

type State string

const (
	Ready    State = "ready"
	Paused   State = "paused"
	Updating State = "updating"
)

type room struct {
	Module
	version int64
	slots   chan struct{}
}

// Set membagi koneksi database. Satu kategori paling banyak memakai seperempat, dan seperempat selalu disisakan untuk inti.
type Set struct {
	rooms  map[string]*room
	shared chan struct{}
}

func NewSet(maxConns int, modules []Module) *Set {
	quarter := max(maxConns/4, 1)
	s := &Set{rooms: map[string]*room{}, shared: make(chan struct{}, max(maxConns-quarter, 1))}
	for _, m := range modules {
		s.rooms[m.ID] = &room{Module: m, version: m.Version(), slots: make(chan struct{}, quarter)}
	}
	return s
}

// State memakai angka yang dibaca di transaksi yang sama, jadi jeda langsung berlaku tanpa menyalakan ulang server.
func (s *Set) State(id string, schemaVersion int64, paused bool) State {
	r := s.rooms[id]
	switch {
	case paused:
		return Paused
	case r == nil || schemaVersion < r.version:
		return Updating
	default:
		return Ready
	}
}

func (s *Set) Menu(id string, state State, permissions []string) []string {
	out := []string{}
	if r := s.rooms[id]; r != nil {
		for _, t := range r.Tabs {
			allowed := t.Needs == nil || slices.ContainsFunc(t.Needs, func(p string) bool { return slices.Contains(permissions, p) })
			if allowed && (state == Ready || t.WhilePaused) {
				out = append(out, t.Key)
			}
		}
	}
	return out
}

type Place struct{ User, Tenant, Business, Outlet uuid.UUID }

// Queries sengaja tidak punya Commit atau Rollback. Bentuknya sama dengan DBTX buatan sqlc.
type Queries interface {
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
	Query(context.Context, string, ...any) (pgx.Rows, error)
	QueryRow(context.Context, string, ...any) pgx.Row
}

// Room adalah semua yang boleh dipegang kode kategori.
type Room struct {
	Place
	Me          uuid.UUID // keanggotaan orangnya, cuma diisi oleh Inside
	Permissions []string
	DB          Queries
}

// Do menjalankan kode satu kategori di cabang yang memang memakai kategori itu.
// Error, panic, atau kehabisan waktu membatalkan seluruh transaksinya dan tidak menyentuh kategori lain.
func (s *Set) Do(ctx context.Context, d *db.DB, id string, at Place, fn func(context.Context, Room) error) (err error) {
	r := s.rooms[id]
	if r == nil {
		return access.ErrNotFound
	}
	release, err := s.enter(ctx, r)
	if err != nil {
		return err
	}
	defer release()
	defer func() {
		if v := recover(); v != nil {
			slog.ErrorContext(ctx, "kategori panic", "industry", id, "tenant_id", at.Tenant, "value", v, "stack", string(debug.Stack()))
			err = ErrBroken
		}
	}()
	ctx, cancel := context.WithTimeout(ctx, workLimit)
	defer cancel()
	return d.InTenantTx(ctx, at.User, at.Tenant, func(tx pgx.Tx, q *dbgen.Queries) error {
		w, err := workspace.Enter(ctx, q, workspace.Caller{User: at.User}, at.Tenant)
		if err != nil {
			return err
		}
		b, err := w.Business(ctx, at.Business)
		if err != nil {
			return err
		}
		here, ok := w.At(b, at.Outlet)
		if !ok {
			return access.ErrNotFound
		}
		o, err := q.FindOutlet(ctx, dbgen.FindOutletParams{TenantID: at.Tenant, BusinessID: at.Business, ID: at.Outlet})
		if errors.Is(err, pgx.ErrNoRows) || (err == nil && o.GroupID != id) {
			return access.ErrNotFound
		}
		if err != nil {
			return err
		}
		switch s.State(id, o.SchemaVersion, o.Paused) {
		case Paused:
			return ErrPaused
		case Updating:
			return ErrUpdating
		}
		if _, err := tx.Exec(ctx, "SET LOCAL ROLE "+pgx.Identifier{r.DBRole()}.Sanitize()); err != nil {
			return err
		}
		if err := fn(ctx, Room{Place: at, Me: w.Actor.MembershipID, Permissions: here.Grant.Permissions(), DB: tx}); err != nil {
			return err
		}
		// Ikut gagal kalau kode kategori menelan error database, jadi transaksi rusak tidak dikira berhasil.
		_, err = tx.Exec(ctx, "SET LOCAL ROLE NONE")
		return err
	})
}

func (s *Set) enter(ctx context.Context, r *room) (release func(), err error) {
	return s.enterWithin(ctx, r, waitForSlot)
}

func (s *Set) enterWithin(ctx context.Context, r *room, wait time.Duration) (release func(), err error) {
	ctx, cancel := context.WithTimeoutCause(ctx, wait, ErrBusy)
	defer cancel()
	select {
	case r.slots <- struct{}{}:
	case <-ctx.Done():
		return nil, context.Cause(ctx)
	}
	select {
	case s.shared <- struct{}{}:
	case <-ctx.Done():
		<-r.slots
		return nil, context.Cause(ctx)
	}
	return func() { <-s.shared; <-r.slots }, nil
}

// waitInside sengaja pendek, karena yang menunggu di sini sedang memegang koneksi dan kunci cabangnya.
const (
	waitInside  = 400 * time.Millisecond
	insideLimit = 3 * time.Second
)

// Inside menjalankan aturan kategori di tengah transaksi inti yang sudah membuka cabangnya.
// Akun databasenya berganti ke akun kamar itu, jadi kode kategori tetap tidak bisa menyentuh uang, stok, atau kamar lain.
func (s *Set) Inside(ctx context.Context, p *workspace.Place, fn func(context.Context, Desk, Room) error) (err error) {
	id := p.Outlet.GroupID
	r := s.rooms[id]
	if r == nil {
		return ErrUpdating
	}
	switch s.State(id, p.Outlet.SchemaVersion, p.Outlet.Paused) {
	case Paused:
		return ErrPaused
	case Updating:
		return ErrUpdating
	}
	desk := r.Desk
	if desk == nil {
		return fn(ctx, Plain{}, Room{})
	}
	release, err := s.enterWithin(ctx, r, waitInside)
	if err != nil {
		return err
	}
	defer release()
	defer func() {
		if v := recover(); v != nil {
			slog.ErrorContext(ctx, "kategori panic", "industry", id, "tenant_id", p.Tenant, "value", v, "stack", string(debug.Stack()))
			err = ErrBroken
		}
	}()
	inner, cancel := context.WithTimeout(ctx, insideLimit)
	defer cancel()
	tx := p.Tx()
	if _, err := tx.Exec(inner, "SET LOCAL ROLE "+pgx.Identifier{r.DBRole()}.Sanitize()); err != nil {
		return err
	}
	at := Place{User: p.User, Tenant: p.Tenant, Business: p.Business.ID, Outlet: p.Outlet.ID}
	if err := fn(inner, desk, Room{Place: at, Me: p.Me(), DB: tx}); err != nil {
		return err
	}
	_, err = tx.Exec(ctx, "SET LOCAL ROLE NONE")
	return err
}
