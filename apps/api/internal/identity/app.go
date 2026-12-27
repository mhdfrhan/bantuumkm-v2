package identity

import (
	"context"
	"crypto/ed25519"
	"crypto/hmac"
	"crypto/rand"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
)

// AccessAge pendek supaya token akses yang bocor cepat tidak berguna.
const AccessAge = 15 * time.Minute

var (
	NeedPIN = problem.New(403, "PIN_REQUIRED", "Masukin PIN-nya dulu, ya.")
	badPIN  = problem.RuleField("BAD_PIN", "PIN-nya belum cocok.", "pin", "PIN-nya belum cocok.")
	noPIN   = problem.Rule("PIN_NEEDED", "Bikin PIN dulu, ya.")
	badKey  = problem.New(401, "BAD_KEY", "Sidik jarinya udah nggak berlaku di HP ini. Masuk pakai kata sandi, ya.")
)

// App adalah HP yang mengirim permintaan. Nama dan jenisnya cuma keterangan, bukan bukti.
type App struct{ Platform, Name string }

// AppTokens dikirim di badan jawaban, bukan cookie, dan disimpan HP di penyimpanan aman.
type AppTokens struct {
	Session         uuid.UUID
	Access, Refresh string
	Until           time.Time
}

// DeviceName merapikan nama HP supaya aman ditampilkan.
func DeviceName(s string) string {
	s = strings.Join(strings.Fields(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || r == utf8.RuneError {
			return ' '
		}
		return r
	}, s)), " ")
	if r := []rune(s); len(r) > 60 {
		s = strings.TrimSpace(string(r[:60]))
	}
	if s == "" {
		return "HP"
	}
	return s
}

/*
Token = jenis + nomor sesi + putaran + tanda server. Tidak ada yang disimpan di database selain garam dan putarannya.
Karena bisa dibuat ulang persis sama, penyegaran yang jawabannya hilang di jalan cukup dijawab lagi dengan pasangan yang sama.
*/
const (
	accessKind  = "ba_"
	refreshKind = "br_"
	tokenBytes  = 16 + 4 + 32
)

func (s Service) appToken(kind string, id uuid.UUID, turn int32, salt []byte) string {
	b := binary.BigEndian.AppendUint32(append(make([]byte, 0, tokenBytes), id[:]...), uint32(turn))
	mac := s.Box.Fingerprint("app."+kind, string(b)+string(salt))
	return kind + base64.RawURLEncoding.EncodeToString(append(b, mac...))
}

func readAppToken(kind, t string) (id uuid.UUID, turn int32, ok bool) {
	rest, ok := strings.CutPrefix(t, kind)
	if !ok || len(rest) != base64.RawURLEncoding.EncodedLen(tokenBytes) {
		return id, 0, false
	}
	b, err := base64.RawURLEncoding.Strict().DecodeString(rest)
	if err != nil || len(b) != tokenBytes {
		return id, 0, false
	}
	copy(id[:], b)
	n := binary.BigEndian.Uint32(b[16:])
	return id, int32(n), n > 0 && n < 1<<31
}

func (s Service) appTokens(id uuid.UUID, turn int32, salt []byte, until time.Time) *AppTokens {
	return &AppTokens{Session: id, Access: s.appToken(accessKind, id, turn, salt), Refresh: s.appToken(refreshKind, id, turn, salt), Until: until}
}

func (s Service) findApp(ctx context.Context, kind, token string) (r dbgen.FindAppSessionRow, turn int32, err error) {
	id, turn, ok := readAppToken(kind, token)
	if !ok {
		return r, 0, ErrNoSession
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
		r, err = q.FindAppSession(ctx, dbgen.FindAppSessionParams{ID: id, IdleDays: int32(settings.Now().Int("sesi_hari"))})
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && !hmac.Equal([]byte(token), []byte(s.appToken(kind, id, turn, r.Salt)))) {
		return r, 0, ErrNoSession
	}
	return r, turn, err
}

