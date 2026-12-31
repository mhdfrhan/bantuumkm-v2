//go:build integration

package integration

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/photos"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/r2"
	"bantuumkm/api/migrations"
)

// album adalah R2 tiruan. Tanda tangannya dihitung ulang, jadi permintaan yang salah kunci ditolak seperti aslinya.
type album struct {
	sync.Mutex
	files map[string][]byte
	calls map[string]int
	// fail menolak cara tertentu, corrupt merusak kirimannya, onPut dijalankan sesudah berkasnya sampai.
	fail    map[string]int
	corrupt bool
	onPut   func()
	url     string
}

func newAlbum(t *testing.T) *album {
	b := &album{files: map[string][]byte{}, calls: map[string]int{}, fail: map[string]int{}}
	s := httptest.NewServer(b)
	t.Cleanup(s.Close)
	b.url = s.URL
	return b
}

func (b *album) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	b.Lock()
	defer b.Unlock()
	b.calls[r.Method]++
	body, _ := io.ReadAll(r.Body)
	sum := sha256.Sum256(body)
	again, _ := http.NewRequest(r.Method, "http://"+r.Host+r.URL.String(), nil)
	_, list, _ := strings.Cut(r.Header.Get("Authorization"), "SignedHeaders=")
	list, _, _ = strings.Cut(list, ",")
	for _, h := range strings.Split(list, ";") {
		if h != "host" {
			again.Header.Set(h, r.Header.Get(h))
		}
	}
	at, _ := time.Parse("20060102T150405Z", r.Header.Get("X-Amz-Date"))
	r2.Sign(again, "id-foto", "rahasia-foto", "auto", hex.EncodeToString(sum[:]), at)
	name := strings.TrimPrefix(r.URL.Path, "/ember-foto/")
	switch {
	case b.fail[r.Method] != 0:
		w.WriteHeader(b.fail[r.Method])
	case again.Header.Get("Authorization") != r.Header.Get("Authorization"):
		w.WriteHeader(403)
	case r.Method == "PUT":
		if b.corrupt {
			body[0] ^= 1
		}
		b.files[name] = body
		if b.onPut != nil {
			b.onPut()
		}
	case r.Method == "DELETE":
		delete(b.files, name)
		w.WriteHeader(204)
	case r.Method == "GET" && b.files[name] != nil:
		_, _ = w.Write(b.files[name])
	default:
		w.WriteHeader(404)
	}
}

func (b *album) set(fn func()) { b.Lock(); defer b.Unlock(); fn() }
func (b *album) down(code int) {
	b.set(func() { b.fail = map[string]int{"GET": code, "PUT": code, "DELETE": code} })
}
func (b *album) up()        { b.set(func() { b.fail, b.corrupt, b.onPut = map[string]int{}, false, nil }) }
func (b *album) count() int { b.Lock(); defer b.Unlock(); return len(b.files) }

// studio adalah server yang fotonya di R2, beserta pemindahnya. Antrean foto dari uji lain dijauhkan dulu.
type studio struct {
	*album
	t     *testing.T
	d     *db.DB
	mover photos.Mover
}

func newStudio(t *testing.T) *studio {
	t.Helper()
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=4")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(d.Close)
	sql(t, `UPDATE identity.photo_moves SET next_at = 'infinity'`)
	sql(t, `DELETE FROM identity.photo_drops`)
	// Yang disimpan uji lain ada di R2 tiruan yang sudah mati, jadi di sini akan terhitung hilang.
	force(t, `UPDATE store_images SET large = small, stored = NULL WHERE stored IS NOT NULL`)
	force(t, `DELETE FROM attendance_photos WHERE stored IS NOT NULL`)
	st := &studio{album: newAlbum(t), t: t, d: d}
	st.mover = photos.Mover{DB: d, Box: box, Store: st.store()}
	return st
}

func (st *studio) store() *photos.Store {
	s, err := photos.NewStore(st.url, "ember-foto", "id-foto", "rahasia-foto")
	if err != nil {
		st.t.Fatal(err)
	}
	return s
}

