// Package photos menyimpan foto muka absen dan foto besar toko di R2. Semuanya sudah terkunci sebelum dikirim, dan layar tidak pernah mendapat alamatnya.
package photos

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/r2"
)

const (
	clock = "absen" // foto muka waktu absen
	shop  = "toko"  // foto besar toko online
	// Sedikit di atas foto terbesar yang boleh disimpan, ditambah kuncinya.
	largest = 1 << 20
	// Orang yang membuka foto tidak menunggu selama pemindahnya.
	readTime, sendTime = 5 * time.Second, time.Minute
	// Sesudah R2 gagal dihubungi, pembaca lain langsung dijawab tanpa ikut menunggu selama ini.
	rest = 30 * time.Second
	// Foto yang dibuka bersamaan, supaya memori servernya tidak habis.
	atOnce = 8
)

var (
	// Away berarti fotonya ada, tapi tempatnya lagi tidak bisa dihubungi.
	Away = problem.New(http.StatusServiceUnavailable, "PHOTO_AWAY", "Fotonya lagi nggak bisa dibuka. Coba lagi sebentar, ya.")
	// Gone berarti berkasnya memang tidak ada di sana.
	Gone = errors.New("berkas fotonya tidak ada di R2")
)

// Store kosong berarti R2 belum dipasang, dan semua foto tetap di database.
type Store struct {
	*r2.Client
	turns chan struct{}
	until atomic.Int64
}

func NewStore(endpoint, bucket, id, secret string) (*Store, error) {
	c, err := r2.New("FOTO_R2", "tempat foto", endpoint, bucket, id, secret)
	if err != nil || c == nil {
		return nil, err
	}
	return &Store{Client: c, turns: make(chan struct{}, atOnce)}, nil
}

// ShopPurpose mengikat foto toko ke usaha dan nomornya, jadi foto usaha lain yang tertukar tidak bisa dibuka.
func ShopPurpose(tenant, image uuid.UUID) string {
	return "store.photo:" + tenant.String() + ":" + image.String()
}

// newName tidak memuat nama usaha atau orangnya. Awalannya dipakai aturan umur di embernya.
func newName(kind string) string {
	b := make([]byte, 16)
	rand.Read(b)
	return kind + "/" + hex.EncodeToString(b)
}

// Read dipakai waktu orang membuka fotonya. Jangan dipanggil selagi memegang transaksi database.
func (s *Store) Read(ctx context.Context, name string) ([]byte, error) {
	if s == nil || time.Now().UnixNano() < s.until.Load() {
		return nil, Away
	}
	slow, cancel := context.WithTimeout(ctx, readTime)
	defer cancel()
	select {
	case s.turns <- struct{}{}:
		defer func() { <-s.turns }()
	case <-slow.Done():
		return nil, Away
	}
	raw, err := s.get(slow, name)
	if err == nil || errors.Is(err, Gone) {
		return raw, err
	}
	// Orang yang menutup halamannya bukan tanda R2 mati.
	if ctx.Err() == nil {
		s.until.Store(time.Now().Add(rest).UnixNano())
		slog.ErrorContext(ctx, "foto di R2 tidak bisa dibuka", "error", err)
	}
	return nil, Away
}

func (s *Store) get(ctx context.Context, name string) ([]byte, error) {
	res, err := s.Do(ctx, http.MethodGet, "/"+name, nil, nil, 0, r2.EmptyHash, nil)
	if err != nil {
		return nil, err
	}
	defer r2.Drain(res)
	if res.StatusCode == http.StatusNotFound {
		return nil, Gone
	}
	if res.StatusCode != http.StatusOK {
		return nil, s.Refused("Pembacaannya", res.StatusCode)
	}
	raw, err := io.ReadAll(io.LimitReader(res.Body, largest+1))
	if err != nil {
		return nil, errors.New("foto di R2 terputus waktu dibaca")
	}
	if len(raw) > largest {
		return nil, errors.New("foto di R2 terlalu besar")
	}
	return raw, nil
}

// send baru berhasil kalau isinya sudah dibaca lagi dari sana dan sama persis.
func (s *Store) send(ctx context.Context, name string, raw []byte) error {
	sum := sha256.Sum256(raw)
	res, err := s.Do(ctx, http.MethodPut, "/"+name, nil, bytes.NewReader(raw), int64(len(raw)), hex.EncodeToString(sum[:]), map[string]string{"If-None-Match": "*", "Content-Type": "application/octet-stream"})
	if err != nil {
		return err
	}
	r2.Drain(res)
	if res.StatusCode != http.StatusOK {
		return s.Refused("Kirimannya", res.StatusCode)
	}
	back, err := s.get(ctx, name)
	if err != nil {
		return err
	}
	if !bytes.Equal(back, raw) {
		return errors.New("isi foto di R2 beda dari yang dikirim")
	}
	return nil
}

// drop menganggap yang sudah tidak ada sebagai berhasil.
func (s *Store) drop(ctx context.Context, name string) error {
	res, err := s.Do(ctx, http.MethodDelete, "/"+name, nil, nil, 0, r2.EmptyHash, nil)
	if err != nil {
		return err
	}
	r2.Drain(res)
	if res.StatusCode != http.StatusOK && res.StatusCode != http.StatusNoContent && res.StatusCode != http.StatusNotFound {
		return s.Refused("Penghapusannya", res.StatusCode)
	}
	return nil
}

// Probe membuktikan kuncinya bisa menulis, membaca, dan menghapus, sebelum ada foto yang bergantung padanya.
func (s *Store) Probe(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, sendTime)
	defer cancel()
	name := newName(clock)
	if err := s.send(ctx, name, []byte("percobaan tempat foto BantuUMKM")); err != nil {
		return err
	}
	if err := s.drop(ctx, name); err != nil {
		return err
	}
	if _, err := s.get(ctx, name); !errors.Is(err, Gone) {
		return errors.New("berkas percobaannya masih ada sesudah dihapus. Lepas aturan kunci (bucket lock) di ember foto")
	}
	return nil
}
