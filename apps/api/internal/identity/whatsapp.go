package identity

import (
	"context"
	"crypto/subtle"
	"errors"
	"log/slog"
	"net/http"
	"net/netip"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/whatsapp"
)

const (
	verifyPhone = "verify_phone"
	testWA      = "test"
	// waWait adalah lama permintaannya menunggu pesan dari orangnya.
	waWait    = 10
	waTagSize = 8
)

// WhatsAppOff dipakai selama nomornya belum tersambung, dimatikan, atau jatah hariannya habis.
var WhatsAppOff = problem.New(http.StatusServiceUnavailable, "WHATSAPP_OFF", "Kode lewat WA lagi nggak bisa dikirim.")

var phoneProven = problem.Rule("ALREADY_PROVEN", "Nomor WA-mu udah dicek.")

// Ask adalah pesan yang harus dikirim sendiri oleh orangnya. Kita tidak pernah mengirim duluan.
type Ask struct {
	ID          uuid.UUID
	To, Message string
	Minutes     int
}

var asked = regexp.MustCompile(`(?i)(?:kode|tes) BantuUMKM:\s*([A-Z2-9]{` + strconv.Itoa(waTagSize) + `})\b`)

// waTag mengikat pesannya ke satu permintaan, jadi kode permintaan orang lain tidak ikut keluar.
func (s Service) waTag(id uuid.UUID) string { return s.Box.Derive("wa_tag", id.String(), waTagSize) }

func (s Service) ask(id uuid.UUID, to string) Ask {
	return Ask{id, to, "Minta kode BantuUMKM: " + s.waTag(id), waWait}
}

// TestMessage dipakai admin buat mencoba nomornya, dari pesan sampai balasannya.
func (s Service) TestMessage(id uuid.UUID) string { return "Tes BantuUMKM: " + s.waTag(id) }

// WhatsApp mengembalikan nomor yang siap menerima pesan, atau WhatsAppOff.
func (s Service) WhatsApp(ctx context.Context) (to string, err error) {
	if s.WA == nil || !codesOn() {
		return "", WhatsAppOff
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		c, err := q.ReadWa(ctx)
		if err != nil {
			return err
		}
		used, err := q.CountWaDay(ctx)
		if err != nil {
			return err
		}
		if !c.Enabled || c.Link != "up" || used >= int64(settings.Now().Int("wa_hari")) {
			return WhatsAppOff
		}
		to = *c.PhoneE164
		return nil
	})
	return to, err
}

// Ways adalah jalan yang benar-benar bisa mengirim kode sekarang.
type Ways struct{ WhatsApp, Paused, Email bool }

func (s Service) Ways(ctx context.Context) (w Ways, err error) {
	w.Email = s.mailOn()
	if _, err = s.WhatsApp(ctx); err == nil {
		w.WhatsApp = true
		return w, nil
	}
	if !errors.Is(err, WhatsAppOff) || s.WA == nil || !codesOn() {
		return w, except(err, WhatsAppOff)
	}
	return w, s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		c, err := q.ReadWa(ctx)
		w.Paused = c.Enabled || c.StopReason != nil
		return err
	})
}

func except(err, skip error) error {
	if errors.Is(err, skip) {
		return nil
	}
	return err
}

// RecoverByWhatsApp selalu menjawab sama, terdaftar atau tidak, sudah dicek atau belum.
func (s Service) RecoverByWhatsApp(ctx context.Context, phone string, b Browser) (a Ask, err error) {
	if phone, err = NormalizePhone(phone); err != nil {
		return a, err
	}
	defer pad(ctx, time.Now())
	if _, err = s.attempt(ctx, "wa_request", phone, b.IP); err != nil {
		return a, err
	}
	to, err := s.WhatsApp(ctx)
	if err != nil {
		return a, err
	}
	a = s.ask(uuid.New(), to)
	user, err := s.findByProvenPhone(ctx, phone)
	if errors.Is(err, pgx.ErrNoRows) {
		return a, nil
	}
	if err != nil {
		return a, err
	}
	return a, s.DB.AsUser(ctx, user.ID, func(q *dbgen.Queries) error {
		if err := s.event(ctx, q, user.ID, "reset_requested", b); err != nil {
			return err
		}
		return q.InsertWaCode(ctx, dbgen.InsertWaCodeParams{ID: a.ID, UserID: user.ID, Purpose: resetPassword, Phone: phone, Minutes: waWait})
	})
}

