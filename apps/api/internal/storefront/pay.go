package storefront

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

const payWithin = 30 * time.Minute

// Payer adalah penyedia bayar buat uang pembeli, yang masuk langsung ke akun usahanya dan tidak pernah lewat BantuUMKM.
// Belum ada yang terpasang, karena kerja samanya masih diajukan. Lihat docs/decisions/0027-toko-online.md.
type Payer interface {
	Name() string
	// Open membuat QRIS untuk satu jumlah. ref yang sama tidak boleh jadi dua tagihan.
	Open(ctx context.Context, ref string, amount money.Rupiah, until time.Time) (qr string, err error)
	// Verify memeriksa tanda tangannya sebelum isinya dibaca.
	Verify(head http.Header, body []byte) (Paid, error)
}

// Paid adalah kabar yang tanda tangannya sudah cocok. Done salah berarti kabarnya tidak mengubah apa-apa.
type Paid struct {
	Ref    string
	Amount money.Rupiah
	Done   bool
}

var ErrBadSignature = errors.New("tanda tangan kabar bayar toko tidak cocok")

// FakePayer cuma bisa dipasang di komputer sendiri. Tidak ada uangnya, jadi tidak boleh ada di alamat yang dibuka pembeli.
type FakePayer struct{ Key string }

const fakeSignature = "X-Fake-Signature"

func (FakePayer) Name() string { return "fake" }
func (FakePayer) Open(_ context.Context, ref string, amount money.Rupiah, _ time.Time) (string, error) {
	return "TIRUAN|" + ref + "|" + amount.String(), nil
}

func (f FakePayer) Sign(body []byte) string {
	h := hmac.New(sha256.New, []byte(f.Key))
	h.Write(body)
	return hex.EncodeToString(h.Sum(nil))
}

func (f FakePayer) Verify(head http.Header, body []byte) (out Paid, err error) {
	if subtle.ConstantTimeCompare([]byte(head.Get(fakeSignature)), []byte(f.Sign(body))) != 1 {
		return out, ErrBadSignature
	}
	var in struct {
		Ref    string `json:"ref"`
		Amount string `json:"amount"`
		Status string `json:"status"`
	}
	if err = json.Unmarshal(body, &in); err != nil {
		return out, ErrBadSignature
	}
	n, err := money.ParseRupiah(in.Amount)
	if err != nil {
		return out, ErrBadSignature
	}
	return Paid{in.Ref, n, in.Status == "paid"}, nil
}

// reference memuat ruang usahanya, karena kabarnya datang tanpa siapa pun yang masuk akun.
func reference(tenant, id uuid.UUID) string {
	return hex.EncodeToString(tenant[:]) + hex.EncodeToString(id[:])
}

func parseReference(s string) (tenant, id uuid.UUID, ok bool) {
	raw, err := hex.DecodeString(s)
	if err != nil || len(raw) != 32 {
		return tenant, id, false
	}
	return uuid.UUID(raw[:16]), uuid.UUID(raw[16:]), true
}

// resume membuka halaman bayarnya kalau belum ada, misalnya karena penyedianya tadi tidak menjawab.
func (s Service) resume(ctx context.Context, x shop, id uuid.UUID, key string, had contract.ShopOrderState) (contract.ShopOrderState, error) {
	if s.Pay == nil || had.Pay != "online" || had.Status != "pending" || had.Payment != nil {
		return had, nil
	}
	// Nomornya selalu sama untuk pesanan yang sama, jadi dua permintaan bersamaan tidak membuat dua tagihan.
	pay := uuid.NewSHA1(x.tenant, append([]byte("store_payment"), id[:]...))
	until := time.Now().Add(payWithin)
	qr, err := s.Pay.Open(ctx, reference(x.tenant, pay), had.Total, until)
	if err != nil {
		return had, err
	}
	err = s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		if err := q.LockPlace(ctx, id); err != nil {
			return err
		}
		r, err := one(ctx, q, x.tenant, x.business, id)
		if err != nil || len(r.pays) > 0 || r.row.Status != "pending" {
			return err
		}
		return q.InsertStorePayment(ctx, dbgen.InsertStorePaymentParams{TenantID: x.tenant, BusinessID: x.business, ID: pay, RequestID: id, Provider: s.Pay.Name(), Amount: r.row.Total, Qr: &qr, ExpiresAt: until})
	})
	if err != nil {
		return had, err
	}
	return s.state(ctx, x, id, key)
}

// Receive memasang kabar bayar. Kabar yang sama boleh datang berkali-kali, dan yang tidak cocok ditandai buat dicek orang, bukan dibuang.
func (s Service) Receive(ctx context.Context, provider string, head http.Header, body []byte) error {
	if s.Pay == nil || s.Pay.Name() != provider {
		return access.ErrNotFound
	}
	e, err := s.Pay.Verify(head, body)
	if err != nil {
		return err
	}
	tenant, id, ok := parseReference(e.Ref)
	if !ok || !e.Done {
		return nil
	}
	return workspace.Behind(ctx, s.DB, tenant, func(ctx context.Context, w *workspace.Space) error {
		p, err := w.LockStorePayment(ctx, dbgen.LockStorePaymentParams{TenantID: tenant, ID: id})
		if errors.Is(err, pgx.ErrNoRows) {
			return access.ErrNotFound
		}
		if err != nil {
			return err
		}
		if p.Provider != provider || p.Status == "paid" || p.Status == "check" {
			return nil
		}
		status := "check"
		if e.Amount == p.Amount && p.RequestStatus == "pending" && time.Since(p.RequestAt) < requestAge {
			status = "paid"
		}
		if n, err := w.SettleStorePayment(ctx, dbgen.SettleStorePaymentParams{TenantID: tenant, ID: id, Status: status, Received: &e.Amount}); err != nil || n == 0 {
			return err
		}
		return s.tellPaid(ctx, w, p.RequestID)
	})
}

func (s Service) tellPaid(ctx context.Context, w *workspace.Space, id uuid.UUID) error {
	r, err := w.FindStoreRequestPlace(ctx, dbgen.FindStoreRequestPlaceParams{TenantID: w.Tenant, ID: id})
	if err != nil {
		return err
	}
	return s.tellOrder(ctx, w, r.BusinessID, r.OutletID, id, r.Number, int(r.Kinds))
}
