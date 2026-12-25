package orders

import (
	"context"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const (
	// tableArea diisi server dari pengaturan mejanya, bukan dari layar.
	tableArea = "area_meja"
	maxTables = 100
)

var firstNumber = regexp.MustCompile(`\d+`)

// tableOf membaca nomor dari "4" maupun "Meja 4". Nol berarti bukan meja di denah.
func tableOf(s string) int {
	n, _ := strconv.Atoi(firstNumber.FindString(s))
	return n
}

// place mencatat mejanya ada di area mana, supaya yang mengantar tidak salah lantai.
func (w *work) place(ctx context.Context) error {
	delete(w.details, tableArea)
	n := tableOf(w.details[table])
	if n == 0 {
		return nil
	}
	setup, err := w.setup(ctx)
	if err != nil {
		return err
	}
	for _, a := range setup.Areas {
		if a.Name != "" && slices.Contains(a.Tables, n) {
			w.details[tableArea] = a.Name
		}
	}
	return nil
}

// SetTables mengatur area dan nomor meja satu cabang. Meja yang masih ada pesanannya tidak bisa dibuang.
func (s Service) SetTables(ctx context.Context, c workspace.Caller, at workspace.At, in contract.SetTablesRequest) (contract.Board, error) {
	f := workspace.Form{}
	areas, seen, names := []industry.Area{}, map[int]bool{}, map[string]bool{}
	for i, a := range in.Areas {
		at := "areas." + strconv.Itoa(i)
		name := f.Text(at+".name", a.Name, 30, "")
		if key := strings.ToLower(name); name == "" && len(in.Areas) > 1 {
			f.Wrong(at+".name", "Kasih nama areanya dulu.")
		} else if names[key] {
			f.Wrong(at+".name", "Nama areanya udah dipakai.")
		} else {
			names[key] = true
		}
		tables := slices.Clone(a.Tables)
		slices.Sort(tables)
		if len(tables) == 0 {
			f.Wrong(at+".tables", "Isi minimal satu meja.")
		}
		for _, n := range tables {
			if n < 1 || n > 999 {
				f.Wrong(at+".tables", "Nomor mejanya dari 1 sampai 999.")
			} else if seen[n] {
				f.Wrong(at+".tables", "Meja "+strconv.Itoa(n)+" udah ada. Satu nomor cuma buat satu meja.")
			}
			seen[n] = true
		}
		areas = append(areas, industry.Area{Name: name, Tables: tables})
	}
	if len(areas) == 0 || len(areas) > 12 || len(seen) > maxTables {
		f.Wrong("areas", "Paling banyak 12 area dan 100 meja.")
	}
	if err := f.Err(); err != nil {
		return contract.Board{}, err
	}
	inUse := func(ctx context.Context, p *workspace.Place) error {
		busy, err := p.ListBusyTables(ctx, dbgen.ListBusyTablesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return err
		}
		setup, err := (&work{Service: s, p: p}).setup(ctx)
		if err != nil {
			return err
		}
		for _, x := range busy {
			n := tableOf(x)
			listed := slices.ContainsFunc(setup.Areas, func(a industry.Area) bool { return slices.Contains(a.Tables, n) })
			if n > 0 && listed && !seen[n] {
				return problem.Rule("STILL_USED", "Meja "+strconv.Itoa(n)+" masih ada pesanannya. Selesaiin dulu, baru dibuang.")
			}
		}
		return nil
	}
	return s.set(ctx, c, at, workspace.Write(access.SalesCreate), func(p *workspace.Place) bool { return p.Level("kasir") >= access.Edit }, inUse, industry.SetAreas{Areas: areas}, "board.tables", map[string]any{"tables": len(seen), "areas": len(areas)})
}
