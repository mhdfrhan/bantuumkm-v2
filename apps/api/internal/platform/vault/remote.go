package vault

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
)

// Remote adalah tempat simpan cadangan di luar server, yang bicaranya seperti S3. Sengaja tidak punya perintah hapus:
// yang membuang cadangan lama adalah aturan di embernya, jadi server yang dibobol tidak bisa menghabiskan cadangannya.
type Remote struct {
	base, bucket, id, secret string
	client                   *http.Client
	now                      func() time.Time
}

var (
	// Satu PUT di R2 paling besar 5 GiB. Lewat dari ini harus dipecah, dan lebih baik ketahuan daripada gagal diam-diam.
	maxObject  int64 = 4 << 30
	nameShape        = regexp.MustCompile(`^bantu-[0-9]{8}-[0-9]{6}-[a-z0-9]{1,16}\.btb$`)
	bucketForm       = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$`)
	r2Host           = regexp.MustCompile(`^[0-9a-f]{32}(\.(eu|fedramp))?\.r2\.cloudflarestorage\.com$`)
	emptyHash        = hex.EncodeToString(sha256.New().Sum(nil))
)

// NewRemote cuma mau alamat resmi R2, supaya kuncinya tidak bisa terkirim ke tempat lain. Semua kosong berarti tidak dipasang.
func NewRemote(endpoint, bucket, id, secret string) (*Remote, error) {
	if endpoint == "" && bucket == "" && id == "" && secret == "" {
		return nil, nil
	}
	if endpoint == "" || bucket == "" || id == "" || secret == "" {
		return nil, errors.New("BACKUP_R2_URL, BACKUP_R2_BUCKET, BACKUP_R2_ID, dan BACKUP_R2_SECRET harus diisi semua")
	}
	u, err := url.Parse(endpoint)
	if err != nil || u.Path != "" || u.RawQuery != "" || u.User != nil || u.Fragment != "" {
		return nil, errors.New("BACKUP_R2_URL tidak sah")
	}
	local := u.Scheme == "http" && u.Hostname() == "127.0.0.1"
	if !local && (u.Scheme != "https" || !r2Host.MatchString(u.Host)) {
		return nil, errors.New("BACKUP_R2_URL harus alamat R2 dari Cloudflare")
	}
	if !bucketForm.MatchString(bucket) {
		return nil, errors.New("BACKUP_R2_BUCKET tidak sah")
	}
	return &Remote{base: u.Scheme + "://" + u.Host, bucket: bucket, id: id, secret: secret, now: time.Now, client: &http.Client{
		// Pengalihan tidak pernah diikuti, karena tanda tangannya ikut terbawa.
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}, nil
}

func hmacOf(key []byte, s string) []byte {
	h := hmac.New(sha256.New, key)
	h.Write([]byte(s))
	return h.Sum(nil)
}

// sign menandatangani dengan AWS Signature V4. Semua kepala yang sudah terpasang ikut ditandatangani.
func sign(r *http.Request, id, secret, region, hash string, at time.Time) {
	stamp := at.UTC().Format("20060102T150405Z")
	r.Header.Set("X-Amz-Date", stamp)
	r.Header.Set("X-Amz-Content-Sha256", hash)
	names, head := []string{"host"}, map[string]string{"host": r.URL.Host}
	for k, v := range r.Header {
		k = strings.ToLower(k)
		names, head[k] = append(names, k), strings.TrimSpace(strings.Join(v, ","))
	}
	slices.Sort(names)
	var lines strings.Builder
	for _, n := range names {
		lines.WriteString(n + ":" + head[n] + "\n")
	}
	signed := strings.Join(names, ";")
	// Encode sudah mengurutkan, dan nama berkas serta tandanya tidak pernah memuat spasi.
	request := strings.Join([]string{r.Method, r.URL.EscapedPath(), r.URL.Query().Encode(), lines.String(), signed, hash}, "\n")
	sum := sha256.Sum256([]byte(request))
	scope := stamp[:8] + "/" + region + "/s3/aws4_request"
	key := []byte("AWS4" + secret)
	for _, s := range []string{stamp[:8], region, "s3", "aws4_request"} {
		key = hmacOf(key, s)
	}
	mark := hex.EncodeToString(hmacOf(key, "AWS4-HMAC-SHA256\n"+stamp+"\n"+scope+"\n"+hex.EncodeToString(sum[:])))
	r.Header.Set("Authorization", "AWS4-HMAC-SHA256 Credential="+id+"/"+scope+",SignedHeaders="+signed+",Signature="+mark)
}

func (o *Remote) do(ctx context.Context, method, path string, query url.Values, body io.Reader, size int64, hash string, head map[string]string) (*http.Response, error) {
	at := o.base + "/" + o.bucket + path
	if len(query) > 0 {
		at += "?" + query.Encode()
	}
	r, err := http.NewRequestWithContext(ctx, method, at, body)
	if err != nil {
		return nil, errors.New("permintaan ke tempat cadangan tidak sah")
	}
	r.ContentLength = size
	for k, v := range head {
		r.Header.Set(k, v)
	}
	sign(r, o.id, o.secret, "auto", hash, o.now())
	res, err := o.client.Do(r)
	if err != nil {
		if ctx.Err() != nil {
			return nil, errors.New("tempat cadangan di luar server kelamaan menjawab")
		}
		return nil, errors.New("tempat cadangan di luar server tidak bisa dihubungi")
	}
	return res, nil
}

// refused tidak pernah membawa isi jawabannya, karena bisa memuat potongan permintaan kita.
func refused(what string, status int) error {
	why := ""
	switch status {
	case http.StatusForbidden, http.StatusUnauthorized:
		why = ". Kuncinya salah, dicabut, atau tidak boleh menulis di ember itu"
	case http.StatusNotFound:
		why = ". Embernya atau berkasnya tidak ada"
	}
	return fmt.Errorf("%s ditolak tempat cadangan (%d)%s", what, status, why)
}

func remoteName(name string) (string, error) {
	if !nameShape.MatchString(name) {
		return "", errors.New("nama berkas cadangan tidak sah")
	}
	return "/" + name, nil
}

// Send mengirim satu cadangan, lalu membacanya lagi dari sana. Berhasil berarti isinya di luar server terbukti sama persis.
func (o *Remote) Send(ctx context.Context, v *Vault, name, digest string) error {
	path, err := remoteName(name)
	if err != nil {
		return err
	}
	at, err := v.Path(name)
	if err != nil {
		return err
	}
	f, err := os.Open(at)
	if err != nil {
		return errors.New("berkas cadangannya tidak ada")
	}
	defer f.Close()
	// Berkas yang rusak di disk jangan sampai menjadi satu-satunya cadangan di luar.
	h := sha256.New()
	size, err := io.Copy(h, f)
	if err != nil {
		return errors.New("berkas cadangannya tidak bisa dibaca")
	}
	if hex.EncodeToString(h.Sum(nil)) != digest {
		return errors.New("isi berkas cadangannya beda dari waktu dibuat")
	}
	if size > maxObject {
		return errors.New("cadangannya terlalu besar buat dikirim sekali jalan")
	}
	if _, err = f.Seek(0, io.SeekStart); err != nil {
		return errors.New("berkas cadangannya tidak bisa dibaca")
	}
	// If-None-Match menolak menimpa. Yang sudah ada berarti kiriman sebelumnya sampai tapi jawabannya hilang, jadi tinggal dicocokkan.
	res, err := o.do(ctx, http.MethodPut, path, nil, io.NopCloser(f), size, digest, map[string]string{"If-None-Match": "*", "Content-Type": "application/octet-stream"})
	if err != nil {
		return err
	}
	drain(res)
	if res.StatusCode != http.StatusOK && res.StatusCode != http.StatusPreconditionFailed {
		return refused("Kirimannya", res.StatusCode)
	}
	found, err := o.read(ctx, path, io.Discard)
	if err != nil {
		return err
	}
	if found != digest {
		return errors.New("isi cadangan di luar server beda dari yang dikirim")
	}
	return nil
}

// Probe membuktikan kuncinya bisa menulis dan membaca, sebelum ada cadangan yang bergantung padanya. Isinya cuma tanda, dan ikut terbuang oleh aturan umur.
func (o *Remote) Probe(ctx context.Context, v *Vault) error {
	name := "bantu-" + o.now().UTC().Format("20060102-150405") + "-coba.btb"
	at, err := v.Path(name)
	if err != nil {
		return err
	}
	body := []byte("percobaan tempat cadangan BantuUMKM\n")
	if err = os.WriteFile(at, body, 0o600); err != nil {
		return err
	}
	defer os.Remove(at)
	sum := sha256.Sum256(body)
	return o.Send(ctx, v, name, hex.EncodeToString(sum[:]))
}

func drain(res *http.Response) {
	_, _ = io.CopyN(io.Discard, res.Body, 64<<10)
	_ = res.Body.Close()
}

func (o *Remote) read(ctx context.Context, path string, w io.Writer) (digest string, err error) {
	res, err := o.do(ctx, http.MethodGet, path, nil, nil, 0, emptyHash, nil)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return "", refused("Pembacaannya", res.StatusCode)
	}
	h := sha256.New()
	n, err := io.Copy(io.MultiWriter(w, h), io.LimitReader(res.Body, maxObject+1))
	if err != nil {
		return "", errors.New("cadangan di luar server terputus waktu dibaca")
	}
	if n > maxObject {
		return "", errors.New("isi di tempat cadangan terlalu besar")
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

// Fetch mengambil cadangan ke folder server ini, buat dipulihkan. Yang sudah ada tidak ditimpa.
func (o *Remote) Fetch(ctx context.Context, v *Vault, name string) (err error) {
	path, err := remoteName(name)
	if err != nil {
		return err
	}
	at, err := v.Path(name)
	if err != nil {
		return err
	}
	if _, err = os.Lstat(at); err == nil {
		return errors.New("berkas dengan nama itu sudah ada di server")
	}
	part, err := os.CreateTemp(filepath.Dir(at), ".ambil-*")
	if err != nil {
		return err
	}
	defer os.Remove(part.Name())
	_, err = o.read(ctx, path, part)
	if err = errors.Join(err, part.Sync(), part.Close()); err != nil {
		return err
	}
	return os.Rename(part.Name(), at)
}

type Kept struct {
	Name string    `xml:"Key"`
	Size int64     `xml:"Size"`
	At   time.Time `xml:"LastModified"`
}

// List membaca langsung dari embernya, jadi tetap bisa dipakai waktu server dan databasenya sudah hilang.
func (o *Remote) List(ctx context.Context) (out []Kept, err error) {
	next := ""
	for range 100 {
		q := url.Values{"list-type": {"2"}, "prefix": {"bantu-"}}
		if next != "" {
			q.Set("continuation-token", next)
		}
		res, err := o.do(ctx, http.MethodGet, "", q, nil, 0, emptyHash, nil)
		if err != nil {
			return nil, err
		}
		var page struct {
			Items []Kept `xml:"Contents"`
			More  bool   `xml:"IsTruncated"`
			Next  string `xml:"NextContinuationToken"`
		}
		if res.StatusCode == http.StatusOK {
			err = xml.NewDecoder(io.LimitReader(res.Body, 4<<20)).Decode(&page)
		}
		drain(res)
		if res.StatusCode != http.StatusOK {
			return nil, refused("Daftarnya", res.StatusCode)
		}
		if err != nil {
			return nil, errors.New("daftar cadangan di luar server tidak bisa dibaca")
		}
		for _, x := range page.Items {
			if nameShape.MatchString(x.Name) {
				out = append(out, x)
			}
		}
		if !page.More || page.Next == "" {
			return out, nil
		}
		next = page.Next
	}
	return out, nil
}
