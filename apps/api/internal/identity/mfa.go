package identity

import (
	"context"
	"errors"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
)

const (
	backupCodes      = 10
	backupCodeLength = 10
)

var (
	mfaOn    = problem.New(409, "MFA_ALREADY_ON", "Kode keamananmu udah aktif.")
	mfaOff   = problem.New(409, "MFA_NOT_READY", "Mulai lagi dari pindai kodenya, ya.")
	wrongMFA = &problem.Problem{Status: 422, Code: "BAD_CODE", Message: "Kodenya belum cocok. Coba kode yang baru.", Fields: map[string]string{"code": "Kodenya belum cocok. Coba kode yang baru."}}
	sixDigit = regexp.MustCompile(`^[0-9]{6}$`)
)

// confirmPassword memastikan yang memegang sesi memang pemilik akunnya sebelum mengganti cara mengamankan akun.
func (s Service) confirmPassword(ctx context.Context, user uuid.UUID, password string, b Browser) (dbgen.FindUserRow, error) {
	var u dbgen.FindUserRow
	err := s.DB.AsUser(ctx, user, func(q *dbgen.Queries) (err error) { u, err = q.FindUser(ctx, user); return err })
	if err != nil {
		return u, err
	}
	if _, err = s.verify(ctx, u.PhoneE164, password, b); errors.Is(err, BadCredentials) {
		return u, problem.Field("password", "Kata sandinya nggak cocok.")
	}
	return u, err
}

type MFASetup struct{ Secret, URI string }

// SetupMFA menyiapkan rahasia yang belum berlaku. Faktor yang sudah aktif tidak bisa ditimpa dari sini.
func (s Service) SetupMFA(ctx context.Context, user uuid.UUID, password string, b Browser) (MFASetup, error) {
	u, err := s.confirmPassword(ctx, user, password, b)
	if err != nil {
		return MFASetup{}, err
	}
	raw := newTOTPSecret()
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		n, err := q.SavePendingFactor(ctx, dbgen.SavePendingFactorParams{UserID: user, SealedSecret: s.Box.Seal("totp:"+user.String(), raw)})
		if err == nil && n == 0 {
			return mfaOn
		}
		return err
	})
	if err != nil {
		return MFASetup{}, err
	}
	return MFASetup{totpText(raw), totpURI(raw, u.DisplayName)}, nil
}

// rotate mengganti token sesi saat haknya naik. Sesi yang keburu dimatikan tidak bisa hidup lagi lewat sini.
func (s Service) rotate(ctx context.Context, q *dbgen.Queries, user uuid.UUID, b Browser) (Granted, error) {
	old, err := q.RevokeSession(ctx, b.Session.hash())
	if err != nil {
		return Granted{}, err
	}
	if len(old) != 1 {
		return Granted{}, ErrNoSession
	}
	now := s.Now()
	b.Session, b.Remember = "", old[0]
	return s.open(ctx, q, user, b, &now)
}

func (s Service) ActivateMFA(ctx context.Context, user uuid.UUID, code string, b Browser) (g Granted, backup []string, err error) {
	attempt, err := s.attempt(ctx, "mfa", user.String(), b.IP)
	if err != nil {
		return g, nil, err
	}
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		f, err := q.FindFactor(ctx, user)
		if errors.Is(err, pgx.ErrNoRows) || (err == nil && f.ConfirmedAt == nil && !f.IsFresh) {
			return mfaOff
		}
		if err != nil {
			return err
		}
		if f.ConfirmedAt != nil {
			return mfaOn
		}
		raw, err := s.Box.Open("totp:"+user.String(), f.SealedSecret)
		if err != nil {
			return err
		}
		step, ok := matchTOTP(raw, strings.ReplaceAll(code, " ", ""), s.Now(), f.LastStep)
		if !ok {
			return wrongMFA
		}
		n, err := q.ConfirmFactor(ctx, dbgen.ConfirmFactorParams{ID: f.ID, LastStep: step, SealedSecret: f.SealedSecret})
		if err != nil {
			return err
		}
		if n != 1 {
			return mfaOff
		}
		var hashes [][]byte
		for range backupCodes {
			c := secret.Code(backupCodeLength)
			backup, hashes = append(backup, c), append(hashes, s.Box.Fingerprint("backup:"+user.String(), c))
		}
		if err := q.DeleteBackupCodes(ctx, user); err != nil {
			return err
		}
		if err := q.InsertBackupCodes(ctx, dbgen.InsertBackupCodesParams{UserID: user, Hashes: hashes}); err != nil {
			return err
		}
		if err := s.event(ctx, q, user, "mfa_enabled", b); err != nil {
			return err
		}
		if err := s.notify(ctx, q, user, "Kode keamanan akunmu aktif", "Kode keamanan akun BantuUMKM kamu baru aja diaktifkan."); err != nil {
			return err
		}
		if err := q.MarkLoginSucceeded(ctx, attempt); err != nil {
			return err
		}
		g, err = s.rotate(ctx, q, user, b)
		return err
	})
	if err != nil {
		return Granted{}, nil, err
	}
	return g, backup, nil
}

