package api

import (
	"context"
	"net/http"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"

	. "bantuumkm/api/internal/contract"
)

// assists adalah satu-satunya jalur yang bisa dipakai tim buat membantu satu usaha. Berjualan, buka tutup kasir, menerima uang, absen,
// membuka foto absen, dan membayar langganan sengaja tidak ada: itu tetap dilakukan orang usahanya sendiri.
// Tanda bintang berarti satu bagian apa saja. Teksnya muncul di catatan admin.
var assists = []struct{ method, path, text string }{
	{"GET", "businesses", ""},
	{"GET", "outlets/*/context", ""}, {"GET", "outlets/*/assignees", ""}, {"GET", "roles", ""}, {"GET", "staff", ""}, {"GET", "trash", ""},
	{"GET", "outlets/*/products", ""}, {"GET", "outlets/*/stock-movements", ""}, {"GET", "outlets/*/transfers", ""}, {"GET", "outlets/*/purchases", ""}, {"GET", "outlets/*/sales", ""},
	{"GET", "outlets/*/shift", ""}, {"GET", "outlets/*/shifts", ""}, {"GET", "outlets/*/expenses", ""}, {"GET", "outlets/*/recurring-costs", ""}, {"GET", "outlets/*/orders", ""}, {"GET", "outlets/*/orders/*", ""}, {"GET", "outlets/*/board", ""},
	{"GET", "customers", ""}, {"GET", "customers/*/history", ""}, {"GET", "customers/*/containers", ""}, {"GET", "suppliers", ""},
	{"GET", "overview", ""}, {"GET", "report", ""}, {"GET", "report/detail", ""}, {"GET", "activity", ""}, {"GET", "attendance", ""}, {"GET", "logo", ""},

	{"PATCH", "", "ngubah data usaha dan notanya"}, {"PUT", "modules/*", "ngatur fitur"}, {"PUT", "flows", "ngatur alur kerja"}, {"POST", "template/preview", ""}, {"PUT", "template", "ganti jenis usaha"}, {"PUT", "logo", "ganti logo"}, {"DELETE", "logo", "hapus logo"},
	{"POST", "outlets", "nambah cabang"}, {"PATCH", "outlets/*", "ngubah cabang"}, {"DELETE", "outlets/*", "hapus cabang"}, {"PUT", "outlets/*/settings", "ngatur cabang"}, {"PUT", "outlets/*/rest", "ngatur istirahat cabang"},
	{"POST", "roles", "nambah peran"}, {"PUT", "roles/*", "ngatur peran"}, {"DELETE", "roles/*", "hapus peran"},
	{"POST", "staff", "nambah karyawan"}, {"PATCH", "staff/*", "ngubah karyawan"}, {"DELETE", "staff/*", "hapus karyawan"}, {"PUT", "staff/*/role", "ganti peran karyawan"}, {"DELETE", "staff/*/attendance-pin", "hapus PIN absen karyawan"},
	{"POST", "trash/*/*/restore", "balikin dari Sampah"},
	{"POST", "outlets/*/products", "nambah barang"}, {"POST", "outlets/*/products/import", "masukin banyak barang"}, {"PUT", "outlets/*/products/*", "ngubah barang"}, {"DELETE", "outlets/*/products/*", "hapus barang"},
	{"PUT", "outlets/*/products/*/stock", "betulin stok"}, {"PUT", "outlets/*/products/*/batches", "betulin tanggal barang"}, {"POST", "outlets/*/transfers/*/cancel", "batalin pindah stok"}, {"POST", "outlets/*/purchases/*/cancel", "batalin belanja"},
	{"POST", "outlets/*/sales/*/returns", "balikin nota"}, {"POST", "outlets/*/expenses/*/cancel", "batalin pengeluaran"},
	{"POST", "outlets/*/recurring-costs", "nambah biaya rutin"}, {"PUT", "outlets/*/recurring-costs/*", "ngatur biaya rutin"}, {"DELETE", "outlets/*/recurring-costs/*", "hapus biaya rutin"},
	{"POST", "customers", "nambah pelanggan"}, {"PUT", "customers/*", "ngubah pelanggan"}, {"DELETE", "customers/*", "hapus pelanggan"},
	{"POST", "suppliers", "nambah pemasok"}, {"PUT", "suppliers/*", "ngatur pemasok"}, {"DELETE", "suppliers/*", "hapus pemasok"},
	{"PUT", "pricing", "ngatur kelompok harga"}, {"PUT", "containers", "ngatur wadah"},
	{"PUT", "outlets/*/orders/*", "ngubah kerjaan"}, {"POST", "outlets/*/orders/*/cancel", "batalin kerjaan"}, {"POST", "outlets/*/orders/*/discount", "ngatur diskon kerjaan"},
	{"PUT", "outlets/*/board/tables", "ngatur meja"}, {"PUT", "outlets/*/board/gap", "ngatur jeda janji"}, {"PUT", "outlets/*/board/peak-hours", "ngatur jam ramai"},
	{"POST", "outlets/*/classes", "nambah kelas"}, {"PUT", "outlets/*/classes/*", "ngatur kelas"}, {"DELETE", "outlets/*/classes/*", "hapus kelas"},
}

