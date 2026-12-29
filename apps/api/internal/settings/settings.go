// Package settings memegang isi yang bisa diubah tim dari admin: aturan umum, tulisan, dan katalog yang tampil.
// Bawaannya ikut di program, database cuma menyimpan suntingannya. Server pelanggan dan server admin membaca lewat sini.
package settings

import (
	"cmp"
	"context"
	_ "embed"
	"encoding/json"
	"log/slog"
	"maps"
	"slices"
	"strconv"
	"sync"
	"sync/atomic"
	"time"
)

// bawaan.json dibuat dari packages/data oleh contracts/bawaan-admin.mjs dan dijaga sama oleh uji.
//
//go:embed bawaan.json
var raw []byte

var defaults struct {
	Menus       []string                     `json:"menu"`
	Collections map[string]string            `json:"menu_koleksi"`
	Addable     []string                     `json:"bisa_tambah"`
	Items       map[string][]json.RawMessage `json:"isi"`
}

func init() {
	if err := json.Unmarshal(raw, &defaults); err != nil {
		panic("isi bawaan admin rusak: " + err.Error())
	}
	live.Store(unread())
}

// unread adalah bawaan yang belum pernah dicocokkan dengan database.
func unread() *Snapshot {
	s := build(nil)
	s.at = time.Time{}
	return s
}

func Menus() []string                   { return defaults.Menus }
func MenuOf(collection string) string   { return defaults.Collections[collection] }
func Addable(collection string) bool    { return slices.Contains(defaults.Addable, collection) }
func Documented(collection string) bool { _, ok := defaults.Items[collection]; return ok }

// Object adalah satu isi dalam bentuk aslinya. Urutan kuncinya tidak berarti.
type Object = map[string]json.RawMessage

// Edit adalah satu baris suntingan dari database.
type Edit struct {
	Collection, ID string
	Body           json.RawMessage
	Deleted        bool
}

func idOf(o json.RawMessage) string {
	var x struct {
		ID string `json:"id"`
	}
	_ = json.Unmarshal(o, &x)
	return x.ID
}

// Default mengembalikan isi bawaannya, atau nil kalau itu buatan tim.
func Default(collection, id string) Object {
	for _, d := range defaults.Items[collection] {
		if idOf(d) == id {
			var o Object
			_ = json.Unmarshal(d, &o)
			return o
		}
	}
	return nil
}

func equal(a, b json.RawMessage) bool {
	var x, y any
	if json.Unmarshal(a, &x) != nil || json.Unmarshal(b, &y) != nil {
		return false
	}
	p, _ := json.Marshal(x)
	q, _ := json.Marshal(y)
	return string(p) == string(q)
}

// Diff menyisakan yang benar-benar beda dari bawaannya, jadi pembaruan aplikasi tetap sampai ke bagian yang tidak pernah diubah.
func Diff(collection string, o Object) Object {
	base, out := Default(collection, idOf(encode(o))), Object{}
	for k, v := range o {
		if b, ok := base[k]; base == nil || !ok || !equal(b, v) {
			out[k] = v
		}
	}
	return out
}

func encode(v any) json.RawMessage { b, _ := json.Marshal(v); return b }

// Merge menyusun satu koleksi: bawaan yang sudah ditimpa suntingannya, lalu buatan tim menurut urutan dibuatnya.
func Merge(collection string, edits []Edit) []json.RawMessage {
	own := map[string]Edit{}
	for _, e := range edits {
		if e.Collection == collection {
			own[e.ID] = e
		}
	}
	out := []json.RawMessage{}
	for _, d := range defaults.Items[collection] {
		id := idOf(d)
		e, ok := own[id]
		delete(own, id)
		if !ok {
			out = append(out, d)
			continue
		}
		if e.Deleted {
			continue
		}
		var o, change Object
		if json.Unmarshal(d, &o) != nil || json.Unmarshal(e.Body, &change) != nil {
			out = append(out, d)
			continue
		}
		maps.Copy(o, change)
		out = append(out, encode(o))
	}
	for _, e := range edits {
		if x, ok := own[e.ID]; ok && e.Collection == collection && !x.Deleted {
			out = append(out, e.Body)
		}
	}
	return out
}

