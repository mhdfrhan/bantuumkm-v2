package identity

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/mailer"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/settings"
)

const (
	// Enam angka supaya gampang diketik. Yang menjaganya jatah menebak: lima kali tiap kode, sepuluh kali sejam tiap akun.
	codeLength    = 6
	verifyEmail   = "verify_email"
	resetPassword = "reset_password"
	// Jawaban pemulihan ditahan sampai selama ini supaya email yang terdaftar tidak ketahuan dari cepatnya jawaban.
	recoveryPad = 700 * time.Millisecond
)

// MailOff dipakai selama pengirim emailnya belum terpasang, supaya layar tidak bilang kodenya terkirim.
var MailOff = problem.New(http.StatusServiceUnavailable, "EMAIL_OFF", "Kode lewat email lagi nggak bisa dikirim.")

// Mail menunggu di mail_outbox dalam keadaan terkunci sampai diambil Sender.
type Mail struct{ To, Subject, Text string }

const mailPurpose = "mail"

// mailEnd menutup semua surat. Nama orangnya sengaja tidak disebut: surat kode bisa dikirim ke alamat siapa saja, jadi namanya bisa dipakai menitip pesan tipuan.
const mailEnd = "\n\nAda yang aneh atau butuh bantuan? Kabarin tim kami, ya.\n\n" + mailer.Contact + "\n\nSalam,\nTim BantuUMKM"

// noticeMinutes adalah umur kabar yang tidak memuat kode.
const noticeMinutes = 24 * 60

// codesOn adalah sakelar tim buat semua kode ke pelanggan. Kabar keamanan akun tetap jalan walau ini mati.
func codesOn() bool { return settings.Now().On("kode_kirim") }

func (s Service) mailOn() bool { return codesOn() && s.Mail != nil && s.Mail() }

func (s Service) send(ctx context.Context, q *dbgen.Queries, m Mail, minutes int) error {
	raw, err := json.Marshal(m)
	if err != nil {
		return err
	}
	return q.InsertMail(ctx, dbgen.InsertMailParams{SealedMessage: s.Box.Seal(mailPurpose, raw), Minutes: int32(minutes)})
}

func OpenMail(box *secret.Box, sealed []byte) (m Mail, err error) {
	raw, err := box.Open(mailPurpose, sealed)
	if err != nil {
		return m, err
	}
	return m, json.Unmarshal(raw, &m)
}

// notify memberi tahu email yang sudah dicek kalau ada perubahan penting di akunnya.
func (s Service) notify(ctx context.Context, q *dbgen.Queries, user uuid.UUID, subject, text string) error {
	u, err := q.FindUser(ctx, user)
	if err != nil || u.Email == nil || u.EmailVerifiedAt == nil {
		return err
	}
	return s.send(ctx, q, Mail{*u.Email, subject, "Halo,\n\n" + text + "\n\nKalau bukan kamu, ganti kata sandimu sekarang lewat Lupa kata sandi." + mailEnd}, noticeMinutes)
}

func (s Service) newEmailCode(ctx context.Context, q *dbgen.Queries, user uuid.UUID, purpose, email, subject, intro, stranger string) (uuid.UUID, error) {
	code, minutes := secret.Digits(codeLength), settings.Now().Int("kode_menit")
	id, err := q.InsertEmailCode(ctx, dbgen.InsertEmailCodeParams{UserID: user, Purpose: purpose, Email: email, CodeHash: s.Box.Fingerprint(purpose+":"+user.String(), code), Minutes: int32(minutes)})
	if err != nil {
		return id, err
	}
	return id, s.send(ctx, q, Mail{email, subject, "Halo,\n\n" + intro + "\n\n" + code + "\n\nKodenya berlaku " + strconv.Itoa(minutes) + " menit dan cuma bisa dipakai sekali.\n\nJangan kasih kode ini ke siapa pun. Tim BantuUMKM nggak pernah memintanya, lewat WA, telepon, atau apa pun.\n\n" + stranger + mailEnd}, minutes)
}

// checkEmailCode menyimpan percobaannya walau kodenya salah, jadi harus berjalan di transaksi sendiri.
func (s Service) checkEmailCode(ctx context.Context, user, id uuid.UUID, purpose, code string) (email string, err error) {
	var row dbgen.TryEmailCodeRow
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) (err error) {
		row, err = q.TryEmailCode(ctx, dbgen.TryEmailCodeParams{ID: id, UserID: user, Purpose: purpose})
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return "", BadCode
	}
	if err != nil {
		return "", err
	}
	if subtle.ConstantTimeCompare(row.CodeHash, s.Box.Fingerprint(purpose+":"+user.String(), strings.ReplaceAll(code, " ", ""))) != 1 {
		return "", BadCode
	}
	return row.Email, nil
}

func closeOnce(ctx context.Context, q *dbgen.Queries, id uuid.UUID) error {
	n, err := q.CloseEmailCode(ctx, id)
	if err == nil && n != 1 {
		return BadCode
	}
	return err
}

