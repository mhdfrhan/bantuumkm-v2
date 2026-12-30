//go:build integration

package integration

import (
	"context"
	"errors"
	"net/url"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/sample"
	"bantuumkm/api/internal/trial"
	"bantuumkm/api/migrations"
)

// Menutup masa uji tidak boleh menghapus isian tim, dan harus menolak kalau ada uang sungguhan.
func TestTrialClosesSafely(t *testing.T) {
	ctx := context.Background()
	if _, err := admin.Exec(ctx, "CREATE DATABASE tutup"); err != nil {
		t.Fatal(err)
	}
	u, _ := url.Parse(rawURL)
	u.Path = "/tutup"
	open := func(user *url.Userinfo) *pgx.Conn {
		t.Helper()
		x := *u
		if user != nil {
			x.User = user
		}
		c, err := pgx.Connect(ctx, x.String())
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.Close(ctx) })
		return c
	}
	boss := open(nil)
	roles, _ := os.ReadFile("../../../../infrastructure/db/roles.sql")
	run := func(sql string, args ...any) {
		t.Helper()
		if _, err := boss.Exec(ctx, sql, args...); err != nil {
			t.Fatal(sql, err)
		}
	}
	run(string(roles))
	m := *u
	m.User = url.UserPassword("bantu_migrator", rolePass)
	if _, err := migrations.Up(ctx, m.String(), all.Modules); err != nil {
		t.Fatal(err)
	}
	if err := sample.Insert(ctx, boss, password); err != nil {
		t.Fatal(err)
	}
	run(`INSERT INTO backoffice.members (name, email, role_id) VALUES ('Tim', 'tim@uji.test', 'utama')`)
	num := func(sql string) (n int) {
		t.Helper()
		if err := boss.QueryRow(ctx, sql).Scan(&n); err != nil {
			t.Fatal(sql, err)
		}
		return n
	}
	before := map[string]int{}
	safe := []string{"public.plan_versions", "public.addon_versions", "public.business_templates", "public.business_groups", "backoffice.members", "backoffice.documents", "public.goose_db_version"}
	for _, x := range safe {
		before[x] = num("SELECT count(*) FROM " + x)
	}
	// Foto yang sudah di R2 tidak ikut terhapus bersama tabelnya, jadi berkasnya harus terdaftar buat dihapus.
	run(`SET session_replication_role = replica`)
	run(`INSERT INTO attendance_photos (tenant_id, record_id, moment, stored, expires_at) VALUES (gen_random_uuid(), gen_random_uuid(), 'in', 'absen/' || repeat('a', 32), now() + interval '9 days')`)
	run(`INSERT INTO store_images (tenant_id, business_id, small, stored, width, height, created_by) VALUES (gen_random_uuid(), gen_random_uuid(), '\x00', 'toko/' || repeat('b', 32), 300, 300, gen_random_uuid())`)
	run(`SET session_replication_role = origin`)
	run(`INSERT INTO identity.photo_drops (name, place, after) VALUES ('toko/' || repeat('c', 32), gen_random_uuid(), now() + interval '20 days')`)
	shops := num(`SELECT count(*) FROM tenants`)
	if shops == 0 || before["public.plan_versions"] == 0 {
		t.Fatal("contohnya kosong, jadi ujinya tidak membuktikan apa-apa")
	}

	// Menghitung saja tidak mengubah apa pun.
	c, err := trial.Close(ctx, boss, "")
	if err != nil {
		t.Fatal(err)
	}
	is(t, "hitungannya", int(c.Businesses), shops)
	is(t, "belum ada yang hilang", num(`SELECT count(*) FROM tenants`), shops)
	if _, err = trial.Close(ctx, open(url.UserPassword("bantu_migrator", rolePass)), ""); err == nil || !strings.Contains(err.Error(), "akun pengelola") {
		t.Error("akun yang tidak bisa melihat semua:", err)
	}

	still := func(what, reason string) {
		t.Helper()
		_, err := trial.Close(ctx, boss, c.Token())
		if err == nil || !strings.Contains(err.Error(), reason) {
			t.Errorf("%s: %v", what, err)
		}
		is(t, what+", tetap utuh", num(`SELECT count(*) FROM tenants`), shops)
	}
	// Ada yang mendaftar sesudah dihitung.
	run(`INSERT INTO identity.users (phone_e164, display_name, password_hash) VALUES ('+6281200000999', 'Baru daftar', '!')`)
	if _, err = trial.Close(ctx, boss, c.Token()); !errors.Is(err, trial.ErrChanged) {
		t.Error("isinya berubah:", err)
	}
	run(`DELETE FROM identity.users WHERE phone_e164 = '+6281200000999'`)

	event := `INSERT INTO billing_events (provider, fingerprint, order_ref, provider_status, status, amount, outcome) VALUES ($1, decode(repeat('cd', 32), 'hex'), 'X', 'paid', 'paid', 1000, 'accepted')`
	for _, p := range []string{"sumopod", "midtrans"} {
		run(event, p)
		still("dibayar lewat "+p, "uang sungguhan")
		run(`DELETE FROM billing_events`)
	}
	run(`SET session_replication_role = replica`)
	run(event, "manual")
	still("dicatat tim", "uang sungguhan")
	run(`DELETE FROM billing_events`)
	run(`INSERT INTO billing_order_refs (order_ref, tenant_id, invoice_id, provider) VALUES ('X', gen_random_uuid(), gen_random_uuid(), 'midtrans')`)
	still("halaman bayar asli pernah dibuka", "public.billing_order_refs")
	run(`DELETE FROM billing_order_refs`)
	run(`INSERT INTO withdrawals (tenant_id, id, amount, status, bank, last4, sealed, created_by, decided_by, sent_at, sent_by, method, proof) VALUES (gen_random_uuid(), gen_random_uuid(), 1, 'sent', 'BCA', '1234', '\x00', gen_random_uuid(), gen_random_uuid(), now(), gen_random_uuid(), 'x', 'x')`)
	still("uang sudah dikirim", "sudah dikirim")
	run(`DELETE FROM withdrawals`)
	run(`SET session_replication_role = origin`)

	// Tabel baru yang belum diputuskan menghentikan semuanya.
	run(`CREATE TABLE backoffice.baru (id int)`)
	still("tabel yang belum diputuskan", "backoffice.baru")
	run(`DROP TABLE backoffice.baru`)

	if c, err = trial.Close(ctx, boss, c.Token()); err != nil {
		t.Fatal(err)
	}
	is(t, "kosong", num(`SELECT (SELECT count(*) FROM tenants) + (SELECT count(*) FROM identity.users) + (SELECT count(*) FROM sales) + (SELECT count(*) FROM audit_events)`), 0)
	for _, x := range safe {
		is(t, x+" utuh", num("SELECT count(*) FROM "+x), before[x])
	}
	is(t, "foto di R2 menunggu dihapus", num(`SELECT count(*) FROM identity.photo_drops WHERE after <= now()`), 3)
	is(t, "tercatat", num(`SELECT count(*) FROM backoffice.log WHERE request_id = 'masa-uji'`), 1)
	// Databasenya masih bisa dipakai mendaftar lagi.
	if err = sample.Insert(ctx, boss, password); err != nil {
		t.Error("sesudah dikosongkan:", err)
	}
}
