// Package ai membaca tulisan bebas jadi isian form, dan menjawab pertanyaan soal laporan. Modelnya tidak punya alat, dan isinya tidak disimpan.
// Jawaban modelnya tidak dipercaya: bentuk, nama, dan angkanya dicocokkan lagi dengan tulisan aslinya.
package ai

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/limit"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/workspace"
)

const (
	maxText     = 1000
	maxTogether = 16 // supaya AI yang lambat tidak menghabiskan tempat permintaan lain
)

type Service struct {
	DB      *db.DB
	Client  *Client
	perUser *limit.Limiter
	total   *limit.Limiter
	slots   chan struct{}
	// Buat cerita waktu daftar, sebelum orangnya punya akun.
	perIP   *limit.Limiter
	seats   chan struct{}
	signups *daily
}

func New(d *db.DB, c *Client) Service {
	return Service{DB: d, Client: c, perUser: limit.New(0.1, 5), total: limit.New(3000.0/86400, 300), slots: make(chan struct{}, maxTogether),
		perIP: limit.New(storyRefill, storyAtOnce), seats: make(chan struct{}, storySeats), signups: &daily{}}
}

var (
	off  = problem.New(http.StatusServiceUnavailable, "AI_OFF", "Isi otomatis belum dinyalain. Isi manual dulu, ya.")
	down = problem.New(http.StatusServiceUnavailable, "AI_DOWN", "AI-nya lagi nggak bisa dihubungi. Tulisanmu masih ada, jadi bisa dicoba lagi nanti. Sekarang isi manual dulu, ya.")
	busy = problem.New(http.StatusServiceUnavailable, "AI_BUSY", "AI-nya lagi ramai. Coba lagi sebentar, atau isi manual dulu.")
	used = problem.New(http.StatusTooManyRequests, "AI_LIMIT", "Jatah isi otomatis hari ini udah habis. Besok bisa lagi, sekarang isi manual dulu, ya.")
)

func (s Service) Fill(ctx context.Context, c workspace.Caller, at workspace.At, in contract.AssistRequest) (out contract.AssistResult, err error) {
	f, ok := forms[string(in.Form)]
	text := strings.TrimSpace(in.Text)
	if !ok {
		return out, problem.Field("form", "Formulirnya nggak dikenal.")
	}
	if n := utf8.RuneCountInString(text); n < 3 || n > maxText {
		return out, problem.Field("text", "Tulis dulu isinya, paling banyak 1.000 huruf.")
	}
	// Izinnya sama dengan menyimpan form itu, jadi yang tidak boleh menyimpan juga tidak bisa memakai AI-nya.
	err = workspace.OpenOutlet(ctx, s.DB, c, at, f.need, func(ctx context.Context, p *workspace.Place) error {
		if f.allowed != nil && !f.allowed(p) {
			return problem.Forbidden
		}
		if s.Client == nil || !s.Client.ready() || !settings.Now().On("ai_nyala") {
			return off
		}
		if ok, wait := s.perUser.Allow(c.User.String()); !ok {
			return problem.TooFast(wait)
		}
		if ok, _ := s.total.Allow(""); !ok {
			return busy
		}
		_, err := p.UseAI(ctx, dbgen.UseAIParams{TenantID: p.Tenant, DailyLimit: int32(settings.Now().Int("ai_batas"))})
		if errors.Is(err, pgx.ErrNoRows) {
			return used
		}
		return err
	})
	if err != nil {
		return out, err
	}
	// Database sudah dilepas sebelum menunggu AI.
	select {
	case s.slots <- struct{}{}:
		defer func() { <-s.slots }()
	default:
		return out, busy
	}
	text = redact(text)
	src := source{words: words(text), numbers: numbers(text)}
	backup, err := s.Client.ask(ctx, rules+f.rules, map[string]string{"tulisan": text}, f.schema, func(answer []byte) (err error) {
		out, err = f.read(answer, src)
		return err
	})
	if err != nil {
		return contract.AssistResult{}, down
	}
	if len(out.Items) == 0 && len(out.Areas) == 0 {
		return contract.AssistResult{}, problem.Rule("AI_EMPTY", f.empty)
	}
	out.Form, out.Backup = string(in.Form), backup
	return out, nil
}

var purchaseNeed, productNeed, tableNeed = workspace.Write(access.PurchasesWrite), workspace.Write(access.CatalogWrite), workspace.Write(access.SalesCreate)
