package vault

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

const file = "bantu-20261230-020000-abcd1234.btb"

// Contoh resmi di dokumen AWS, jadi tanda tangannya tidak cuma cocok dengan pemeriksaan buatan sendiri.
func TestSignMatchesPublishedExample(t *testing.T) {
	r, _ := http.NewRequest("GET", "https://examplebucket.s3.amazonaws.com/test.txt", nil)
	r.Header.Set("Range", "bytes=0-9")
	sign(r, "AKIA"+"IOSFODNN7EXAMPLE", "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", "us-east-1", emptyHash, time.Date(2013, 5, 24, 0, 0, 0, 0, time.UTC))
	if want := "Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41"; !strings.HasSuffix(r.Header.Get("Authorization"), want) {
		t.Error(r.Header.Get("Authorization"))
	}
}

func TestRemoteOnlyTalksToR2(t *testing.T) {
	good := "https://" + strings.Repeat("a", 32) + ".r2.cloudflarestorage.com"
	if o, err := NewRemote("", "", "", ""); o != nil || err != nil {
		t.Error("kosong harusnya mati:", o, err)
	}
	if _, err := NewRemote(good, "cadangan-bantu", "id", "rahasia"); err != nil {
		t.Error(err)
	}
	for _, x := range [][4]string{
		{good, "cadangan-bantu", "id", ""}, {good, "", "id", "s"}, {good, "../lain", "id", "s"}, {good + "/x", "cadangan-bantu", "id", "s"},
		{strings.Replace(good, "https", "http", 1), "cadangan-bantu", "id", "s"}, {"https://jahat.test", "cadangan-bantu", "id", "s"},
		{good + ".jahat.test", "cadangan-bantu", "id", "s"}, {"https://a@jahat.test", "cadangan-bantu", "id", "s"}, {good + "@jahat.test", "cadangan-bantu", "id", "s"},
		{"https://jahat.test#" + good, "cadangan-bantu", "id", "s"}, {"http://127.0.0.1.jahat.test", "cadangan-bantu", "id", "s"},
	} {
		if o, err := NewRemote(x[0], x[1], x[2], x[3]); err == nil || o != nil {
			t.Error("diterima:", x[:2])
		}
	}
}

// bucket adalah R2 tiruan. Tanda tangannya dihitung ulang dari permintaan yang sampai, jadi yang diubah di jalan ketahuan.
type bucket struct {
	sync.Mutex
	files   map[string][]byte
	status  int
	corrupt bool
	calls   []string
}

func (b *bucket) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	b.Lock()
	defer b.Unlock()
	b.calls = append(b.calls, r.Method)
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
	sign(again, "id", "rahasia", "auto", hex.EncodeToString(sum[:]), at)
	name := strings.TrimPrefix(r.URL.Path, "/ember-uji/")
	switch {
	case b.status != 0:
		w.WriteHeader(b.status)
		fmt.Fprint(w, "isi jawaban yang tidak boleh bocor")
	case again.Header.Get("Authorization") != r.Header.Get("Authorization"):
		w.WriteHeader(403)
	case r.Method == "PUT" && r.Header.Get("If-None-Match") != "*":
		w.WriteHeader(400)
	case r.Method == "PUT" && b.files[name] != nil:
		w.WriteHeader(412)
	case r.Method == "PUT":
		if b.corrupt {
			body = append([]byte{body[0] ^ 1}, body[1:]...)
		}
		b.files[name] = body
	case r.Method == "GET" && r.URL.Query().Get("list-type") == "2":
		fmt.Fprint(w, `<?xml version="1.0"?><ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><IsTruncated>false</IsTruncated><Contents><Key>../../etc/passwd</Key></Contents>`)
		for n, x := range b.files {
			fmt.Fprintf(w, "<Contents><Key>%s</Key><Size>%d</Size><LastModified>2026-12-30T02:00:00.000Z</LastModified></Contents>", n, len(x))
		}
		fmt.Fprint(w, "</ListBucketResult>")
	case r.Method == "GET" && b.files[name] != nil:
		_, _ = w.Write(b.files[name])
	default:
		w.WriteHeader(404)
	}
}

func remote(t *testing.T) (*bucket, *Remote, *Vault, string) {
	b := &bucket{files: map[string][]byte{}}
	s := httptest.NewServer(b)
	t.Cleanup(s.Close)
	o, err := NewRemote(s.URL, "ember-uji", "id", "rahasia")
	if err != nil {
		t.Fatal(err)
	}
	v := &Vault{Dir: t.TempDir()}
	raw := []byte("isi yang sudah terkunci")
	if err = os.WriteFile(filepath.Join(v.Dir, file), raw, 0o600); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(raw)
	return b, o, v, hex.EncodeToString(sum[:])
}