func fitsPath(pattern string, parts []string) bool {
	want := strings.Split(pattern, "/")
	if pattern == "" {
		want = nil
	}
	if len(want) != len(parts) {
		return false
	}
	for i, w := range want {
		if w != "*" && w != parts[i] {
			return false
		}
	}
	return true
}

// assistable menjawab apa yang dikerjakan jalur itu. Ruang usahanya harus persis yang sudah diizinkan.
func assistable(method, path string, tenant uuid.UUID) (text string, ok bool) {
	rest, ok := strings.CutPrefix(path, "/v1/tenants/"+tenant.String()+"/")
	if !ok {
		return "", false
	}
	parts := strings.Split(rest, "/")
	if rest == "businesses" {
		return "", method == http.MethodGet
	}
	if len(parts) < 2 || parts[0] != "businesses" {
		return "", false
	}
	for _, a := range assists[1:] {
		if a.method == method && fitsPath(a.path, parts[2:]) {
			return a.text, true
		}
	}
	return "", false
}

// Help adalah orang tim yang sudah dibuktikan server admin.
type Help struct {
	Owner, Tenant uuid.UUID
	Name          string
	RequestID     string
	Done          func(what string)
}

type helpKey struct{}

func helping(r *http.Request) bool { _, ok := r.Context().Value(helpKey{}).(Help); return ok }

// NewAssist memakai penangan yang sama persis dengan yang dipakai pemilik usahanya, jadi semua aturan uang, stok, dan izin tetap berlaku.
func NewAssist(cfg config.Config, d *db.DB, industries *industry.Set) func(http.ResponseWriter, *http.Request, Help) {
	s := newServer(cfg, d, industries)
	routes := s.routes()
	return func(w http.ResponseWriter, r *http.Request, h Help) {
		ctx := context.WithValue(r.Context(), keyRequestID, h.RequestID)
		r = r.WithContext(ctx)
		if r.Method == http.MethodGet && r.URL.Path == "/v1/me" {
			// Layarnya cuma perlu tahu ruang usaha mana. Data akun pemiliknya tidak ikut.
			out := Me{Memberships: []Membership{{TenantId: h.Tenant}}}
			out.User.Id, out.User.Name = h.Owner, h.Name
			respond(w, r, nil, out)
			return
		}
		text, ok := assistable(r.Method, r.URL.Path, h.Tenant)
		if !ok {
			fail(w, r, http.StatusForbidden, "NOT_ALLOWED", "Yang ini cuma bisa dilakukan pemilik usahanya.", nil)
			return
		}
		ctx = context.WithValue(ctx, helpKey{}, h)
		ctx = context.WithValue(ctx, keyUser, identity.User{ID: h.Owner})
		rec := &recorder{ResponseWriter: w}
		routes.ServeHTTP(rec, r.WithContext(db.AsTeam(ctx, h.Name)))
		if text != "" && rec.status < 300 {
			h.Done(text)
		}
	}
}
