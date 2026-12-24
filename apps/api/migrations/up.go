package migrations

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io/fs"

	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"

	"bantuumkm/api/internal/modules/industry"
)

// Up menjalankan migrasi yang belum masuk. Pakai akun bantu_migrator, bukan akun server.
// Migrasi inti yang gagal menghentikan semuanya. Migrasi kategori yang gagal hanya menahan kategori itu, sisanya tetap diperbarui.
func Up(ctx context.Context, url string, modules []industry.Module) (int, error) {
	conn, err := sql.Open("pgx", url)
	if err != nil {
		return 0, err
	}
	defer conn.Close()
	total, _, err := run(ctx, conn, FS)
	if err != nil {
		return total, fmt.Errorf("migrasi inti: %w", err)
	}
	var failed []error
	for _, m := range modules {
		n, err := upModule(ctx, conn, m)
		total += n
		if err != nil {
			failed = append(failed, fmt.Errorf("kategori %s ditahan: %w", m.ID, err))
		}
	}
	return total, errors.Join(failed...)
}

func upModule(ctx context.Context, conn *sql.DB, m industry.Module) (int, error) {
	files, err := fs.Sub(m.Migrations, "migrations")
	if err != nil {
		return 0, err
	}
	n, version, failed := run(ctx, conn, files, goose.WithTableName("goose_"+m.Schema()))
	if version > 0 {
		if _, err := conn.ExecContext(ctx, `UPDATE business_groups SET schema_version = $1 WHERE id = $2`, version, m.ID); err != nil {
			return n, errors.Join(failed, err)
		}
	}
	return n, failed
}

// run mengembalikan nomor migrasi terakhir yang benar-benar masuk, juga saat migrasi berikutnya gagal.
func run(ctx context.Context, conn *sql.DB, files fs.FS, options ...goose.ProviderOption) (int, int64, error) {
	p, err := goose.NewProvider(goose.DialectPostgres, conn, files, options...)
	if err != nil {
		return 0, 0, err
	}
	done, failed := p.Up(ctx)
	var partial *goose.PartialError
	if errors.As(failed, &partial) {
		done = partial.Applied
	}
	version, err := p.GetDBVersion(ctx)
	return len(done), version, errors.Join(failed, err)
}
