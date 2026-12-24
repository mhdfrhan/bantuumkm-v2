// Package idempotency membuat satu perintah hanya tercatat sekali walau dikirim berkali-kali.
package idempotency

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/dbgen"
)

// ErrMismatch berarti nomor yang sama dipakai untuk isi, orang, atau cabang yang berbeda.
var ErrMismatch = errors.New("nomor kirim sudah dipakai untuk isi lain")

type Command struct {
	Tenant, User, Business, Outlet uuid.UUID
	Operation                      string
	Key                            uuid.UUID
}

// Do menjalankan fn sekali. Kiriman ulang menerima hasil yang tersimpan, replayed bernilai true.
//
// Wajib dipanggil di dalam db.InTenant sesudah izin diperiksa, di transaksi yang sama dengan perubahannya.
// Kalau fn gagal, seluruh transaksi harus dibatalkan supaya nomornya bisa dicoba lagi.
// Simpan ID dan angka saja di hasilnya, bukan data pribadi pelanggan.
func Do[T any](ctx context.Context, q *dbgen.Queries, c Command, request any, fn func() (T, error)) (out T, replayed bool, err error) {
	if c.Key == uuid.Nil || c.Tenant == uuid.Nil || c.User == uuid.Nil {
		return out, false, errors.New("nomor kirim tidak lengkap")
	}
	body, err := json.Marshal([]any{c.User, c.Business, c.Outlet, request})
	if err != nil {
		return out, false, err
	}
	hash := sha256.Sum256(body)
	claimed, err := q.ClaimIdempotencyKey(ctx, dbgen.ClaimIdempotencyKeyParams{TenantID: c.Tenant, Operation: c.Operation, Key: c.Key, RequestHash: hash[:]})
	if err != nil {
		return out, false, err
	}
	if claimed == 0 {
		saved, err := q.FindIdempotencyKey(ctx, dbgen.FindIdempotencyKeyParams{TenantID: c.Tenant, Operation: c.Operation, Key: c.Key})
		if err != nil {
			return out, false, err
		}
		if !bytes.Equal(saved.RequestHash, hash[:]) {
			return out, false, ErrMismatch
		}
		if saved.Result == nil {
			return out, false, errors.New("nomor kirim tersimpan tanpa hasil")
		}
		return out, true, json.Unmarshal(saved.Result, &out)
	}
	if out, err = fn(); err != nil {
		return out, false, err
	}
	result, err := json.Marshal(out)
	if err != nil {
		return out, false, err
	}
	n, err := q.SaveIdempotencyResult(ctx, dbgen.SaveIdempotencyResultParams{TenantID: c.Tenant, Operation: c.Operation, Key: c.Key, Result: result})
	if err == nil && n != 1 {
		err = errors.New("hasil perintah tidak tersimpan")
	}
	return out, false, err
}