// door selalu server yang baru menyala, jadi tidak ingat R2 tadi pernah mati.
func (st *studio) door() http.Handler {
	cfg := storeConfig()
	cfg.Photos = st.store()
	return api.NewHandler(cfg, st.d, industry.NewSet(st.d.MaxConns(), all.Modules), nil)
}

// sql dijalankan pengelola dengan penjaga database tetap menyala, beda dari force.
func sql(t *testing.T, q string, args ...any) {
	t.Helper()
	if _, err := admin.Exec(context.Background(), q, args...); err != nil {
		t.Fatal(q, err)
	}
}

func (st *studio) pass(what string, ok bool) {
	st.t.Helper()
	sql(st.t, `UPDATE identity.photo_moves SET next_at = now() WHERE next_at < 'infinity'`)
	sql(st.t, `UPDATE identity.photo_drops SET next_at = now()`)
	if err := st.mover.Pass(context.Background()); (err == nil) != ok {
		st.t.Errorf("%s: %v", what, err)
	} else if err != nil && strings.Contains(err.Error(), "rahasia-foto") {
		st.t.Error("rahasianya ikut di pesan kesalahan")
	}
}

func (x mall) picture(t *testing.T, side int) contract.StoreImage {
	t.Helper()
	return read[contract.StoreImage](t, x.do("POST", "/store/images", m{"large": drawing(side), "small": drawing(side / 2)}))
}

func (x mall) face(id uuid.UUID, size string) *httptest.ResponseRecorder {
	x.t.Helper()
	return x.buyer("GET", "/images/"+id.String()+"?size="+size, nil)
}

func inDB(t *testing.T, tenant uuid.UUID) (n int) {
	t.Helper()
	return scalar[int](t, `SELECT (SELECT count(*) FROM attendance_photos WHERE tenant_id = $1 AND stored IS NULL) + (SELECT count(*) FROM store_images WHERE tenant_id = $1 AND stored IS NULL)`, tenant)
}

