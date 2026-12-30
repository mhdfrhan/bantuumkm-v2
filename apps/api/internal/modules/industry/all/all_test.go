package all

import (
	"encoding/json"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"testing"
)

const root = "../../../.." // apps/api

func read(t *testing.T, path string) string {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

// Kategori di kode, database, dan rancangan harus sepuluh yang sama.
func TestTenCategories(t *testing.T) {
	var plan []struct {
		ID   string
		Menu []string
	}
	if err := json.Unmarshal([]byte(read(t, root+"/../../docs/blueprint-v2/data/templates.json")), &plan); err != nil {
		t.Fatal(err)
	}
	roles := read(t, root+"/../../infrastructure/db/roles.sql")
	if len(plan) != 10 || len(Modules) != 10 {
		t.Fatal("jumlah kategori:", len(plan), len(Modules))
	}
	for i, m := range Modules {
		if m.ID != plan[i].ID {
			t.Errorf("urutan %d: %s, di rancangan %s", i, m.ID, plan[i].ID)
		}
		if m.Version() < 1 {
			t.Errorf("%s tidak punya migrasi", m.ID)
		}
		if !strings.Contains(roles, "'"+m.ID+"'") {
			t.Errorf("%s belum punya akun database di roles.sql", m.ID)
		}
		if len(m.Tabs) != len(plan[i].Menu) {
			t.Errorf("%s: %d menu, di rancangan %d", m.ID, len(m.Tabs), len(plan[i].Menu))
		}
	}
}

var (
	sqlComment = regexp.MustCompile(`--[^\n]*`)
	sqlTarget  = regexp.MustCompile(`(?i)\b(?:SCHEMA|TABLE|VIEW|INDEX|SEQUENCE|FUNCTION|TYPE|TRIGGER|POLICY|INTO|UPDATE|DELETE\s+FROM|TRUNCATE|FROM|JOIN|ON)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?(?:ONLY\s+)?([a-z_"][\w".]*)`)
	sqlBanned  = regexp.MustCompile(`(?i)\bROLE\b|\bset_config\b|SECURITY\s+DEFINER|SESSION\s+AUTHORIZATION|DISABLE\s+(ROW|TRIGGER)|NO\s+FORCE|BYPASSRLS|\bOWNER\b|\bEXECUTE\b|\bDO\s+\$|\bCOPY\b|\bEXTENSION\b|\bPUBLIC\b|\bidentity\b`)
	foreign    = regexp.MustCompile(`\b(?:bantu_industry|industry)_(\w+)`)
)

// checkSQL menolak SQL kategori yang menyentuh apa pun di luar skemanya sendiri. Satu-satunya jalan keluar adalah REFERENCES ke tabel inti.
func checkSQL(id, sql string) (problems []string) {
	sql = sqlComment.ReplaceAllString(sql, "")
	for _, m := range sqlTarget.FindAllStringSubmatch(sql, -1) {
		word := strings.ToUpper(strings.Fields(m[0])[0])
		name := strings.ToLower(m[1])
		switch {
		case word == "SCHEMA" && name == "industry_"+id:
		case word == "POLICY" || word == "INDEX" || word == "TRIGGER": // namanya bebas, tabelnya diperiksa lewat ON
		case word == "ON" && slices.Contains([]string{"schema", "table", "delete", "update", "conflict"}, name):
		case word == "UPDATE" && (name == "on" || name == "set"):
		case strings.HasPrefix(name, "industry_"+id+"."):
		default:
			problems = append(problems, strings.Join(strings.Fields(m[0]), " "))
		}
	}
	for _, m := range foreign.FindAllStringSubmatch(sql, -1) {
		if m[1] != id {
			problems = append(problems, m[0])
		}
	}
	return append(problems, sqlBanned.FindAllString(sql, -1)...)
}

func TestCheckerCatchesBadSQL(t *testing.T) {
	good := `CREATE TABLE industry_fnb.tables (tenant_id uuid NOT NULL, FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT);
		CREATE UNIQUE INDEX tables_idx ON industry_fnb.tables (tenant_id);
		CREATE POLICY tenant_scope ON industry_fnb.tables USING (tenant_id = app_tenant());
		GRANT SELECT, INSERT, UPDATE (name) ON industry_fnb.tables TO bantu_industry_fnb;`
	if p := checkSQL("fnb", good); len(p) != 0 {
		t.Error("SQL yang benar ditolak:", p)
	}
	for _, bad := range []string{
		`UPDATE outlets SET name = 'x'`, `DELETE FROM audit_events`, `INSERT INTO industry_work.jobs VALUES (1)`, `DROP TABLE businesses`,
		`ALTER TABLE outlets DISABLE ROW LEVEL SECURITY`, `SELECT * FROM identity.users`, `SELECT 1 FROM industry_fnb.a JOIN outlets o ON true`,
		`SELECT set_config('app.tenant_id', 'x', true)`, `RESET ROLE`, `GRANT SELECT ON industry_fnb.tables TO bantu_industry_work`,
		`CREATE FUNCTION industry_fnb.f() RETURNS int LANGUAGE sql SECURITY DEFINER AS $$ SELECT 1 $$`, `GRANT ALL ON industry_fnb.tables TO PUBLIC`,
		`TRUNCATE tenants`, `CREATE TABLE tables (id int)`, `DO $$ BEGIN END $$`,
	} {
		if len(checkSQL("fnb", bad)) == 0 {
			t.Error("lolos:", bad)
		}
	}
}

// Kode kategori hanya boleh memegang kerangka kamar dan mesin hitung. Tidak boleh saling memanggil atau membuka jalur sendiri.
func TestCategoriesStayInTheirRoom(t *testing.T) {
	allowed := []string{"bantuumkm/api/internal/modules/industry", "bantuumkm/api/internal/money", "github.com/google/uuid", "github.com/jackc/pgx/v5", "github.com/jackc/pgx/v5/pgtype", "github.com/jackc/pgx/v5/pgconn"}
	banned := []string{"os", "os/exec", "net", "net/http", "syscall", "unsafe", "plugin", "reflect", "runtime", "database/sql", "C"}
	for _, m := range Modules {
		dir := "../" + m.ID
		own := "bantuumkm/api/internal/modules/industry/" + m.ID
		err := filepath.WalkDir(dir, func(path string, d fs.DirEntry, err error) error {
			if err != nil || d.IsDir() {
				return err
			}
			switch filepath.Ext(path) {
			case ".sql":
				for _, p := range checkSQL(m.ID, read(t, path)) {
					t.Errorf("%s keluar dari kamarnya: %s", path, p)
				}
			case ".go":
				if strings.HasSuffix(path, "_test.go") {
					return nil
				}
				f, err := parser.ParseFile(token.NewFileSet(), path, nil, 0)
				if err != nil {
					return err
				}
				for _, i := range f.Imports {
					p, _ := strconv.Unquote(i.Path.Value)
					external := strings.Contains(strings.Split(p, "/")[0], ".") || strings.HasPrefix(p, "bantuumkm/")
					if slices.Contains(banned, p) || (external && !slices.Contains(allowed, p) && !strings.HasPrefix(p, own)) {
						t.Errorf("%s tidak boleh memakai %s", path, p)
					}
				}
				ast.Inspect(f, func(n ast.Node) bool {
					switch n := n.(type) {
					case *ast.GoStmt:
						t.Errorf("%s memakai goroutine. Panic di sana mematikan seluruh server", path)
					case *ast.FuncDecl:
						if n.Name.Name == "init" {
							t.Errorf("%s memakai init", path)
						}
					}
					return true
				})
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}
}

// Semua query server ditulis di berkas .sql dan digenerate sqlc, jadi tidak ada tempat menyusun SQL dari isian orang.
func TestNoHandWrittenQueries(t *testing.T) {
	// vault.go menyalin seluruh tabel dari katalog PostgreSQL dengan COPY, yang tidak bisa digenerate sqlc. Tidak ada isian orang yang masuk ke sana.
	// setup.go membuat database dan memasang kata sandi akun waktu pemasangan server. Cuma dipanggil cmd/setup, isinya dari berkas rahasia server.
	// trial.go mengosongkan data masa uji. Nama tabelnya dari katalog PostgreSQL, dan cuma dipanggil cmd/setup. Paket server dilarang memakainya, dijaga di bawah.
	mayQuery := []string{"internal/platform/db/", "internal/platform/dbgen/", "internal/modules/industry/industry.go", "internal/sample/", "internal/platform/vault/vault.go", "internal/platform/setup/setup.go", "internal/trial/trial.go"}
	found := 0
	err := filepath.WalkDir(root+"/internal", func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || filepath.Ext(path) != ".go" || strings.HasSuffix(path, "_test.go") {
			return err
		}
		rel, _ := filepath.Rel(root, path)
		rel = filepath.ToSlash(rel)
		source := read(t, path)
		exempt := strings.HasPrefix(source, "// Code generated") || slices.ContainsFunc(mayQuery, func(p string) bool { return strings.HasPrefix(rel, p) })
		f, err := parser.ParseFile(token.NewFileSet(), path, source, 0)
		if err != nil {
			return err
		}
		for _, i := range f.Imports {
			if i.Path.Value == `"bantuumkm/api/internal/trial"` {
				t.Errorf("%s memegang penghapus data masa uji", rel)
			}
		}
		if !strings.Contains(rel, "modules/industry/all/") {
			for _, i := range f.Imports {
				p, _ := strconv.Unquote(i.Path.Value)
				if id, ok := strings.CutPrefix(p, "bantuumkm/api/internal/modules/industry/"); ok && !strings.HasPrefix(rel, "internal/modules/industry/"+strings.Split(id, "/")[0]) {
					t.Errorf("%s memegang kategori %s langsung", rel, id)
				}
			}
		}
		ast.Inspect(f, func(n ast.Node) bool {
			if c, ok := n.(*ast.CallExpr); ok {
				if s, ok := c.Fun.(*ast.SelectorExpr); ok && slices.Contains([]string{"Exec", "Query", "QueryRow", "SendBatch", "CopyFrom", "Prepare"}, s.Sel.Name) {
					found++
					if !exempt && !(s.Sel.Name == "Query" && len(c.Args) == 0) {
						t.Errorf("%s menjalankan SQL sendiri lewat %s. Tulis di queries/*.sql", rel, s.Sel.Name)
					}
				}
			}
			return true
		})
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if found == 0 {
		t.Error("pemeriksanya tidak menemukan query sama sekali")
	}
}
