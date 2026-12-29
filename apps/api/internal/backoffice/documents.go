package backoffice

import (
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

// shelf adalah cara membaca, memeriksa, dan menyimpan satu koleksi. Bentuknya sama buat yang disimpan sebagai suntingan dan yang punya tabel sendiri.
type shelf struct {
	id    func(any) string
	list  func(*Desk) (any, error)
	find  func(*Desk, string) (any, error) // nil kalau tidak ada
	mold  func(any, settings.Object) (any, error)
	check func(*Desk, any, any, faults) error
	keep  func(d *Desk, id string, was, now any) error // now nil berarti dihapus
}

type faults map[string]string

func (f faults) must(name, value string) {
	if strings.TrimSpace(value) == "" {
		f[name] = "Isi dulu ya."
	}
}

func known[T any](x any) *T {
	if x == nil {
		return nil
	}
	return x.(*T)
}

func shelfOf[T any](all func(*Desk) ([]T, error), id func(*T) string, check func(d *Desk, was, now *T, f faults) error, keep func(d *Desk, id string, was, now *T) error) shelf {
	return shelf{
		id:   func(x any) string { return id(x.(*T)) },
		list: func(d *Desk) (any, error) { return all(d) },
		find: func(d *Desk, want string) (any, error) {
			rows, err := all(d)
			if err != nil {
				return nil, err
			}
			for i := range rows {
				if id(&rows[i]) == want {
					return &rows[i], nil
				}
			}
			return nil, nil
		},
		mold: func(base any, change settings.Object) (any, error) {
			o := settings.Object{}
			if base != nil {
				raw, err := json.Marshal(base)
				if err == nil {
					err = json.Unmarshal(raw, &o)
				}
				if err != nil {
					return nil, err
				}
			}
			for k, v := range change {
				o[k] = v
			}
			raw, err := json.Marshal(o)
			if err != nil {
				return nil, badArgs
			}
			x := new(T)
			if json.Unmarshal(raw, x) != nil {
				return nil, blame[T](change)
			}
			tidy(reflect.ValueOf(x).Elem())
			return x, nil
		},
		check: func(d *Desk, was, now any, f faults) error { return check(d, known[T](was), known[T](now), f) },
		keep:  func(d *Desk, id string, was, now any) error { return keep(d, id, known[T](was), known[T](now)) },
	}
}

// blame mencari isian mana yang bentuknya salah, supaya pesannya muncul di kolomnya.
func blame[T any](change settings.Object) error {
	f := faults{}
	for k, v := range change {
		one, _ := json.Marshal(settings.Object{k: v})
		if json.Unmarshal(one, new(T)) == nil {
			continue
		}
		var parts map[string]json.RawMessage
		if k != "harga" || json.Unmarshal(v, &parts) != nil {
			f[k] = "Isi pakai angka."
			continue
		}
		for p, n := range parts {
			if json.Unmarshal(n, new(money.Rupiah)) != nil {
				f["harga_"+p] = "Isi harganya pakai angka."
			}
		}
	}
	if len(f) == 0 {
		return badArgs
	}
	return wrongs(f)
}

// tidy mengganti daftar yang kosong jadi [], dan merapikan spasi. Layar tidak pernah menerima null di tempat daftar.
func tidy(v reflect.Value) {
	switch v.Kind() {
	case reflect.String:
		if v.CanSet() {
			v.SetString(strings.TrimSpace(strings.ToValidUTF8(strings.ReplaceAll(v.String(), "\x00", ""), "")))
		}
	case reflect.Slice:
		if v.IsNil() && v.CanSet() && v.Type().Elem().Kind() != reflect.Uint8 {
			v.Set(reflect.MakeSlice(v.Type(), 0, 0))
		}
		for i := range v.Len() {
			tidy(v.Index(i))
		}
	case reflect.Map:
		if v.IsNil() && v.CanSet() {
			v.Set(reflect.MakeMap(v.Type()))
		}
	case reflect.Pointer:
		if !v.IsNil() {
			tidy(v.Elem())
		}
	case reflect.Struct:
		for i := range v.NumField() {
			if v.Type().Field(i).IsExported() {
				tidy(v.Field(i))
			}
		}
	}
}

var longest = map[string]int{"nama": 80, "judul": 120, "keterangan": 200, "guna": 200, "catatan": 1000, "isi": 2000, "jawab": 2000, "jawaban": 500, "khas": 600, "nilai": 2000, "hasil": 300, "berhenti": 300}

// measure membatasi panjang tulisan, supaya tidak ada yang ditolak database tanpa penjelasan.
func measure(x any, f faults) {
	v := reflect.ValueOf(x).Elem()
	for i := range v.NumField() {
		if v.Field(i).Kind() != reflect.String || !v.Type().Field(i).IsExported() {
			continue
		}
		name, _, _ := strings.Cut(v.Type().Field(i).Tag.Get("json"), ",")
		most := longest[name]
		if most == 0 {
			most = 200
		}
		if len([]rune(v.Field(i).String())) > most {
			f[name] = fmt.Sprintf("Paling panjang %d huruf.", most)
		}
	}
	if raw, err := json.Marshal(x); err != nil || len(raw) > 60000 {
		f["umum"] = "Isinya kebanyakan. Kurangin dulu."
	}
}

func same(a, b any) bool {
	p, _ := json.Marshal(a)
	q, _ := json.Marshal(b)
	return string(p) == string(q)
}

// sameName mencari nama kembar tanpa membedakan huruf besar.
func sameName[T any](rows []T, key func(*T) (id, name string), id, name string) bool {
	return slices.ContainsFunc(rows, func(x T) bool {
		i, n := key(&x)
		return i != id && strings.EqualFold(strings.TrimSpace(n), strings.TrimSpace(name))
	})
}

const taken = "Nama ini udah ada."

func has[T any](rows []T, id func(*T) string, want string) bool {
	return slices.ContainsFunc(rows, func(x T) bool { return id(&x) == want })
}

// document adalah koleksi yang isinya suntingan atas bawaan aplikasi.
func document[T any](collection string, id func(*T) string, check func(d *Desk, was, now *T, f faults) error) shelf {
	return shelfOf(func(d *Desk) ([]T, error) { return settings.Items[T](d.set, collection), nil }, id, check, func(d *Desk, id string, _, now *T) error {
		if now == nil {
			return d.tombstone(collection, id)
		}
		return d.store(collection, id, now)
	})
}

func (d *Desk) store(collection, id string, x any) error {
	raw, err := json.Marshal(x)
	if err != nil {
		return err
	}
	var o settings.Object
	if err = json.Unmarshal(raw, &o); err != nil {
		return err
	}
	if o = settings.Diff(collection, o); settings.Default(collection, id) != nil {
		delete(o, "id")
	}
	body, err := json.Marshal(o)
	if err != nil {
		return err
	}
	d.dirty = true
	if err = d.SaveDocument(d.ctx, dbgen.SaveDocumentParams{Collection: collection, ID: id, Body: body}); err != nil {
		return err
	}
	return d.reload()
}

// tombstone menyimpan isi terakhirnya di Sampah.
func (d *Desk) tombstone(collection, id string) error {
	body := json.RawMessage("{}")
	for _, e := range d.edits {
		if e.Collection == collection && e.ID == id {
			body = e.Body
		}
	}
	return d.bury(collection, id, body)
}

func (d *Desk) bury(collection, id string, body []byte) error {
	d.dirty = true
	if err := d.SaveDocument(d.ctx, dbgen.SaveDocumentParams{Collection: collection, ID: id, Body: body, Deleted: true}); err != nil {
		return err
	}
	return d.reload()
}

// open adalah bagian yang boleh diubah dari layar. Selebihnya ditentukan server, atau diubah lewat pembaruan aplikasi karena menyangkut cara kerjanya.
var open = map[string][]string{
	"usaha": {"catatan", "batas"}, "profil": {"nama", "pemilik", "nomor_wa", "email"},
	"tiket": {"usaha_id", "judul", "kelompok", "tingkat", "status", "petugas", "pesan"}, "pengajuan": {"status", "jawaban"},
	"kategori": {"nama", "keterangan", "tampil"}, "jenis": {"nama", "khas", "harga_per", "kata_kunci", "disarankan", "tampil"},
	"pola": {"nama", "menu_utama", "tanya", "jabatan"}, "modul": {"nama", "guna", "nyala", "hanya"},
	"paket": {"nama", "harga", "cabang", "karyawan", "dijual"}, "fitur_paket": {"nama", "guna", "paket"},
	"khusus":    {"usaha_id", "tiket", "nama", "isi", "sewa", "cabang", "karyawan", "catatan", "alur", "tidak_termasuk", "tanggal_jadi"},
	"tambahan":  {"nama", "guna", "tagihan", "harga", "per", "rilis", "dijual", "peserta", "lingkup", "isi", "jatah", "maks", "balik_hari", "butuh", "paket", "jenis", "peran", "letak", "hasil", "berhenti"},
	"perangkat": {"nama", "guna", "harga", "stok", "dijual", "cocok", "garansi_bulan", "berseri", "pemasok", "sertifikat", "uji", "panduan", "macet", "minta"}, "set": {"nama", "untuk", "isi", "harga", "pola", "dijual", "minta"},
	"promo": {"nama", "jenis", "nilai", "paket", "mulai", "selesai", "jatah", "nyala"}, "tulisan": {"nilai"}, "tanya": {"halaman", "kelompok", "tanya", "jawab"}, "bahan": {"kelompok", "judul", "kata", "isi", "apa_adanya"}, "poster": {"nama", "gambar", "teks", "tampil", "tautan", "mulai", "selesai", "nyala"},
	"pengumuman": {"judul", "isi", "nada", "untuk", "mulai", "selesai", "nyala"}, "pesan": {"subjek", "isi", "nyala"}, "sistem": {"nilai"},
	"sambungan": {"penyedia", "status"}, "insiden": {"judul", "tingkat", "status", "kabar"}, "peran": {"nama", "keterangan", "hak", "khusus"}, "anggota": {"nama", "email", "peran", "aktif"},
}

// addable adalah yang boleh ditambah dari layar. Kelompok, jenis usaha, cara kerja, dan fitur dibuat lewat pembaruan aplikasi, karena masing-masing punya ruang datanya sendiri.
var addable = []string{"khusus", "tiket", "paket", "tambahan", "perangkat", "set", "promo", "tanya", "bahan", "poster", "pengumuman", "insiden", "peran", "anggota"}

var (
	priced     = []string{"paket", "fitur_paket", "tambahan", "promo"}
	alwaysCode = []string{"paket", "fitur_paket", "tambahan", "set", "promo", "peran", "anggota", "sambungan", "profil"}
	noUndo     = []string{"tiket", "insiden", "khusus", "pengajuan", "sambungan"}
	called     = map[string]string{"khusus": "modul khusus", "fitur_paket": "isi paket", "usaha": "langganan", "profil": "data usaha", "tiket": "tiket", "pengajuan": "pengajuan", "kategori": "kelompok usaha", "jenis": "jenis usaha", "pola": "cara kerja", "modul": "fitur", "paket": "paket", "tambahan": "fitur tambahan", "perangkat": "perangkat", "set": "set perangkat", "promo": "kode promo", "tulisan": "tulisan", "tanya": "tanya jawab", "bahan": "bahan jawaban AI", "poster": "poster", "pengumuman": "pengumuman", "pesan": "pesan otomatis", "sistem": "pengaturan", "sambungan": "sambungan", "insiden": "gangguan", "peran": "peran", "anggota": "anggota"}
	ownButton  = forbid("Yang ini cuma bisa diubah lewat tombolnya sendiri.")
)

// calledItem memilih nama yang dikenali orang dari isinya.
func calledItem(x any) string {
	raw, _ := json.Marshal(x)
	var o map[string]any
	_ = json.Unmarshal(raw, &o)
	for _, k := range []string{"judul", "nama", "tanya", "nama_usaha", "id"} {
		if s, _ := o[k].(string); s != "" {
			return s
		}
	}
	return ""
}

func needsCode(collection string, x any) bool {
	s, ok := x.(*Setting)
	return slices.Contains(alwaysCode, collection) || (ok && s != nil && s.Sensitive)
}

// visible: nama paket, jenis, dan anggota dibutuhkan menu lain buat ditampilkan.
var visible = map[string]string{"jenis": "usaha", "paket": "usaha|tagihan", "tambahan": "usaha|tagihan|jenis", "modul": "usaha", "pola": "usaha|perangkat", "kategori": "usaha|tulisan", "promo": "tagihan", "anggota": "tiket", "tagihan": "usaha", "usaha": "paket", "perangkat": "tagihan", "pesanan": "tagihan"}

func (d *Desk) sees(collection string) bool {
	return d.can(settings.MenuOf(collection), "lihat") || (visible[collection] != "" && d.can(visible[collection], "lihat"))
}

func (d *Desk) all(collection string) (any, error) {
	s, ok := shelves[collection]
	if !ok {
		return nil, noThing
	}
	if !d.sees(collection) {
		return nil, noAccess
	}
	return s.list(d)
}

type saveOptions struct {
	Reason string     `json:"alasan"`
	Start  *time.Time `json:"mulai"`
}

type saved struct {
	Item  any        `json:"item"`
	Log   *uuid.UUID `json:"catatan"`
	Waits *string    `json:"antre"`
}

func (d *Desk) save(collection string, id *string, change settings.Object, o saveOptions) (any, error) {
	s, ok := shelves[collection]
	if !ok {
		return nil, noThing
	}
	menu := settings.MenuOf(collection)
	if !d.can(menu, "ubah") {
		return nil, noAccess
	}
	if s.keep == nil {
		return nil, ownButton
	}
	var was any
	var err error
	if id != nil {
		if was, err = s.find(d, *id); err != nil {
			return nil, err
		}
		if was == nil {
			return nil, noThing
		}
	} else if !slices.Contains(addable, collection) {
		return nil, forbid("Yang ini ditambah lewat pembaruan aplikasi, bukan dari sini.")
	}
	if needsCode(collection, was) && !d.coded {
		return nil, needCode
	}
	key := ""
	if id != nil {
		key = *id
	}
	if change, err = d.narrow(collection, was, change, &key); err != nil {
		return nil, err
	}
	secret := ""
	if collection == "sambungan" {
		if secret, err = connectionKey(change); err != nil {
			return nil, err
		}
	}
	change["id"], _ = json.Marshal(key)
	now, err := s.mold(was, change)
	if err != nil {
		return nil, err
	}
	d.stamp(was, now, secret != "")
	f := faults{}
	measure(now, f)
	if err = s.check(d, was, now, f); err != nil {
		return nil, err
	}
	if err = wrongs(f); err != nil {
		return nil, err
	}
	if was != nil && secret == "" && same(was, now) {
		return saved{Item: now}, nil
	}
	verb, action := "Tambah ", "tambah"
	if was != nil {
		verb, action = "Ubah ", "ubah"
	}
	text := cut(verb+called[collection]+" "+calledItem(d.titled(collection, key, now)), 160)
	var start *time.Time
	if o.Start != nil && o.Start.After(d.now) {
		start = o.Start
	}
	waits := ""
	if slices.Contains(priced, collection) && d.set.On("dua_orang") {
		if two, err := d.another("paket", "atur"); err != nil {
			return nil, err
		} else if two {
			waits = "setuju"
		}
	}
	if waits == "" && start != nil {
		if was == nil || s.mold == nil || slices.Contains([]string{"tiket", "khusus", "insiden", "anggota", "peran", "sambungan", "profil", "usaha"}, collection) {
			return nil, forbid("Yang ini cuma bisa langsung berlaku.")
		}
		waits = "waktu"
	}
	notice, err := d.needsNotice(collection, key, was, now)
	if err != nil {
		return nil, err
	}
	if notice && (start == nil || start.Before(earliest(d.now))) {
		return nil, d.tooSoon()
	}
	if waits != "" {
		body, err := json.Marshal(now)
		if err != nil {
			return nil, err
		}
		if err = d.SaveQueue(d.ctx, dbgen.SaveQueueParams{Collection: collection, Item: key, Body: body, Title: text, MemberID: d.me.ID, MemberName: d.me.Name, Waits: waits, StartsAt: start}); err != nil {
			return nil, err
		}
		// Yang lama sudah diganti, jadi pengumumannya ikut diganti. Yang nunggu disetujui diumumkan sesudah disetujui.
		if err = d.unannounce(collection, key); err == nil && notice && waits == "waktu" {
			err = d.announce(collection, key, now, *start)
		}
		if err != nil {
			return nil, err
		}
		log, err := d.log(line{menu: menu, collection: collection, item: key, action: "ubah", text: text + map[string]string{"setuju": ", menunggu persetujuan", "waktu": ", dijadwalkan"}[waits], reason: o.Reason})
		return saved{Item: now, Log: &log, Waits: &waits}, err
	}
	if secret != "" {
		if err = d.SaveSecret(d.ctx, dbgen.SaveSecretParams{ID: key, Sealed: d.svc.Box.Seal(SecretPurpose, []byte(secret))}); err != nil {
			return nil, err
		}
	}
	if err = s.keep(d, key, was, now); err != nil {
		return nil, err
	}
	// Dibaca ulang supaya yang tampil benar-benar yang tersimpan.
	key = s.id(now)
	stored, err := s.find(d, key)
	if err != nil {
		return nil, err
	}
	if stored != nil {
		now = stored
	}
	log, err := d.log(line{menu: menu, collection: collection, item: key, action: action, text: text, reason: o.Reason, before: was, after: now, undo: !slices.Contains(noUndo, collection)})
	return saved{Item: now, Log: &log}, err
}

// narrow menolak bagian yang tidak boleh diubah dari layar, dan menentukan id yang baru.
func (d *Desk) narrow(collection string, was any, change settings.Object, id *string) (settings.Object, error) {
	old, out := settings.Object{}, settings.Object{}
	if was != nil {
		raw, _ := json.Marshal(was)
		_ = json.Unmarshal(raw, &old)
	}
	for k, v := range change {
		if slices.Contains(open[collection], k) || (collection == "sambungan" && k == "kunci") {
			out[k] = v
			continue
		}
		if _, ok := old[k]; ok && was != nil && string(old[k]) != string(v) && !slices.Contains([]string{"id", "nomor", "dibuat", "awal", "terakhir", "bawaan", "buatan", "kunci_diganti"}, k) {
			return nil, forbid("Bagian ini nggak bisa diubah dari sini.")
		}
	}
	if was == nil {
		*id = uuid.NewString()
		if collection == "promo" {
			_ = json.Unmarshal(change["id"], id)
		}
	}
	return out, nil
}

// stamp mengisi yang ditentukan server: waktu, nama, dan asal datanya. Obrolan dan kabar cuma bisa ditambah.
func (d *Desk) stamp(was, now any, keyed bool) {
	switch x := now.(type) {
	case *Role:
		x.BuiltIn = was != nil && x.BuiltIn
	case *Connection:
		if keyed {
			x.KeyAt = &d.now
		}
	case *Incident:
		old := &Incident{Start: d.now, News: []News{}}
		if was != nil {
			old = was.(*Incident)
		}
		x.Start, x.End = old.Start, nil
		if x.Status == "selesai" {
			if x.End = old.End; x.End == nil {
				x.End = &d.now
			}
		}
		more := x.News[min(len(old.News), len(x.News)):]
		x.News = slices.Clone(old.News)
		for _, n := range more {
			if n.Body = cut(n.Body, 500); n.Body != "" {
				x.News = append(x.News, News{d.now, d.me.Name, n.Body})
			}
		}
	case *Ticket:
		old := &Ticket{Created: d.now, Messages: []Message{}}
		if was != nil {
			old = was.(*Ticket)
		}
		x.Number, x.Created = old.Number, old.Created
		more := x.Messages[min(len(old.Messages), len(x.Messages)):]
		x.Messages = slices.Clone(old.Messages)
		for _, n := range more {
			if n.Body = cut(n.Body, 2000); n.Body != "" {
				x.Messages = append(x.Messages, Message{At: d.now, From: "tim", By: d.me.Name, Body: n.Body, Internal: n.Internal})
			}
		}
	case *Offer:
		x.Status, x.Created = "baru", d.now
		if old := known[Offer](was); old != nil {
			x.Status, x.Created, x.Ticket = old.Status, old.Created, old.Ticket
		}
		items := []string{}
		for _, i := range x.Items {
			if i = cut(i, 80); i != "" && len(items) < 8 {
				items = append(items, i)
			}
		}
		x.Name, x.Items = cut(x.Name, 60), items
	case *Request:
		if old := known[Request](was); old != nil {
			x.At, x.Business, x.Story, x.Template = old.At, old.Business, old.Story, old.Template
		}
	}
}

// titled memilih isi yang punya nama. Langganan sendiri tidak punya nama, yang punya usahanya.
func (d *Desk) titled(collection, id string, x any) any {
	if collection == "usaha" {
		if p, err := shelves["profil"].find(d, id); err == nil && p != nil {
			return p
		}
	}
	return x
}

// SecretPurpose dipakai server pelanggan juga, buat membuka kunci model AI.
const SecretPurpose = "team.connection"

func connectionKey(change settings.Object) (string, error) {
	var s string
	raw, ok := change["kunci"]
	delete(change, "kunci")
	if !ok {
		return "", nil
	}
	if json.Unmarshal(raw, &s) != nil {
		return "", badArgs
	}
	if s = strings.TrimSpace(s); len(s) < 8 || len(s) > 400 || strings.ContainsAny(s, " \r\n\t") {
		return "", wrong("kunci", "Kuncinya belum benar. Salin lagi dari penyedianya.")
	}
	return s, nil
}

// another menjawab apakah masih ada orang lain yang bisa menyetujui.
func (d *Desk) another(menu, level string) (bool, error) { return d.others(menu, level, d.me.ID) }

func (d *Desk) remove(collection, id, reason string) (any, error) {
	s, ok := shelves[collection]
	if !ok {
		return nil, noThing
	}
	menu := settings.MenuOf(collection)
	if !d.can(menu, "atur") {
		return nil, noAccess
	}
	if s.keep == nil || !slices.Contains(addable, collection) {
		return nil, refuse("masih_dipakai", "Yang ini nggak bisa dihapus.")
	}
	was, err := s.find(d, id)
	if err != nil {
		return nil, err
	}
	if was == nil {
		return nil, noThing
	}
	if needsCode(collection, was) && !d.coded {
		return nil, needCode
	}
	if err = d.drop(collection, id, was); err != nil {
		return nil, err
	}
	log, err := d.log(line{menu: menu, collection: collection, item: id, action: "hapus", text: "Hapus " + called[collection] + " " + calledItem(was), reason: reason, before: was, undo: true})
	return map[string]uuid.UUID{"catatan": log}, err
}

func (d *Desk) drop(collection, id string, was any) error {
	why, err := d.fixed(collection, id, was)
	if err != nil {
		return err
	}
	if why != "" {
		return refuse("masih_dipakai", why)
	}
	return errors.Join(shelves[collection].keep(d, id, was, nil), d.dropQueue(collection, id))
}

// restore membalikkan satu catatan. Uang dan langganan tidak ikut di sini, karena punya tombolnya sendiri.
func (d *Desk) restore(log uuid.UUID, force bool) error {
	c, err := d.FindLog(d.ctx, log)
	if err != nil {
		return err
	}
	cannot := forbid("Yang ini nggak bisa dibalikin dari sini.")
	if !c.CanUndo || c.Collection == nil || c.Item == nil {
		return cannot
	}
	collection, id := *c.Collection, *c.Item
	s, ok := shelves[collection]
	if !ok || s.keep == nil {
		return cannot
	}
	added, removed := len(c.Before) == 0, len(c.After) == 0
	if !d.can(settings.MenuOf(collection), map[bool]string{true: "atur", false: "ubah"}[added || removed]) {
		return noAccess
	}
	now, err := s.find(d, id)
	if err != nil {
		return err
	}
	// Isinya dibaca ulang lewat bentuk yang sekarang, jadi catatan dari versi lama tetap bisa dibandingkan.
	read := func(raw []byte) (any, error) {
		if len(raw) == 0 {
			return nil, nil
		}
		var o settings.Object
		if err := json.Unmarshal(raw, &o); err != nil {
			return nil, err
		}
		return s.mold(nil, o)
	}
	before, err := read(c.Before)
	if err != nil {
		return err
	}
	after, err := read(c.After)
	if err != nil {
		return err
	}
	if (needsCode(collection, before) || needsCode(collection, after)) && !d.coded {
		return needCode
	}
	if !force && ((now == nil) != (after == nil) || (now != nil && !same(now, after))) {
		return refuse("sudah_berubah", "Udah ada perubahan lain sesudahnya. Kalau dibalikin, perubahan itu ikut hilang.")
	}
	if before == nil {
		if now == nil {
			return noThing
		}
		if err = d.drop(collection, id, now); err != nil {
			return err
		}
	} else {
		if now != nil {
			keepLive(now, before)
		}
		// Harga tidak boleh lolos dari persetujuan dua orang lewat tombol balikin.
		if slices.Contains(priced, collection) && d.set.On("dua_orang") && now != nil {
			raw, _ := json.Marshal(before)
			var o settings.Object
			_ = json.Unmarshal(raw, &o)
			_, err = d.save(collection, &id, o, saveOptions{})
			return err
		}
		if d.now.Sub(c.At) > quickUndo {
			if notice, err := d.needsNotice(collection, id, now, before); err != nil {
				return err
			} else if notice {
				return d.tooSoon()
			}
		}
		if err = d.bring(collection, id, now, before); err != nil {
			return err
		}
	}
	_, err = d.log(line{menu: c.Menu, collection: collection, item: id, action: "balik", text: "Balikin: " + c.Body, before: now, after: before, undo: true})
	return err
}

// keepLive mempertahankan angka yang bergerak sendiri, supaya membalikkan nama tidak ikut membalikkan yang lain.
func keepLive(now, before any) {
	if x, ok := before.(*Member); ok {
		x.Last = now.(*Member).Last
	}
}

// bring memasang satu isi setelah diperiksa lagi memakai keadaan sekarang.
func (d *Desk) bring(collection, id string, was, now any) error {
	s := shelves[collection]
	f := faults{}
	measure(now, f)
	if err := s.check(d, was, now, f); err != nil {
		return err
	}
	if err := wrongs(f); err != nil {
		return err
	}
	return s.keep(d, id, was, now)
}

func (d *Desk) queue() (any, error) {
	rows, err := d.ListQueue(d.ctx)
	if err != nil {
		return nil, err
	}
	out := []Queued{}
	for _, q := range rows {
		if d.can(settings.MenuOf(q.Collection), "lihat") {
			out = append(out, Queued{ID: q.ID, Collection: q.Collection, Item: q.Item, Body: json.RawMessage(q.Body), Text: q.Title, By: q.MemberName, ByID: q.MemberID, Created: q.CreatedAt, Start: q.StartsAt, Waits: q.Waits})
		}
	}
	return out, nil
}

func (d *Desk) decide(id uuid.UUID, yes bool) error {
	q, err := d.FindQueue(d.ctx, id)
	if err != nil {
		return err
	}
	mine, menu := q.MemberID == d.me.ID, settings.MenuOf(q.Collection)
	level := "atur"
	if mine && !yes {
		level = "ubah"
	}
	switch {
	case !d.can(menu, level):
		return noAccess
	case yes && q.Waits == "setuju" && mine:
		return forbid("Yang kamu bikin sendiri harus disetujui orang lain.")
	case yes && !d.coded:
		return needCode
	}
	l := line{menu: menu, collection: q.Collection, item: q.Item, action: "ubah", text: "Setujui: " + q.Title}
	if !yes {
		if l.text = "Tolak: " + q.Title; mine {
			l.text = "Batalin: " + q.Title
		}
		_, err = d.log(l)
		return errors.Join(err, d.dropQueue(q.Collection, q.Item))
	}
	if _, err = d.log(l); err != nil {
		return err
	}
	if q.Waits == "setuju" {
		if later, err := d.approveLater(q); err != nil || later {
			return err
		}
	}
	why, err := d.install(q)
	if err == nil && why != nil {
		err = why
	}
	return err
}

// queued membaca isi yang sekarang dan isi yang menunggu dipasang.
func (d *Desk) queued(q dbgen.BackofficeQueue) (was, now any, err error) {
	s := shelves[q.Collection]
	if was, err = s.find(d, q.Item); err != nil {
		return nil, nil, err
	}
	var o settings.Object
	if err = json.Unmarshal(q.Body, &o); err != nil {
		return nil, nil, err
	}
	now, err = s.mold(nil, o)
	return was, now, err
}

// install memasang perubahan yang menunggu, memakai izin orang yang membuatnya saat ini juga. why berarti sudah tidak cocok lagi.
func (d *Desk) install(q dbgen.BackofficeQueue) (why *Refusal, err error) {
	maker, err := d.FindMember(d.ctx, q.MemberID)
	if err != nil {
		return nil, err
	}
	role, ok := d.findRole(maker.RoleID)
	x := *d
	x.me, x.role = maker, role
	was, now, err := d.queued(q)
	if err != nil {
		return nil, err
	}
	notice, err := d.needsNotice(q.Collection, q.Item, was, now)
	if err == nil && notice {
		notice, err = d.announced(q.Collection, q.Item, now)
		notice = !notice
	}
	if err != nil {
		return nil, err
	}
	if notice {
		err = forbid("Harganya naik, tapi belum diumumkan 30 hari.")
	} else if ok && maker.Active && maker.DeletedAt == nil && role.can(settings.MenuOf(q.Collection), "ubah") {
		err = x.bring(q.Collection, q.Item, was, now)
	} else {
		err = forbid("Yang membuat perubahan ini udah nggak punya izin.")
	}
	l := line{menu: settings.MenuOf(q.Collection), collection: q.Collection, item: q.Item, action: "ubah", text: q.Title + ", sekarang berlaku", before: was, after: now, undo: true}
	if errors.As(err, &why) {
		l.text, l.after, l.undo = q.Title+", tapi batal dipasang: "+why.Message, was, false
	} else if err != nil {
		return nil, err
	}
	d.dirty = d.dirty || x.dirty
	if err = d.reload(); err != nil {
		return nil, err
	}
	_, err = x.log(l)
	return why, errors.Join(err, d.dropQueue(q.Collection, q.Item))
}

/* Sampah */

func (d *Desk) trash() ([]Trashed, error) {
	rows, err := d.ListTeamTrash(d.ctx)
	if err != nil {
		return nil, err
	}
	out := []Trashed{}
	for _, r := range rows {
		if !d.can(settings.MenuOf(r.Collection), "lihat") {
			continue
		}
		var o settings.Object
		if err = json.Unmarshal(r.Body, &o); err != nil {
			return nil, err
		}
		own := settings.Default(r.Collection, r.ID)
		full := settings.Object{}
		for k, v := range own {
			full[k] = v
		}
		for k, v := range o {
			full[k] = v
		}
		// Bawaan aplikasi tidak bisa dibuang permanen, karena bakal muncul lagi.
		out = append(out, Trashed{r.Collection, r.ID, calledItem(full), r.UpdatedAt, r.ByName, own == nil && d.role.ID == Main})
	}
	people, err := d.TrashedMembers(d.ctx)
	if err != nil {
		return nil, err
	}
	for _, m := range people {
		if d.can("tim", "lihat") && m.DeletedAt != nil {
			out = append(out, Trashed{"anggota", m.ID.String(), m.Name, *m.DeletedAt, "", d.role.ID == Main})
		}
	}
	slices.SortStableFunc(out, func(a, b Trashed) int { return b.At.Compare(a.At) })
	return out, nil
}

func (d *Desk) unbury(collection, id string) error {
	s, ok := shelves[collection]
	menu := settings.MenuOf(collection)
	if !ok || s.keep == nil {
		return noThing
	}
	if !d.can(menu, "atur") {
		return noAccess
	}
	if slices.Contains(alwaysCode, collection) && !d.coded {
		return needCode
	}
	var now any
	if collection == "anggota" {
		key, err := uuid.Parse(id)
		if err != nil {
			return noThing
		}
		m, err := d.FindMember(d.ctx, key)
		if err != nil {
			return err
		}
		if m.DeletedAt == nil || strings.HasPrefix(m.Email, "dihapus-") {
			return noThing
		}
		x := member(m)
		now = &x
	} else {
		i := slices.IndexFunc(d.edits, func(e settings.Edit) bool { return e.Collection == collection && e.ID == id && e.Deleted })
		if i < 0 {
			return noThing
		}
		o := settings.Object{}
		for k, v := range settings.Default(collection, id) {
			o[k] = v
		}
		var body settings.Object
		if err := json.Unmarshal(d.edits[i].Body, &body); err != nil {
			return err
		}
		for k, v := range body {
			o[k] = v
		}
		var err error
		if now, err = s.mold(nil, o); err != nil {
			return err
		}
	}
	if err := d.bring(collection, id, nil, now); err != nil {
		return err
	}
	if collection == "paket" || collection == "pengumuman" {
		if _, err := d.DropDocument(d.ctx, dbgen.DropDocumentParams{Collection: collection, ID: id}); err != nil {
			return err
		}
		if err := d.reload(); err != nil {
			return err
		}
	}
	_, err := d.log(line{menu: menu, collection: collection, item: id, action: "balik", text: "Pulihkan " + called[collection] + " " + calledItem(now)})
	return err
}

// purge membuang permanen. Cuma Admin Utama, dan yang pernah dipakai uang tidak pernah sampai ke sini karena tidak bisa dihapus dari awal.
func (d *Desk) purge(collection, id string) error {
	rows, err := d.trash()
	if err != nil {
		return err
	}
	i := slices.IndexFunc(rows, func(t Trashed) bool { return t.Collection == collection && t.ID == id })
	switch {
	case i < 0:
		return noThing
	case d.role.ID != Main:
		return noAccess
	case !rows[i].CanPurge:
		return forbid("Bawaan aplikasi nggak bisa dibuang permanen.")
	}
	if collection == "anggota" {
		key, _ := uuid.Parse(id)
		err = errors.Join(d.PurgeMember(d.ctx, key), d.DropMemberCodes(d.ctx, key))
	} else {
		_, err = d.DropDocument(d.ctx, dbgen.DropDocumentParams{Collection: collection, ID: id})
		d.dirty = true
		err = errors.Join(err, d.reload())
	}
	if err != nil {
		return err
	}
	_, err = d.log(line{menu: settings.MenuOf(collection), collection: collection, item: id, action: "hapus", text: "Buang permanen " + called[collection] + " " + rows[i].Name})
	return err
}