func (s Service) findByProvenPhone(ctx context.Context, phone string) (u dbgen.FindUserByProvenPhoneRow, err error) {
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error { u, err = q.FindUserByProvenPhone(ctx, phone); return err })
	return u, err
}

// checkWaCode menyimpan percobaannya walau kodenya salah, jadi harus berjalan di transaksi sendiri.
func (s Service) checkWaCode(ctx context.Context, user, id uuid.UUID, purpose, code string) (phone string, err error) {
	var row dbgen.TryWaCodeRow
	err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) (err error) {
		row, err = q.TryWaCode(ctx, dbgen.TryWaCodeParams{ID: id, UserID: user, Purpose: purpose})
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return "", BadCode
	}
	if err != nil {
		return "", err
	}
	if subtle.ConstantTimeCompare(row.CodeHash, s.waSeal(id, code)) != 1 {
		return "", BadCode
	}
	return *row.PhoneE164, nil
}

func (s Service) waSeal(id uuid.UUID, code string) []byte {
	return s.Box.Fingerprint("wa:"+id.String(), strings.ReplaceAll(code, " ", ""))
}

func closeWaOnce(ctx context.Context, q *dbgen.Queries, id uuid.UUID) error {
	n, err := q.CloseWaCode(ctx, id)
	if err == nil && n != 1 {
		return BadCode
	}
	return err
}

// ByWhatsApp cuma berlaku buat nomor yang sudah pernah dibuktikan dan masih dipakai akunnya.
func (s Service) ByWhatsApp(phone string, id uuid.UUID, code string) prover {
	return func(ctx context.Context, b Browser) (p proof, err error) {
		if phone, err = NormalizePhone(phone); err != nil {
			return p, err
		}
		if p.attempt, err = s.attempt(ctx, resetPassword, phone, b.IP); err != nil {
			return p, err
		}
		start := time.Now()
		user, err := s.findByProvenPhone(ctx, phone)
		if err == nil {
			var sent string
			if sent, err = s.checkWaCode(ctx, user.ID, id, resetPassword, code); err == nil && sent != phone {
				err = BadCode
			}
		} else if errors.Is(err, pgx.ErrNoRows) {
			err = BadCode
		}
		if errors.Is(err, BadCode) {
			pad(ctx, start)
		}
		p.user, p.phone = user.ID, phone
		p.use = func(ctx context.Context, q *dbgen.Queries) error { return closeWaOnce(ctx, q, id) }
		return p, err
	}
}

// AskPhone meminta orangnya mengirim pesan dari nomor akunnya sendiri. Nomornya tidak pernah diambil dari layar.
func (s Service) AskPhone(ctx context.Context, user uuid.UUID, b Browser) (a Ask, err error) {
	var u dbgen.FindUserRow
	if err = s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error { u, err = q.FindUser(ctx, user); return err }); err != nil {
		return a, err
	}
	if u.PhoneVerifiedAt != nil {
		return a, phoneProven
	}
	if _, err = s.attempt(ctx, "wa_request", user.String(), b.IP); err != nil {
		return a, err
	}
	to, err := s.WhatsApp(ctx)
	if err != nil {
		return a, err
	}
	a = s.ask(uuid.New(), to)
	return a, s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		if err := q.CloseWaCodes(ctx, dbgen.CloseWaCodesParams{UserID: user, Purpose: verifyPhone}); err != nil {
			return err
		}
		return q.InsertWaCode(ctx, dbgen.InsertWaCodeParams{ID: a.ID, UserID: user, Purpose: verifyPhone, Phone: u.PhoneE164, Minutes: waWait})
	})
}

