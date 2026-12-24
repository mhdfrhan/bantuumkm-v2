//go:build integration

package integration

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/sample"
)

type sale struct{ Total string }
type receipt struct {
	ID    uuid.UUID
	Total string
}

func TestOneCommandOneRecord(t *testing.T) {
	_, d, _ := setup(t)
	ctx := context.Background()
	var runs atomic.Int32
	command := func(key uuid.UUID) idempotency.Command {
		return idempotency.Command{Tenant: sample.TenantA, User: sample.CashierA, Business: sample.Toko, Outlet: sample.A1, Operation: "sales.create", Key: key}
	}
	send := func(c idempotency.Command, in sale, fail error) (out receipt, replayed bool, err error) {
		err = d.InTenant(ctx, c.User, c.Tenant, func(q *dbgen.Queries) (err error) {
			out, replayed, err = idempotency.Do(ctx, q, c, in, func() (receipt, error) {
				runs.Add(1)
				return receipt{uuid.New(), in.Total}, fail
			})
			return err
		})
		return out, replayed, err
	}

	// Tombol bayar ditekan 30 kali bersamaan.
	key := uuid.New()
	ids, replays := sync.Map{}, atomic.Int32{}
	var wg sync.WaitGroup
	for range 30 {
		wg.Go(func() {
			out, replayed, err := send(command(key), sale{"9007199254740993"}, nil)
			if err != nil || out.Total != "9007199254740993" {
				t.Error(out, err)
			}
			ids.Store(out.ID, true)
			if replayed {
				replays.Add(1)
			}
		})
	}
	wg.Wait()
	different := 0
	ids.Range(func(any, any) bool { different++; return true })
	if runs.Load() != 1 || different != 1 || replays.Load() != 29 {
		t.Errorf("dijalankan %d kali, %d nota, %d kiriman ulang", runs.Load(), different, replays.Load())
	}

	// Nomor yang sama dengan isi, orang, cabang, atau usaha lain ditolak.
	for name, change := range map[string]func(*idempotency.Command, *sale){
		"total lain":  func(_ *idempotency.Command, s *sale) { s.Total = "1" },
		"orang lain":  func(c *idempotency.Command, _ *sale) { c.User = sample.ManagerA },
		"cabang lain": func(c *idempotency.Command, _ *sale) { c.Outlet = sample.A2 },
		"usaha lain":  func(c *idempotency.Command, _ *sale) { c.Business = uuid.New() },
	} {
		c, in := command(key), sale{"9007199254740993"}
		change(&c, &in)
		if out, _, err := send(c, in, nil); !errors.Is(err, idempotency.ErrMismatch) || out.ID != uuid.Nil {
			t.Errorf("%s: %v %v", name, out, err)
		}
	}
	// Ruang lain memakai nomor yang sama tidak melihat hasil ruang A.
	b := idempotency.Command{Tenant: sample.TenantB, User: sample.OwnerB, Business: sample.Laundry, Outlet: sample.B1, Operation: "sales.create", Key: key}
	if out, replayed, err := send(b, sale{"5"}, nil); err != nil || replayed || out.Total != "5" {
		t.Error("ruang B:", out, replayed, err)
	}
	// Menulis nomor kirim atas nama ruang lain ditolak database.
	if err := d.InTenant(ctx, sample.CashierA, sample.TenantA, func(q *dbgen.Queries) error {
		_, _, err := idempotency.Do(ctx, q, b, sale{"5"}, func() (receipt, error) { t.Error("ikut jalan"); return receipt{}, nil })
		return err
	}); err == nil {
		t.Error("nomor kirim ruang B bisa ditulis dari A")
	}

	// Yang gagal di tengah tidak menghabiskan nomornya.
	key, runs = uuid.New(), atomic.Int32{}
	if _, _, err := send(command(key), sale{"7"}, errors.New("stok kurang")); err == nil {
		t.Error("kegagalan tertelan")
	}
	if out, replayed, err := send(command(key), sale{"7"}, nil); err != nil || replayed || out.Total != "7" || runs.Load() != 2 {
		t.Error("percobaan ulang setelah gagal:", out, replayed, err)
	}
	if _, _, err := send(command(uuid.Nil), sale{"7"}, nil); err == nil {
		t.Error("tanpa nomor kirim diterima")
	}
	// Hasil yang sudah tersimpan tidak bisa ditimpa.
	if err := d.InTenant(ctx, sample.CashierA, sample.TenantA, func(q *dbgen.Queries) error {
		n, err := q.SaveIdempotencyResult(ctx, dbgen.SaveIdempotencyResultParams{TenantID: sample.TenantA, Operation: "sales.create", Key: key, Result: []byte(`{"Total":"1"}`)})
		if n != 0 {
			t.Error("hasil lama tertimpa")
		}
		return err
	}); err != nil {
		t.Error(err)
	}
}
