package identity

import (
	"context"
	"crypto/subtle"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
)

/* Kode bantuan dari tim, jalan terakhir kalau WA dan email dua-duanya tidak bisa */

// HelpCodeLength lebih panjang dari kode lain, karena yang mengetiknya tidak punya nomor permintaan.
const HelpCodeLength = 10

var noHelp = problem.New(http.StatusNotFound, "HELP_GONE", "Permintaannya udah nggak ada.")

// SealHelp mengikat kodenya ke satu permintaan. Huruf kecil, spasi, dan garis yang ikut terketik tidak dianggap salah.
func SealHelp(box *secret.Box, id uuid.UUID, code string) []byte {
	return box.Fingerprint("help:"+id.String(), strings.ToUpper(strings.NewReplacer(" ", "", "-", "").Replace(code)))
}

type Help struct {
	AskedAt time.Time
	ReadyAt *time.Time
	Coded   bool
}

// OpenHelp adalah permintaan yang lagi jalan buat akun ini, atau nil.
func (s Service) OpenHelp(ctx context.Context, user uuid.UUID) (h *Help, err error) {
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		x, err := q.MyHelp(ctx, user)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		h = &Help{x.AskedAt, x.ReadyAt, x.CodeAt != nil}
		return err
	})
	return h, err
}

// RefuseHelp cuma butuh sesi yang masih masuk. Paling jauh yang terjadi, tim harus minta lagi besok.
func (s Service) RefuseHelp(ctx context.Context, user uuid.UUID, b Browser) error {
	return s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		if err := s.endHelp(ctx, q, user, nil, "refused", b); err != nil {
			return err
		}
		return s.event(ctx, q, user, "help_refused", b)
	})
}

// endHelp mencatatnya juga di aktivitas usahanya, lalu kembali ke keadaan db.AsUser.
func (s Service) endHelp(ctx context.Context, q *dbgen.Queries, user uuid.UUID, id *uuid.UUID, why string, b Browser) error {
	x, err := q.EndHelp(ctx, dbgen.EndHelpParams{UserID: user, Why: why, ID: id})
	if errors.Is(err, pgx.ErrNoRows) {
		return noHelp
	}
	if err != nil {
		return err
	}
	if err = q.SetScope(ctx, dbgen.SetScopeParams{UserID: user.String(), TenantID: x.AskedTenant.String()}); err != nil {
		return err
	}
	note := dbgen.InsertAuditParams{TenantID: x.AskedTenant, ActorUserID: &user, BusinessID: &x.AskedBusiness, Action: "account.help_used", ObjectID: x.ID, Changes: []byte(`{}`), RequestID: b.RequestID}
	if why == "refused" {
		note.Action = "account.help_refused"
	}
	if err = q.InsertAudit(ctx, note); err != nil {
		return err
	}
	return q.SetScope(ctx, dbgen.SetScopeParams{UserID: user.String()})
}

// ByHelp memakai kode yang dibacakan tim. Nomor yang tidak terdaftar, tidak punya permintaan, dan kodenya salah jawabannya sama.
func (s Service) ByHelp(phone, code string) prover {
	return func(ctx context.Context, b Browser) (p proof, err error) {
		if phone, err = NormalizePhone(phone); err != nil {
			return p, err
		}
		if p.attempt, err = s.attempt(ctx, resetPassword, phone, b.IP); err != nil {
			return p, err
		}
		start := time.Now()
		var u dbgen.FindUserByPhoneRow
		var x dbgen.TryHelpRow
		err = s.DB.Identity(ctx, func(q *dbgen.Queries) error { u, err = q.FindUserByPhone(ctx, phone); return err })
		if err == nil {
			// Percobaannya disimpan walau kodenya salah, jadi harus di transaksi sendiri.
			err = s.DB.AsUser(ctx, u.ID, func(q *dbgen.Queries) error { x, err = q.TryHelp(ctx, u.ID); return err })
		}
		if errors.Is(err, pgx.ErrNoRows) || (err == nil && (u.Status != "active" || subtle.ConstantTimeCompare(x.CodeHash, SealHelp(s.Box, x.ID, code)) != 1)) {
			pad(ctx, start)
			return p, BadCode
		}
		p.user, p.phone = u.ID, phone
		p.use = func(ctx context.Context, q *dbgen.Queries) error {
			if err := s.endHelp(ctx, q, u.ID, &x.ID, "used", b); errors.Is(err, noHelp) {
				return BadCode
			} else if err != nil {
				return err
			}
			return nil
		}
		return p, err
	}
}