// openApp membuat sesi baru di HP itu dan mematikan sesi lama orang yang sama di HP yang sama.
func (s Service) openApp(ctx context.Context, q *dbgen.Queries, user uuid.UUID, b Browser) (g Granted, err error) {
	g.Device = b.Device
	if g.Device == "" {
		g.Device = NewToken()
	}
	device := g.Device.Hash()
	if err := s.meet(ctx, q, user, g.Device, b); err != nil {
		return g, err
	}
	if err := q.ReplaceAppSession(ctx, dbgen.ReplaceAppSessionParams{UserID: user, DeviceHash: device}); err != nil {
		return g, err
	}
	salt := make([]byte, 32)
	rand.Read(salt)
	r, err := q.InsertAppSession(ctx, dbgen.InsertAppSessionParams{UserID: user, DeviceHash: device, Platform: b.App.Platform, DeviceName: b.App.Name, Salt: salt, Remember: b.Remember, AccessSeconds: int32(AccessAge.Seconds())})
	if err != nil {
		return g, err
	}
	g.App = s.appTokens(r.ID, r.Generation, salt, r.AccessUntil)
	return g, nil
}

// AuthenticateApp memeriksa token akses. Token putaran lama, sesi terkunci, dan sesi yang dicabut langsung ditolak.
func (s Service) AuthenticateApp(ctx context.Context, token string) (u User, err error) {
	r, turn, err := s.findApp(ctx, accessKind, token)
	if err != nil {
		return u, err
	}
	if turn != r.Generation || r.Locked || !r.Fresh {
		return u, ErrNoSession
	}
	if !r.Settled || r.NeedsTouch {
		var n int64
		err = s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
			n, err = q.TouchAppSession(ctx, dbgen.TouchAppSessionParams{ID: r.ID, Generation: turn})
			return err
		})
		if err == nil && n != 1 {
			err = ErrNoSession
		}
	}
	return User{ID: r.UserID, Name: r.DisplayName, App: r.ID}, err
}

// Refresh memutar token. Token penyegar lama yang muncul lagi sesudah gantinya dipakai berarti ada dua pemegang, jadi sesinya dicabut.
func (s Service) Refresh(ctx context.Context, token, pin string, b Browser) (*AppTokens, error) {
	r, turn, err := s.findApp(ctx, refreshKind, token)
	if err != nil {
		return nil, err
	}
	opened := false
	if r.Locked {
		if pin == "" {
			return nil, NeedPIN
		}
		if err := s.checkPIN(ctx, r, pin, b); err != nil {
			return nil, err
		}
		opened = true
	}
	var out *AppTokens
	stolen := false
	err = s.DB.AsUser(ctx, r.UserID, func(q *dbgen.Queries) error {
		now, err := q.LockAppSession(ctx, r.ID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNoSession
		}
		if err != nil {
			return err
		}
		if now.Locked && !opened {
			return NeedPIN
		}
		next := now.Generation
		switch {
		case turn == now.Generation:
			next++
		case turn == now.Generation-1 && !now.Settled:
		default:
			stolen = true
			if _, err := q.EndAppSession(ctx, dbgen.EndAppSessionParams{ID: r.ID, RevokedFor: ptr("reused")}); err != nil {
				return err
			}
			if err := s.event(ctx, q, r.UserID, "app_token_reused", b); err != nil {
				return err
			}
			if err := notify.Account(ctx, q, r.UserID, notify.Event{Kind: notify.NewDevice, Key: "reused:" + r.ID.String(), Title: "Akunmu dikeluarin dari satu HP", Summary: "Ada yang mencoba memakai sesi lamamu", Details: []notify.Detail{{Label: "Yang udah kami lakuin", Value: "HP itu dikeluarin. Masuk lagi kalau memang HP kamu"}}}); err != nil {
				return err
			}
			return s.notify(ctx, q, r.UserID, "Akunmu dikeluarin dari satu HP", "Ada yang mencoba memakai sesi lama akun BantuUMKM kamu, jadi HP itu kami keluarin. Masuk lagi kalau memang HP kamu.")
		}
		until, err := q.TurnAppSession(ctx, dbgen.TurnAppSessionParams{ID: r.ID, Generation: next, AccessSeconds: int32(AccessAge.Seconds())})
		out = s.appTokens(r.ID, next, r.Salt, until)
		return err
	})
	if err != nil {
		return nil, err
	}
	if stolen {
		return nil, ErrNoSession
	}
	return out, nil
}

func (s Service) pinHash(session uuid.UUID, pin string) []byte {
	return s.Box.Fingerprint("app.pin", session.String()+"|"+pin)
}

// checkPIN menghitung percobaan sebelum membandingkan, jadi tebakan bersamaan tidak menembus batas.
func (s Service) checkPIN(ctx context.Context, r dbgen.FindAppSessionRow, pin string, b Browser) error {
	if !IsPIN(pin) {
		return badPIN
	}
	attempt, err := s.attempt(ctx, "app_pin", r.ID.String(), b.IP)
	if err != nil {
		return err
	}
	if !hmac.Equal(r.PinHash, s.pinHash(r.ID, pin)) {
		return badPIN
	}
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.MarkLoginSucceeded(ctx, attempt) })
}