// Foto toko: pindah tanpa berubah, tetap dijaga izinnya, dan tetap tampil waktu R2 mati.
func TestShopPhotosMoveOutside(t *testing.T) {
	st := newStudio(t)
	x := newMall(t)
	x.door = st.door()
	x.client.on = x.door
	tea := x.add("Teh", "pcs", "5000", "10", nil)
	used, spare := x.picture(t, 300), x.picture(t, 320)
	passed(t, x.show(tea, m{"images": []uuid.UUID{used.Id}}))
	x.launch()
	before, small := x.face(used.Id, "large").Body.Bytes(), x.face(used.Id, "small").Body.Bytes()
	if len(before) == 0 || bytes.Equal(before, small) {
		t.Fatal("bahan ujinya tidak benar")
	}

	// R2 mati, menolak, atau merusak kiriman: fotonya tetap utuh di database.
	for what, broke := range map[string]func(){"mati": func() { st.down(503) }, "kunci dicabut": func() { st.down(403) }, "kiriman rusak": func() { st.set(func() { st.corrupt = true }) }} {
		broke()
		st.pass(what, false)
		is(t, what+", tetap di database", inDB(t, x.tenant), 2)
		is(t, what+", tetap sama", bytes.Equal(x.face(used.Id, "large").Body.Bytes(), before), true)
		st.up()
	}
	is(t, "alasannya tercatat", scalar[int](t, `SELECT count(*) FROM identity.photo_moves WHERE tenant_id = $1 AND problem <> ''`, x.tenant) > 0, true)
	o := newOffice(t)
	a := o.main()
	type state struct {
		Foto_luar *struct {
			Menunggu, Macet int
			Masalah         string
		}
	}
	is(t, "belum dipasang", got[state](a, "keadaanServer").Foto_luar == nil, true)
	o.svc.Photos = true
	is(t, "baru sebentar", got[state](a, "keadaanServer").Foto_luar.Masalah, "")
	sql(t, `UPDATE identity.photo_moves SET since = now() - interval '2 hours' WHERE tenant_id = $1`, x.tenant)
	is(t, "sudah lama", got[state](a, "keadaanServer").Foto_luar.Masalah != "", true)

	st.pass("jalan lagi", true)
	is(t, "semua pindah", inDB(t, x.tenant), 0)
	is(t, "isi besarnya sudah tidak di database", scalar[int](t, `SELECT count(*) FROM store_images WHERE tenant_id = $1 AND large IS NOT NULL`, x.tenant), 0)
	// Kiriman yang tadi rusak tidak boleh tertinggal.
	sql(t, `UPDATE identity.photo_drops SET after = now()`)
	st.pass("sisa kiriman rusak", true)
	is(t, "berkasnya pas", st.count(), 2)
	for name, raw := range st.files {
		if bytes.Contains(raw, []byte("JFIF")) || bytes.Contains(raw, []byte{0xFF, 0xD8, 0xFF}) {
			t.Error("foto di R2 bisa dibaca tanpa kunci")
		}
		if strings.Contains(name, x.tenant.String()[:8]) || strings.Contains(name, used.Id.String()[:8]) {
			t.Error("nama berkasnya membocorkan pemiliknya:", name)
		}
	}
	w := x.face(used.Id, "large")
	is(t, "yang besar tetap sama", []any{w.Code, bytes.Equal(w.Body.Bytes(), before), strings.Contains(w.Header().Get("Cache-Control"), "immutable")}, []any{200, true, true})

	// Izinnya tetap diperiksa sebelum R2 disentuh.
	reads := st.calls["GET"]
	want(t, "belum dipakai", x.face(spare.Id, "large"), 404, "NOT_FOUND")
	rival := newMall(t)
	rival.door, rival.client.on = x.door, x.door
	mine := rival.picture(t, 300)
	passed(t, rival.show(rival.add("Kopi", "pcs", "5000", "10", nil), m{"images": []uuid.UUID{used.Id, mine.Id}}))
	rival.launch()
	want(t, "foto toko lain", rival.face(used.Id, "large"), 404, "NOT_FOUND")
	want(t, "pemilik lain", rival.do("GET", "/store/images/"+used.Id.String()+"?size=large", nil), 404, "NOT_FOUND")
	is(t, "R2 tidak disentuh", st.calls["GET"], reads)
	st.pass("foto tetangga", true)

	// Berkas yang ditukar di R2 tidak pernah tampil sebagai foto toko lain.
	at := func(id uuid.UUID) string {
		return scalar[string](t, `SELECT stored FROM store_images WHERE id = $1`, id)
	}
	hold := st.files[at(used.Id)]
	st.set(func() { st.files[at(used.Id)] = st.files[at(mine.Id)] })
	w = x.face(used.Id, "large")
	is(t, "yang tertukar turun ke yang kecil", []any{w.Code, bytes.Equal(w.Body.Bytes(), small), w.Header().Get("Cache-Control")}, []any{200, true, "no-store"})
	st.set(func() { st.files[at(used.Id)] = hold })

	// R2 mati: pembeli tetap melihat foto, dan yang berikutnya tidak ikut menunggu.
	st.down(500)
	x.door = st.door()
	for range 3 {
		w = x.face(used.Id, "large")
		is(t, "R2 mati", []any{w.Code, bytes.Equal(w.Body.Bytes(), small), w.Header().Get("Cache-Control")}, []any{200, true, "no-store"})
	}
	is(t, "cukup sekali dicoba", st.calls["GET"], reads+3) // satu waktu memindah foto tetangga, satu yang tertukar, satu yang gagal
	st.up()
	x.door = st.door()
	x.client.on = x.door

	// Hapus biasa ditahan 30 hari, dan yang gagal dihapus diulang.
	name := at(spare.Id)
	ok204(t, "hapus", x.do("DELETE", "/store/images/"+spare.Id.String(), nil))
	st.pass("belum waktunya", true)
	is(t, "masih ditahan", st.files[name] != nil, true)
	is(t, "sebulan", scalar[bool](t, `SELECT after BETWEEN now() + interval '29 days' AND now() + interval '31 days' FROM identity.photo_drops WHERE name = $1`, name), true)
	sql(t, `UPDATE identity.photo_drops SET after = now() - interval '2 hours' WHERE name = $1`, name)
	st.set(func() { st.fail["DELETE"] = 500 })
	st.pass("hapusnya ditolak", false)
	is(t, "tetap di antrean", scalar[string](t, `SELECT problem FROM identity.photo_drops WHERE name = $1`, name) != "", true)
	is(t, "kelihatan di admin", got[state](a, "keadaanServer").Foto_luar.Macet, 1)
	st.up()
	st.pass("diulang", true)
	is(t, "benar-benar hilang", st.files[name] == nil, true)
	is(t, "admin tenang lagi", got[state](a, "keadaanServer").Foto_luar.Masalah, "")

	// Dihapus orang selagi dikirim: berkasnya ikut dibuang, bukan tertinggal.
	quick := x.picture(t, 280)
	n := st.count()
	st.set(func() { st.onPut = func() { sql(t, `DELETE FROM store_images WHERE id = $1`, quick.Id) } })
	st.pass("dihapus di tengah", true)
	st.up()
	is(t, "tidak ada sisa", st.count(), n)
	// Kelamaan di jalan: berkasnya mungkin sudah dibuang, jadi salinan di database tidak boleh dilepas.
	late := x.picture(t, 280)
	st.set(func() {
		st.onPut = func() {
			sql(t, `UPDATE identity.photo_drops SET after = now() - interval '1 second' WHERE place = $1`, x.tenant)
		}
	})
	st.pass("kelamaan", false)
	is(t, "salinannya tidak dilepas", scalar[bool](t, `SELECT large IS NOT NULL AND stored IS NULL FROM store_images WHERE id = $1`, late.Id), true)
	st.up()
	st.pass("diulang dengan nama baru", true)
	is(t, "akhirnya pindah", inDB(t, x.tenant), 0)

	// Akun database server tidak bisa mengosongkan foto atau menunjuk berkas milik orang.
	for what, q := range map[string]string{"dikosongkan": `UPDATE store_images SET stored = NULL`, "nama ngawur": `UPDATE store_images SET stored = '../rahasia'`, "usaha lain": `UPDATE store_images SET stored = NULL, large = '\x00' WHERE id = '` + mine.Id.String() + `'`} {
		if err := x.asApp(q); err == nil {
			t.Error(what, "lolos")
		}
	}

	// Usaha ditutup permanen: semua fotonya di R2 hilang, termasuk yang lagi ditahan. Tetangganya tidak tersentuh.
	held := x.picture(t, 300)
	st.pass("pindah", true)
	ok204(t, "hapus biasa", x.do("DELETE", "/store/images/"+held.Id.String(), nil))
	left := at(mine.Id)
	force(t, `UPDATE tenants SET closing_at = now() - interval '1 minute', closing_by = (SELECT user_id FROM memberships WHERE tenant_id = $1 LIMIT 1) WHERE id = $1`, x.tenant)
	newNews(t, x.shop).sweep(time.Now())
	is(t, "datanya dihapus", scalar[bool](t, `SELECT erased_at IS NOT NULL FROM tenants WHERE id = $1`, x.tenant), true)
	st.pass("bersihkan", true)
	is(t, "tinggal punya tetangga", []any{st.count(), st.files[left] != nil}, []any{1, true})
}