// mayAddEmail. Yang baru mendaftar tidak ditanya kata sandinya lagi, karena baru saja diketik. Sesudah sejam, atau kalau emailnya mau diganti, tetap ditanya.
// Tanpa itu, orang yang memegang HP pemiliknya bisa memasang emailnya sendiri lalu mengganti kata sandinya.
func (s Service) mayAddEmail(ctx context.Context, user uuid.UUID, password string, b Browser) error {
	if password != "" {
		_, err := s.ConfirmPassword(ctx, user, password, b)
		return err
	}
	return s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		u, err := q.FindUser(ctx, user)
		if err == nil && (!u.Fresh || u.EmailVerifiedAt != nil) {
			err = problem.Field("password", "Ketik kata sandimu dulu, ya.")
		}
		return err
	})
}

// RequestEmail mengirim kode ke email yang mau dipasang. Emailnya baru berlaku setelah kodenya dimasukkan.
func (s Service) RequestEmail(ctx context.Context, user uuid.UUID, email, password string, b Browser) (id uuid.UUID, err error) {
	if !s.mailOn() {
		return id, MailOff
	}
	if email, err = NormalizeEmail(email); err != nil {
		return id, err
	}
	if err = s.mayAddEmail(ctx, user, password, b); err != nil {
		return id, err
	}
	// Batas kedua supaya satu kotak surat tidak dibanjiri dari banyak akun.
	for _, key := range []string{user.String(), email} {
		if _, err = s.attempt(ctx, "email_code", key, b.IP); err != nil {
			return id, err
		}
	}
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		if err := q.CloseEmailCodes(ctx, dbgen.CloseEmailCodesParams{UserID: user, Purpose: verifyEmail}); err != nil {
			return err
		}
		id, err = s.newEmailCode(ctx, q, user, verifyEmail, email, "Kode cek email BantuUMKM", "Email ini mau dipasang di akun BantuUMKM, supaya kalau suatu hari kata sandinya lupa, kodenya bisa kami kirim ke sini. Masukkan kode ini di aplikasi:", "Bukan kamu yang minta? Abaikan aja surat ini. Tanpa kodenya, emailmu nggak akan terpasang di akun mana pun.")
		return err
	})
	return id, err
}

func (s Service) ConfirmEmail(ctx context.Context, user, id uuid.UUID, code string, b Browser) error {
	email, err := s.checkEmailCode(ctx, user, id, verifyEmail, code)
	if err != nil {
		return err
	}
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		if err := closeOnce(ctx, q, id); err != nil {
			return err
		}
		// Email lama dikabari sebelum diganti.
		if err := s.notify(ctx, q, user, "Email akunmu diganti", "Email akun BantuUMKM kamu baru aja diganti."); err != nil {
			return err
		}
		if _, err := q.SetEmail(ctx, dbgen.SetEmailParams{ID: user, Email: email}); err != nil {
			return err
		}
		return s.event(ctx, q, user, "email_changed", b)
	})
	if pg := new(pgconn.PgError); errors.As(err, &pg) && pg.Code == "23505" {
		return problem.Field("email", "Email ini nggak bisa dipakai. Coba email lain.")
	}
	return err
}

func pad(ctx context.Context, start time.Time) {
	t := time.NewTimer(recoveryPad - time.Since(start))
	defer t.Stop()
	select {
	case <-t.C:
	case <-ctx.Done():
	}
}

// Recover selalu menjawab sama, ada atau tidak ada akunnya.
func (s Service) Recover(ctx context.Context, email string, b Browser) (id uuid.UUID, err error) {
	if !s.mailOn() {
		return id, MailOff
	}
	if email, err = NormalizeEmail(email); err != nil {
		return id, err
	}
	defer pad(ctx, time.Now())
	if _, err = s.attempt(ctx, "email_code", email, b.IP); err != nil {
		return id, err
	}
	id = uuid.New()
	user, err := s.findByEmail(ctx, email)
	if errors.Is(err, pgx.ErrNoRows) {
		return id, nil
	}
	if err != nil {
		return id, err
	}
	err = s.DB.AsUser(ctx, user.ID, func(q *dbgen.Queries) error {
		if err := s.event(ctx, q, user.ID, "reset_requested", b); err != nil {
			return err
		}
		id, err = s.newEmailCode(ctx, q, user.ID, resetPassword, email, "Kode ganti kata sandi BantuUMKM", "Ada yang minta ganti kata sandi akun BantuUMKM kamu. Kalau itu kamu, masukkan kode ini di aplikasi buat bikin kata sandi baru:", "Bukan kamu yang minta? Abaikan aja surat ini. Kata sandimu nggak berubah selama kodenya nggak kamu kasih ke orang lain.")
		return err
	})
	return id, err
}

func (s Service) findByEmail(ctx context.Context, email string) (u dbgen.FindUserByVerifiedEmailRow, err error) {
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error { u, err = q.FindUserByVerifiedEmail(ctx, email); return err })
	return u, err
}

// proof adalah pemilik akun yang kodenya sudah terbukti benar. use memakai kodenya, dan cuma bisa berhasil sekali.
type proof struct {
	user    uuid.UUID
	phone   string
	attempt int64
	use     func(context.Context, *dbgen.Queries) error
}

