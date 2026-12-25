package backoffice

import (
	"bytes"
	"encoding/json"
	"errors"
	"image/jpeg"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/picture"
)

/* Artikel di situs. Isinya disimpan sebagai susunan bagian yang dikenal, bukan HTML. */

type Article struct {
	ID        uuid.UUID  `json:"id"`
	Slug      string     `json:"alamat"`
	Title     string     `json:"judul"`
	Summary   string     `json:"ringkas"`
	Topic     string     `json:"topik"`
	Cover     *uuid.UUID `json:"sampul"`
	CoverAlt  string     `json:"sampul_teks"`
	Minutes   int32      `json:"menit"`
	Status    string     `json:"status"`
	AuthorID  uuid.UUID  `json:"penulis_id"`
	Author    string     `json:"penulis"`
	Published *time.Time `json:"terbit"`
	Created   time.Time  `json:"dibuat"`
	Updated   time.Time  `json:"diubah"`
	Version   int32      `json:"versi"`
	Deleted   *time.Time `json:"terhapus"`
}

type FullArticle struct {
	Article
	Body json.RawMessage `json:"isi"`
}

type articleInput struct {
	Slug     string     `json:"alamat"`
	Title    string     `json:"judul"`
	Summary  string     `json:"ringkas"`
	Topic    string     `json:"topik"`
	Cover    *uuid.UUID `json:"sampul"`
	CoverAlt string     `json:"sampul_teks"`
	Body     Node       `json:"isi"`
	Version  int32      `json:"versi"`
}

const (
	maxNodes     = 4000
	maxDepth     = 12
	maxImageSide = 2000
	wordsAMinute = 200
)

// Node adalah satu bagian tulisan. Isian lain yang ikut terkirim langsung hilang.
type Node struct {
	Type    string     `json:"type"`
	Attrs   *NodeAttrs `json:"attrs,omitempty"`
	Content []Node     `json:"content,omitempty"`
	Text    string     `json:"text,omitempty"`
	Marks   []NodeMark `json:"marks,omitempty"`
}

type NodeAttrs struct {
	Level  int    `json:"level,omitempty"`
	Src    string `json:"src,omitempty"`
	Alt    string `json:"alt,omitempty"`
	Width  int    `json:"width,omitempty"`
	Height int    `json:"height,omitempty"`
}

type NodeMark struct {
	Type  string     `json:"type"`
	Attrs *LinkAttrs `json:"attrs,omitempty"`
}

type LinkAttrs struct {
	Href string `json:"href"`
}

// Bagian mana boleh berisi bagian apa. Yang tidak ada di sini ditolak.
var (
	inline = []string{"text", "hardBreak"}
	blocks = []string{"paragraph", "heading", "bulletList", "orderedList", "blockquote", "image", "horizontalRule"}
	inside = map[string][]string{"doc": blocks, "paragraph": inline, "heading": inline, "bulletList": {"listItem"}, "orderedList": {"listItem"}, "listItem": {"paragraph", "bulletList", "orderedList"}, "blockquote": {"paragraph", "bulletList", "orderedList"}, "image": {}, "horizontalRule": {}, "hardBreak": {}, "text": {}}
	marks  = []string{"bold", "italic", "underline", "strike", "link"}
)

// SafeLink cuma meloloskan alamat web, email, telepon, dan halaman di situs sendiri.
func SafeLink(s string) bool {
	if len(s) > 500 || strings.ContainsAny(s, "\\\t\n\r ") {
		return false
	}
	u, err := url.Parse(s)
	if err != nil {
		return false
	}
	switch u.Scheme {
	case "https", "http":
		return u.Host != "" && u.User == nil
	case "mailto", "tel":
		return u.Opaque != ""
	case "":
		return strings.HasPrefix(s, "/") && !strings.HasPrefix(s, "//")
	}
	return false
}

type reading struct {
	nodes, words int
	images       []uuid.UUID
}

var badBody = wrong("isi", "Ada bagian tulisan yang nggak dikenal. Coba tempel ulang sebagai teks biasa.")