// Foto muka: tetap cuma untuk yang berhak, dan sesudah 30 hari hilang juga di R2.
func TestFacesMoveOutside(t *testing.T) {
	st := newStudio(t)
	c := newCrew(t)
	c.client.on = st.door()
	for _, k := range []*worker{&c.manager, &c.rina, &c.budi} {
		k.client.on = c.client.on
	}
	c.photos(true)
	st.down(503)
	in := read[contract.AttendanceRecord](t, c.clock(c.rina, m{"action": "in", "photo": photo(240, 320, ""), "agree_photo": true}))
	read[contract.AttendanceRecord](t, c.clock(c.rina, m{"action": "out", "photo": photo(260, 320, "")}))
	see := func(k client, moment string) *httptest.ResponseRecorder {
		return c.as(k, "GET", "~/attendance/"+in.Id.String()+"/photos/"+moment, nil)
	}
	before := see(c.client, "in").Body.String()
	st.pass("R2 mati", false)
	is(t, "absennya tetap jalan", []any{inDB(t, c.tenant), see(c.client, "in").Body.String() == before}, []any{2, true})
	st.up()
	st.pass("pindah", true)
	is(t, "semua pindah", []any{inDB(t, c.tenant), st.count()}, []any{0, 2})
	is(t, "awalannya dipakai aturan umur", scalar[int](t, `SELECT count(*) FROM attendance_photos WHERE tenant_id = $1 AND stored LIKE 'absen/%'`, c.tenant), 2)
	for _, k := range []client{c.client, c.manager.client, c.rina.client} {
		is(t, "yang berhak", see(k, "in").Body.String() == before, true)
	}
	reads := st.calls["GET"]
	want(t, "cabang lain", see(c.budi.client, "in"), 404, "NOT_FOUND")
	other := newShop(t, "kelontong", 2)
	other.client.on = c.client.on
	want(t, "usaha lain lewat usaha ini", c.as(other.client, "GET", "~/attendance/"+in.Id.String()+"/photos/in", nil), 404, "NOT_FOUND")
	want(t, "usaha lain", other.do("GET", "~/attendance/"+in.Id.String()+"/photos/in", nil), 403, "FORBIDDEN")
	is(t, "R2 tidak disentuh", st.calls["GET"], reads)

	at := func(moment string) string {
		return scalar[string](t, `SELECT stored FROM attendance_photos WHERE tenant_id = $1 AND moment = $2`, c.tenant, moment)
	}
	hold := st.files[at("in")]
	st.set(func() { st.files[at("in")] = st.files[at("out")] })
	if w := see(c.client, "in"); w.Code < 500 {
		t.Error("foto yang tertukar tetap terbuka:", w.Code)
	}
	st.set(func() { st.files[at("in")] = hold })
	st.down(500)
	c.client.on = st.door()
	want(t, "R2 mati", see(c.client, "in"), 503, "PHOTO_AWAY")
	st.up()

	// Tepat waktu tidak bisa dibuka lagi, lalu hilang dari database dan R2 tanpa menunggu perawatan mingguan.
	c.client.on = st.door()
	sql(t, `UPDATE attendance_photos SET expires_at = now() - interval '1 second' WHERE tenant_id = $1`, c.tenant)
	want(t, "lewat 30 hari", see(c.client, "in"), 404, "NOT_FOUND")
	newNews(t, c.shop).sweep(time.Now())
	is(t, "barisnya hilang", scalar[int](t, `SELECT count(*) FROM attendance_photos WHERE tenant_id = $1`, c.tenant), 0)
	st.pass("bersihkan", true)
	is(t, "R2 kosong", st.count(), 0)

	// Foto lama yang sudah lewat waktunya tidak ikut dikirim.
	read[contract.AttendanceRecord](t, c.clock(c.budi, m{"action": "in", "photo": photo(240, 320, ""), "agree_photo": true}))
	sql(t, `UPDATE attendance_photos SET expires_at = now() - interval '1 second' WHERE tenant_id = $1`, c.tenant)
	st.pass("yang lewat tidak dikirim", true)
	is(t, "R2 tetap kosong", st.count(), 0)
}