// prover memeriksa satu jenis kode. Percobaannya selalu dihitung, termasuk yang cuma mau mengecek.
type prover func(context.Context, Browser) (proof, error)

// ByEmail, ByWhatsApp, dan ByHelp memilih dari mana kodenya datang.
func (s Service) ByEmail(email string, id uuid.UUID, code string) prover {
	return func(ctx context.Context, b Browser) (p proof, err error) {
		if email, err = NormalizeEmail(email); err != nil {
			return p, err
		}
		if p.attempt, err = s.attempt(ctx, resetPassword, email, b.IP); err != nil {
			return p, err
		}
		start := time.Now()
		user, err := s.findByEmail(ctx, email)
		if err == nil {
			var sent string
			// Kode yang dikirim ke email lama tidak berlaku lagi setelah emailnya diganti.
			if sent, err = s.checkEmailCode(ctx, user.ID, id, resetPassword, code); err == nil && sent != email {
				err = BadCode
			}
		} else if errors.Is(err, pgx.ErrNoRows) {
			err = BadCode
		}
		if errors.Is(err, BadCode) {
			pad(ctx, start)
		}
		p.user, p.phone = user.ID, user.PhoneE164
		p.use = func(ctx context.Context, q *dbgen.Queries) error { return closeOnce(ctx, q, id) }
		return p, err
	}
}

// CheckCode cuma memberi tahu kodenya benar atau tidak, supaya kata sandi baru ditanya belakangan. Kodenya belum terpakai, dan tetap diperiksa lagi waktu kata sandinya diganti.
func (s Service) CheckCode(ctx context.Context, prove prover, b Browser) error {
	p, err := prove(ctx, b)
	if err != nil {
		return err
	}
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.MarkLoginSucceeded(ctx, p.attempt) })
}

// ResetPassword mematikan semua sesi dan perangkat yang dikenal, lalu langsung memasukkan yang menggantinya.
func (s Service) ResetPassword(ctx context.Context, prove prover, password string, b Browser) (g Granted, err error) {
	// Kata sandi yang ditolak tidak ikut menghabiskan jatah salah kodenya.
	if err := checkPassword(password, ""); err != nil {
		return g, err
	}
	p, err := prove(ctx, b)
	if err != nil {
		return g, err
	}
	return s.replacePassword(ctx, p, password, b)
}

// replacePassword dipanggil sesudah pemilik akunnya terbukti, lalu langsung memasukkannya. Kode lain yang masih terbuka ikut mati, dari email, WA, maupun tim.
func (s Service) replacePassword(ctx context.Context, p proof, password string, b Browser) (g Granted, err error) {
	user := p.user
	if err := checkPassword(password, p.phone); err != nil {
		return g, err
	}
	hash, err := HashPassword(ctx, password)
	if err != nil {
		return g, err
	}
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		if err := p.use(ctx, q); err != nil {
			return err
		}
		if err := q.CloseEmailCodes(ctx, dbgen.CloseEmailCodesParams{UserID: user, Purpose: resetPassword}); err != nil {
			return err
		}
		if err := q.CloseWaCodes(ctx, dbgen.CloseWaCodesParams{UserID: user, Purpose: resetPassword}); err != nil {
			return err
		}
		if err := q.DropHelps(ctx, user); err != nil {
			return err
		}
		if n, err := q.SetPassword(ctx, dbgen.SetPasswordParams{ID: user, PasswordHash: hash}); err != nil || n != 1 {
			return errors.Join(err, errIfNot(n))
		}
		if err := q.RevokeUserSessions(ctx, user); err != nil {
			return err
		}
		if err := q.RevokeKnownDevices(ctx, user); err != nil {
			return err
		}
		if err := q.EndUserKeys(ctx, user); err != nil {
			return err
		}
		if err := s.event(ctx, q, user, "password_reset", b); err != nil {
			return err
		}
		if err := s.notify(ctx, q, user, "Kata sandimu diganti", "Kata sandi akun BantuUMKM kamu baru aja diganti. Semua perangkat udah dikeluarin."); err != nil {
			return err
		}
		// Browser ini baru membuktikan pemilik akunnya, jadi tidak ikut tertahan oleh percobaan orang lain di halaman masuk.
		if b.App == nil || b.Device == "" {
			b.Device = NewToken()
		}
		if err := q.SaveKnownDevice(ctx, dbgen.SaveKnownDeviceParams{TokenHash: b.Device.Hash(), UserID: user}); err != nil {
			return err
		}
		// Langsung masuk di sini saja. Semua sesi lama sudah dicabut di atas.
		if g, err = s.open(ctx, q, user, b); err != nil {
			return err
		}
		return q.MarkLoginSucceeded(ctx, p.attempt)
	})
	if err != nil {
		return Granted{}, err
	}
	return g, nil
}

func errIfNot(n int64) error {
	if n != 1 {
		return errors.New("kata sandi tidak tersimpan")
	}
	return nil
}