// clean membuang isian yang tidak dipakai dan menolak bagian yang tidak dikenal.
func (n *Node) clean(depth int, r *reading) error {
	allowed, ok := inside[n.Type]
	if r.nodes++; !ok || depth > maxDepth || r.nodes > maxNodes {
		return badBody
	}
	attrs := n.Attrs
	if n.Attrs = nil; attrs == nil {
		attrs = &NodeAttrs{}
	}
	switch n.Type {
	case "heading":
		if attrs.Level != 2 && attrs.Level != 3 {
			return badBody
		}
		n.Attrs = &NodeAttrs{Level: attrs.Level}
	case "image":
		id, err := uuid.Parse(attrs.Src)
		if err != nil {
			return wrong("isi", "Gambarnya belum selesai diunggah. Tunggu sebentar, lalu simpan lagi.")
		}
		r.images = append(r.images, id)
		n.Attrs = &NodeAttrs{Src: id.String(), Alt: cut(attrs.Alt, 160)}
		// Ukurannya cuma supaya tulisan di bawahnya tidak meloncat waktu gambarnya muncul.
		if w, h := attrs.Width, attrs.Height; w > 0 && h > 0 && w <= 4000 && h <= 4000 {
			n.Attrs.Width, n.Attrs.Height = w, h
		}
	case "text":
		if n.Text == "" || !utf8.ValidString(n.Text) || strings.ContainsRune(n.Text, 0) {
			return badBody
		}
		r.words += len(strings.Fields(n.Text))
		seen := []string{}
		for i := range n.Marks {
			m := &n.Marks[i]
			if !slices.Contains(marks, m.Type) || slices.Contains(seen, m.Type) {
				return badBody
			}
			seen = append(seen, m.Type)
			if m.Type != "link" {
				m.Attrs = nil
			} else if m.Attrs == nil || !SafeLink(m.Attrs.Href) {
				return wrong("isi", "Ada tautan yang alamatnya nggak benar. Cek lagi ya.")
			}
		}
	}
	if n.Type != "text" {
		n.Text, n.Marks = "", nil
	}
	for i := range n.Content {
		if !slices.Contains(allowed, n.Content[i].Type) {
			return badBody
		}
		if err := n.Content[i].clean(depth+1, r); err != nil {
			return err
		}
	}
	return nil
}

var notSlug = regexp.MustCompile(`[^a-z0-9]+`)

func slug(s string) string {
	s = strings.Trim(notSlug.ReplaceAllString(strings.ToLower(s), "-"), "-")
	if len(s) > 80 {
		s = strings.Trim(s[:80], "-")
	}
	return s
}

func article(a dbgen.BackofficeArticle) FullArticle {
	return FullArticle{Article{a.ID, a.Slug, a.Title, a.Summary, a.Topic, a.Cover, a.CoverAlt, a.Minutes, a.Status, a.AuthorID, a.AuthorName, a.PublishedAt, a.CreatedAt, a.UpdatedAt, a.Version, a.DeletedAt}, a.Body}
}

func (d *Desk) articles() (any, error) {
	rows, err := d.ListArticles(d.ctx)
	out := make([]Article, 0, len(rows))
	for _, a := range rows {
		out = append(out, Article{a.ID, a.Slug, a.Title, a.Summary, a.Topic, a.Cover, a.CoverAlt, a.Minutes, a.Status, a.AuthorID, a.AuthorName, a.PublishedAt, a.CreatedAt, a.UpdatedAt, a.Version, a.DeletedAt})
	}
	return out, err
}

func (d *Desk) openArticle(id uuid.UUID) (FullArticle, error) {
	a, err := d.FindArticle(d.ctx, id)
	return article(a), err
}

// mayWrite: penulis cuma memegang tulisannya sendiri, dan yang sudah terbit cuma bisa diubah yang boleh menerbitkan.
func (d *Desk) mayWrite(a FullArticle) error {
	if d.can("artikel", "atur") {
		return nil
	}
	if a.AuthorID != d.me.ID {
		return forbid("Ini tulisan orang lain. Minta yang nulis atau editornya buat ngubah.")
	}
	if a.Status == "terbit" {
		return forbid("Tulisannya udah terbit. Minta editornya buat narik dulu.")
	}
	return nil
}

