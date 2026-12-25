package billing

import (
	"context"
	"log/slog"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
)

// Kabar bayar bisa telat atau hilang, misalnya waktu server kita lagi mati. Karena itu nomor yang belum selesai ditanyakan juga ke penyedianya.
// Orangnya boleh menutup browser kapan saja. Yang menentukan lunas selalu server ke server.

// Watch jalan terus selama servernya hidup.
func (s Service) Watch(ctx context.Context) {
	t := time.NewTicker(20 * time.Second)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			if err := s.Sweep(ctx); err != nil && ctx.Err() == nil {
				slog.ErrorContext(ctx, "pembayaran yang menunggu belum bisa dicek", "error", err)
			}
		}
	}
}

// Sweep menanyakan nomor yang sudah waktunya. Satu yang gagal tidak menghentikan yang lain, nanti ditanya lagi.
func (s Service) Sweep(ctx context.Context) error {
	names := []string{}
	for _, g := range s.Pay {
		if g.Watched() {
			names = append(names, g.Name())
		}
	}
	if len(names) == 0 {
		return nil
	}
	var due []dbgen.ClaimChecksRow
	if err := s.outside(ctx, uuid.Nil, func(q *dbgen.Queries) (err error) {
		due, err = q.ClaimChecks(ctx, names)
		return err
	}); err != nil {
		return err
	}
	for _, x := range due {
		s.ask(ctx, x.Provider, x.OrderRef)
	}
	return nil
}

// Ask menanyakan satu tagihan yang orangnya lagi menunggu di layar. Dibatasi waktunya, jadi penyedia yang lambat tidak menahan layarnya.
// changed berarti keadaannya bisa sudah beda dari yang tadi dibaca.
func (s Service) Ask(ctx context.Context, tenant, invoice uuid.UUID) (changed bool) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	var due []dbgen.ClaimInvoiceChecksRow
	if err := s.outside(ctx, tenant, func(q *dbgen.Queries) (err error) {
		due, err = q.ClaimInvoiceChecks(ctx, dbgen.ClaimInvoiceChecksParams{TenantID: tenant, InvoiceID: invoice})
		return err
	}); err != nil {
		slog.WarnContext(ctx, "pembayaran belum bisa dicek", "invoice", invoice, "error", err)
	}
	for _, x := range due {
		changed = s.ask(ctx, x.Provider, x.OrderRef) || changed
	}
	return changed
}

func (s Service) ask(ctx context.Context, provider, ref string) (changed bool) {
	gate := s.Pay.For(provider)
	if gate == nil {
		return false
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	e, err := gate.Check(ctx, ref)
	if err == nil && e.Ref != "" && (e.Status != "" || e.Gone) {
		err = s.deliver(ctx, provider, e, "cek-"+uuid.NewString())
		if changed = err == nil; changed && (e.Gone || e.Status == "paid") {
			err = s.outside(ctx, uuid.Nil, func(q *dbgen.Queries) error { return q.StopCheck(ctx, ref) })
		}
	}
	if err != nil {
		slog.WarnContext(ctx, "keadaan pembayaran belum didapat", "order", ref, "provider", provider, "error", err)
	}
	return changed
}

// Shut menutup kode bayar yang masih hidup di penyedianya, kecuali keep. Gagalnya tidak apa-apa: uang yang tetap masuk selalu tercatat dan diperiksa tim.
func (s Service) Shut(ctx context.Context, tenant, invoice uuid.UUID, keep string) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer cancel()
	var live []dbgen.WatchedRefsRow
	if err := s.outside(ctx, tenant, func(q *dbgen.Queries) (err error) {
		live, err = q.WatchedRefs(ctx, dbgen.WatchedRefsParams{TenantID: tenant, InvoiceID: invoice})
		return err
	}); err != nil {
		slog.WarnContext(ctx, "nomor bayar lama belum terbaca", "invoice", invoice, "error", err)
	}
	for _, x := range live {
		if gate := s.Pay.For(x.Provider); gate != nil && x.OrderRef != keep {
			if err := gate.Cancel(ctx, x.OrderRef); err != nil {
				slog.WarnContext(ctx, "belum tertutup di penyedia bayar", "order", x.OrderRef, "error", err)
			}
		}
	}
}

func (s Service) outside(ctx context.Context, tenant uuid.UUID, fn func(*dbgen.Queries) error) error {
	return s.DB.InTenantTx(ctx, uuid.Nil, tenant, func(tx pgx.Tx, q *dbgen.Queries) error {
		return db.AsBilling(ctx, tx, func() error { return fn(q) })
	})
}