func (s Service) ProvePhone(ctx context.Context, user, id uuid.UUID, code string, b Browser) error {
	phone, err := s.checkWaCode(ctx, user, id, verifyPhone, code)
	if err != nil {
		return err
	}
	return s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		if err := closeWaOnce(ctx, q, id); err != nil {
			return err
		}
		if n, err := q.ProvePhone(ctx, dbgen.ProvePhoneParams{ID: user, PhoneE164: phone}); err != nil || n != 1 {
			return errors.Join(err, BadCode)
		}
		if err := s.event(ctx, q, user, "phone_proven", b); err != nil {
			return err
		}
		return s.notify(ctx, q, user, "Nomor WA-mu udah dicek", "Mulai sekarang nomor WA akun BantuUMKM kamu bisa dipakai buat lupa kata sandi.")
	})
}

/* Kabar dari GOWA */

// HearWhatsApp menerima kabar nomor kode yang tanda tangannya sudah dicek. Pesan yang tidak punya permintaan didiamkan.
func (s Service) HearWhatsApp(ctx context.Context, e whatsapp.Event, ip netip.Addr) error {
	stop := func(reason string) error {
		slog.ErrorContext(ctx, "kode lewat WA berhenti", "reason", reason)
		return s.DB.Identity(ctx, func(q *dbgen.Queries) error {
			return errors.Join(q.WaDown(ctx), q.StopWa(ctx, dbgen.StopWaParams{Reason: reason, Until: e.Until}))
		})
	}
	switch e.Kind {
	case whatsapp.Message:
		return s.answer(ctx, e, ip)
	case whatsapp.Up:
		return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.LinkWa(ctx, dbgen.LinkWaParams{Link: "up", Phone: &e.Phone}) })
	case whatsapp.LoggedOut:
		slog.ErrorContext(ctx, "nomor WA keluar dari GOWA")
		return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.LinkWa(ctx, dbgen.LinkWaParams{Link: "empty"}) })
	case whatsapp.Down:
		return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.WaDown(ctx) })
	case whatsapp.Refused:
		return stop("refused")
	case whatsapp.Banned:
		return stop("ban")
	case whatsapp.Limited:
		return stop("limited")
	}
	return nil
}

// waRequest mencari permintaan yang cocok dengan pengirim dan isi pesannya sekaligus.
func (s Service) waRequest(ctx context.Context, e whatsapp.Event) (id uuid.UUID, purpose string, user uuid.UUID, err error) {
	m := asked.FindStringSubmatch(e.Text)
	if m == nil {
		return id, "", user, nil
	}
	match := func(x uuid.UUID, what string) {
		if subtle.ConstantTimeCompare([]byte(s.waTag(x)), []byte(strings.ToUpper(m[1]))) == 1 {
			id, purpose = x, what
		}
	}
	var u dbgen.FindUserByPhoneRow
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		tests, err := q.OpenWaTests(ctx)
		if err != nil {
			return err
		}
		for _, t := range tests {
			match(t.ID, t.Purpose)
		}
		if u, err = q.FindUserByPhone(ctx, e.Phone); errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	})
	if err != nil || purpose != "" || u.Status != "active" {
		return id, purpose, user, err
	}
	err = s.DB.AsUser(ctx, u.ID, func(q *dbgen.Queries) error {
		rows, err := q.OpenWaCodes(ctx, dbgen.OpenWaCodesParams{UserID: u.ID, Phone: e.Phone})
		for _, r := range rows {
			match(r.ID, r.Purpose)
		}
		return err
	})
	return id, purpose, u.ID, err
}

