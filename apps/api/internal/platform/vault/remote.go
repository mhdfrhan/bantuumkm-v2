package vault

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/xml"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"time"

	"bantuumkm/api/internal/platform/r2"
)

// Remote adalah tempat simpan cadangan di luar server. Sengaja tidak punya perintah hapus:
// yang membuang cadangan lama adalah aturan di embernya, jadi server yang dibobol tidak bisa menghabiskan cadangannya.
type Remote struct{ *r2.Client }

var (
	// Satu PUT di R2 paling besar 5 GiB. Lewat dari ini harus dipecah, dan lebih baik ketahuan daripada gagal diam-diam.
	maxObject int64 = 4 << 30
	nameShape       = regexp.MustCompile(`^bantu-[0-9]{8}-[0-9]{6}-[a-z0-9]{1,16}\.btb$`)
)

// NewRemote kosong kalau tempatnya belum dipasang.
func NewRemote(endpoint, bucket, id, secret string) (*Remote, error) {
	c, err := r2.New("BACKUP_R2", "tempat cadangan", endpoint, bucket, id, secret)
	if err != nil || c == nil {
		return nil, err
	}
	return &Remote{c}, nil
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
	res, err := o.Do(ctx, http.MethodPut, path, nil, io.NopCloser(f), size, digest, map[string]string{"If-None-Match": "*", "Content-Type": "application/octet-stream"})
	if err != nil {
		return err
	}
	r2.Drain(res)
	if res.StatusCode != http.StatusOK && res.StatusCode != http.StatusPreconditionFailed {
		return o.Refused("Kirimannya", res.StatusCode)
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
	name := "bantu-" + time.Now().UTC().Format("20060102-150405") + "-coba.btb"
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

func (o *Remote) read(ctx context.Context, path string, w io.Writer) (digest string, err error) {
	res, err := o.Do(ctx, http.MethodGet, path, nil, nil, 0, r2.EmptyHash, nil)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return "", o.Refused("Pembacaannya", res.StatusCode)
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
		res, err := o.Do(ctx, http.MethodGet, "", q, nil, 0, r2.EmptyHash, nil)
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
		r2.Drain(res)
		if res.StatusCode != http.StatusOK {
			return nil, o.Refused("Daftarnya", res.StatusCode)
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
