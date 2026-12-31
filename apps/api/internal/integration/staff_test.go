//go:build integration

package integration

import (
	"context"
	"fmt"
	"net/http/httptest"
	"os"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func roleBody(name, modules string) string {
	return fmt.Sprintf(`{"name":%q,"description":"","modules":{%s},"specials":[],"max_discount_pct":0}`, name, modules)
}

func TestStaffAndInvitations(t *testing.T) {
	ctx := context.Background()
	o := signup(t, "kelontong", 1)
	cashier, here := o.role(t, "cashier"), o.outlets[0]

	// Nomor kirim yang sama tetap satu orang.
	phone := newPhone()
	c := o.client
	c.key = uuid.NewString()
	first := read[contract.Created](t, c.do("POST", o.at("/staff"), staffBody("Rina", phone, cashier, here)))
	again := read[contract.Created](t, c.do("POST", o.at("/staff"), staffBody("Rina", phone, cashier, here)))
	if first.Id != again.Id {
		t.Error("kirim ulang membuat dua orang")
	}
	want(t, "nomor kirim dipakai isi lain", c.do("POST", o.at("/staff"), staffBody("Lain", newPhone(), cashier, here)), 409, "IDEMPOTENCY_CONFLICT")
	c.key = ""
	want(t, "tanpa nomor kirim", c.do("POST", o.at("/staff"), staffBody("Lain", newPhone(), cashier, here)), 400, "INVALID_INPUT")
	want(t, "nomor WA kembar", o.post("/staff", staffBody("Kembar", phone, cashier, here)), 400, "INVALID_INPUT")
	want(t, "jadi pemilik kedua", o.post("/staff", staffBody("Bos", newPhone(), o.role(t, "owner"), here)), 403, "FORBIDDEN")
	want(t, "cabang tidak ada", o.post("/staff", staffBody("Siapa", newPhone(), cashier, uuid.New())), 404, "NOT_FOUND")

	invite := func() string {
		return read[contract.Invitation](t, o.do("PUT", o.at("/staff/%s/invitation", first.Id), "")).Code
	}
	accept := func(code, pass string) *httptest.ResponseRecorder {
		return client{ip: newIP()}.do("POST", "/v1/invitations/accept", fmt.Sprintf(`{"code":%q,"password":%q}`, code, pass))
	}
	preview := func(code string) *httptest.ResponseRecorder {
		return client{ip: newIP()}.do("POST", "/v1/invitations/preview", fmt.Sprintf(`{"code":%q}`, code))
	}
	stale, code := invite(), invite()
	want(t, "undangan yang sudah diganti", accept(stale, otherPass), 404, "INVITATION_DEAD")
	if w := preview(strings.ToLower(code)); w.Code != 200 || !strings.Contains(w.Body.String(), "Rina") || strings.Contains(w.Body.String(), phone) || strings.Contains(w.Body.String(), phone[3:]) {
		t.Error("isi undangan:", w.Code, w.Body)
	}
	want(t, "sandi lemah", accept(code, "abc"), 400, "INVALID_INPUT")
	var wg sync.WaitGroup
	var mu sync.Mutex
	codes := map[int]int{}
	var joined uuid.UUID
	for range 6 {
		wg.Go(func() {
			w := accept(code, otherPass)
			mu.Lock()
			if w.Code == 200 {
				if v := read[contract.LoginResult](t, w); v.TenantId != nil {
					joined = *v.TenantId
				}
			}
			codes[w.Code]++
			mu.Unlock()
		})
	}
	wg.Wait()
	if joined != o.tenant {
		t.Error("usaha yang dimasuki tidak disebut:", joined)
	}
	if codes[200] != 1 || codes[404] != 5 {
		t.Error("satu undangan dipakai bersamaan:", codes)
	}
	want(t, "undang yang sudah gabung", o.do("PUT", o.at("/staff/%s/invitation", first.Id), ""), 422, "NOT_ALLOWED")

	// Menebak kode undangan dari satu alamat.
	guess := client{ip: newIP()}
	last := 0
	for range 21 {
		last = guess.do("POST", "/v1/invitations/preview", fmt.Sprintf(`{"code":%q}`, strings.ToUpper(uuid.NewString()[:8])+"ZZ")).Code
	}
	if last != 429 {
		t.Error("kode undangan bisa ditebak terus:", last)
	}

	// Jatah paket Mulai tiga orang, ditekan bersamaan.
	codes = map[int]int{}
	for i := range 6 {
		wg.Go(func() {
			w := o.post("/staff", staffBody(fmt.Sprint("Orang ", i), newPhone(), cashier, here))
			mu.Lock()
			codes[w.Code]++
			mu.Unlock()
		})
	}
	wg.Wait()
	if codes[201] != 2 || codes[422] != 4 {
		t.Error("jatah karyawan tertembus:", codes)
	}

	// Undangan yang belum dipakai mati begitu orangnya dinonaktifkan.
	var waiting uuid.UUID
	for _, s := range read[contract.StaffList](t, o.do("GET", o.at("/staff"), "")).Staff {
		if s.Id != first.Id {
			waiting = s.Id
		}
	}
	code = read[contract.Invitation](t, o.do("PUT", o.at("/staff/%s/invitation", waiting), "")).Code
	if w := o.do("PATCH", o.at("/staff/%s", waiting), updateBody(o.staff(t, waiting), here, false)); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "undangan orang yang dinonaktifkan", accept(code, otherPass), 404, "INVITATION_DEAD")
	want(t, "undang orang nonaktif", o.do("PUT", o.at("/staff/%s/invitation", waiting), ""), 422, "NOT_ALLOWED")
	admin.Exec(ctx, `UPDATE identity.invitations SET used_at = NULL WHERE membership_id = $1`, waiting)
	want(t, "undangan nonaktif walau barisnya hidup", accept(code, otherPass), 404, "INVITATION_DEAD")
}