func (d *Desk) saveArticle(id *uuid.UUID, in articleInput) (any, error) {
	was, action := FullArticle{}, "tambah"
	if id != nil {
		var err error
		if was, err = d.openArticle(*id); err != nil {
			return nil, err
		}
		if was.Deleted != nil {
			return nil, noThing
		}
		if err = d.mayWrite(was); err != nil {
			return nil, err
		}
		if was.Version != in.Version {
			return nil, refuse("sudah_berubah", "Tulisannya baru diubah di tempat lain. Muat ulang dulu, tapi salin tulisanmu biar nggak hilang.")
		}
		action = "ubah"
	}
	f, r := faults{}, reading{}
	in.Title, in.Summary, in.Topic, in.CoverAlt = strings.TrimSpace(in.Title), strings.TrimSpace(in.Summary), strings.TrimSpace(in.Topic), strings.TrimSpace(in.CoverAlt)
	f.must("judul", in.Title)
	for k, x := range map[string]struct {
		s string
		n int
	}{"judul": {in.Title, 120}, "ringkas": {in.Summary, 220}, "topik": {in.Topic, 40}, "sampul_teks": {in.CoverAlt, 160}} {
		if utf8.RuneCountInString(x.s) > x.n {
			f[k] = "Paling panjang " + strconv.Itoa(x.n) + " huruf."
		}
	}
	if err := wrongs(f); err != nil {
		return nil, err
	}
	if in.Body.Type != "doc" {
		return nil, badBody
	}
	if err := in.Body.clean(0, &r); err != nil {
		return nil, err
	}
	if in.Cover != nil {
		r.images = append(r.images, *in.Cover)
	}
	for _, x := range r.images {
		if _, err := d.FindImage(d.ctx, x); err != nil {
			return nil, wrong("isi", "Ada gambar yang udah nggak ada. Unggah lagi ya.")
		}
	}
	// Alamat yang pernah terbit tidak pernah berubah, supaya tautan yang sudah dibagikan orang tetap jalan.
	at := was.Slug
	if was.Published == nil {
		typed := in.Slug != "" && in.Slug != was.Slug
		if at = slug(in.Slug); at == "" {
			at = slug(in.Title)
		}
		if at == "" {
			return nil, wrong("alamat", "Isi pakai huruf atau angka.")
		}
		rows, err := d.ListArticles(d.ctx)
		if err != nil {
			return nil, err
		}
		taken := func(s string) bool {
			return slices.ContainsFunc(rows, func(a dbgen.ListArticlesRow) bool { return a.Slug == s && a.ID != was.ID })
		}
		if typed && taken(at) {
			return nil, wrong("alamat", "Alamatnya udah dipakai tulisan lain.")
		}
		for base, n := at, 2; taken(at); n++ {
			at = base + "-" + strconv.Itoa(n)
		}
	}
	raw, err := json.Marshal(in.Body)
	if err != nil {
		return nil, err
	}
	if len(raw) > 500_000 {
		return nil, wrong("isi", "Tulisannya kepanjangan. Bagi jadi beberapa artikel ya.")
	}
	minutes := int32(max((r.words+wordsAMinute-1)/wordsAMinute, 1))
	if id == nil {
		x := uuid.New()
		id = &x
		err = d.InsertArticle(d.ctx, dbgen.InsertArticleParams{ID: x, Slug: at, Title: in.Title, Summary: in.Summary, Topic: in.Topic, Cover: in.Cover, CoverAlt: in.CoverAlt, Body: raw, Minutes: minutes, AuthorID: d.me.ID, AuthorName: d.me.Name})
	} else {
		var n int64
		if n, err = d.UpdateArticle(d.ctx, dbgen.UpdateArticleParams{ID: *id, Slug: at, Title: in.Title, Summary: in.Summary, Topic: in.Topic, Cover: in.Cover, CoverAlt: in.CoverAlt, Body: raw, Minutes: minutes, ExpectedVersion: in.Version}); err == nil && n == 0 {
			err = noThing
		}
	}
	if err != nil {
		return nil, err
	}
	now, err := d.openArticle(*id)
	if err != nil {
		return nil, err
	}
	if now.Status == "terbit" {
		if err = ready(now, r.words); err != nil {
			return nil, err
		}
	}
	// Tersimpan sendiri tiap beberapa detik waktu menulis, jadi yang dicatat cuma yang pertama dan yang sudah tayang.
	if action == "tambah" || now.Status == "terbit" {
		_, err = d.log(line{menu: "artikel", item: id.String(), action: action, text: map[string]string{"tambah": "Mulai nulis ", "ubah": "Ubah artikel yang udah terbit: "}[action] + now.Title})
	}
	return now, err
}

