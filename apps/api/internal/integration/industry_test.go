//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"os"
	"slices"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/sample"
	"bantuumkm/api/migrations"
)

// Bayu punya satu cabang untuk tiap kategori di ruang B, dan satu tabel percobaan di tiap kamar.
var rooms = sync.OnceValues(func() (map[string]industry.Place, error) {
	ctx, places := context.Background(), map[string]industry.Place{}
	owner, err := pgx.Connect(ctx, as("bantu_migrator"))
	if err != nil {
		return nil, err
	}
	defer owner.Close(ctx)
	for _, m := range all.Modules {
		p := industry.Place{User: sample.OwnerB, Tenant: sample.TenantB, Business: uuid.New(), Outlet: uuid.New()}
		if _, err := admin.Exec(ctx, `INSERT INTO businesses (tenant_id, id, name, template_id) SELECT $1, $2, $3::text, min(id) FROM business_templates WHERE group_id = $3::text`, p.Tenant, p.Business, m.ID); err != nil {
			return nil, err
		}
		if _, err := admin.Exec(ctx, `INSERT INTO outlets (tenant_id, business_id, id, name, timezone) VALUES ($1, $2, $3, 'Uji', 'Asia/Jakarta')`, p.Tenant, p.Business, p.Outlet); err != nil {
			return nil, err
		}
		if _, err := owner.Exec(ctx, strings.NewReplacer("SKEMA", m.Schema(), "AKUN", m.DBRole()).Replace(`
			CREATE TABLE SKEMA.probe (tenant_id uuid NOT NULL REFERENCES tenants (id), note text NOT NULL);
			ALTER TABLE SKEMA.probe ENABLE ROW LEVEL SECURITY;
			ALTER TABLE SKEMA.probe FORCE ROW LEVEL SECURITY;
			CREATE POLICY tenant_scope ON SKEMA.probe USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
			GRANT SELECT, INSERT ON SKEMA.probe TO AKUN`)); err != nil {
			return nil, err
		}
		places[m.ID] = p
	}
	return places, nil
})

