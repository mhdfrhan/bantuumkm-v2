package setup

import (
	"context"
	"strings"
	"testing"
)

func TestRefusesWeakAccounts(t *testing.T) {
	pass := func(c string) string { return strings.Repeat(c, 40) }
	at := func(role, password, name string) string {
		return "postgres://" + role + ":" + password + "@127.0.0.1:1/" + name + "?sslmode=disable&pool_max_conns=5"
	}
	good := func() Accounts {
		return Accounts{at("bantu_migrator", pass("a"), "toko"), at("bantu_app", pass("b"), "toko"), at("bantu_admin", pass("c"), "toko"), at("bantu_backup", pass("d"), "toko")}
	}
	if name, logins, err := good().read(); err != nil || name != "toko" || len(logins) != 4 {
		t.Fatal("yang benar ditolak:", err)
	}
	for what, change := range map[string]func(*Accounts){
		"kosong":            func(a *Accounts) { a.App = "" },
		"akun tertukar":     func(a *Accounts) { a.App = at("bantu_migrator", pass("b"), "toko") },
		"akun pengelola":    func(a *Accounts) { a.App = at("postgres", pass("b"), "toko") },
		"sandi pendek":      func(a *Accounts) { a.App = at("bantu_app", "pendek", "toko") },
		"sandi dobel":       func(a *Accounts) { a.App = at("bantu_app", pass("a"), "toko") },
		"sandi memutus":     func(a *Accounts) { a.App = at("bantu_app", pass("b")+"%27%3BDROP", "toko") },
		"database lain":     func(a *Accounts) { a.Backup = at("bantu_backup", pass("d"), "lain") },
		"database bawaan":   func(a *Accounts) { a.Migrator = at("bantu_migrator", pass("a"), "postgres") },
		"nama ada tandanya": func(a *Accounts) { a.Migrator = at("bantu_migrator", pass("a"), "to%22ko") },
	} {
		a := good()
		change(&a)
		err := Run(context.Background(), at("postgres", pass("z"), "postgres"), "", a)
		if err == nil || strings.Contains(err.Error(), "akun pengelola") {
			t.Errorf("%s lolos sampai database: %v", what, err)
		}
		if err != nil && strings.Contains(err.Error(), "aaaa") {
			t.Errorf("%s membocorkan kata sandi", what)
		}
	}
	if err := Run(context.Background(), at("postgres", pass("a"), "postgres"), "", good()); err == nil || !strings.Contains(err.Error(), "sama dengan akun pengelola") {
		t.Error("sandi pengelola dipakai ulang:", err)
	}
}
