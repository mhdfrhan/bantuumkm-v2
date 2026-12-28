// Package setup menyiapkan database di server: membuat databasenya kalau belum ada, memasang akun, lalu kata sandinya.
// Aman diulang, dan memang diulang tiap pembaruan, karena kategori baru butuh akun baru.
package setup

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"time"

	"github.com/jackc/pgx/v5"
)

// Accounts adalah alamat database tiap akun, sama persis dengan yang dipakai layanannya. Kata sandinya diambil dari sini, jadi tidak ditulis dua kali.
type Accounts struct{ Migrator, App, Admin, Backup string }

var (
	// Cukup panjang, dan tidak memuat tanda yang bisa memutus perintah SQL.
	goodPassword = regexp.MustCompile(`^[A-Za-z0-9_-]{32,128}$`)
	goodName     = regexp.MustCompile(`^[a-z][a-z0-9_]{2,40}$`)
)

type login struct{ role, password string }

func (a Accounts) read() (name string, out []login, err error) {
	seen := map[string]bool{}
	for _, x := range []struct{ role, url string }{{"bantu_migrator", a.Migrator}, {"bantu_app", a.App}, {"bantu_admin", a.Admin}, {"bantu_backup", a.Backup}} {
		cfg, err := pgx.ParseConfig(x.url)
		if err != nil || x.url == "" {
			return "", nil, fmt.Errorf("alamat database %s belum diisi atau tidak bisa dibaca", x.role)
		}
		switch {
		case cfg.User != x.role:
			return "", nil, fmt.Errorf("alamat database %s memakai akun lain", x.role)
		case !goodPassword.MatchString(cfg.Password):
			return "", nil, fmt.Errorf("kata sandi %s minimal 32 huruf atau angka", x.role)
		case seen[cfg.Password]:
			return "", nil, fmt.Errorf("kata sandi %s sama dengan akun lain", x.role)
		case !goodName.MatchString(cfg.Database) || cfg.Database == "postgres":
			return "", nil, errors.New("nama database cuma boleh huruf kecil, angka, dan garis bawah, dan bukan postgres")
		case name != "" && cfg.Database != name:
			return "", nil, errors.New("semua akun harus memakai database yang sama")
		}
		seen[cfg.Password], name = true, cfg.Database
		out = append(out, login{x.role, cfg.Password})
	}
	return name, out, nil
}

// Run memakai akun pengelola database. roles adalah isi infrastructure/db/roles.sql.
func Run(ctx context.Context, admin, roles string, a Accounts) error {
	name, logins, err := a.read()
	if err != nil {
		return err
	}
	cfg, err := pgx.ParseConfig(admin)
	if err != nil || admin == "" {
		return errors.New("SETUP_DATABASE_URL belum diisi atau tidak bisa dibaca")
	}
	for _, x := range logins {
		if x.password == cfg.Password {
			return fmt.Errorf("kata sandi %s sama dengan akun pengelola", x.role)
		}
	}
	cfg.ConnectTimeout = 5 * time.Second
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		return errors.New("database tidak bisa dibuka dengan akun pengelola")
	}
	defer conn.Close(context.WithoutCancel(ctx))
	var there bool
	if err = conn.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1)`, name).Scan(&there); err != nil {
		return err
	}
	if !there {
		if _, err = conn.Exec(ctx, "CREATE DATABASE "+pgx.Identifier{name}.Sanitize()+" TEMPLATE template0 ENCODING 'UTF8'"); err != nil {
			return fmt.Errorf("database belum bisa dibuat: %w", err)
		}
	}
	inside := cfg.Copy()
	inside.Database = name
	in, err := pgx.ConnectConfig(ctx, inside)
	if err != nil {
		return errors.New("database yang baru tidak bisa dibuka")
	}
	defer in.Close(context.WithoutCancel(ctx))
	if _, err = in.Exec(ctx, roles); err != nil {
		return fmt.Errorf("akun database belum terpasang: %w", err)
	}
	for _, x := range logins {
		// Pesan aslinya tidak diteruskan, supaya kata sandinya tidak pernah ikut ke log.
		if _, err = in.Exec(ctx, "ALTER ROLE "+pgx.Identifier{x.role}.Sanitize()+" PASSWORD '"+x.password+"'"); err != nil {
			return fmt.Errorf("kata sandi %s belum terpasang", x.role)
		}
	}
	return nil
}
