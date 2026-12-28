//go:build integration

package integration

import (
	"context"
	"net/url"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/db"
	dbsetup "bantuumkm/api/internal/platform/setup"
	"bantuumkm/api/migrations"
)

// Database server dibuat dari nol, diulang tanpa merusak isinya, dan tiap akun cuma bisa masuk dengan kata sandinya sendiri.
func TestServerDatabaseFromNothing(t *testing.T) {
	ctx := context.Background()
	roles, err := os.ReadFile("../../../../infrastructure/db/roles.sql")
	if err != nil {
		t.Fatal(err)
	}
	const name = "bantu_uji_setup"
	at := func(user, pass, base string) string {
		u, _ := url.Parse(rawURL)
		u.User, u.Path = url.UserPassword(user, pass), "/"+base
		return u.String()
	}
	pass := func(c string) string { return strings.Repeat(c, 40) }
	accounts := func(app string) dbsetup.Accounts {
		return dbsetup.Accounts{Migrator: at("bantu_migrator", pass("m"), name), App: at("bantu_app", app, name), Admin: at("bantu_admin", pass("n"), name), Backup: at("bantu_backup", pass("k"), name)}
	}
	t.Cleanup(func() {
		admin.Exec(ctx, "DROP DATABASE IF EXISTS "+name+" WITH (FORCE)")
		for _, r := range []string{"migrator", "app", "admin", "backup"} {
			if _, err := admin.Exec(ctx, "ALTER ROLE bantu_"+r+" PASSWORD '"+rolePass+"'"); err != nil {
				t.Error(err)
			}
		}
	})
	first := accounts(pass("p"))
	if err = dbsetup.Run(ctx, rawURL, string(roles), first); err != nil {
		t.Fatal(err)
	}
	if _, err = migrations.Up(ctx, first.Migrator, all.Modules); err != nil {
		t.Fatal(err)
	}
	d, err := db.Open(ctx, first.App)
	if err != nil {
		t.Fatal("server tidak bisa memakai databasenya:", err)
	}
	d.Close()
	super := at("postgres", "postgres", name)
	in, err := pgx.Connect(ctx, super)
	if err != nil {
		t.Fatal(err)
	}
	defer in.Close(ctx)
	if _, err = in.Exec(ctx, `CREATE TABLE tanda (isi text); INSERT INTO tanda VALUES ('masih ada')`); err != nil {
		t.Fatal(err)
	}

	// Diulang dengan kata sandi baru: isinya tetap, yang lama tidak berlaku lagi.
	second := accounts(pass("q"))
	if err = dbsetup.Run(ctx, rawURL, string(roles), second); err != nil {
		t.Fatal(err)
	}
	var kept string
	if err = in.QueryRow(ctx, `SELECT isi FROM tanda`).Scan(&kept); err != nil || kept != "masih ada" {
		t.Error("isi database hilang waktu setup diulang:", err)
	}
	if c, err := pgx.Connect(ctx, second.App); err != nil {
		t.Error("kata sandi baru tidak berlaku:", err)
	} else {
		c.Close(ctx)
	}
	for what, u := range map[string]string{"kata sandi lama": first.App, "tertukar akun": at("bantu_admin", pass("q"), name), "tanpa kata sandi": at("bantu_app", "", name)} {
		if c, err := pgx.Connect(ctx, u); err == nil {
			c.Close(ctx)
			t.Error("bisa masuk dengan", what)
		}
	}
	// Akun aplikasi tidak bisa menaikkan haknya sendiri.
	app, err := pgx.Connect(ctx, second.App)
	if err != nil {
		t.Fatal(err)
	}
	defer app.Close(ctx)
	for _, q := range []string{"ALTER ROLE bantu_app BYPASSRLS", "CREATE TABLE public.nyusup (x int)", "ALTER ROLE bantu_admin PASSWORD 'x'", "SELECT * FROM tanda"} {
		if _, err := app.Exec(ctx, q); err == nil {
			t.Error("akun aplikasi bisa:", q)
		}
	}
}