func TestAccessStopsAtOnce(t *testing.T) {
	o := signup(t, "kelontong", 2)
	cashier := o.role(t, "cashier")
	k := o.hire(t, "Rina", cashier, o.outlets[0])
	context := func(c client, outlet uuid.UUID) *httptest.ResponseRecorder {
		return c.do("GET", o.at("/outlets/%s/context", outlet), "")
	}
	if w := context(k.client, o.outlets[0]); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "cabang lain", context(k.client, o.outlets[1]), 404, "NOT_FOUND")
	if v := read[contract.Workspace](t, k.do("GET", o.space(), "")); len(v.Businesses[0].Outlets) != 1 || v.Usage != nil || v.Name != "Rina" || v.Duties[0].Role.IsOwner {
		t.Errorf("kasir melihat terlalu banyak: %+v", v)
	}

	// Pindah cabang langsung berlaku.
	if w := o.do("PATCH", o.at("/staff/%s", k.id), updateBody(o.staff(t, k.id), o.outlets[1], true)); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "cabang lama", context(k.client, o.outlets[0]), 404, "NOT_FOUND")
	if context(k.client, o.outlets[1]).Code != 200 {
		t.Error("cabang baru belum terbuka")
	}
	want(t, "versi lama", o.do("PATCH", o.at("/staff/%s", k.id), strings.Replace(updateBody(o.staff(t, k.id), o.outlets[0], true), `"expected_version":`, `"expected_version":9`, 1)), 409, "VERSION_CONFLICT")

	// Ganti peran langsung berlaku.
	s := o.staff(t, k.id)
	if w := o.do("PUT", o.at("/staff/%s/role", k.id), fmt.Sprintf(`{"role_id":%q,"expected_version":%d}`, o.role(t, "inventory"), s.Version)); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if c := read[contract.OutletContext](t, context(k.client, o.outlets[1])); slices.Contains(c.Actions, "sales.create") || !slices.Contains(c.Actions, "inventory.adjust") {
		t.Error("izin lama masih hidup:", c.Actions)
	}

	// Dinonaktifkan: semua sesinya mati. Diaktifkan lagi: harus masuk sendiri.
	s = o.staff(t, k.id)
	o.do("PATCH", o.at("/staff/%s", k.id), updateBody(s, o.outlets[1], false))
	want(t, "sesi orang nonaktif", k.do("GET", "/v1/me", ""), 401, "LOGIN_REQUIRED")
	back := client{ip: newIP()}
	back = back.enter(t, back.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, k.phone, otherPass)))
	want(t, "masuk lagi waktu nonaktif", back.do("GET", o.space(), ""), 404, "NOT_FOUND")

	// Lewat Sampah: pulih nonaktif, baru bisa bekerja setelah dinyalakan.
	if w := o.do("DELETE", o.at("/staff/%s", k.id), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if n := len(read[contract.TrashList](t, o.do("GET", o.at("/trash"), "")).Items); n != 1 {
		t.Error("isi Sampah:", n)
	}
	if w := o.do("POST", o.at("/trash/staff/%s/restore", k.id), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "sesi orang yang dibuang", back.do("GET", "/v1/me", ""), 401, "LOGIN_REQUIRED")
	back = back.enter(t, back.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, k.phone, otherPass)))
	want(t, "pulih tidak langsung hidup", back.do("GET", o.space(), ""), 404, "NOT_FOUND")
	if s = o.staff(t, k.id); s.Active || s.JoinedAt == nil {
		t.Errorf("pulih: %+v", s)
	}
	o.do("PATCH", o.at("/staff/%s", k.id), updateBody(s, o.outlets[1], true))
	if back.do("GET", o.space(), "").Code != 200 {
		t.Error("setelah dinyalakan belum bisa masuk")
	}

	// Hapus permanen: datanya hilang dari database, akun orangnya tetap miliknya.
	o.do("DELETE", o.at("/staff/%s", k.id), "")
	want(t, "hapus permanen yang belum di Sampah", o.do("DELETE", o.at("/trash/staff/%s", uuid.New()), ""), 404, "NOT_FOUND")
	if w := o.do("DELETE", o.at("/trash/staff/%s", k.id), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if n := scalar[int](t, `SELECT count(*) FROM memberships WHERE tenant_id = $1 AND (phone_e164 = $2 OR display_name = 'Rina')`, o.tenant, k.phone); n != 0 {
		t.Error("data orangnya masih ada")
	}
	want(t, "pulihkan yang sudah dibuang", o.do("POST", o.at("/trash/staff/%s/restore", k.id), ""), 404, "NOT_FOUND")
}

