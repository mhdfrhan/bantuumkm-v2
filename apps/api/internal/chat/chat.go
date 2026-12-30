// Package chat menjawab obrolan di nomor WA yang terpisah dari nomor kode.
// Cuma membalas, tidak pernah mengirim duluan. Isi chatnya tidak disimpan dan tidak masuk log.
package chat

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/netip"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/whatsapp"
)

const (
	intro    = "Ini dijawab otomatis sama asisten BantuUMKM. Mau ngobrol sama orangnya? Tulis \"tim\".\n\n"
	textTeam = "Oke, kuterusin ke tim. Nanti dibalas di chat ini, ya. Selama nunggu, aku diam dulu."
	textMiss = "Aku belum tahu pastinya, jadi nggak mau nebak. Pertanyaannya kucatat buat tim. Kalau mau dibalas orangnya, tulis \"tim\"."
	textDown = "Aku lagi nggak bisa jawab. Pertanyaannya kucatat buat tim. Kalau mau dibalas orangnya, tulis \"tim\"."
	// work adalah waktu paling lama buat satu balasan, dari mencari bahan sampai terkirim.
	work = time.Minute
)

type Service struct {
	DB  *db.DB
	Box *secret.Box
	// WA kosong berarti penghubungnya belum dipasang.
	WA    *whatsapp.Client
	AI    *ai.Client
	Guard identity.Service
	Now   func() time.Time
	inbox *inbox
}

func New(s Service) *Service {
	s.inbox = &inbox{open: map[string]*thread{}, seen: map[string]time.Time{}}
	return &s
}

// Hear menerima kabar yang tanda tangannya sudah dicek. Jawabannya disusun belakangan, jadi GOWA tidak menunggu dan tidak mengirim ulang.
func (s *Service) Hear(ctx context.Context, e whatsapp.Event, ip netip.Addr) error {
	note := func(fn func(*dbgen.Queries) error) error { return s.DB.Identity(ctx, fn) }
	stop := func(reason string) error {
		slog.ErrorContext(ctx, "nomor obrolan berhenti", "reason", reason)
		return note(func(q *dbgen.Queries) error {
			return errors.Join(q.ChatDown(ctx), q.StopChat(ctx, dbgen.StopChatParams{Reason: reason, Until: e.Until}))
		})
	}
	switch e.Kind {
	case whatsapp.Message:
		return s.receive(ctx, e, ip)
	case whatsapp.Team:
		return note(func(q *dbgen.Queries) error { return q.QuietPerson(ctx, s.person(e.Phone)) })
	case whatsapp.Up:
		return note(func(q *dbgen.Queries) error {
			return q.LinkChat(ctx, dbgen.LinkChatParams{Link: "up", Phone: &e.Phone})
		})
	case whatsapp.LoggedOut:
		slog.ErrorContext(ctx, "nomor obrolan keluar dari GOWA")
		return note(func(q *dbgen.Queries) error { return q.LinkChat(ctx, dbgen.LinkChatParams{Link: "empty"}) })
	case whatsapp.Down:
		return note(func(q *dbgen.Queries) error { return q.ChatDown(ctx) })
	case whatsapp.Refused:
		return stop("refused")
	case whatsapp.Banned:
		return stop("ban")
	case whatsapp.Limited:
		return stop("limited")
	}
	return nil
}

func (s *Service) receive(ctx context.Context, e whatsapp.Event, ip netip.Addr) error {
	// Foto, suara, dan stiker tanpa tulisan tidak dijawab.
	if strings.TrimSpace(e.Text) == "" || !s.inbox.fresh(e.ID, s.Now()) {
		return nil
	}
	// Permintaan kode dan tes tidak pernah sampai ke AI, benar atau tidak.
	if mine, err := s.Guard.AnswerChatTest(ctx, s.WA, e); mine || err != nil {
		if err != nil {
			slog.ErrorContext(ctx, "percobaan nomor obrolan gagal dibalas", "error", err)
		}
		return nil
	}
	if ok, err := s.ready(ctx, e.Phone); err != nil || !ok {
		return err
	}
	if s.inbox.add(e.Phone, e.Text, s.Now()) {
		go s.inbox.serve(e.Phone, func(text string) {
			ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), work)
			defer cancel()
			// Satu pesan yang aneh tidak boleh mematikan servernya.
			defer func() {
				if x := recover(); x != nil {
					slog.ErrorContext(ctx, "obrolan gagal dijawab", "panic", x)
				}
			}()
			if err := s.reply(ctx, e.Phone, text, ip); err != nil {
				slog.ErrorContext(ctx, "obrolan gagal dijawab", "error", err)
			}
		})
	}
	return nil
}

func (s *Service) person(phone string) []byte { return s.Box.Fingerprint("chat_person", phone) }