func setup(t *testing.T) (map[string]industry.Place, *db.DB, *industry.Set) {
	t.Helper()
	places, err := rooms()
	if err != nil {
		t.Fatal(err)
	}
	u, _ := url.Parse(as("bantu_app"))
	q := u.Query()
	q.Set("pool_max_conns", "8")
	u.RawQuery = q.Encode()
	d, err := db.Open(context.Background(), u.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(d.Close)
	return places, d, industry.NewSet(d.MaxConns(), all.Modules)
}

func write(id, note string) func(context.Context, industry.Room) error {
	return func(ctx context.Context, r industry.Room) error {
		_, err := r.DB.Exec(ctx, `INSERT INTO industry_`+id+`.probe (tenant_id, note) VALUES ($1, $2)`, r.Tenant, note)
		return err
	}
}

func notes(t *testing.T, id, note string) (n int) {
	t.Helper()
	if err := admin.QueryRow(context.Background(), `SELECT count(*) FROM industry_`+id+`.probe WHERE note = $1`, note).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

// othersWork memastikan sembilan kategori lain dan modul inti tetap jalan cepat saat satu kategori bermasalah.
func othersWork(t *testing.T, places map[string]industry.Place, d *db.DB, s *industry.Set, broken string) {
	t.Helper()
	start, note := time.Now(), "sehat "+uuid.NewString()
	for id, p := range places {
		if id == broken {
			continue
		}
		if err := s.Do(context.Background(), d, id, p, write(id, note)); err != nil || notes(t, id, note) != 1 {
			t.Errorf("%s ikut rusak bersama %s: %v", id, broken, err)
		}
	}
	if err := d.Ping(context.Background()); err != nil {
		t.Error("inti ikut rusak:", err)
	}
	if took := time.Since(start); took > 1500*time.Millisecond {
		t.Errorf("kategori lain ikut lambat: %s", took)
	}
}

func TestCatalogMatchesPlan(t *testing.T) {
	raw, err := os.ReadFile("../../../../docs/blueprint-v2/data/templates.json")
	if err != nil {
		t.Fatal(err)
	}
	var plan []struct {
		ID, Name  string
		Templates []struct{ ID, Name string }
	}
	if err := json.Unmarshal(raw, &plan); err != nil {
		t.Fatal(err)
	}
	var want, got []string
	for _, g := range plan {
		for _, x := range g.Templates {
			want = append(want, strings.Join([]string{g.ID, g.Name, x.ID, x.Name, "pilot"}, "|"))
		}
	}
	rows, _ := admin.Query(context.Background(), `SELECT concat_ws('|', g.id, g.name, t.id, t.name, t.status) FROM business_templates t JOIN business_groups g ON g.id = t.group_id`)
	if got, err = pgx.CollectRows(rows, pgx.RowTo[string]); err != nil {
		t.Fatal(err)
	}
	slices.Sort(want)
	slices.Sort(got)
	if len(got) != 57 || !slices.Equal(got, want) {
		t.Errorf("katalog beda dari rancangan: %d di database, %d di rancangan", len(got), len(want))
	}
}

// Tabel baru yang lupa dipasangi pengaman akan ketahuan di sini, di kamar mana pun.
func TestEveryTableIsGuarded(t *testing.T) {
	if _, err := rooms(); err != nil {
		t.Fatal(err)
	}
	global := []string{"public.business_groups", "public.business_templates", "public.plan_versions", "public.addon_versions", "public.announcements", "public.price_notices", "public.billing_events", "public.billing_order_refs", "public.tenants", "identity.sessions", "identity.login_attempts", "identity.known_devices", "identity.signups", "identity.invitations", "identity.mail_outbox", "identity.security_events", "identity.receipt_links", "identity.screen_keys", "identity.table_links", "identity.booking_links", "identity.store_addresses", "identity.push_devices", "identity.push_outbox", "identity.sweeps", "identity.photo_moves", "identity.photo_drops", "identity.app_sessions", "identity.app_keys", "identity.app_challenges"}
	personal := []string{"identity.users", "identity.factors", "identity.backup_codes", "identity.email_codes", "identity.wa_codes", "identity.recovery_helps", "identity.wa_channel", "identity.chat_channel", "identity.chat_people", "identity.chat_questions"} // dijaga per orang atau per server, bukan per ruang usaha
	rows, _ := admin.Query(context.Background(), `
		SELECT n.nspname || '.' || c.relname, c.relrowsecurity AND c.relforcerowsecurity,
			EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND a.attnotnull),
			EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polwithcheck IS NOT NULL)
		FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
		WHERE c.relkind IN ('r', 'p') AND (n.nspname IN ('public', 'identity') OR n.nspname LIKE 'industry_%') AND c.relname NOT LIKE 'goose%'`)
	var name string
	var forced, tenant, policy bool
	seen := 0
	if _, err := pgx.ForEachRow(rows, []any{&name, &forced, &tenant, &policy}, func() error {
		seen++
		if !slices.Contains(global, name) && !(forced && policy && (tenant || slices.Contains(personal, name))) {
			t.Errorf("%s tidak dijaga: rls %v, tenant_id %v, aturan %v", name, forced, tenant, policy)
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	if seen < 80 {
		t.Error("tabel yang diperiksa kurang:", seen)
	}
}

// Kode kategori yang salah atau dibobol tetap tidak bisa keluar dari kamarnya.
func TestRoomCannotReachOutside(t *testing.T) {
	places, d, s := setup(t)
	for i, m := range all.Modules {
		other := all.Modules[(i+1)%len(all.Modules)]
		if err := s.Do(context.Background(), d, m.ID, places[m.ID], write(m.ID, "boleh")); err != nil || notes(t, m.ID, "boleh") != 1 {
			t.Fatalf("%s tidak bisa memakai kamarnya sendiri: %v", m.ID, err)
		}
		for name, sql := range map[string]string{
			"baca cabang":           `SELECT count(*) FROM outlets`,
			"ubah cabang":           `UPDATE outlets SET name = 'Dibajak'`,
			"baca akun orang":       `SELECT count(*) FROM identity.users`,
			"baca sesi":             `SELECT count(*) FROM identity.sessions`,
			"tulis audit palsu":     `INSERT INTO audit_events (tenant_id, actor_user_id, action, object_id, changes, request_id) VALUES (app_tenant(), app_user(), 'x', app_user(), '{}', 'x')`,
			"baca nomor kirim":      `SELECT count(*) FROM idempotency_keys`,
			"menjeda kategori lain": `UPDATE business_groups SET paused_at = now(), pause_reason = 'iseng'`,
			"baca kamar lain":       `SELECT count(*) FROM ` + other.Schema() + `.probe`,
			"tulis kamar lain":      `INSERT INTO ` + other.Schema() + `.probe (tenant_id, note) VALUES (app_tenant(), 'x')`,
			"tulis atas nama lain":  `INSERT INTO ` + m.Schema() + `.probe (tenant_id, note) VALUES ('` + sample.TenantA.String() + `', 'x')`,
			"pindah ruang usaha":    `SELECT set_config('app.tenant_id', '` + sample.TenantA.String() + `', true)`,
			"ganti akun":            `SELECT set_config('role', 'none', true)`,
			"matikan pengaman":      `ALTER TABLE ` + m.Schema() + `.probe DISABLE ROW LEVEL SECURITY`,
			"bikin tabel":           `CREATE TABLE ` + m.Schema() + `.liar (id int)`,
			"bikin tabel sementara": `CREATE TEMP TABLE liar (id int)`,
			"hapus riwayat":         `DELETE FROM ` + m.Schema() + `.probe`,
			"baca berkas server":    `SELECT pg_read_file('postgresql.conf')`,
			"jalankan program":      `COPY (SELECT 1) TO PROGRAM 'whoami'`,
		} {
			err := s.Do(context.Background(), d, m.ID, places[m.ID], func(ctx context.Context, r industry.Room) error {
				_, err := r.DB.Exec(ctx, sql)
				return err
			})
			var pg *pgconn.PgError
			if !errors.As(err, &pg) || pg.Code != "42501" {
				t.Errorf("%s bisa %s: %v", m.ID, name, err)
			}
		}
	}
	// Kode kategori yang sengaja menulis RESET ROLE ditolak all_test.go sebelum rilis. Yang dijaga di sini celah sisipan dari isian orang.
	err := s.Do(context.Background(), d, "fnb", places["fnb"], func(ctx context.Context, r industry.Room) error {
		var n int
		return r.DB.QueryRow(ctx, `SELECT count(*) FROM industry_fnb.probe WHERE note = $1; RESET ROLE`, "x").Scan(&n)
	})
	if err == nil {
		t.Error("dua perintah dalam satu query diterima")
	}
	// Akun inti juga tidak membuka tabel kategori langsung.
	if _, err := runtime.Exec(context.Background(), `SELECT * FROM industry_fnb.probe`); err == nil {
		t.Error("akun server otomatis memegang hak kategori")
	}
}

func TestRoomChecksPlace(t *testing.T) {
	places, d, s := setup(t)
	run := func(id string, p industry.Place) error {
		return s.Do(context.Background(), d, id, p, func(context.Context, industry.Room) error {
			t.Error("kodenya ikut jalan")
			return nil
		})
	}
	fnb := places["fnb"]
	for name, c := range map[string]struct {
		id    string
		place industry.Place
	}{
		"kategori yang salah":     {"work", fnb},
		"kategori tak dikenal":    {"rahasia", fnb},
		"orang dari ruang lain":   {"fnb", industry.Place{User: sample.OwnerA, Tenant: fnb.Tenant, Business: fnb.Business, Outlet: fnb.Outlet}},
		"ruang lain, cabang B":    {"fnb", industry.Place{User: sample.OwnerA, Tenant: sample.TenantA, Business: fnb.Business, Outlet: fnb.Outlet}},
		"cabang tidak ada":        {"fnb", industry.Place{User: fnb.User, Tenant: fnb.Tenant, Business: fnb.Business, Outlet: uuid.New()}},
		"cabang di usaha lain":    {"fnb", industry.Place{User: fnb.User, Tenant: fnb.Tenant, Business: places["work"].Business, Outlet: fnb.Outlet}},
		"kasir di cabang lain":    {"retail", industry.Place{User: sample.CashierA, Tenant: sample.TenantA, Business: sample.Toko, Outlet: sample.A2}},
		"tanpa orang sama sekali": {"fnb", industry.Place{Tenant: fnb.Tenant, Business: fnb.Business, Outlet: fnb.Outlet}},
	} {
		if err := run(c.id, c.place); !errors.Is(err, access.ErrNotFound) {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestCrashStaysInside(t *testing.T) {
	places, d, s := setup(t)
	for _, m := range all.Modules {
		note := "meledak " + m.ID
		for name, fn := range map[string]func(context.Context, industry.Room) error{
			"panic": func(ctx context.Context, r industry.Room) error {
				if err := write(m.ID, note)(ctx, r); err != nil {
					return err
				}
				var nothing map[string]int
				nothing["x"] = 1
				return nil
			},
			"error": func(ctx context.Context, r industry.Room) error {
				if err := write(m.ID, note)(ctx, r); err != nil {
					return err
				}
				return errors.New("aturan dilanggar")
			},
			"error database ditelan": func(ctx context.Context, r industry.Room) error {
				if err := write(m.ID, note)(ctx, r); err != nil {
					return err
				}
				_, _ = r.DB.Exec(ctx, `SELECT 1/0`)
				return nil
			},
		} {
			err := s.Do(context.Background(), d, m.ID, places[m.ID], fn)
			if err == nil || (name == "panic") != errors.Is(err, industry.ErrBroken) {
				t.Errorf("%s %s: %v", m.ID, name, err)
			}
		}
		if n := notes(t, m.ID, note); n != 0 {
			t.Errorf("%s menyisakan %d catatan setengah jadi", m.ID, n)
		}
	}
	othersWork(t, places, d, s, "")
}

func TestSlowCategoryOnlyBlocksItself(t *testing.T) {
	places, d, s := setup(t)
	started, results := make(chan bool, 2), make(chan error, 2)
	for range 2 {
		go func() {
			results <- s.Do(context.Background(), d, "fnb", places["fnb"], func(ctx context.Context, r industry.Room) error {
				if err := write("fnb", "macet")(ctx, r); err != nil {
					return err
				}
				started <- true
				_, err := r.DB.Exec(ctx, `SELECT pg_sleep(30)`)
				return err
			})
		}()
	}
	<-started
	<-started
	othersWork(t, places, d, s, "fnb")
	if err := s.Do(context.Background(), d, "fnb", places["fnb"], write("fnb", "antre")); !errors.Is(err, industry.ErrBusy) {
		t.Error("permintaan ketiga harusnya ditolak cepat:", err)
	}
	for range 2 {
		if err := <-results; err == nil {
			t.Error("pekerjaan macet dianggap berhasil")
		}
	}
	if n := notes(t, "fnb", "macet"); n != 0 {
		t.Errorf("pekerjaan macet menyisakan %d catatan", n)
	}
	if err := s.Do(context.Background(), d, "fnb", places["fnb"], write("fnb", "pulih")); err != nil {
		t.Error("fnb tidak pulih sendiri:", err)
	}
}

func TestPauseOneCategory(t *testing.T) {
	places, d, s := setup(t)
	ctx := context.Background()
	c := login(t, sample.PhoneOwnerB)
	context_ := func(id string) (out contract.OutletContext) {
		p := places[id]
		w := c.do("GET", outlet(p.Tenant, p.Business, p.Outlet)+"/context", "")
		if w.Code != 200 {
			t.Fatal(id, w.Code, w.Body)
		}
		json.Unmarshal(w.Body.Bytes(), &out)
		return out
	}
	for name, c := range map[string]struct {
		breakIt, fixIt string
		err            error
		state          contract.IndustryState
	}{
		"dijeda":            {`paused_at = now(), pause_reason = 'uji jeda'`, `paused_at = NULL, pause_reason = NULL`, industry.ErrPaused, contract.IndustryStatePaused},
		"tabel ketinggalan": {`schema_version = 0`, `schema_version = CASE id WHEN 'retail' THEN 1 ELSE 2 END`, industry.ErrUpdating, contract.IndustryStateUpdating},
	} {
		for _, id := range []string{"retail", "work"} {
			full := context_(id).Menu
			admin.Exec(ctx, `UPDATE business_groups SET `+c.breakIt+` WHERE id = $1`, id)
			if err := s.Do(ctx, d, id, places[id], write(id, "bocor")); !errors.Is(err, c.err) || notes(t, id, "bocor") != 0 {
				t.Errorf("%s %s masih bisa mencatat: %v", id, name, err)
			}
			got := context_(id)
			want := map[string]string{"retail": "history,cash,more", "work": "more"}[id]
			if got.Industry.State != c.state || strings.Join(got.Menu, ",") != want {
				t.Errorf("%s %s: %+v %v", id, name, got.Industry, got.Menu)
			}
			if x := context_("fnb"); x.Industry.State != contract.IndustryStateReady {
				t.Errorf("fnb ikut %s: %+v", name, x.Industry)
			}
			othersWork(t, places, d, s, id)
			admin.Exec(ctx, `UPDATE business_groups SET `+c.fixIt+` WHERE id = $1`, id)
			if back := context_(id); back.Industry.State != contract.IndustryStateReady || !slices.Equal(back.Menu, full) {
				t.Errorf("%s tidak kembali normal: %+v", id, back)
			}
		}
	}
}

// Migrasi kategori yang rusak menahan kategori itu saja. Diuji di database terpisah supaya uji lain tidak terganggu.
func TestBrokenMigrationHoldsOneCategory(t *testing.T) {
	ctx, name := context.Background(), "uji_migrasi_"+strings.ReplaceAll(uuid.NewString(), "-", "")[:8]
	if _, err := admin.Exec(ctx, `CREATE DATABASE `+name); err != nil {
		t.Fatal(err)
	}
	defer admin.Exec(ctx, `DROP DATABASE `+name+` WITH (FORCE)`)
	at := func(raw string) string { u, _ := url.Parse(raw); u.Path = "/" + name; return u.String() }
	fresh, err := pgx.Connect(ctx, at(rawURL))
	if err != nil {
		t.Fatal(err)
	}
	defer fresh.Close(ctx)
	roles, _ := os.ReadFile("../../../../infrastructure/db/roles.sql")
	if _, err := fresh.Exec(ctx, string(roles)); err != nil {
		t.Fatal("roles.sql harus aman dijalankan ulang:", err)
	}
	next := func(broken string) (modules []industry.Module) {
		for _, m := range all.Modules {
			first, _ := fs.ReadFile(m.Migrations, "migrations/00001_schema.sql")
			second := "-- +goose Up\nCREATE TABLE " + m.Schema() + ".baru (id int);\n"
			if m.ID == broken {
				second += "SELECT kolom_yang_tidak_ada;\n"
			}
			m.Migrations = fstest.MapFS{"migrations/00001_schema.sql": {Data: first}, "migrations/00002_baru.sql": {Data: []byte(second)}}
			modules = append(modules, m)
		}
		return modules
	}
	versions := func() string {
		rows, _ := fresh.Query(ctx, `SELECT id || schema_version || (to_regclass('industry_' || id || '.baru') IS NOT NULL)::text FROM business_groups ORDER BY id`)
		v, err := pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			t.Fatal(err)
		}
		return strings.Join(v, " ")
	}
	core, _ := fs.Glob(migrations.FS, "*.sql")
	n, err := migrations.Up(ctx, at(as("bantu_migrator")), next("fnb"))
	if err == nil || !strings.Contains(err.Error(), "fnb") || strings.Contains(err.Error(), "work") || n != len(core)+2*len(all.Modules)-1 {
		t.Errorf("%d migrasi, error %v", n, err)
	}
	want := "booking2true digital2true fnb1false production2true project2true rental2true repair2true retail2true wholesale2true work2true"
	if got := versions(); got != want {
		t.Errorf("dapat  %s\nharusnya %s", got, want)
	}
	s := industry.NewSet(8, next(""))
	if s.State("fnb", 1, false) != industry.Updating || s.State("work", 2, false) != industry.Ready {
		t.Error("kode baru tidak menahan kategori yang tertinggal")
	}
	if n, err := migrations.Up(ctx, at(as("bantu_migrator")), next("")); err != nil || n != 1 || versions() != strings.Replace(want, "fnb1false", "fnb2true", 1) {
		t.Error("setelah diperbaiki tidak pulih:", n, err, versions())
	}
	if n, err := migrations.Up(ctx, at(as("bantu_migrator")), next("")); err != nil || n != 0 {
		t.Error("dijalankan ulang harusnya tidak mengubah apa pun:", n, err)
	}
	fmt.Fprintln(os.Stderr, "migrasi rusak: fnb ditahan, sembilan lainnya jalan")
}
