// Package identity mengurus akun, sesi, kode keamanan, pemulihan akun, dan batas percobaannya.
package identity

import (
	"context"
	"encoding/hex"
	"errors"
	"maps"
	"net/netip"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
)

// SessionAge sama dengan masa sesi di queries/identity.sql. DeviceAge untuk perangkat yang dikenal.
const SessionAge, DeviceAge = 180 * 24 * time.Hour, 180 * 24 * time.Hour

// MFAFresh membuat kode keamanan cukup dimasukkan sekali untuk satu hari kerja.
const MFAFresh = 12 * time.Hour

var (
	ErrNoSession   = errors.New("sesi tidak berlaku")
	BadCredentials = problem.New(401, "BAD_CREDENTIALS", "Nomor WA atau kata sandinya nggak cocok.")
	BadCode        = &problem.Problem{Status: 422, Code: "BAD_CODE", Message: "Kodenya salah atau udah lewat waktunya.", Fields: map[string]string{"code": "Kodenya salah atau udah lewat waktunya."}}

	errRaced = errors.New("nomor yang sama didaftarkan bersamaan")
)

type Service struct {
	DB  *db.DB
	Box *secret.Box
	Now func() time.Time
}

// Browser adalah hal yang dibawa permintaan, tidak satu pun membuktikan siapa orangnya kecuali Session.
type Browser struct {
	Session, Device Token
	IP              netip.Addr
	RequestID       string
	Remember        bool
}

// Granted berisi cookie yang harus dipasang. Yang kosong tidak perlu diubah.
// Remember false berarti cookie sesinya ikut hilang saat browser ditutup.
type Granted struct {
	Session, Device Token
	Remember        bool
}

type User struct {
	ID    uuid.UUID
	Name  string
	MFAAt *time.Time
}

func (s Service) event(ctx context.Context, q *dbgen.Queries, user uuid.UUID, name string, b Browser) error {
	return q.InsertSecurityEvent(ctx, dbgen.InsertSecurityEventParams{UserID: user, Event: name, RequestID: b.RequestID})
}

// verify mencocokkan sandi. Nomor yang tidak terdaftar tetap dihitung hash-nya supaya lama jawabannya mirip.
// Perangkat yang pernah berhasil masuk punya hitungan sendiri, jadi orang iseng tidak bisa mengunci pemilik nomornya.
func (s Service) verify(ctx context.Context, phone, password string, b Browser) (uuid.UUID, error) {
	account := phone
	if b.Device != "" {
		var known bool
		if err := s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
			known, err = q.FindKnownDevice(ctx, dbgen.FindKnownDeviceParams{TokenHash: b.Device.hash(), PhoneE164: phone})
			return err
		}); err != nil {
			return uuid.Nil, err
		}
		if known {
			account += "|" + hex.EncodeToString(b.Device.hash())
		}
	}
	attempt, err := s.attempt(ctx, "login", account, b.IP)
	if err != nil {
		return uuid.Nil, err
	}
	var user dbgen.FindUserByPhoneRow
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
		user, err = q.FindUserByPhone(ctx, phone)
		return err
	})
	found := err == nil
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return uuid.Nil, err
	}
	hash := dummyHash
	if found {
		hash = user.PasswordHash
	}
	match, err := VerifyPassword(ctx, password, hash)
	if err != nil {
		return uuid.Nil, err
	}
	if !found || !match || user.Status != "active" {
		return uuid.Nil, BadCredentials
	}
	return user.ID, s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.MarkLoginSucceeded(ctx, attempt) })
}

// open membuat sesi baru dan mematikan sesi lama di browser itu, jadi token yang pernah bocor sebelum masuk tidak berguna.
func (s Service) open(ctx context.Context, q *dbgen.Queries, user uuid.UUID, b Browser, mfaAt *time.Time) (Granted, error) {
	if b.Session != "" {
		if _, err := q.RevokeSession(ctx, b.Session.hash()); err != nil {
			return Granted{}, err
		}
	}
	g := Granted{Session: NewToken(), Device: b.Device, Remember: b.Remember}
	if g.Device == "" {
		g.Device = NewToken()
	}
	if err := q.SaveKnownDevice(ctx, dbgen.SaveKnownDeviceParams{TokenHash: g.Device.hash(), UserID: user}); err != nil {
		return Granted{}, err
	}
	return g, q.InsertSession(ctx, dbgen.InsertSessionParams{TokenHash: g.Session.hash(), UserID: user, MfaAt: mfaAt, Remember: b.Remember})
}

func (s Service) Login(ctx context.Context, phone, password string, b Browser) (g Granted, err error) {
	if phone, err = NormalizePhone(phone); err != nil {
		return g, err
	}
	user, err := s.verify(ctx, phone, password, b)
	if err != nil {
		return g, err
	}
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) (err error) {
		g, err = s.open(ctx, q, user, b, nil)
		return err
	})
	return g, err
}

type Person struct {
	Phone, Name, Password string
	Email                 *string
}

