package ai

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/dbgen"
)

// Pengembalian jatah ada batasnya, supaya tulisan yang sengaja dibuat gagal tidak jadi AI gratis tanpa batas.
func TestReturnsAreLimited(t *testing.T) {
	s, tenant := New(nil, nil), uuid.New()
	for i := range int(returnsADay) {
		if ok, _ := s.returns.Allow(tenant.String()); !ok {
			t.Fatal("belum waktunya habis", i)
		}
	}
	// Database-nya kosong, jadi kalau tetap dipanggil ujinya jatuh.
	s.giveBack(context.Background(), uuid.New(), tenant, func(context.Context, *dbgen.Queries) error {
		t.Error("jatah tetap dikembalikan")
		return nil
	})
}
