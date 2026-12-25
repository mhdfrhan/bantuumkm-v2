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

// InTenantTx sama dengan InTenant, untuk yang perlu berganti akun database di tengah transaksi.
func (d *DB) InTenantTx(ctx context.Context, user, tenant uuid.UUID, fn func(pgx.Tx, *dbgen.Queries) error) error {
	return d.scoped(ctx, user, tenant.String(), fn)
}

func (d *DB) scoped(ctx context.Context, user uuid.UUID, tenant string, fn func(pgx.Tx, *dbgen.Queries) error) error {
	return pgx.BeginTxFunc(ctx, d.pool, d.opts, func(tx pgx.Tx) error {
		q := dbgen.New(tx)
		if err := q.SetScope(ctx, dbgen.SetScopeParams{UserID: user.String(), TenantID: tenant}); err != nil {
			return err
		}
		return fn(tx, q)
	})
}