// AnswerChatTest membalas percobaan tim di nomor obrolan. mine berarti pesannya memang meminta kode atau tes, jadi jangan diteruskan ke AI.
// Kode akun tidak pernah dikirim dari nomor obrolan.
func (s Service) AnswerChatTest(ctx context.Context, wa *whatsapp.Client, e whatsapp.Event) (mine bool, err error) {
	m := asked.FindStringSubmatch(e.Text)
	if m == nil {
		return false, nil
	}
	return true, s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		tests, err := q.OpenWaTests(ctx)
		if err != nil {
			return err
		}
		for _, t := range tests {
			if subtle.ConstantTimeCompare([]byte(s.waTag(t.ID)), []byte(strings.ToUpper(m[1]))) != 1 {
				continue
			}
			won, err := q.AnswerWaCode(ctx, dbgen.AnswerWaCodeParams{ID: t.ID, Minutes: 1})
			if err != nil || won != 1 {
				return err
			}
			if _, err = q.CloseWaCode(ctx, t.ID); err != nil {
				return err
			}
			return wa.Send(ctx, e.Phone, "Nomor ini udah tersambung ke BantuUMKM. Jawaban otomatis siap dinyalain dari admin.", t.ID.String())
		}
		return nil
	})
}

func (s Service) answer(ctx context.Context, e whatsapp.Event, ip netip.Addr) error {
	id, purpose, user, err := s.waRequest(ctx, e)
	if err != nil || purpose == "" {
		return err
	}
	done, err := s.WA.Turn(ctx)
	if err != nil {
		return err
	}
	defer done()
	// Diperiksa lagi sesudah gilirannya sampai, karena nomornya bisa saja baru dimatikan. Percobaan dari tim tetap dibalas.
	if purpose != testWA {
		if _, err = s.WhatsApp(ctx); errors.Is(err, WhatsAppOff) {
			return nil
		} else if err != nil {
			return err
		}
	}
	for _, a := range [][2]string{{"wa_reply", e.Phone}, {"wa_day", ""}} {
		if _, err = s.attempt(ctx, a[0], a[1], ip); err != nil {
			if p := new(problem.Problem); errors.As(err, &p) && p.Status == http.StatusTooManyRequests {
				slog.WarnContext(ctx, "jatah balasan WA habis", "limit", a[0])
				return nil
			}
			return err
		}
	}
	code, minutes := secret.Digits(codeLength), settings.Now().Int("kode_menit")
	text := "Kode BantuUMKM kamu: " + code + "\n\nBerlaku " + strconv.Itoa(minutes) + " menit dan cuma bisa dipakai sekali. Jangan kasih ke siapa pun, tim BantuUMKM juga nggak pernah minta.\n\nKalau bukan kamu yang minta, abaikan aja."
	mine, hash := s.DB.AsUser, s.waSeal(id, code)
	if purpose == testWA {
		text, hash = "Nomor ini udah tersambung ke BantuUMKM. Kode lewat WA siap dinyalain dari admin.", nil
		mine = func(ctx context.Context, _ uuid.UUID, fn func(*dbgen.Queries) error) error {
			return s.DB.Identity(ctx, fn)
		}
	}
	var won int64
	if err = mine(ctx, user, func(q *dbgen.Queries) error {
		won, err = q.AnswerWaCode(ctx, dbgen.AnswerWaCodeParams{ID: id, CodeHash: hash, Minutes: int32(minutes)})
		return err
	}); err != nil || won != 1 {
		return err
	}
	// Dicoba dua kali dengan nomor kirim yang sama, jadi tidak mungkin sampai dua kali. Kalau tetap gagal, orangnya minta lagi dari layar.
	for range 2 {
		if err = s.WA.Send(ctx, e.Phone, text, id.String()); err == nil {
			return nil
		}
	}
	slog.ErrorContext(ctx, "balasan WA gagal dikirim", "error", err)
	return nil
}