// ready menjawab boleh tidaknya orang ini dibalas AI sekarang.
func (s *Service) ready(ctx context.Context, phone string) (ok bool, err error) {
	if s.WA == nil {
		return false, nil
	}
	set := settings.Now()
	if !within(s.Now(), set.Int("obrolan_mulai"), set.Int("obrolan_sampai")) {
		return false, nil
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		c, err := q.ReadChat(ctx)
		if err != nil || !c.Enabled || c.Link != "up" {
			return err
		}
		p, err := q.ReadPerson(ctx, s.person(phone))
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		ok = p.QuietUntil == nil || !p.QuietUntil.After(s.Now())
		return nil
	})
	return ok, err
}

var wib = time.FixedZone("WIB", 7*60*60)

// within menghitung jam menjawab. Sampai yang lebih kecil dari mulai berarti lewat tengah malam, dan jam yang sama berarti seharian.
func within(now time.Time, from, to int) bool {
	h := now.In(wib).Hour()
	switch {
	case from == to:
		return true
	case from < to:
		return h >= from && h < to
	}
	return h >= from || h < to
}

var askTeam = regexp.MustCompile(`(?i)^\W*(?:tim|admin|cs|operator|orang(?:nya)?|manusia)\W*$|\b(?:ngobrol|bicara|ngomong|chat|dihubungi|disambungin|sambungin|sambungkan|hubungkan|dibalas|dibales)\s+(?:(?:langsung|sama|dengan|ke|sm|dgn|oleh)\s+)*(?:tim|admin|cs|operator|orang(?:nya)?|manusia)\b`)

func (s *Service) reply(ctx context.Context, phone, text string, ip netip.Addr) error {
	if ok, err := s.ready(ctx, phone); err != nil || !ok {
		return err
	}
	// Jatahnya dihitung sebelum bertanya ke AI, jadi yang mengirim berulang-ulang juga tidak menghabiskan AI.
	for _, a := range [][2]string{{"chat_reply", phone}, {"chat_day", ""}} {
		if _, err := s.Guard.Attempt(ctx, a[0], a[1], ip); err != nil {
			if p := new(problem.Problem); errors.As(err, &p) && p.Status == http.StatusTooManyRequests {
				slog.WarnContext(ctx, "jatah balasan obrolan habis", "limit", a[0])
				return nil
			}
			return err
		}
	}
	if askTeam.MatchString(text) {
		if err := s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.InsertQuestion(ctx, question(text, "asked", &phone)) }); err != nil {
			return err
		}
		if err := s.send(ctx, phone, textTeam); err != nil {
			return err
		}
		return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.QuietPerson(ctx, s.person(phone)) })
	}
	out, reason, hello := s.think(ctx, text)
	if reason != "" {
		if err := s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.InsertQuestion(ctx, question(text, reason, nil)) }); err != nil {
			return err
		}
	}
	var known dbgen.IdentityChatPerson
	if err := s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
		if known, err = q.ReadPerson(ctx, s.person(phone)); errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	}); err != nil {
		return err
	}
	first := known.GreetedAt == nil || s.Now().Sub(*known.GreetedAt) > 24*time.Hour
	// Balasan salam sudah memperkenalkan diri.
	if first && !hello {
		out = intro + out
	}
	if err := s.send(ctx, phone, out); err != nil || !first {
		return err
	}
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.GreetPerson(ctx, s.person(phone)) })
}

// question menyamarkan tulisannya sebelum disimpan. Nomor pengirimnya cuma ikut kalau dia minta dibalas.
func question(text, reason string, phone *string) dbgen.InsertQuestionParams {
	r := []rune(ai.Hush(strings.TrimSpace(text)))
	return dbgen.InsertQuestionParams{Question: string(r[:min(len(r), ai.MaxAsk)]), Reason: reason, PhoneE164: phone}
}

// think mengembalikan jawabannya. reason diisi kalau pertanyaannya harus dibaca tim.
func (s *Service) think(ctx context.Context, text string) (answer, reason string, hello bool) {
	var facts []ai.Fact
	err := s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
		facts, err = ai.Gather(ctx, q, settings.Now())
		return err
	})
	if err == nil && !s.AI.Ready() {
		err = errors.New("kunci AI belum dipasang")
	}
	var got ai.Guided
	if err == nil {
		got, err = s.AI.Guide(ctx, facts, text)
	}
	if err != nil {
		slog.WarnContext(ctx, "obrolan tidak terjawab AI", "error", err)
		return textDown, "ai_down", false
	}
	if got.Outcome == ai.ToTeam {
		return textMiss, "unknown", false
	}
	return got.Text, "", got.Outcome == ai.Greeted
}

// send menunggu giliran, lalu mengecek lagi. Bisa saja tim baru membalas sendiri atau saklarnya baru dimatikan.
func (s *Service) send(ctx context.Context, phone, text string) error {
	done, err := s.WA.Turn(ctx)
	if err != nil {
		return err
	}
	defer done()
	if ok, err := s.ready(ctx, phone); err != nil || !ok {
		return err
	}
	// Nomor kirimnya sama, jadi yang dicoba lagi tidak sampai dua kali.
	key := uuid.NewString()
	for range 2 {
		if err = s.WA.Send(ctx, phone, text, key); err == nil {
			return nil
		}
	}
	return err
}
