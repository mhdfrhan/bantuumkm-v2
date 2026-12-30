package identity

import (
	"context"
	"errors"
	"log/slog"
	"sync/atomic"
	"time"

	"bantuumkm/api/internal/mailer"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/secret"
)

const (
	mailTick = 2 * time.Second
	// Pengirim yang berhenti dicek lagi tiap segini. Yang jatahnya habis menunggu lebih lama.
	mailRetry, mailFull = 30 * time.Second, 10 * time.Minute
	mailBatch           = 10
)

type Postman interface {
	Check(context.Context) error
	Send(ctx context.Context, to, subject, text string) error
}

// Sender mengosongkan mail_outbox. Sebelum pengirimnya terbukti menjawab, kode lewat email tidak ditawarkan.
type Sender struct {
	DB   *db.DB
	Box  *secret.Box
	Post Postman

	up   atomic.Bool
	next time.Time
}

func (s *Sender) Ready() bool { return s.up.Load() }

func (s *Sender) Watch(ctx context.Context) {
	t := time.NewTicker(mailTick)
	defer t.Stop()
	for {
		if err := s.Work(ctx, time.Now()); err != nil && ctx.Err() == nil {
			slog.ErrorContext(ctx, "antrean surat belum bisa dibaca", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

func (s *Sender) down(ctx context.Context, now time.Time, err error) {
	wait := mailRetry
	if e := new(mailer.Error); errors.As(err, &e) && e.Full {
		wait = mailFull
	}
	s.next = now.Add(wait)
	s.up.Store(false)
	slog.ErrorContext(ctx, "pengirim email berhenti", "sebab", err)
}

// Work mengirim surat yang sudah gilirannya. Kalau pengirimnya bermasalah, sisanya tetap menunggu.
func (s *Sender) Work(ctx context.Context, now time.Time) error {
	if !s.up.Load() {
		if now.Before(s.next) {
			return nil
		}
		if err := s.Post.Check(ctx); err != nil {
			s.down(ctx, now, err)
			return nil
		}
		s.up.Store(true)
		slog.InfoContext(ctx, "pengirim email siap")
	}
	var list []dbgen.ClaimMailRow
	if err := s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) { list, err = q.ClaimMail(ctx, mailBatch); return err }); err != nil {
		return err
	}
	for _, x := range list {
		m, err := OpenMail(s.Box, x.Body)
		if err != nil {
			err = &mailer.Error{Letter: true, Step: "buka"}
		} else {
			err = s.Post.Send(ctx, m.To, m.Subject, m.Text)
		}
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if e := new(mailer.Error); err != nil && (!errors.As(err, &e) || !e.Letter) {
			// Surat ini dan sisanya otomatis dicoba lagi sesudah gilirannya lewat.
			s.down(ctx, now, err)
			return nil
		}
		if err != nil {
			slog.WarnContext(ctx, "satu surat ditolak", "surat", x.Letter, "sebab", err)
		}
		if err := s.DB.Identity(ctx, func(q *dbgen.Queries) error {
			return q.SettleMail(ctx, dbgen.SettleMailParams{Letter: x.Letter, Sent: err == nil})
		}); err != nil {
			return err
		}
	}
	return nil
}