// Melepas R2 menarik semuanya balik. Berkas yang hilang tidak boleh dilewati diam-diam.
func TestPhotosComeBack(t *testing.T) {
	ctx := context.Background()
	st := newStudio(t)
	x := newMall(t)
	x.door = st.door()
	x.client.on = x.door
	keep, lost, dropped := x.picture(t, 300), x.picture(t, 320), x.picture(t, 340)
	whole := func(id uuid.UUID, size string) []byte {
		return x.do("GET", "/store/images/"+id.String()+"?size="+size, nil).Body.Bytes()
	}
	before := whole(keep.Id, "large")
	st.pass("pindah", true)
	ok204(t, "ditahan", x.do("DELETE", "/store/images/"+dropped.Id.String(), nil))
	name := scalar[string](t, `SELECT stored FROM store_images WHERE id = $1`, lost.Id)
	st.set(func() { delete(st.files, name) })
	w := x.do("GET", "/store/images/"+lost.Id.String()+"?size=large", nil)
	is(t, "yang hilang tampil kecil", []any{w.Code, w.Header().Get("Cache-Control")}, []any{200, "no-store"})

	hold := st.mover
	hold.Hold = true
	st.down(500)
	if _, err := hold.Return(ctx, false); err == nil {
		t.Error("R2 mati dianggap berhasil")
	}
	st.up()
	b, err := hold.Return(ctx, false)
	if err != nil {
		t.Fatal(err)
	}
	is(t, "ada yang hilang", []any{b.Lost, scalar[bool](t, `SELECT stored IS NOT NULL FROM store_images WHERE id = $1`, lost.Id)}, []any{1, true})
	is(t, "yang ada sudah balik", bytes.Equal(whole(keep.Id, "large"), before), true)
	if st.count() == 0 {
		t.Error("berkasnya dihapus padahal belum beres")
	}
	if b, err = hold.Return(ctx, true); err != nil {
		t.Fatal(err)
	}
	is(t, "dilewati", b.Lost, 1)
	is(t, "semua di database", scalar[int](t, `SELECT count(*) FROM store_images WHERE stored IS NOT NULL`), 0)
	is(t, "R2 kosong", st.count(), 0)
	is(t, "yang hilang memakai yang kecil", bytes.Equal(whole(lost.Id, "large"), whole(lost.Id, "small")), true)
	is(t, "tanpa R2 tetap sama", bytes.Equal(whole(keep.Id, "large"), before), true)
	sql(t, `UPDATE identity.photo_moves SET next_at = now() WHERE tenant_id = $1`, x.tenant)
	if err = hold.Pass(ctx); err != nil || st.count() != 0 {
		t.Error("yang ditahan tetap mengirim:", err, st.count())
	}

	// Migrasinya bisa mundur dan maju lagi selama tidak ada foto di R2.
	owner, err := pgx.Connect(ctx, as("bantu_migrator"))
	if err != nil {
		t.Fatal(err)
	}
	defer owner.Close(ctx)
	raw, _ := migrations.FS.ReadFile("00062_photos_outside.sql")
	up, down, _ := strings.Cut(strings.ReplaceAll(string(raw), "\r\n", "\n"), "-- +goose Down\n")
	try := func(parts ...string) error {
		tx, err := owner.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer tx.Rollback(ctx)
		for _, p := range parts {
			if _, err = tx.Exec(ctx, p); err != nil {
				return err
			}
		}
		// Foto lama harus ikut menunggu sesudah maju lagi.
		var n int
		if err = tx.QueryRow(ctx, `SELECT count(*) FROM identity.photo_moves WHERE tenant_id = $1`, x.tenant).Scan(&n); err == nil && n != 2 {
			t.Error("foto lama yang ikut menunggu:", n)
		}
		return err
	}
	if err = try(down, up); err != nil {
		t.Error("mundur lalu maju:", err)
	}
	st.pass("pindah lagi", true)
	if err = try(down); err == nil || !strings.Contains(err.Error(), "tidak bisa mundur") {
		t.Error("mundur padahal fotonya di R2:", err)
	}
	if base64.StdEncoding.EncodeToString(whole(keep.Id, "large")) != base64.StdEncoding.EncodeToString(before) {
		t.Error("sesudah bolak-balik fotonya beda")
	}
}