// Perubahan di satu usaha bergantian. Yang aksesnya dicabut selagi antre harus ikut ditolak, dan jatah tidak bisa ditembus dengan menekan bersamaan.
func TestChangesTakeTurns(t *testing.T) {
	ctx := context.Background()
	o := signup(t, "kelontong", 4)
	light := read[contract.Created](t, o.post("/roles", roleBody("Penjaga", `"kasir":"own"`))).Id
	hr := read[contract.Created](t, o.post("/roles", roleBody("Kepala orang", `"karyawan":"manage","kasir":"own"`))).Id
	m := o.hire(t, "Budi", hr, o.outlets[0])
	mine := owner{client: m.client, tenant: o.tenant, business: o.business}
	if w := mine.post("/staff", staffBody("Sah", newPhone(), light, o.outlets[0])); w.Code != 201 {
		t.Fatal(w.Code, w.Body)
	}

	tx, err := admin.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(3, hashtext($1::uuid::text))`, o.tenant); err != nil {
		t.Fatal(err)
	}
	done := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		done <- mine.post("/staff", staffBody("Selundupan", newPhone(), light, o.outlets[0]))
	}()
	select {
	case w := <-done:
		t.Fatal("tidak ikut antre:", w.Code, w.Body)
	case <-time.After(700 * time.Millisecond):
	}
	if _, err := tx.Exec(ctx, `UPDATE memberships SET status = 'inactive' WHERE id = $1`, m.id); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(ctx); err != nil {
		t.Fatal(err)
	}
	want(t, "dicabut selagi antre", <-done, 404, "NOT_FOUND")
}

// Inti Fase 2: tidak ada yang bisa menaikkan aksesnya sendiri.
func TestNobodyClimbs(t *testing.T) {
	small := signup(t, "kelontong", 1)
	w := small.post("/roles", roleBody("Kepala", `"karyawan":"manage"`))
	want(t, "peran sendiri di paket Mulai", w, 403, "PLAN_REQUIRED")
	if !strings.Contains(w.Body.String(), `"plan":"maju"`) {
		t.Error("paket yang dibutuhkan tidak disebut:", w.Body)
	}

	o := signup(t, "kelontong", 4)
	a, b := o.outlets[0], o.outlets[1]
	for name, body := range map[string]string{
		"menu tak dikenal":   roleBody("X", `"rahasia":"view"`),
		"tingkat ngawur":     roleBody("X", `"kasir":"pemilik"`),
		"izin khusus ngawur": strings.Replace(roleBody("X", ""), `"specials":[]`, `"specials":["owner"]`, 1),
		"diskon 101":         strings.Replace(roleBody("X", ""), `"max_discount_pct":0`, `"max_discount_pct":101`, 1),
		"nama kembar":        roleBody("KASIR", ""),
	} {
		want(t, name, o.post("/roles", body), 400, "INVALID_INPUT")
	}
	// Menu Cabang, Fitur, dan Pengaturan sengaja ikut dicentang: melihatnya boleh, mengubahnya tetap cuma pemilik.
	hr := read[contract.Created](t, o.post("/roles", roleBody("Kepala orang", `"karyawan":"manage","kasir":"own","katalog":"view","cabang":"manage","fitur":"manage","pengaturan":"manage"`))).Id
	light := read[contract.Created](t, o.post("/roles", roleBody("Penjaga", `"kasir":"own"`))).Id
	cashier := o.role(t, "cashier")
	boss := o.hire(t, "Kepala", hr, a)
	mine := owner{client: boss.client, tenant: o.tenant, business: o.business}
	self := mine.staff(t, boss.id)
	far := o.hire(t, "Jauh", light, b)
	strong := o.hire(t, "Kasir", cashier, a)

	if w := mine.post("/staff", staffBody("Bawahan", newPhone(), light, a)); w.Code != 201 {
		t.Fatal("kepala harusnya boleh memberi peran di bawahnya:", w.Code, w.Body)
	}
	for name, w := range map[string]*httptest.ResponseRecorder{
		"beri peran lebih tinggi":        mine.post("/staff", staffBody("Teman", newPhone(), cashier, a)),
		"beri peran pemilik":             mine.post("/staff", staffBody("Teman", newPhone(), o.role(t, "owner"), a)),
		"naikkan diri sendiri":           mine.do("PUT", o.at("/staff/%s/role", boss.id), fmt.Sprintf(`{"role_id":%q,"expected_version":%d}`, cashier, self.Version)),
		"tukar peran sendiri":            mine.do("PUT", o.at("/staff/%s/role", boss.id), fmt.Sprintf(`{"role_id":%q,"expected_version":%d}`, light, self.Version)),
		"pindahkan diri sendiri":         mine.do("PATCH", o.at("/staff/%s", boss.id), updateBody(self, b, true)),
		"hapus diri sendiri":             mine.do("DELETE", o.at("/staff/%s", boss.id), ""),
		"ubah orang yang lebih tinggi":   mine.do("DELETE", o.at("/staff/%s", strong.id), ""),
		"undang orang yang lebih tinggi": mine.do("PUT", o.at("/staff/%s/invitation", strong.id), ""),
		"buat peran":                     mine.post("/roles", roleBody("Baru", `"kasir":"manage"`)),
		"ubah isi peran sendiri":         mine.do("PUT", o.at("/roles/%s", hr), `{"role":`+roleBody("Kepala orang", `"kas":"manage","karyawan":"manage"`)+`,"expected_version":1}`),
		"hapus peran":                    mine.do("DELETE", o.at("/roles/%s", light), ""),
		"nyalakan fitur":                 mine.do("PUT", o.at("/modules/absensi"), `{"enabled":true}`),
		"ganti nama usaha":               mine.do("PATCH", o.at(""), `{"name":"Punyaku","receipt_address":"","receipt_phone":"","receipt_footer":"","expected_version":1}`),
		"tambah cabang":                  mine.post("/outlets", `{"name":"Punyaku"}`),
	} {
		want(t, name, w, 403, "FORBIDDEN")
	}
	want(t, "taruh orang di cabang lain", mine.post("/staff", staffBody("Teman", newPhone(), light, b)), 404, "NOT_FOUND")
	want(t, "hapus orang di cabang lain", mine.do("DELETE", o.at("/staff/%s", far.id), ""), 404, "NOT_FOUND")
	if s := mine.staff(t, far.id); s.Id != uuid.Nil {
		t.Error("karyawan cabang lain terlihat")
	}
	below := mine.staff(t, strong.id)
	if below.Id == uuid.Nil {
		t.Error("kasir satu cabang harusnya terlihat")
	}

	// Sampah kepala cuma berisi orang yang memang boleh dia atur.
	o.do("DELETE", o.at("/staff/%s", far.id), "")
	o.do("DELETE", o.at("/staff/%s", strong.id), "")
	o.do("DELETE", o.at("/outlets/%s?expected_version=1", o.outlets[3]), "")
	if items := read[contract.TrashList](t, mine.do("GET", o.at("/trash"), "")).Items; len(items) != 0 {
		t.Errorf("Sampah kepala: %+v", items)
	}
	if items := read[contract.TrashList](t, o.do("GET", o.at("/trash"), "")).Items; len(items) != 3 {
		t.Errorf("Sampah pemilik: %+v", items)
	}
	want(t, "pulihkan orang yang lebih tinggi", mine.do("POST", o.at("/trash/staff/%s/restore", strong.id), ""), 403, "FORBIDDEN")
	want(t, "pulihkan cabang", mine.do("POST", o.at("/trash/outlet/%s/restore", o.outlets[3]), ""), 403, "FORBIDDEN")
	want(t, "jenis Sampah ngawur", o.do("POST", o.at("/trash/uang/%s/restore", strong.id), ""), 404, "NOT_FOUND")

	// Pemilik menurunkan peran kepala: permintaan berikutnya langsung ditolak.
	want(t, "hapus peran yang dipakai", o.do("DELETE", o.at("/roles/%s", hr), ""), 422, "STILL_USED")
	if w := o.do("PUT", o.at("/roles/%s", hr), `{"role":`+roleBody("Kepala orang", `"kasir":"own"`)+`,"expected_version":1}`); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "setelah perannya diturunkan", mine.do("GET", o.at("/staff"), ""), 403, "FORBIDDEN")
	want(t, "ubah peran pemilik", o.do("PUT", o.at("/roles/%s", o.role(t, "owner")), `{"role":`+roleBody("Bos", `"kasir":"own"`)+`,"expected_version":1}`), 403, "FORBIDDEN")
	want(t, "hapus peran bawaan", o.do("DELETE", o.at("/roles/%s", cashier), ""), 403, "FORBIDDEN")
	self2 := o.overview(t).MembershipId
	want(t, "pemilik lewat jalur karyawan", o.do("DELETE", o.at("/staff/%s", self2), ""), 404, "NOT_FOUND")

	// Peran di Sampah tidak bisa dibuang selama masih ada orang di Sampah yang memakainya.
	if w := o.do("DELETE", o.at("/staff/%s", mine.staffNamed(t, o, "Bawahan")), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if w := o.do("DELETE", o.at("/roles/%s", light), ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "buang peran yang masih dipegang orang di Sampah", o.do("DELETE", o.at("/trash/role/%s", light), ""), 422, "STILL_USED")
	want(t, "pulihkan orang sebelum perannya", o.do("POST", o.at("/trash/staff/%s/restore", far.id), ""), 422, "RESTORE_FIRST")
	if w := o.do("POST", o.at("/trash/role/%s/restore", light), ""); w.Code != 204 {
		t.Error("pulihkan peran:", w.Code, w.Body)
	}
	if w := o.do("POST", o.at("/trash/staff/%s/restore", far.id), ""); w.Code != 204 {
		t.Error("pulihkan orang:", w.Code, w.Body)
	}
}

func (owner) staffNamed(t *testing.T, o owner, name string) uuid.UUID {
	t.Helper()
	for _, s := range read[contract.StaffList](t, o.do("GET", o.at("/staff"), "")).Staff {
		if s.Name == name {
			return s.Id
		}
	}
	t.Fatal("tidak ada:", name)
	return uuid.Nil
}

// Semua jalur di kontrak dicoba dari luar, dari usaha lain, dan dari kasir. Jalur baru yang lupa diuji membuat uji ini gagal.
func TestEveryRouteIsClosed(t *testing.T) {
	o, b := signup(t, "kelontong", 2), signup(t, "kelontong", 2)
	cashier := o.role(t, "cashier")
	k := o.hire(t, "Rina", cashier, o.outlets[0])
	victim := o.hire(t, "Budi", cashier, o.outlets[1])
	routes := []struct{ method, path, body string }{
		{"PATCH", "", `{"name":"X","receipt_address":"","receipt_phone":"","receipt_footer":"","expected_version":1}`},
		{"GET", "/logo", ""},
		{"GET", "/notifications", ""},
		{"GET", "/notifications/unread", ""},
		{"POST", "/notifications/read", `{"until":"2099-01-01T00:00:00Z"}`},
		{"POST", "/notifications/delete", `{"read":true}`},
		{"GET", "/notification-settings", ""},
		{"PUT", "/notification-settings", `{"muted":["stok_menipis"],"big_expense":"1"}`},
		{"GET", "/payslips", ""},
		{"PUT", "/logo", `{"jpeg":"eA=="}`},
		{"DELETE", "/logo", ""},
		{"PUT", "/modules/varian", `{"enabled":true}`},
		{"POST", "/template/preview", `{"template_id":"kelontong"}`},
		{"PUT", "/flows", `{"flows":["T1"],"outlet_id":null,"expected_version":1}`},
		{"PUT", "/template", `{"template_id":"kelontong","expected_version":1}`},
		{"POST", "/outlets", `{"name":"X"}`},
		{"PATCH", "/outlets/{outlet}", `{"name":"X","expected_version":1}`},
		{"DELETE", "/outlets/{outlet}?expected_version=1", ""},
		{"PUT", "/outlets/{outlet}/settings", `{"timezone":"Asia/Jakarta","devices":[],"expected_version":1}`},
		{"PUT", "/outlets/{outlet}/rest", `{"resting":true,"expected_version":1}`},
		{"GET", "/outlets/{outlet}/context", ""},
		{"GET", "/outlets/{outlet}/assignees", ""},
		{"GET", "/roles", ""},
		{"POST", "/roles", roleBody("X", "")},
		{"PUT", "/roles/{role}", `{"role":` + roleBody("X", "") + `,"expected_version":1}`},
		{"DELETE", "/roles/{role}", ""},
		{"GET", "/staff", ""},
		{"POST", "/staff", staffBody("X", "081299990000", cashier, o.outlets[1])},
		{"PATCH", "/staff/{staff}", fmt.Sprintf(`{"name":"X","phone":"081299990000","outlet_id":%q,"active":true,"expected_version":1}`, o.outlets[1])},
		{"DELETE", "/staff/{staff}", ""},
		{"PUT", "/staff/{staff}/role", fmt.Sprintf(`{"role_id":%q,"expected_version":1}`, cashier)},
		{"PUT", "/staff/{staff}/invitation", ""},
		{"GET", "/trash", ""},
		{"POST", "/trash/staff/{staff}/restore", ""},
		{"DELETE", "/trash/staff/{staff}", ""},
		{"GET", "/customers", ""},
		{"POST", "/customers", `{"name":"X"}`},
		{"PUT", "/customers/{customer}", `{"name":"X","expected_version":1}`},
		{"DELETE", "/customers/{customer}", ""},
		{"GET", "/customers/{customer}/history", ""},
		{"GET", "/customers/{customer}/containers", ""},
		{"GET", "/customers/{customer}/points", ""},
		{"GET", "/suppliers", ""},
		{"POST", "/suppliers", `{"name":"X","note":""}`},
		{"PUT", "/suppliers/{supplier}", `{"name":"X","note":"","expected_version":1}`},
		{"DELETE", "/suppliers/{supplier}", ""},
		{"PUT", "/pricing", `{"groups":[],"sales":{"mode":"shop","pct":0},"expected_version":1}`},
		{"PUT", "/containers", `{"containers":[],"expected_version":1}`},
		{"GET", "/points", ""},
		{"GET", "/commission-rules", ""},
		{"PUT", "/commission-rules", `{"rules":[{"source":"sale","percent_bp":100}],"expected_version":1}`},
		{"GET", "/document-settings", ""},
		{"PUT", "/document-settings", `{"terms":"X","signer":"X","expected_version":0}`},
		{"PUT", "/charges", `{"service_rate":0,"tax_name":"PB1","tax_rate":1000,"delivery":false,"rounding":0,"nearest":false,"expected_version":1}`},
		{"PUT", "/points", `{"spend":"10000","each":500,"worth":1,"min":1,"months":0,"expected_version":1}`},
		{"GET", "/overview?period=day&outlet_id={outlet}", ""},
		{"GET", "/report?period=day&outlet_id={outlet}", ""},
		{"GET", "/report/detail?period=day&outlet_id={outlet}", ""},
		{"POST", "/report/ask", `{"question":"apa yang laku","period":"day","outlet_id":"{outlet}"}`},
		{"GET", "/activity", ""},
		{"GET", "/attendance?month=2026-12", ""},
		{"PUT", "/attendance/settings", `{"tolerance":10,"photo_required":true}`},
		{"PUT", "/attendance/pin", `{"pin":"918273"}`},
		{"POST", "/attendance/clock", `{"action":"in","pin":"918273"}`},
		{"POST", "/attendance/leave", `{"kind":"leave","day":"2026-12-24","reason":"X"}`},
		{"POST", "/attendance/fixes", `{"staff_id":"{staff}","day":"2026-12-24","in":"08:00","reason":"X"}`},
		{"POST", "/attendance/{record}/decision", `{"approve":true}`},
		{"GET", "/attendance/{record}/photos/in", ""},
		{"DELETE", "/staff/{staff}/attendance-pin", ""},
		{"GET", "/billing", ""},
		{"POST", "/billing/quotes", `{"kind":"plan","plan":"mulai","months":1}`},
		{"GET", "/billing/payments", ""},
		{"POST", "/billing/payments", `{"request":{"kind":"plan","plan":"mulai","months":1},"expected_total":"69000"}`},
		{"GET", "/billing/payments/{record}", ""},
		{"POST", "/billing/payments/{record}/cancel", ""},
		{"POST", "/billing/payments/{record}/page", ""},
		{"POST", "/billing/payments/{record}/simulate", `{"result":"paid"}`},
		{"POST", "/billing/payments/{record}/balance", `{"expected_total":"69000"}`},
		{"GET", "/billing/refunds", ""},
		{"POST", "/billing/refunds", `{"payment_id":"{record}","reason":"changed","story":"","target":"bank"}`},
		{"POST", "/billing/refunds/{record}/steps", `{"action":"cancel","version":1}`},
		{"PUT", "/billing/account", `{"bank":"BCA","number":"1234567890","holder":"X","password":"warung-kopi-senja-7"}`},
		{"POST", "/billing/withdrawals", `{"amount":"10000","password":"warung-kopi-senja-7"}`},
		{"POST", "/billing/withdrawals/{record}/cancel", ""},
		{"PUT", "/billing/trial-plan", `{"plan":"maju"}`},
		{"PUT", "/billing/addons/{record}/reminder", `{"enabled":true}`},
		{"GET", "/support/tickets", ""},
		{"POST", "/support/tickets", `{"category":"Cara pakai","title":"Tanya","body":"Gimana caranya, ya?"}`},
		{"POST", "/support/tickets/{record}/messages", `{"body":"Halo"}`},
		{"POST", "/support/tickets/{record}/close", ""},
		{"POST", "/support/tickets/{record}/offer-answer", `{"agree":true}`},
		{"PUT", "/support/tickets/{record}/setup", `{"session_id":"{record}","action":"done","version":1}`},
		{"GET", "/hardware/orders", ""},
		{"POST", "/hardware/orders", `{"bundles":{"ringkas":1},"items":{},"address":"Jalan Mawar 10","note":"","sure":false}`},
		{"POST", "/hardware/orders/{record}/actions", `{"action":"cancel"}`},
		{"POST", "/hardware/orders/{record}/claims", `{"device":"hp","problem":"Mati total sejak kemarin"}`},
		{"POST", "/support/tickets/{record}/offer-steps", `{"action":"fits"}`},
		{"POST", "/hardware/orders/{record}/claims/{record}/steps", `{"action":"working"}`},
		{"GET", "/notices", ""},
	}
	for _, x := range []struct{ method, path, body string }{
		{"GET", "/products", ""},
		{"POST", "/products", `{"product":{"kind":"goods","name":"X","base_unit":"pcs","price":"1"}}`},
		{"POST", "/products/import", `{"items":[{"product":{"kind":"goods","name":"X","base_unit":"pcs","price":"1"}}]}`},
		{"PUT", "/products/{product}", `{"product":{"kind":"goods","name":"X","base_unit":"pcs","price":"1"},"expected_version":1}`},
		{"DELETE", "/products/{product}", ""},
		{"PUT", "/products/{product}/stock", `{"quantity":"1","expected_quantity":"9","reason":"X"}`},
		{"POST", "/products/{product}/damage", `{"quantity":"1","reason":"X"}`},
		{"PUT", "/products/{product}/batches", `{"batches":[],"expected_quantity":"9","reason":"X"}`},
		{"POST", "/product-codes", `{"unit_ids":["{product}"]}`},
		{"POST", "/stock-counts", `{"items":[{"product_id":"{product}","quantity":"1"}]}`},
		{"GET", "/stock-movements", ""},
		{"GET", "/transfers", ""},
		{"POST", "/transfers", `{"to_outlet_id":"{other}","note":"","lines":[{"product_id":"{product}","quantity":"1"}]}`},
		{"POST", "/transfers/{transfer}/receive", `{"received":["1"],"reason":""}`},
		{"POST", "/transfers/{transfer}/cancel", ""},
		{"GET", "/purchases", ""},
		{"POST", "/purchases", `{"supplier":"X","lines":[{"product_id":"{product}","quantity":"1","total":"1"}]}`},
		{"POST", "/purchases/{purchase}/receive", `{}`},
		{"POST", "/purchases/{purchase}/pay", `{"amount":"1","method":"qris"}`},
		{"POST", "/purchases/{purchase}/refund", `{"amount":"1","method":"qris"}`},
		{"POST", "/purchases/{purchase}/return", `{"quantities":["1"],"reason":"X"}`},
		{"POST", "/purchases/{purchase}/cancel", `{}`},
		{"POST", "/quotes", `{"lines":[{"product_id":"{product}","unit_id":"{unit}","quantity":"1"}]}`},
		{"GET", "/sales", ""},
		{"POST", "/sales", `{"cart":{"lines":[{"product_id":"{product}","unit_id":"{unit}","quantity":"1"}]},"method":"qris","received":""}`},
		{"POST", "/sales/{sale}/returns", `{"sellable":true,"reason":"X"}`},
		{"POST", "/sales/{sale}/return-requests", `{"sellable":true,"reason":"X"}`},
		{"PUT", "/sales/{sale}/link", ""},
		{"DELETE", "/sales/{sale}/link", ""},
		{"GET", "/held-carts", ""},
		{"POST", "/held-carts", `{"name":"X","cart":{"lines":[{"product_id":"{product}","unit_id":"{unit}","quantity":"1"}]}}`},
		{"DELETE", "/held-carts/{held}", ""},
		{"GET", "/approvals", ""},
		{"POST", "/approvals/{approval}", `{"approve":true,"note":""}`},
		{"GET", "/shift", ""},
		{"GET", "/shifts", ""},
		{"POST", "/shifts", `{"opening_cash":"0"}`},
		{"POST", "/shifts/close", `{"counted":"0"}`},
		{"POST", "/cash-moves", `{"kind":"top_up","amount":"1","reason":"X"}`},
		{"GET", "/commissions", ""},
		{"GET", "/commissions/{staff}", ""},
		{"POST", "/commissions/{staff}/check", `{"balance":"0"}`},
		{"POST", "/commissions/{staff}/payments", `{"balance":"0","method":"qris"}`},
		{"GET", "/commission-jobs/{order}", ""},
		{"PUT", "/commission-jobs/{order}", `{"people":[{"staff_id":"{staff}","percent":100}],"expected_version":1}`},
		{"GET", "/expenses", ""},
		{"POST", "/expenses", `{"description":"X","category":"X","amount":"1","method":"qris"}`},
		{"POST", "/expenses/{expense}/cancel", `{"reason":"X"}`},
		{"GET", "/recurring-costs", ""},
		{"POST", "/recurring-costs", `{"description":"X","category":"X","amount":"1","every":"month","next_on":"2099-01-01"}`},
		{"PUT", "/recurring-costs/{recurring}", `{"description":"X","category":"X","amount":"1","every":"month","next_on":"2099-01-01","expected_version":1}`},
		{"DELETE", "/recurring-costs/{recurring}", ""},
		{"POST", "/customers/{customer}/payments", `{"amount":"1","method":"qris"}`},
		{"POST", "/offline-permits", `{"device_id":"{product}"}`},
		{"POST", "/offline-sales", `{"permit_id":"{product}","key":"x","items":[{"id":"{sale}","sequence":1,"sold_at":"2026-12-24T00:00:00Z","lines":[{"product_id":"{product}","unit_id":"{unit}","quantity":"1","name":"X","unit":"pcs","price":"1"}],"total":"1","received":"1"}]}`},
		{"POST", "/container-moves", `{"customer_id":"{customer}","name":"Galon","given":1,"back":0,"lost":0,"deposit":"","method":"qris"}`},
		{"GET", "/orders?module=pesanan&state=open", ""},
		{"POST", "/orders", `{"module":"pesanan","customer":"X","title":"X","total":"1"}`},
		{"POST", "/orders/{order}/materials", `{"materials":[{"name":"X","unit":"X","received":"1"}],"version":1}`},
		{"GET", "/subscriptions?module=pesanan", ""},
		{"POST", "/subscriptions", `{"module":"pesanan","title":"X","customer_id":"{customer}","price":"1","bill_day":1}`},
		{"PUT", "/subscriptions/{record}", `{"title":"X","price":"1","bill_day":1,"status":"active","version":1}`},
		{"GET", "/carries", ""},
		{"POST", "/carries", `{"flow":"G5","note":"","lines":[{"product_id":"{product}","quantity":"1"}]}`},
		{"POST", "/carries/{record}/checks", `{"version":1,"lines":[],"method":"qris","received":"","reason":""}`},
		{"GET", "/orders/{order}", ""},
		{"PUT", "/orders/{order}", `{"customer":"X","title":"X","version":1}`},
		{"DELETE", "/orders/{order}?expected_version=1", ""},
		{"POST", "/orders/{order}/move", `{"to":"Dikemas","version":1}`},
		{"POST", "/orders/{order}/notes", `{"ticks":["x"],"version":1}`},
		{"POST", "/orders/{order}/payments", `{"amount":"1","method":"qris","version":1}`},
		{"POST", "/orders/{order}/cancel", `{"reason":"X","used":false,"version":1}`},
		{"POST", "/orders/{order}/discount", `{"version":1}`},
		{"POST", "/orders/{order}/lines", `{"lines":[{"product_id":"{product}","unit_id":"{unit}","quantity":"1"}],"version":1}`},
		{"POST", "/orders/{order}/shipments", `{"quantities":["1"],"version":1}`},
		{"POST", "/orders/{order}/receipt", `{"quantities":["1"],"reason":"","version":1}`},
		{"POST", "/orders/{order}/pickups", `{"quantities":["1"],"version":1}`},
		{"POST", "/orders/{order}/handover", `{"ticks":[],"version":1}`},
		{"POST", "/orders/{order}/return", `{"ticks":[],"care":false,"lost":false,"version":1}`},
		{"POST", "/orders/{order}/ready", `{"version":1}`},
		{"POST", "/orders/{order}/attendance", `{"day":"2026-12-24","undo":false,"version":1}`},
		{"POST", "/orders/{order}/production", `{"version":1}`},
		{"POST", "/orders/{order}/link", ""},
		{"DELETE", "/orders/{order}/link", ""},
		{"POST", "/kitchen-orders", `{"cart":{"lines":[{"product_id":"{product}","unit_id":"{unit}","quantity":"1"}]}}`},
		{"GET", "/bookings", ""},
		{"PUT", "/bookings/settings", `{"open":false,"days":[1],"from":"09:00","to":"17:00","capacity":1,"notice_hours":1,"horizon_days":7,"terms":"","services":[],"expected_version":0}`},
		{"POST", "/bookings/link", ""},
		{"POST", "/bookings/closures", `{"day":"2026-01-01","closed":true,"reason":"X"}`},
		{"POST", "/bookings/{record}/approve", `{"total":"1"}`},
		{"POST", "/bookings/{record}/reject", `{"note":"X"}`},
		{"GET", "/table-orders", ""},
		{"PUT", "/table-orders/open", `{"open":true}`},
		{"POST", "/table-orders/{record}/approve", `{"total":"1"}`},
		{"POST", "/table-orders/{record}/reject", `{"note":"X"}`},
		{"GET", "/table-codes", ""},
		{"POST", "/table-codes", `{"tables":[1]}`},
		{"GET", "/payroll?month=2026-01", ""},
		{"PUT", "/payroll/{staff}", `{"kind":"monthly","amount":"1"}`},
		{"POST", "/payroll/{staff}/payslips", `{"month":"2026-01","lines":[],"total":"1","method":"qris"}`},
		{"GET", "/purchase-plan", ""},
		{"PUT", "/purchase-plan/products/{product}", `{"low_stock":"1","unit_id":"{unit}","lead_days":1}`},
		{"POST", "/purchase-requests", `{"note":"","lines":[{"product_id":"{product}","quantity":"1"}]}`},
		{"POST", "/purchase-requests/{record}/approve", `{"supplier":"X","lines":[{"product_id":"{product}","quantity":"1","total":"1"}]}`},
		{"POST", "/purchase-requests/{record}/reject", `{"note":"X"}`},
		{"GET", "/kitchen-screens", ""},
		{"GET", "/changes", ""},
		{"GET", "/orders/{record}/documents", ""},
		{"POST", "/orders/{record}/documents", `{"kind":"work","expected_revision":0}`},
		{"POST", "/orders/{record}/documents/{record}/link", ""},
		{"DELETE", "/orders/{record}/documents/{record}/link", ""},
		{"POST", "/kitchen-screens", `{"code":"123456","name":"X"}`},
		{"DELETE", "/kitchen-screens/{record}", ""},
		{"GET", "/board", ""},
		{"PUT", "/board/tables", `{"areas":[{"name":"","tables":[1,2,3]}]}`},
		{"PUT", "/board/gap", `{"minutes":3}`},
		{"PUT", "/board/peak-hours", `{"rules":[]}`},
		{"POST", "/classes", `{"name":"X","capacity":1,"days":[1],"from":"08:00","until":"09:00"}`},
		{"PUT", "/classes/{class}?expected_version=1", `{"name":"X","capacity":1,"days":[1],"from":"08:00","until":"09:00"}`},
		{"DELETE", "/classes/{class}?expected_version=1", ""},
		{"GET", "/store", ""},
		{"PUT", "/store", `{"version":0,"draft":{"title": "Warung X", "tagline": "", "theme": {"template": "bersih", "primary": "#2f6b4f", "accent": "#dcf7e7", "background": "#ffffff", "card": "#f5f7f5", "shape": "soft", "font": "friendly", "density": "airy", "header": "left", "product_card": "plain"}, "blocks": [], "links": [], "record": false, "chat": false, "receive": {"pickup": true, "courier": false, "parcel": false, "areas": []}, "hours": "", "address": "", "ready_hours": 24}}`},
		{"POST", "/store/address", `{"slug":"warung-penyerang"}`},
		{"POST", "/store/publish", `{"version":1}`},
		{"POST", "/store/open", `{"open":false}`},
		{"GET", "/store/preview", ""},
		{"GET", "/store/images", ""},
		{"POST", "/store/images", `{"large":"eA==","small":"eA=="}`},
		{"GET", "/store/images/{record}", ""},
		{"DELETE", "/store/images/{record}", ""},
		{"GET", "/store/products", ""},
		{"PUT", "/store/products/{record}", `{"shown":true,"featured":false,"story":"","images":[],"links":[]}`},
		{"GET", "/store/orders", ""},
		{"POST", "/store/orders/{record}/accept", `{"total":"1"}`},
		{"POST", "/store/orders/{record}/reject", `{"reason":"x"}`},
		{"POST", "/store/orders/{record}/answer", `{"answer":"cancel"}`},
		{"POST", "/store/orders/{record}/block", `{"blocked":true}`},
		{"PUT", "/store/orders/{record}/tracking", `{"shipped_with":"JNE","tracking":"1"}`},
		{"POST", "/store/orders/{record}/shipment", `{"weight_grams":1}`},
		{"GET", "/store/chats", ""},
		{"GET", "/store/chats/{record}/messages", ""},
		{"POST", "/store/chats/{record}/messages", `{"id":"{record}","text":"x"}`},
		{"POST", "/store/chats/{record}/read", ""},
		{"POST", "/store/chats/{record}/block", `{"blocked":true}`},
		{"PUT", "/store/courier", `{"key":"kunci-kurir-panjang","contact":"X","phone":"081299990000","address":"Jalan Mawar 1","postal_code":"12345"}`},
		{"DELETE", "/store/courier", ""},
		{"POST", "/assist", `{"form":"tables","text":"teras 6 meja"}`},
	} {
		x.path = "/outlets/{outlet}" + x.path
		routes = append(routes, x)
	}
	ids := append(furnish(t, o), "{record}", uuid.NewString(), "{order}", uuid.NewString(), "{class}", uuid.NewString())
	// Dinyalakan cuma di usaha penyerang, supaya yang menahan bukan fiturnya yang mati.
	for _, x := range []string{"absensi", "komisi"} {
		if w := b.do("PUT", b.at("/modules/%s", x), `{"enabled":true}`); w.Code != 204 {
			t.Fatal(x, w.Code, w.Body)
		}
	}
	contract, err := os.ReadFile("../../../../contracts/openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	_, inside, _ := strings.Cut(string(contract), "/v1/tenants/{tenantId}/businesses/{businessId}:")
	// Jalur kabar bayar bukan jalur usaha, diuji di billing_test.go.
	if n := len(regexp.MustCompile(`operationId:`).FindAllString(inside, -1)) - strings.Count(inside, "\n  /v1/webhooks/"); n != len(routes) {
		t.Errorf("kontrak punya %d jalur usaha, yang diuji %d", n, len(routes))
	}
	audits := func() int { return scalar[int](t, `SELECT count(*) FROM audit_events WHERE tenant_id = $1`, o.tenant) }
	before := audits()
	for _, r := range routes {
		fill := strings.NewReplacer(append(ids, "{outlet}", o.outlets[1].String(), "{other}", o.outlets[0].String(), "{role}", cashier.String(), "{staff}", victim.id.String())...)
		path := fill.Replace(r.path)
		r.body = fill.Replace(r.body)
		send := func(c client, tenant, business uuid.UUID) *httptest.ResponseRecorder {
			c.key = uuid.NewString()
			return c.do(r.method, fmt.Sprintf("/v1/tenants/%s/businesses/%s%s", tenant, business, path), r.body)
		}
		name := r.method + " " + r.path
		want(t, name+" tanpa masuk", send(client{ip: newIP()}, o.tenant, o.business), 401, "LOGIN_REQUIRED")
		want(t, name+" dari pemilik usaha lain", send(b.client, o.tenant, o.business), 404, "NOT_FOUND")
		want(t, name+" usaha orang lewat ruang sendiri", send(b.client, b.tenant, o.business), 404, "NOT_FOUND")
		if strings.Contains(r.path, "{") {
			if w := send(b.client, b.tenant, b.business); w.Code != 404 {
				t.Errorf("%s dengan nomor milik usaha lain: %d %s", name, w.Code, w.Body)
			}
		}
		// Pelanggan dan Sampah dipakai bersama satu usaha, jadi kasir cabang mana pun memang boleh membukanya.
		// Kabar buat karyawan sengaja kosong, bukan ditolak. Isinya diperiksa di TestWhoMayPay.
		// Slip gaji cuma mengembalikan milik sendiri. Isinya diperiksa di TestPayroll.
		// Notifikasi juga cuma milik sendiri. Isinya diperiksa di TestNotifyStaysMine.
		if !strings.HasPrefix(r.path, "/customers") && !strings.HasPrefix(r.path, "/notifications") && r.path != "/notification-settings" && r.path != "/trash" && r.path != "/notices" && r.path != "/payslips" {
			if w := send(k.client, o.tenant, o.business); w.Code != 403 && w.Code != 404 {
				t.Errorf("%s dari kasir: %d %s", name, w.Code, w.Body)
			}
		}
		if r.method != "GET" {
			c := o.client
			c.csrf = b.csrf
			want(t, name+" dengan CSRF orang lain", send(c, o.tenant, o.business), 403, "BAD_CSRF")
		}
	}
	if audits() != before {
		t.Error("ada percobaan yang berhasil mengubah sesuatu")
	}
}
