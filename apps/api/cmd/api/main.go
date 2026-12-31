package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/orders"
	"bantuumkm/api/internal/photos"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/live"
	"bantuumkm/api/internal/platform/pulse"
	"bantuumkm/api/internal/storefront"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	if err := run(); err != nil {
		slog.Error("server berhenti", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	d, err := db.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer d.Close()
	meter := pulse.New()
	go meter.Run(ctx, d.Conns, func(ctx context.Context, raw []byte) error {
		return d.Identity(ctx, func(q *dbgen.Queries) error {
			return q.InsertSample(ctx, dbgen.InsertSampleParams{Server: "api", Data: raw})
		})
	})
	pay := billing.NewGateways(cfg)
	if err = billing.NoLeftovers(ctx, d, pay); err != nil {
		return err
	}
	// Kabar bayar yang hilang waktu server ini mati tetap ketemu.
	go billing.Service{DB: d, Pay: pay}.Watch(ctx)
	// Tanpa kunci dari Google, riwayatnya tetap jalan dan antreannya dibuang tanpa dikirim ke mana pun.
	rooms := industry.NewSet(d.MaxConns(), all.Modules)
	work := orders.Service{DB: d, Rooms: rooms, Box: cfg.Box}
	go notify.Service{DB: d, Box: cfg.Box, Send: notify.Through(cfg.Push), Peeks: storefront.Service{Box: cfg.Box}.Peeks(), Months: work.BillMonths, Arrivals: storefront.Service{DB: d, Box: cfg.Box, Orders: work}.Arrivals}.Watch(ctx)
	if cfg.SMTP != nil {
		post := &identity.Sender{DB: d, Box: cfg.Box, Post: cfg.SMTP}
		cfg.MailReady = post.Ready
		go post.Watch(ctx)
	}
	if cfg.Photos != nil {
		go photos.Mover{DB: d, Box: cfg.Box, Store: cfg.Photos, Hold: cfg.PhotoHold}.Watch(ctx)
	}
	hub := live.New()
	go hub.Run(ctx, d)
	srv := &http.Server{
		Addr: cfg.ListenAddr, Handler: meter.Watch(api.NewHandler(cfg, d, rooms, hub)),
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 20 * time.Second, IdleTimeout: time.Minute, MaxHeaderBytes: 16 << 10,
	}
	srv.RegisterOnShutdown(hub.Close)
	done := make(chan error, 1)
	go func() { done <- srv.ListenAndServe() }()
	slog.Info("server jalan", "addr", cfg.ListenAddr)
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
