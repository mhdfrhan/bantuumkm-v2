// Perintah admin menjalankan server admin tim BantuUMKM. "admin buat <email> <nama>" mencetak tautan buat Admin Utama pertama. "admin masa-uji" membuka pendaftaran dan memasang poster masa uji.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/backoffice"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/pulse"
	"bantuumkm/api/internal/platform/vault"
	"bantuumkm/api/internal/whatsapp"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	if err := run(os.Args[1:]); err != nil {
		slog.Error("server admin berhenti", "error", err)
		os.Exit(1)
	}
}

func run(args []string) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	cfg, err := config.LoadAdmin()
	if err != nil {
		return err
	}
	team, err := db.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer team.Close()
	s := &backoffice.Service{DB: team, Box: cfg.App.Box, Pay: billing.NewGateways(cfg.App), Now: time.Now, AI: ai.NewClient(cfg.App.AIURL, cfg.App.AIKey), WA: whatsapp.New(cfg.App.WhatsApp), Mail: cfg.App.Mail, Photos: cfg.App.Photos != nil, Push: cfg.App.Push != nil}
	if len(args) == 1 && args[0] == "masa-uji" {
		done, err := s.OpenTrial(ctx)
		for _, x := range done {
			fmt.Println(x)
		}
		return err
	}
	if len(args) == 1 && args[0] == "masa-uji-selesai" {
		return s.EndTrial(ctx)
	}
	if len(args) > 0 {
		if len(args) < 3 || args[0] != "buat" {
			return errors.New(`pakai: admin buat <email> <nama>, atau admin masa-uji`)
		}
		token, err := s.Found(ctx, strings.Join(args[2:], " "), args[1])
		if err != nil {
			return err
		}
		for o := range cfg.Origins {
			fmt.Printf("Buka tautan ini buat bikin kata sandi dan autentikator. Berlaku tiga hari, sekali pakai:\n%s/undangan#%s\n", o, token)
			break
		}
		return nil
	}
	if cfg.App.SMTP != nil {
		s.Post = cfg.App.SMTP.Send
	} else {
		slog.Warn("email belum disambung, jadi tim tidak dikabari kalau servernya bermasalah")
	}
	app, err := db.Open(ctx, cfg.App.DatabaseURL)
	if err != nil {
		return err
	}
	defer app.Close()
	s.App = app
	if cfg.BackupURL == "" && cfg.BackupKey == "" && cfg.BackupDir == "" {
		slog.Warn("cadangan data belum disiapkan")
	} else if s.Vault, err = vault.New(cfg.BackupURL, cfg.BackupKey, cfg.BackupDir); err != nil {
		return err
	}
	if s.Outside, err = vault.NewRemote(cfg.Outside[0], cfg.Outside[1], cfg.Outside[2], cfg.Outside[3]); err != nil {
		return err
	}
	if s.Outside != nil && s.Vault == nil {
		return errors.New("BACKUP_R2_URL diisi, tapi cadangan datanya sendiri belum disiapkan")
	}
	if err = s.Prepare(ctx); err != nil {
		return err
	}
	help := api.NewAssist(cfg.App, app, industry.NewSet(app.MaxConns(), all.Modules))
	web := backoffice.Web{Service: s, Origins: cfg.Origins, Proxies: cfg.App.TrustedProxies, ClientIP: api.ClientIP, Assist: func(w http.ResponseWriter, r *http.Request, h backoffice.Helper) {
		help(w, r, api.Help{Owner: h.Owner, Tenant: h.Tenant, Name: h.Name, RequestID: w.Header().Get("X-Request-Id"), Done: h.Done})
	}}
	meter := pulse.New()
	go meter.Run(ctx, func() int { return team.Conns() + app.Conns() }, func(ctx context.Context, raw []byte) error {
		return team.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error {
			return q.InsertSample(ctx, dbgen.InsertSampleParams{Server: "admin", Data: raw})
		})
	})
	go s.Watch(ctx)
	srv := &http.Server{
		Addr: cfg.ListenAddr, Handler: meter.Watch(web.Handler()),
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 25 * time.Second, IdleTimeout: time.Minute, MaxHeaderBytes: 16 << 10,
	}
	done := make(chan error, 1)
	go func() { done <- srv.ListenAndServe() }()
	slog.Info("server admin jalan", "addr", cfg.ListenAddr)
	select {
	case err = <-done:
	case <-ctx.Done():
		grace, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		err = srv.Shutdown(grace)
	}
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}