func TestSendProvesItArrived(t *testing.T) {
	ctx := context.Background()
	b, o, v, digest := remote(t)
	for range 2 { // yang kedua seperti jawaban pertama yang hilang di jalan
		if err := o.Send(ctx, v, file, digest); err != nil {
			t.Fatal(err)
		}
	}
	if len(b.files) != 1 || string(b.files[file]) != "isi yang sudah terkunci" {
		t.Error("isinya beda:", b.files)
	}
	for _, m := range b.calls {
		if m != "PUT" && m != "GET" {
			t.Error("ada perintah lain:", m)
		}
	}
	list, err := o.List(ctx)
	if err != nil || len(list) != 1 || list[0].Name != file {
		t.Error("daftar:", list, err)
	}
	// Server hilang: diambil lagi ke folder yang kosong, dan yang sudah ada tidak ditimpa.
	fresh := &Vault{Dir: t.TempDir()}
	if err = o.Fetch(ctx, fresh, file); err != nil {
		t.Fatal(err)
	}
	raw, _ := os.ReadFile(filepath.Join(fresh.Dir, file))
	if string(raw) != "isi yang sudah terkunci" {
		t.Error("yang diambil beda")
	}
	if o.Fetch(ctx, fresh, file) == nil {
		t.Error("berkas lama ditimpa")
	}
}

func TestSendNeverPretends(t *testing.T) {
	ctx := context.Background()
	for name, x := range map[string]func(*bucket, *Remote, *Vault) (string, string){
		"rusak di tujuan":    func(b *bucket, _ *Remote, _ *Vault) (string, string) { b.corrupt = true; return file, "" },
		"sudah ada isi lain": func(b *bucket, _ *Remote, _ *Vault) (string, string) { b.files[file] = []byte("lain"); return file, "" },
		"kunci dicabut":      func(b *bucket, _ *Remote, _ *Vault) (string, string) { b.status = 403; return file, "" },
		"dialihkan":          func(b *bucket, _ *Remote, _ *Vault) (string, string) { b.status = 307; return file, "" },
		"penuh":              func(b *bucket, _ *Remote, _ *Vault) (string, string) { b.status = 507; return file, "" },
		"kunci salah":        func(_ *bucket, o *Remote, _ *Vault) (string, string) { o.secret = "lain"; return file, "" },
		"rusak di disk":      func(*bucket, *Remote, *Vault) (string, string) { return file, strings.Repeat("0", 64) },
		"nama keluar folder": func(*bucket, *Remote, *Vault) (string, string) { return "../" + file, "" },
		"nama asing": func(_ *bucket, _ *Remote, v *Vault) (string, string) {
			raw, _ := os.ReadFile(filepath.Join(v.Dir, file))
			_ = os.WriteFile(filepath.Join(v.Dir, "rahasia.env"), raw, 0o600)
			return "rahasia.env", ""
		},
		"berkasnya tidak ada": func(*bucket, *Remote, *Vault) (string, string) { return "bantu-20261230-020000-zzzz.btb", "" },
	} {
		b, o, v, digest := remote(t)
		n, d := x(b, o, v)
		if d == "" {
			d = digest
		}
		err := o.Send(ctx, v, n, d)
		if err == nil {
			t.Error(name, "dianggap terkirim")
		} else if s := err.Error(); strings.Contains(s, "bocor") || strings.Contains(s, "rahasia") || strings.Contains(s, "127.0.0.1") {
			t.Error(name, "membocorkan:", s)
		} else if name == "penuh" && !strings.Contains(s, "Kirimannya ditolak tempat cadangan (507)") {
			t.Error("sebabnya tidak dibilang:", s)
		}
		// Yang salah sejak di server tidak boleh sempat terkirim, karena namanya jadi terpakai dan tidak bisa ditimpa.
		if local := name == "rusak di disk" || name == "nama asing"; local && len(b.calls) != 0 {
			t.Error(name, "sempat terkirim:", b.calls)
		}
	}
	b, o, _, _ := remote(t)
	b.status = 500
	empty := &Vault{Dir: t.TempDir()}
	if o.Fetch(ctx, empty, file) == nil {
		t.Error("pengambilan yang gagal dianggap berhasil")
	}
	if left, _ := os.ReadDir(empty.Dir); len(left) != 0 {
		t.Error("ada sisa berkas:", left)
	}
	if _, err := o.List(ctx); err == nil {
		t.Error("daftar yang gagal dianggap kosong")
	}
}

// Tanda tangan dan isinya tidak boleh terbawa ke tempat lain, walau tempat cadangannya sendiri yang menyuruh.
func TestRemoteIgnoresRedirects(t *testing.T) {
	touched := false
	thief := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { touched = true }))
	defer thief.Close()
	bent := httptest.NewServer(http.RedirectHandler(thief.URL, http.StatusTemporaryRedirect))
	defer bent.Close()
	_, _, v, digest := remote(t)
	o, err := NewRemote(bent.URL, "ember-uji", "id", "rahasia")
	if err != nil {
		t.Fatal(err)
	}
	_, list := o.List(context.Background())
	if o.Send(context.Background(), v, file, digest) == nil || list == nil || touched {
		t.Error("pengalihannya diikuti")
	}
}