// Lock dipakai waktu petugas berganti. Sesi yang ditinggal baru jalan lagi sesudah PIN-nya benar.
func (s Service) Lock(ctx context.Context, u User) error {
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		n, err := q.ShutAppSession(ctx, dbgen.ShutAppSessionParams{ID: u.App, UserID: u.ID})
		if err == nil && n != 1 {
			return noPIN
		}
		return err
	})
}

// SetPIN yang pertama cukup dari sesi yang terbuka. Menggantinya butuh kata sandi.
func (s Service) SetPIN(ctx context.Context, u User, pin string, password *string, b Browser) error {
	if !IsPIN(pin) {
		return problem.Field("pin", "PIN-nya 6 angka.")
	}
	if WeakPIN(pin) {
		return problem.Field("pin", "Gampang ditebak. Coba yang lain.")
	}
	var had bool
	err := s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		r, err := q.FindAppSession(ctx, dbgen.FindAppSessionParams{ID: u.App, IdleDays: int32(settings.Now().Int("sesi_hari"))})
		had = r.PinHash != nil
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNoSession
	}
	if err != nil {
		return err
	}
	if had {
		if password == nil || *password == "" {
			return problem.Field("password", "Isi kata sandimu dulu.")
		}
		if _, err := s.ConfirmPassword(ctx, u.ID, *password, b); err != nil {
			return err
		}
	}
	return s.DB.AsUser(ctx, u.ID, func(q *dbgen.Queries) error {
		n, err := q.SetAppPin(ctx, dbgen.SetAppPinParams{ID: u.App, UserID: u.ID, PinHash: s.pinHash(u.App, pin)})
		if err == nil && n != 1 {
			return ErrNoSession
		}
		if err != nil {
			return err
		}
		return s.event(ctx, q, u.ID, "app_pin_set", b)
	})
}

func (s Service) LogoutApp(ctx context.Context, u User) error {
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		_, err := q.EndAppSession(ctx, dbgen.EndAppSessionParams{ID: u.App, RevokedFor: ptr("logout")})
		return err
	})
}

/* Sidik jari */

// AddKey memasang kunci publik HP ini. Butuh kata sandi, karena sesudahnya HP ini bisa masuk tanpa kata sandi.
func (s Service) AddKey(ctx context.Context, u User, public, password string, b Browser) (id uuid.UUID, err error) {
	key, err := base64.RawURLEncoding.Strict().DecodeString(public)
	if err != nil || len(key) != ed25519.PublicKeySize {
		return id, problem.Field("public_key", "Kuncinya nggak kebaca. Coba lagi, ya.")
	}
	if _, err := s.ConfirmPassword(ctx, u.ID, password, b); err != nil {
		return id, err
	}
	err = s.DB.AsUser(ctx, u.ID, func(q *dbgen.Queries) error {
		device, err := q.AppDevice(ctx, dbgen.AppDeviceParams{ID: u.App, UserID: u.ID})
		if err != nil {
			return err
		}
		if id, err = q.InsertAppKey(ctx, dbgen.InsertAppKeyParams{UserID: u.ID, DeviceHash: device, Platform: b.App.Platform, DeviceName: b.App.Name, PublicKey: key}); err != nil {
			return err
		}
		if err := s.event(ctx, q, u.ID, "app_key_added", b); err != nil {
			return err
		}
		return s.notify(ctx, q, u.ID, "Masuk pakai sidik jari dinyalain", "Akun BantuUMKM kamu sekarang bisa dibuka pakai sidik jari atau wajah di "+b.App.Name+".")
	})
	if pg := new(pgconn.PgError); errors.As(err, &pg) && pg.Code == "23505" {
		err = problem.Field("public_key", "Kuncinya udah pernah dipakai. Coba lagi, ya.")
	}
	return id, err
}

func (s Service) RemoveKey(ctx context.Context, u User, b Browser) error {
	return s.DB.AsUser(ctx, u.ID, func(q *dbgen.Queries) error {
		device, err := q.AppDevice(ctx, dbgen.AppDeviceParams{ID: u.App, UserID: u.ID})
		if err != nil {
			return err
		}
		if _, err := q.EndAppKey(ctx, dbgen.EndAppKeyParams{UserID: u.ID, DeviceHash: device}); err != nil {
			return err
		}
		return s.event(ctx, q, u.ID, "app_key_removed", b)
	})
}