// ready: yang tayang di situs harus lengkap.
func ready(a FullArticle, words int) error {
	f := faults{}
	if a.Summary == "" {
		f["ringkas"] = "Isi ringkasannya. Ini yang muncul di daftar artikel dan Google."
	}
	if words < 20 {
		f["isi"] = "Isinya masih kosong atau kependekan."
	}
	if a.Cover != nil && a.CoverAlt == "" {
		f["sampul_teks"] = "Tulis gambarnya tentang apa."
	}
	return wrongs(f)
}

func (d *Desk) moveArticle(id uuid.UUID, what string) error {
	a, err := d.openArticle(id)
	if err != nil {
		return err
	}
	if (what == "pulihkan" || what == "buang") != (a.Deleted != nil) {
		return noThing
	}
	next := dbgen.MoveArticleParams{ID: id, Status: a.Status, PublishedAt: a.Published, DeletedAt: a.Deleted}
	text := ""
	switch what {
	case "kirim":
		if err = d.mayWrite(a); err != nil {
			return err
		}
		if a.Status != "draf" {
			return forbid("Tulisannya udah dikirim.")
		}
		next.Status, text = "dicek", "Minta dicek: "
	case "terbit":
		if !d.can("artikel", "atur") {
			return noAccess
		}
		if a.Status == "terbit" {
			return forbid("Tulisannya udah terbit.")
		}
		if next.Status, text = "terbit", "Terbitkan artikel "; a.Published == nil {
			next.PublishedAt = &d.now
		}
	case "tarik":
		if err = d.mayWrite(a); err != nil {
			return err
		}
		if a.Status == "draf" {
			return forbid("Tulisannya memang masih draf.")
		}
		next.Status, text = "draf", "Balikin ke draf: "
	case "hapus":
		if err = d.mayWrite(a); err != nil {
			return err
		}
		next.Status, next.DeletedAt, text = "draf", &d.now, "Buang ke Sampah: "
	case "pulihkan":
		if err = d.mayWrite(a); err != nil {
			return err
		}
		next.DeletedAt, text = nil, "Balikin dari Sampah: "
	case "buang":
		if d.role.ID != Main {
			return forbid("Yang bisa buang selamanya cuma Admin Utama.")
		}
		if !d.coded {
			return needCode
		}
		if _, err = d.log(line{menu: "artikel", item: id.String(), action: "hapus", text: "Buang artikel selamanya: " + a.Title}); err != nil {
			return err
		}
		return d.PurgeArticle(d.ctx, id)
	default:
		return badArgs
	}
	if next.Status != "draf" {
		var body Node
		r := reading{}
		if err = errors.Join(json.Unmarshal(a.Body, &body), body.clean(0, &r)); err != nil {
			return err
		}
		if err = ready(a, r.words); err != nil {
			return err
		}
	}
	if err = d.MoveArticle(d.ctx, next); err != nil {
		return err
	}
	_, err = d.log(line{menu: "artikel", item: id.String(), action: "ubah", text: text + a.Title})
	return err
}

// upload menggambar ulang fotonya, jadi lokasi dan isi lain yang menempel di berkasnya hilang.
func (d *Desk) upload(b64 string) (any, error) {
	raw, err := picture.Clean(b64, 40, maxImageSide)
	if errors.Is(err, picture.ErrBad) || (err == nil && len(raw) > 1<<20) {
		return nil, wrong("gambar", "Gambarnya nggak bisa dipakai. Coba gambar lain ya.")
	}
	if err != nil {
		return nil, err
	}
	size, err := jpeg.DecodeConfig(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	id, err := d.InsertImage(d.ctx, dbgen.InsertImageParams{Jpeg: raw, Width: int32(size.Width), Height: int32(size.Height), MemberID: d.me.ID})
	return map[string]any{"id": id, "lebar": size.Width, "tinggi": size.Height}, err
}
