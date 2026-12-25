package vault

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"io"
	"testing"
)

func fresh(t *testing.T) *Vault {
	key := make([]byte, 32)
	rand.Read(key)
	v, err := New("postgres://x", base64.StdEncoding.EncodeToString(key), t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	return v
}

func TestLock(t *testing.T) {
	v := fresh(t)
	for _, size := range []int{0, 1, block - 1, block, block + 1, 2*block + 7} {
		plain := make([]byte, size)
		rand.Read(plain)
		var b bytes.Buffer
		w, err := v.lock(&b)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = w.Write(plain); err != nil {
			t.Fatal(err)
		}
		if err = w.Close(); err != nil {
			t.Fatal(err)
		}
		open := func(v *Vault, raw []byte) ([]byte, error) {
			r, err := v.unlock(bytes.NewReader(raw))
			if err != nil {
				return nil, err
			}
			return io.ReadAll(r)
		}
		sealed := b.Bytes()
		if got, err := open(v, sealed); err != nil || !bytes.Equal(got, plain) {
			t.Fatal(size, "tidak kembali utuh", err)
		}
		if _, err := open(fresh(t), sealed); err == nil {
			t.Error("kunci lain bisa membukanya")
		}
		for _, at := range []int{0, len(magic) + 3, len(magic) + 32, len(sealed) - 1} {
			bad := bytes.Clone(sealed)
			bad[at] ^= 1
			if _, err := open(v, bad); err == nil {
				t.Error(size, "byte yang diubah lolos di", at)
			}
		}
		if _, err := open(v, sealed[:len(sealed)-1]); err == nil {
			t.Error(size, "berkas terpotong lolos")
		}
		// Potongan terakhir yang dibuang utuh juga harus ketahuan.
		if size > block {
			if _, err := open(v, sealed[:len(magic)+32+block+16]); err == nil {
				t.Error("potongan yang dibuang lolos")
			}
		}
	}
}

func TestPath(t *testing.T) {
	v := fresh(t)
	for _, bad := range []string{"", "..", "../x", "a/b", `.x`} {
		if _, err := v.Path(bad); err == nil {
			t.Error("harusnya ditolak:", bad)
		}
	}
	if _, err := v.Path("bantu-1.btb"); err != nil {
		t.Error(err)
	}
	if _, err := New("postgres://x", "pendek", t.TempDir()); err == nil {
		t.Error("kunci pendek diterima")
	}
}