type Challenge struct {
	ID    uuid.UUID
	Nonce string
}

// Challenge menjawab bentuk yang sama untuk kunci yang ada dan yang tidak ada.
func (s Service) Challenge(ctx context.Context, key uuid.UUID, b Browser) (c Challenge, err error) {
	attempt, err := s.attempt(ctx, "app_key", key.String(), b.IP)
	if err != nil {
		return c, err
	}
	nonce := make([]byte, 32)
	rand.Read(nonce)
	c = Challenge{uuid.New(), base64.RawURLEncoding.EncodeToString(nonce)}
	return c, s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		// Minta tantangan bukan tebakan, jadi tidak mengurangi jatah salahnya.
		if err := q.MarkLoginSucceeded(ctx, attempt); err != nil {
			return err
		}
		_, err := q.InsertAppChallenge(ctx, dbgen.InsertAppChallengeParams{ID: c.ID, KeyID: key, Nonce: nonce})
		return err
	})
}

// SignedText adalah tulisan yang ditandatangani HP. Awalannya mencegah tanda tangan untuk hal lain dipakai masuk.
func SignedText(challenge uuid.UUID, nonce []byte) []byte {
	return []byte("bantuumkm-masuk-v1|" + challenge.String() + "|" + base64.RawURLEncoding.EncodeToString(nonce))
}

// LoginKey masuk dengan tanda tangan. Tantangannya hangus sekali dipakai, benar atau salah.
func (s Service) LoginKey(ctx context.Context, key, challenge uuid.UUID, signature string, b Browser) (g Granted, err error) {
	attempt, err := s.attempt(ctx, "app_key", key.String(), b.IP)
	if err != nil {
		return g, err
	}
	var r dbgen.TakeAppChallengeRow
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
		r, err = q.TakeAppChallenge(ctx, dbgen.TakeAppChallengeParams{ID: challenge, KeyID: key})
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return g, badKey
	}
	if err != nil {
		return g, err
	}
	sig, err := base64.RawURLEncoding.Strict().DecodeString(signature)
	// Kuncinya terikat ke HP yang mendaftarkannya, jadi kunci yang tersalin tanpa penanda HP-nya tidak berguna.
	if err != nil || b.Device == "" || !hmac.Equal(b.Device.Hash(), r.DeviceHash) || !ed25519.Verify(r.PublicKey, SignedText(challenge, r.Nonce), sig) {
		return g, badKey
	}
	err = s.DB.AsUser(ctx, r.UserID, func(q *dbgen.Queries) error {
		if err := q.MarkLoginSucceeded(ctx, attempt); err != nil {
			return err
		}
		if err := q.UseAppKey(ctx, key); err != nil {
			return err
		}
		g, err = s.openApp(ctx, q, r.UserID, b)
		return err
	})
	return g, err
}

/* HP yang masuk ke akun ini */

type Device struct {
	ID                             uuid.UUID
	Platform, Name                 string
	SeenAt                         time.Time
	SignedIn, Fingerprint, Current bool
}

func (s Service) Devices(ctx context.Context, u User) (out []Device, err error) {
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		var here []byte
		if u.App != uuid.Nil {
			if here, err = q.AppDevice(ctx, dbgen.AppDeviceParams{ID: u.App, UserID: u.ID}); err != nil {
				return err
			}
		}
		rows, err := q.ListAppDevices(ctx, u.ID)
		for _, r := range rows {
			out = append(out, Device{r.ID, r.Platform, r.Name, r.LastSeenAt, r.SignedIn, r.Fingerprint, here != nil && hmac.Equal(here, r.DeviceHash)})
		}
		return err
	})
	return out, err
}

// RemoveDevice mengeluarkan satu HP: sesi, kunci sidik jari, dan tanda kenalnya mati bersamaan.
func (s Service) RemoveDevice(ctx context.Context, u User, id uuid.UUID, b Browser) error {
	return s.DB.AsUser(ctx, u.ID, func(q *dbgen.Queries) error {
		device, err := q.AppDevice(ctx, dbgen.AppDeviceParams{ID: id, UserID: u.ID})
		if err != nil {
			return err
		}
		if err := q.EndAppDevice(ctx, dbgen.EndAppDeviceParams{UserID: u.ID, DeviceHash: device}); err != nil {
			return err
		}
		return s.event(ctx, q, u.ID, "app_device_removed", b)
	})
}

func ptr[T any](v T) *T { return &v }
