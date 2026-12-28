package billing

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Simulated berarti tidak ada uang yang pindah. Penyedia tiruan tidak pernah terpasang bersama yang asli.
func (s Service) Simulated() bool { return s.Pay.For("fake") != nil }

// Simulate berpura-pura jadi penyedia bayar buat satu tagihan. Kabarnya ditandatangani lalu masuk lewat pintu yang sama dengan kabar asli, dan jumlahnya dari tagihan di database.
func (s Service) Simulate(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, paid bool, requestID string) (out dbgen.BillingInvoice, err error) {
	fake, ok := s.Pay.For("fake").(Fake)
	if !ok {
		return out, problem.New(404, "NOT_FOUND", "Tidak ditemukan.")
	}
	// OpenPage juga yang memastikan orangnya pemilik dan tagihannya masih bisa dibayar.
	if out, err = s.OpenPage(ctx, c, tenant, business, id); err != nil {
		return out, err
	}
	if out.Status == "pending" {
		n := Notice{OrderID: out.OrderRef, StatusCode: "200", GrossAmount: out.Total.String() + ".00", Status: "settlement", Method: "simulasi", Currency: "IDR", TransactionID: uuid.NewString()}
		if !paid {
			n.StatusCode, n.Status = "202", "deny"
		}
		n.Signature = Sign(n, fake.Key)
		body, err := json.Marshal(n)
		if err != nil {
			return out, err
		}
		if err = s.Receive(ctx, fake.Name(), nil, body, requestID); err != nil {
			return out, err
		}
	}
	out, _, err = s.Invoice(ctx, c, tenant, business, id)
	return out, err
}

// NoLeftovers menahan server yang memakai uang asli selama masih ada tagihan dari masa uji. Tanpa ini paket yang dibayar pura-pura terbawa gratis.
func NoLeftovers(ctx context.Context, d *db.DB, pay Gateways) error {
	live := false
	for _, g := range pay {
		live = live || !g.Trial()
	}
	if !live {
		return nil
	}
	var left bool
	err := d.InTenantTx(ctx, uuid.Nil, uuid.Nil, func(tx pgx.Tx, q *dbgen.Queries) error {
		return db.AsBilling(ctx, tx, func() (err error) {
			left, err = q.SimulatedBills(ctx)
			return err
		})
	})
	if err == nil && left {
		return errors.New("masih ada tagihan simulasi dari masa uji. Kosongkan datanya dulu sebelum memakai penyedia bayar asli")
	}
	return err
}
