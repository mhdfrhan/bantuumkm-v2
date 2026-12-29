package identity

import (
	"context"
	"errors"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
)

// ConfirmPassword memastikan yang memegang sesi memang pemilik akunnya, sebelum mengganti cara mengamankan akun atau mengurus uangnya.
func (s Service) ConfirmPassword(ctx context.Context, user uuid.UUID, password string, b Browser) (dbgen.FindUserRow, error) {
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

type Account struct {
	Phone, Name   string
	Email         *string
	EmailVerified bool
	PhoneVerified bool
}

func (s Service) Account(ctx context.Context, u User) (a Account, err error) {
	err = s.DB.AsUser(ctx, u.ID, func(q *dbgen.Queries) error {
		r, err := q.FindUser(ctx, u.ID)
		a = Account{Phone: r.PhoneE164, Name: r.DisplayName, Email: r.Email, EmailVerified: r.EmailVerifiedAt != nil, PhoneVerified: r.PhoneVerifiedAt != nil}
		return err
	})
	return a, err
}