// Setting adalah satu aturan umum. Jenis dan batasnya selalu dari bawaan, cuma nilainya yang bisa diubah.
type Setting struct {
	ID    string `json:"id"`
	Kind  string `json:"jenis"`
	Value string `json:"nilai"`
	First string `json:"awal"`
	Min   *int   `json:"min"`
	Max   *int   `json:"maks"`
}

// Snapshot adalah keadaan pengaturan di satu waktu. Tidak pernah berubah setelah dibuat, jadi aman dibaca bersamaan.
type Snapshot struct {
	at      time.Time
	edits   []Edit
	values  map[string]Setting
	modules map[string][]string // fitur yang dimatikan, dan usaha yang tetap boleh memakainya
	hidden  map[string]bool     // jenis usaha yang tidak ditawarkan lagi
}

var live atomic.Pointer[Snapshot]

// Of menyusun pengaturan dari suntingan ini tanpa memasangnya. Dipakai server admin selama perubahannya belum tersimpan.
func Of(edits []Edit) *Snapshot { return build(edits) }

// Now adalah pengaturan yang berlaku sekarang. Sebelum database pernah dibaca, isinya bawaan.
func Now() *Snapshot { return live.Load() }

func build(edits []Edit) *Snapshot {
	s := &Snapshot{at: time.Now(), edits: edits, values: map[string]Setting{}, modules: map[string][]string{}, hidden: map[string]bool{}}
	for _, r := range Merge("sistem", edits) {
		var x Setting
		if json.Unmarshal(r, &x) == nil {
			s.values[x.ID] = x
		}
	}
	for _, r := range Merge("modul", edits) {
		var x struct {
			ID   string   `json:"id"`
			On   bool     `json:"nyala"`
			Only []string `json:"hanya"`
		}
		if json.Unmarshal(r, &x) == nil && (!x.On || len(x.Only) > 0) {
			if !x.On {
				x.Only = nil
			}
			s.modules[x.ID] = x.Only
		}
	}
	closed := map[string]bool{}
	for _, r := range Merge("kategori", edits) {
		var x struct {
			ID   string `json:"id"`
			Show bool   `json:"tampil"`
		}
		if json.Unmarshal(r, &x) == nil && !x.Show {
			closed[x.ID] = true
		}
	}
	for _, r := range Merge("jenis", edits) {
		var x struct {
			ID    string `json:"id"`
			Group string `json:"kategori"`
			Show  bool   `json:"tampil"`
		}
		if json.Unmarshal(r, &x) == nil && (!x.Show || closed[x.Group]) {
			s.hidden[x.ID] = true
		}
	}
	return s
}

func (s *Snapshot) Text(id string) string { return s.values[id].Value }
func (s *Snapshot) On(id string) bool     { return s.values[id].Value == "ya" }

// Int memakai nilai bawaan kalau isinya bukan angka, dan tidak pernah keluar dari batasnya.
func (s *Snapshot) Int(id string) int {
	x := s.values[id]
	n, err := strconv.Atoi(x.Value)
	if err != nil {
		n, _ = strconv.Atoi(x.First)
	}
	if x.Min != nil {
		n = max(n, *x.Min)
	}
	if x.Max != nil {
		n = min(n, *x.Max)
	}
	return n
}
func (s *Snapshot) Days(id string) time.Duration    { return time.Duration(s.Int(id)) * 24 * time.Hour }
func (s *Snapshot) Minutes(id string) time.Duration { return time.Duration(s.Int(id)) * time.Minute }

// Allows menjawab apakah tim masih membuka fitur ini buat satu usaha.
func (s *Snapshot) Allows(module, business string) bool {
	only, off := s.modules[module]
	return !off || slices.Contains(only, business)
}
func (s *Snapshot) Hidden(template string) bool { return s.hidden[template] }

// Items membaca satu koleksi yang sudah ditimpa suntingannya.
func Items[T any](s *Snapshot, collection string) []T {
	out := []T{}
	for _, r := range Merge(collection, s.edits) {
		var x T
		if json.Unmarshal(r, &x) == nil {
			out = append(out, x)
		}
	}
	return out
}

