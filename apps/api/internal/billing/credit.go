package billing

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// UseCredit memotong kuota satu kali untuk satu operasi, di transaksi yang sama dengan pekerjaannya.
// Dua permintaan yang berebut kuota terakhir cuma satu yang berhasil, karena saldonya dikunci dan tidak bisa minus.
// again bernilai true kalau operasi ini sudah pernah dipotong.
func UseCredit(ctx context.Context, w *workspace.Space, business uuid.UUID, sku, operation string, amount int32) (again bool, err error) {
	if amount < 1 || operation == "" {
		return false, problem.Field("count", "Jumlahnya belum benar.")
	}
	if err = w.NotEnded(); err != nil {
		return false, err
	}
	return again, db.AsBilling(ctx, w.Tx(), func() error { return take(ctx, w, business, sku, operation, amount, &again) })
}

func take(ctx context.Context, w *workspace.Space, business uuid.UUID, sku, operation string, amount int32, again *bool) error {
	empty := problem.Rule("CREDIT_EMPTY", "Kuotanya habis. Isi lagi di menu Fitur tambahan.")
	// Dompetnya dikunci dulu, jadi permintaan yang sama dari dua HP tidak saling mendahului.
	left, err := w.LockWallet(ctx, dbgen.LockWalletParams{TenantID: w.Tenant, BusinessID: business, Sku: sku})
	if errors.Is(err, pgx.ErrNoRows) {
		return empty
	}
	if err != nil {
		return err
	}
	n, err := w.InsertCreditEntry(ctx, dbgen.InsertCreditEntryParams{TenantID: w.Tenant, BusinessID: business, Sku: sku, Operation: "use:" + operation, Delta: -amount})
	if err != nil {
		return err
	}
	if n == 0 {
		*again = true
		return nil
	}
	if left < amount {
		return empty
	}
	return workspace.Changed(w.TakeCredit(ctx, dbgen.TakeCreditParams{TenantID: w.Tenant, BusinessID: business, Sku: sku, Amount: amount}))
}