// VerifyMFA menerima kode enam angka atau satu kode cadangan. Dua-duanya sekali pakai.
func (s Service) VerifyMFA(ctx context.Context, user uuid.UUID, code string, b Browser) (g Granted, left int64, err error) {
	attempt, err := s.attempt(ctx, "mfa", user.String(), b.IP)
	if err != nil {
		return g, 0, err
	}
	code = strings.ToUpper(strings.NewReplacer(" ", "", "-", "").Replace(code))
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		f, err := q.FindFactor(ctx, user)
		if errors.Is(err, pgx.ErrNoRows) || (err == nil && f.ConfirmedAt == nil) {
			return mfaOff
		}
		if err != nil {
			return err
		}
		var used int64
		if sixDigit.MatchString(code) {
			raw, err := s.Box.Open("totp:"+user.String(), f.SealedSecret)
			if err != nil {
				return err
			}
			if step, ok := matchTOTP(raw, code, s.Now(), f.LastStep); ok {
				if used, err = q.UseFactorStep(ctx, dbgen.UseFactorStepParams{ID: f.ID, LastStep: step}); err != nil {
					return err
				}
			}
		} else if len(code) == backupCodeLength {
			if used, err = q.UseBackupCode(ctx, dbgen.UseBackupCodeParams{UserID: user, CodeHash: s.Box.Fingerprint("backup:"+user.String(), code)}); err != nil {
				return err
			}
			if used == 1 {
				if err := s.event(ctx, q, user, "backup_code_used", b); err != nil {
					return err
				}
				if err := s.notify(ctx, q, user, "Kode cadangan dipakai", "Satu kode cadangan akun BantuUMKM kamu baru aja dipakai."); err != nil {
					return err
				}
			}
		}
		if used != 1 {
			return wrongMFA
		}
		if left, err = q.CountBackupCodes(ctx, user); err != nil {
			return err
		}
		if err := q.MarkLoginSucceeded(ctx, attempt); err != nil {
			return err
		}
		g, err = s.rotate(ctx, q, user, b)
		return err
	})
	if err != nil {
		return Granted{}, 0, err
	}
	return g, left, nil
}

type Account struct {
	Phone, Name   string
	Email         *string
	EmailVerified bool
	MFAEnabled    bool
	MFAUntil      *time.Time
}

func (s Service) Account(ctx context.Context, u User) (a Account, err error) {
	err = s.DB.AsUser(ctx, u.ID, func(q *dbgen.Queries) error {
		r, err := q.FindUser(ctx, u.ID)
		if err != nil {
			return err
		}
		a = Account{Phone: r.PhoneE164, Name: r.DisplayName, Email: r.Email, EmailVerified: r.EmailVerifiedAt != nil}
		a.MFAEnabled, err = q.HasFactor(ctx, u.ID)
		return err
	})
	if u.MFAAt != nil && s.MFAValid(u) {
		until := u.MFAAt.Add(MFAFresh)
		a.MFAUntil = &until
	}
	return a, err
}
