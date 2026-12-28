// Package db membuka database dan memastikan setiap query ruang usaha berjalan di dalam konteksnya.
package db

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"bantuumkm/api/internal/platform/dbgen"
)

type DB struct {
	pool *pgxpool.Pool
	opts pgx.TxOptions
}

// Snapshot membuat semua query dalam satu transaksi membaca keadaan di detik yang sama, jadi angka laporan tidak saling beda. Tidak bisa menulis.
func (d *DB) Snapshot() *DB {
	return &DB{d.pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}}
}

// Open menolak akun database yang bisa melewati RLS.
func Open(ctx context.Context, url string) (*DB, error) {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, errors.New("DATABASE_URL tidak bisa dibaca")
	}
	cfg.ConnConfig.RuntimeParams["statement_timeout"] = "5000"
	cfg.ConnConfig.RuntimeParams["idle_in_transaction_session_timeout"] = "10000"
	cfg.ConnConfig.ConnectTimeout = 5 * time.Second
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	var unsafe bool
	err = pool.QueryRow(ctx, `SELECT r.rolsuper OR r.rolbypassrls OR EXISTS (
		SELECT 1 FROM pg_class c WHERE c.relrowsecurity AND pg_has_role(r.oid, c.relowner, 'MEMBER'))
		FROM pg_roles r WHERE r.rolname = current_user`).Scan(&unsafe)
	if err == nil && unsafe {
		err = errors.New("akun database server bisa melewati RLS, pakai bantu_app")
	}
	if err != nil {
		pool.Close()
		return nil, fmt.Errorf("database tidak siap: %w", err)
	}
	return &DB{pool: pool}, nil
}

func (d *DB) Close()                         { d.pool.Close() }
func (d *DB) Ping(ctx context.Context) error { return d.pool.Ping(ctx) }
func (d *DB) MaxConns() int                  { return int(d.pool.Config().MaxConns) }
func (d *DB) Conns() int                     { return int(d.pool.Stat().TotalConns()) }

// Identity menjalankan query akun dan sesi. Tabel ruang usaha tidak terlihat dari sini.
func (d *DB) Identity(ctx context.Context, fn func(*dbgen.Queries) error) error {
	return pgx.BeginFunc(ctx, d.pool, func(tx pgx.Tx) error { return fn(dbgen.New(tx)) })
}

// AsUser hanya bisa melihat keanggotaan orang itu sendiri.
func (d *DB) AsUser(ctx context.Context, user uuid.UUID, fn func(*dbgen.Queries) error) error {
	return d.scoped(ctx, user, "", func(_ pgx.Tx, q *dbgen.Queries) error { return fn(q) })
}

// InTenant membatasi semua query ke satu ruang usaha. Keanggotaan tetap harus diperiksa oleh access.Load.
func (d *DB) InTenant(ctx context.Context, user, tenant uuid.UUID, fn func(*dbgen.Queries) error) error {
	return d.InTenantTx(ctx, user, tenant, func(_ pgx.Tx, q *dbgen.Queries) error { return fn(q) })
}

// Public dipakai pintu tanpa akun: tautan nota, menu meja, booking, layar dapur, dan undangan.
// Usaha yang dihentikan atau lagi ditutup dijawab sama dengan yang tidak ada.
func (d *DB) Public(ctx context.Context, tenant uuid.UUID, fn func(*dbgen.Queries) error) error {
	return d.InTenant(ctx, uuid.Nil, tenant, func(q *dbgen.Queries) error {
		if open, err := q.TenantOpen(ctx, tenant); err != nil {
			return err
		} else if !open {
			return pgx.ErrNoRows
		}
		return fn(q)
	})
}

// InTenantTx sama dengan InTenant, untuk yang perlu berganti akun database di tengah transaksi.
func (d *DB) InTenantTx(ctx context.Context, user, tenant uuid.UUID, fn func(pgx.Tx, *dbgen.Queries) error) error {
	return d.scoped(ctx, user, tenant.String(), fn)
}

// Team dipakai server admin. Akunnya bantu_admin, dan ruang usahanya dipasang per tindakan.
func (d *DB) Team(ctx context.Context, fn func(pgx.Tx, *dbgen.Queries) error) error {
	return d.scoped(ctx, uuid.Nil, "", fn)
}

// AsBilling meminjam akun database yang boleh menulis catatan uang langganan, sesingkat mungkin. Cuma untuk internal/billing.
func AsBilling(ctx context.Context, tx pgx.Tx, fn func() error) error {
	if _, err := tx.Exec(ctx, "SET LOCAL ROLE bantu_billing"); err != nil {
		return err
	}
	if err := fn(); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, "SET LOCAL ROLE NONE")
	return err
}

func (d *DB) scoped(ctx context.Context, user uuid.UUID, tenant string, fn func(pgx.Tx, *dbgen.Queries) error) error {
	return pgx.BeginTxFunc(ctx, d.pool, d.opts, func(tx pgx.Tx) error {
		q := dbgen.New(tx)
		if err := q.SetScope(ctx, dbgen.SetScopeParams{UserID: user.String(), TenantID: tenant}); err != nil {
			return err
		}
		if name, ok := ctx.Value(teamKey{}).(string); ok {
			if err := q.SetTeam(ctx, dbgen.SetTeamParams{Name: name, TenantID: tenant}); err != nil {
				return err
			}
		}
		return fn(tx, q)
	})
}

type teamKey struct{}

// AsTeam membuat semua yang dicatat di aktivitas usaha memakai nama orang tim, bukan nama pemiliknya.
func AsTeam(ctx context.Context, name string) context.Context {
	return context.WithValue(ctx, teamKey{}, name)
}

// Shut memegang tanda bahwa layanan sedang ditutup buat perawatan, sampai open dipanggil. Kalau programnya mati, tandanya hilang sendiri.
func (d *DB) Shut(ctx context.Context) (open func(), err error) {
	conn, err := d.pool.Acquire(ctx)
	if err != nil {
		return nil, err
	}
	if _, err = conn.Exec(ctx, "SELECT pg_advisory_lock(5, 2)"); err != nil {
		conn.Release()
		return nil, err
	}
	return func() {
		// Sambungannya ditutup, bukan dikembalikan, jadi kuncinya pasti lepas.
		_ = conn.Hijack().Close(context.WithoutCancel(ctx))
	}, nil
}