// Changes adalah suntingan apa adanya, buat dikirim ke situs dan aplikasi.
func (s *Snapshot) Changes(collections ...string) map[string][]json.RawMessage {
	out := map[string][]json.RawMessage{}
	for _, c := range collections {
		for _, r := range Merge(c, s.edits) {
			var o Object
			if json.Unmarshal(r, &o) != nil {
				continue
			}
			if d := Diff(c, o); len(d) > 0 {
				d["id"] = o["id"]
				out[c] = append(out[c], encode(d))
			}
		}
	}
	return out
}

// Removed adalah bawaan aplikasi yang dibuang tim, jadi layar tahu mana yang tidak ditampilkan lagi.
func (s *Snapshot) Removed(collections ...string) map[string][]string {
	out := map[string][]string{}
	for _, e := range s.edits {
		if e.Deleted && slices.Contains(collections, e.Collection) && Default(e.Collection, e.ID) != nil {
			out[e.Collection] = append(out[e.Collection], e.ID)
		}
	}
	return out
}

// Jakarta adalah jam kantor BantuUMKM. Tanggal mulai dan selesai di admin memakai jam ini.
var Jakarta = func() *time.Location {
	z, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		panic(err)
	}
	return z
}()

// Poster adalah gambar yang muncul di depan situs atau dashboard. Image nomor gambar yang diunggah tim.
type Poster struct {
	ID    string `json:"id"`
	Name  string `json:"nama"`
	Image string `json:"gambar"`
	Alt   string `json:"teks"`
	Place string `json:"tampil"`
	Link  string `json:"tautan"`
	From  string `json:"mulai"`
	Until string `json:"selesai"`
	On    bool   `json:"nyala"`
}

// Posters adalah yang tampil di tanggal itu, dari yang terbaru. Database juga cuma memberi yang lagi tampil ke server pelanggan.
func (s *Snapshot) Posters(day string) []Poster {
	out := Items[Poster](s, "poster")
	slices.Reverse(out)
	return slices.DeleteFunc(out, func(p Poster) bool { return !p.On || p.From > day || (p.Until != "" && p.Until < day) })
}

var (
	reading sync.Mutex
	// Fresh adalah umur paling lama pengaturan di ingatan. Uji mengosongkannya supaya perubahan langsung terbaca.
	Fresh = 10 * time.Second
)

// Refresh membaca ulang kalau sudah basi. Yang pertama ditunggu semua permintaan, supaya server yang baru menyala tidak melayani dengan bawaan. Database yang sedang sakit tidak menghentikan server, pengaturan terakhir tetap dipakai.
func Refresh(ctx context.Context, read func(context.Context) ([]Edit, error)) {
	if time.Since(Now().at) < Fresh {
		return
	}
	if first := Now().at.IsZero(); first {
		reading.Lock()
	} else if !reading.TryLock() {
		return
	}
	defer reading.Unlock()
	if time.Since(Now().at) < Fresh {
		return
	}
	edits, err := read(ctx)
	if err != nil {
		slog.WarnContext(ctx, "pengaturan belum terbaca, pakai yang terakhir", "error", err)
		old := *Now()
		old.at = time.Now()
		live.Store(&old)
		return
	}
	Use(edits)
}

// Use langsung memasang suntingan ini. Dipakai server admin setelah menyimpan.
func Use(edits []Edit) { live.Store(build(edits)) }

// Older membandingkan versi aplikasi seperti 1.4.0.
func Older(have, least string) bool {
	parts := func(s string) (n [3]int, ok bool) {
		i := 0
		for _, c := range s + "." {
			switch {
			case c == '.' && i < 3:
				i++
			case c >= '0' && c <= '9' && i < 3 && n[i] < 1_000_000:
				n[i] = n[i]*10 + int(c-'0')
			default:
				return n, false
			}
		}
		return n, i == 3
	}
	a, ok := parts(have)
	b, fine := parts(least)
	return ok && fine && cmp.Or(cmp.Compare(a[0], b[0]), cmp.Compare(a[1], b[1]), cmp.Compare(a[2], b[2])) < 0
}
