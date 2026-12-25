//go:build integration

package integration

import (
	"context"
	"fmt"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func (o owner) outlet(t *testing.T, id uuid.UUID) contract.Outlet {
	t.Helper()
	for _, x := range o.overview(t).Businesses[0].Outlets {
		if x.Id == id {
			return x
		}
	}
	return contract.Outlet{}
}

func (o owner) rest(t *testing.T, id uuid.UUID, on bool) *httptest.ResponseRecorder {
	t.Helper()
	return o.do("PUT", o.at("/outlets/%s/rest", id), fmt.Sprintf(`{"resting":%v,"expected_version":%d}`, on, o.outlet(t, id).Version))
}

func TestOutlets(t *testing.T) {
	ctx := context.Background()
	o := securedOwner(t, "kelontong", 2) // paket Tumbuh, jatah 3 cabang
	one, two := o.outlets[0], o.outlets[1]

	c := o.client
	c.key = uuid.NewString()
	first, again := read[contract.Created](t, c.do("POST", o.at("/outlets"), `{"name":" Pasar  Baru "}`)), read[contract.Created](t, c.do("POST", o.at("/outlets"), `{"name":" Pasar  Baru "}`))
	if first.Id != again.Id || o.outlet(t, first.Id).Name != "Pasar Baru" || o.outlet(t, first.Id).Timezone != "Asia/Makassar" {
		t.Errorf("cabang baru: %+v", o.outlet(t, first.Id))
	}
	want(t, "cabang keempat", o.post("/outlets", `{"name":"Keempat"}`), 422, "QUOTA_REACHED")
	want(t, "nama kembar", o.do("PATCH", o.at("/outlets/%s", two), `{"name":"pasar baru","expected_version":1}`), 400, "INVALID_INPUT")

	set := func(body string) *httptest.ResponseRecorder {
		return o.do("PUT", o.at("/outlets/%s/settings", one), fmt.Sprintf(body, o.outlet(t, one).Version))
	}
	if w := set(`{"timezone":"Asia/Jayapura","opens_at":"08:00","closes_at":"21:30","devices":[{"name":"Kasir depan","printer_mm":58},{"name":"Dapur"}],"expected_version":%d}`); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	x := o.outlet(t, one)
	if *x.OpensAt != "08:00" || *x.ClosesAt != "21:30" || len(x.Devices) != 2 || *x.Devices[0].PrinterMm != 58 {
		t.Errorf("pengaturan cabang: %+v", x)
	}
	keep := x.Devices[0].Id
	set(`{"timezone":"Asia/Jakarta","devices":[{"id":"` + keep.String() + `","name":"Kasir utama","printer_mm":80}],"expected_version":%d}`)
	if x = o.outlet(t, one); x.OpensAt != nil || len(x.Devices) != 1 || x.Devices[0].Id != keep || x.Devices[0].Name != "Kasir utama" {
		t.Errorf("perangkat setelah diubah: %+v", x)
	}
	for name, body := range map[string]string{
		"zona ngawur":  `{"timezone":"Mars/Olympus","devices":[],"expected_version":%d}`,
		"jam setengah": `{"timezone":"Asia/Jakarta","opens_at":"08:00","devices":[],"expected_version":%d}`,
		"jam ngawur":   `{"timezone":"Asia/Jakarta","opens_at":"8 pagi","closes_at":"21:00","devices":[],"expected_version":%d}`,
		"printer aneh": `{"timezone":"Asia/Jakarta","devices":[{"name":"A","printer_mm":70}],"expected_version":%d}`,
		"tanpa nama":   `{"timezone":"Asia/Jakarta","devices":[{"name":"  "}],"expected_version":%d}`,
	} {
		want(t, name, set(body), 400, "INVALID_INPUT")
	}

	// Cabang yang masih ada orangnya tidak bisa ditutup, dan dua cabang terakhir tidak bisa istirahat bersamaan.
	k := o.hire(t, "Rina", o.role(t, "cashier"), two)
	want(t, "istirahat waktu masih ada orang", o.rest(t, two, true), 422, "STILL_USED")
	want(t, "hapus waktu masih ada orang", o.do("DELETE", o.at("/outlets/%s?expected_version=%d", two, o.outlet(t, two).Version), ""), 422, "STILL_USED")
	o.do("DELETE", o.at("/staff/%s", k.id), "")
	o.rest(t, first.Id, true)
	va, vb := o.outlet(t, one).Version, o.outlet(t, two).Version
	var wg sync.WaitGroup
	for id, v := range map[uuid.UUID]int32{one: va, two: vb} {
		wg.Go(func() {
			o.do("PUT", o.at("/outlets/%s/rest", id), fmt.Sprintf(`{"resting":true,"expected_version":%d}`, v))
		})
	}
	wg.Wait()
	if n := scalar[int](t, `SELECT count(*) FROM outlets WHERE tenant_id = $1 AND resting_at IS NULL`, o.tenant); n != 1 {
		t.Error("cabang yang buka:", n)
	}
	for _, id := range []uuid.UUID{one, two} {
		if o.outlet(t, id).Resting {
			o.rest(t, id, false)
		}
	}

	// Sampah: pulih dalam keadaan istirahat, dan membukanya lagi tetap kena jatah.
	if w := o.do("DELETE", o.at("/outlets/%s?expected_version=%d", first.Id, o.outlet(t, first.Id).Version), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	spare := read[contract.Created](t, o.post("/outlets", `{"name":"PASAR BARU"}`)).Id
	want(t, "pulihkan waktu namanya dipakai", o.do("POST", o.at("/trash/outlet/%s/restore", first.Id), ""), 422, "ALREADY_THERE")
	o.do("PATCH", o.at("/outlets/%s", spare), `{"name":"Lain","expected_version":1}`)
	if w := o.do("POST", o.at("/trash/outlet/%s/restore", first.Id), ""); w.Code != 204 || !o.outlet(t, first.Id).Resting {
		t.Error("pulihkan cabang:", w.Code, w.Body)
	}
	want(t, "buka cabang di atas jatah", o.rest(t, first.Id, false), 422, "QUOTA_REACHED")
	o.do("DELETE", o.at("/outlets/%s?expected_version=%d", two, o.outlet(t, two).Version), "")
	want(t, "pulihkan orang sebelum cabangnya", o.do("POST", o.at("/trash/staff/%s/restore", k.id), ""), 422, "RESTORE_FIRST")
	want(t, "buang cabang yang orangnya masih di Sampah", o.do("DELETE", o.at("/trash/outlet/%s", two), ""), 422, "STILL_USED")
	o.do("DELETE", o.at("/trash/staff/%s", k.id), "")
	if w := o.do("DELETE", o.at("/trash/outlet/%s", two), ""); w.Code != 204 {
		t.Error("buang cabang:", w.Code, w.Body)
	}
	want(t, "buang dua kali", o.do("DELETE", o.at("/trash/outlet/%s", two), ""), 404, "NOT_FOUND")

	// Hapus permanen minta kode keamanan, walau hapus biasa tidak.
	o.do("DELETE", o.at("/outlets/%s?expected_version=%d", spare, o.outlet(t, spare).Version), "")
	admin.Exec(ctx, `UPDATE identity.sessions SET mfa_at = NULL`)
	want(t, "hapus permanen tanpa kode", o.do("DELETE", o.at("/trash/outlet/%s", spare), ""), 403, "MFA_REQUIRED")
}

// Masa paket habis: tidak ada catatan baru, tapi pemilik tetap bisa mengurangi supaya muat di paket yang lebih kecil.
func TestEndedSubscription(t *testing.T) {
	ctx := context.Background()
	o := securedOwner(t, "kelontong", 2)
	k := o.hire(t, "Rina", o.role(t, "cashier"), o.outlets[0])
	gone := o.hire(t, "Budi", o.role(t, "cashier"), o.outlets[0])
	o.do("DELETE", o.at("/staff/%s", gone.id), "")
	admin.Exec(ctx, `UPDATE subscriptions SET start_at = start_at - interval '20 days', end_at = end_at - interval '20 days' WHERE tenant_id = $1`, o.tenant)
	if v := o.overview(t); v.Plan.Status != "read_only" {
		t.Error("masa coba habis:", v.Plan.Status)
	}
	s := o.staff(t, k.id)
	for name, w := range map[string]*httptest.ResponseRecorder{
		"tambah cabang":     o.post("/outlets", `{"name":"Baru"}`),
		"tambah karyawan":   o.post("/staff", staffBody("X", newPhone(), o.role(t, "cashier"), o.outlets[0])),
		"ganti nama usaha":  o.do("PATCH", o.at(""), `{"name":"X","receipt_address":"","receipt_phone":"","receipt_footer":"","expected_version":1}`),
		"pindah karyawan":   o.do("PATCH", o.at("/staff/%s", k.id), updateBody(s, o.outlets[1], true)),
		"pulihkan karyawan": o.do("POST", o.at("/trash/staff/%s/restore", gone.id), ""),
	} {
		want(t, name, w, 403, "SUBSCRIPTION_ENDED")
	}
	if w := o.do("PATCH", o.at("/staff/%s", k.id), updateBody(s, o.outlets[0], false)); w.Code != 204 {
		t.Error("menonaktifkan karyawan:", w.Code, w.Body)
	}
	if w := o.rest(t, o.outlets[1], true); w.Code != 204 {
		t.Error("mengistirahatkan cabang:", w.Code, w.Body)
	}
	want(t, "membuka cabang", o.rest(t, o.outlets[1], false), 403, "SUBSCRIPTION_ENDED")
	if w := o.do("PUT", o.at("/modules/timbang"), `{"enabled":false}`); w.Code != 204 {
		t.Error("mematikan fitur:", w.Code, w.Body)
	}
}

func TestFeaturesAndTemplate(t *testing.T) {
	open(t, "laundry")
	o := securedOwner(t, "kelontong", 1)
	admin.Exec(context.Background(), `UPDATE business_templates SET status = 'pilot' WHERE id = 'laundry'`)
	set := func(module string, on bool) *httptest.ResponseRecorder {
		return o.do("PUT", o.at("/modules/%s", module), fmt.Sprintf(`{"enabled":%v}`, on))
	}
	want(t, "fitur paket di atasnya", set("absensi", true), 403, "PLAN_REQUIRED")
	want(t, "fitur usaha lain", set("meja", true), 422, "NOT_OFFERED")
	want(t, "fitur ngawur", set("rahasia", true), 422, "NOT_OFFERED")
	for range 2 {
		if w := set("varian", true); w.Code != 204 {
			t.Fatal(w.Code, w.Body)
		}
	}
	d := o.overview(t).Duties[0]
	if !slices.Contains(d.ActiveModules, "varian") || slices.Contains(d.ActiveModules, "absensi") {
		t.Error("fitur yang hidup:", d.ActiveModules)
	}

	p := read[contract.TemplateChange](t, o.do("POST", o.at("/template/preview"), `{"template_id":"laundry"}`))
	if p.Blocked != nil || len(p.Added) == 0 || len(p.Removed) == 0 {
		t.Errorf("pratinjau: %+v", p)
	}
	for name, id := range map[string]string{"jenis yang sama": "kelontong", "belum dibuka": "apotek", "ngawur": "x"} {
		want(t, name, o.do("PUT", o.at("/template"), fmt.Sprintf(`{"template_id":%q,"expected_version":1}`, id)), 422, "NOT_ALLOWED")
	}
	if w := o.do("PUT", o.at("/template"), `{"template_id":"laundry","expected_version":1}`); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	c := read[contract.OutletContext](t, o.do("GET", o.at("/outlets/%s/context", o.outlets[0]), ""))
	if c.Industry.Id != "work" || strings.Join(c.Menu, ",") != "orders,process,ready,more" || slices.Contains(o.overview(t).Businesses[0].ChosenModules, "varian") {
		t.Errorf("setelah ganti jenis: %+v", c)
	}
	want(t, "versi lama", o.do("PUT", o.at("/template"), `{"template_id":"kelontong","expected_version":1}`), 409, "VERSION_CONFLICT")
}