// Check merapikan isiannya. also adalah kesalahan isian lain yang mau ditampilkan sekalian.
func (p *Person) Check(also *problem.Problem) error {
	fields := map[string]string{}
	if also != nil {
		maps.Copy(fields, also.Fields)
	}
	add := func(err error) {
		var e *problem.Problem
		if errors.As(err, &e) {
			for k, v := range e.Fields {
				fields[k] = v
			}
		}
	}
	p.Name = strings.Join(strings.Fields(p.Name), " ")
	if n := utf8.RuneCountInString(p.Name); n == 0 {
		fields["name"] = "Namanya belum diisi."
	} else if n > 80 {
		fields["name"] = "Paling panjang 80 huruf."
	}
	phone, err := NormalizePhone(p.Phone)
	add(err)
	add(checkPassword(p.Password, phone))
	p.Phone = phone
	if p.Email != nil && strings.TrimSpace(*p.Email) == "" {
		p.Email = nil
	}
	if p.Email != nil {
		mail, err := NormalizeEmail(*p.Email)
		add(err)
		p.Email = &mail
	}
	return problem.Input(fields)
}

// enter memakai akun yang sudah ada kalau sandinya cocok, atau membuat akun baru, lalu menjalankan fn di transaksi yang sama.
// Dua permintaan bersamaan untuk nomor yang sama berakhir di satu akun.
func (s Service) enter(ctx context.Context, p Person, tenant uuid.UUID, b Browser, wrong error, fn func(context.Context, *dbgen.Queries, uuid.UUID) error) (g Granted, err error) {
	for range 2 {
		err = s.DB.Identity(ctx, func(q *dbgen.Queries) error { _, err := q.FindUserByPhone(ctx, p.Phone); return err })
		isNew := errors.Is(err, pgx.ErrNoRows)
		if err != nil && !isNew {
			return g, err
		}
		user, hash := uuid.New(), ""
		if isNew {
			if err := checkPassword(p.Password, p.Phone); err != nil {
				return g, err
			}
			if hash, err = HashPassword(ctx, p.Password); err != nil {
				return g, err
			}
		} else if user, err = s.verify(ctx, p.Phone, p.Password, b); errors.Is(err, BadCredentials) {
			return g, wrong
		} else if err != nil {
			return g, err
		}
		err = s.DB.InTenant(ctx, user, tenant, func(q *dbgen.Queries) error {
			if isNew {
				n, err := q.InsertUser(ctx, dbgen.InsertUserParams{ID: user, PhoneE164: p.Phone, DisplayName: p.Name, PasswordHash: hash, Email: p.Email})
				if err != nil {
					return err
				}
				if n == 0 {
					return errRaced
				}
				if err := s.event(ctx, q, user, "account_created", b); err != nil {
					return err
				}
			}
			if err := fn(ctx, q, user); err != nil {
				return err
			}
			g, err = s.open(ctx, q, user, b, nil)
			return err
		})
		if !errors.Is(err, errRaced) {
			return g, err
		}
	}
	return g, err
}

// Register membuat akun dan ruang usahanya sekaligus. Mendaftar lagi dengan nomor dan sandi yang sama cuma masuk ke usaha yang sudah ada.
func (s Service) Register(ctx context.Context, p Person, b Browser, create func(context.Context, *dbgen.Queries, uuid.UUID, uuid.UUID) error) (Granted, error) {
	if err := p.Check(nil); err != nil {
		return Granted{}, err
	}
	if _, err := s.attempt(ctx, "signup", p.Phone, b.IP); err != nil {
		return Granted{}, err
	}
	taken := problem.Field("phone", "Nomor ini udah pernah daftar. Masuk aja, atau pakai lupa kata sandi.")
	errOwned := errors.New("sudah punya usaha")
	tenant := uuid.New()
	g, err := s.enter(ctx, p, tenant, b, taken, func(ctx context.Context, q *dbgen.Queries, user uuid.UUID) error {
		n, err := q.InsertSignup(ctx, dbgen.InsertSignupParams{UserID: user, TenantID: tenant})
		if err != nil {
			return err
		}
		if n == 0 {
			return errOwned
		}
		if err := s.event(ctx, q, user, "terms_accepted", b); err != nil {
			return err
		}
		return create(ctx, q, user, tenant)
	})
	if errors.Is(err, errOwned) {
		return s.Login(ctx, p.Phone, p.Password, b)
	}
	return g, err
}

// Join dipakai penerima undangan. Yang nomornya sudah punya akun wajib memakai sandi akun itu.
func (s Service) Join(ctx context.Context, p Person, tenant uuid.UUID, b Browser, fn func(context.Context, *dbgen.Queries, uuid.UUID) error) (Granted, error) {
	wrong := problem.Field("password", "Nomormu udah punya akun BantuUMKM. Pakai kata sandi yang itu, ya.")
	return s.enter(ctx, p, tenant, b, wrong, fn)
}

func (s Service) Authenticate(ctx context.Context, t Token) (User, error) {
	var u User
	err := s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		r, err := q.FindSession(ctx, t.hash())
		if err != nil {
			return err
		}
		u = User{r.UserID, r.DisplayName, r.MfaAt}
		if r.NeedsTouch {
			return q.TouchSession(ctx, t.hash())
		}
		return nil
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, ErrNoSession
	}
	return u, err
}

// MFAValid menjawab apakah sesi ini baru saja membuktikan kode keamanannya.
func (s Service) MFAValid(u User) bool { return u.MFAAt != nil && s.Now().Sub(*u.MFAAt) < MFAFresh }

func (s Service) Logout(ctx context.Context, t Token) error {
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error { _, err := q.RevokeSession(ctx, t.hash()); return err })
}
