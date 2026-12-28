// Perintah seed mengisi dua ruang usaha rekaan. Hanya untuk database di komputer sendiri.
package main

import (
	"context"
	"log"
	"os"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/sample"
)

func main() {
	ctx := context.Background()
	cfg, err := pgx.ParseConfig(os.Getenv("SEED_DATABASE_URL"))
	if err != nil || os.Getenv("SEED_DATABASE_URL") == "" {
		log.Fatal("SEED_DATABASE_URL belum diisi atau tidak bisa dibaca")
	}
	if cfg.Host != "localhost" && cfg.Host != "127.0.0.1" {
		log.Fatal("data rekaan hanya boleh dipasang di database lokal")
	}
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		log.Fatal("database tidak bisa dibuka")
	}
	defer conn.Close(ctx)
	if err := sample.Insert(ctx, conn, os.Getenv("SEED_PASSWORD")); err != nil {
		log.Fatal(err)
	}
	if err := sample.Release(ctx, conn); err != nil {
		log.Fatal(err)
	}
	if err := sample.OpenSignup(ctx, conn); err != nil {
		log.Fatal(err)
	}
	log.Print("dua ruang usaha rekaan siap, semua jenis usaha bisa dicoba")
}
