// Perintah mail menampilkan surat yang menunggu dikirim, supaya kode dari email bisa dicoba di komputer sendiri.
// Pengirim email yang sungguhan dipasang di Fase 9.
package main

import (
	"context"
	"fmt"
	"log"
	"os"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/secret"
)

func main() {
	ctx := context.Background()
	cfg, err := pgx.ParseConfig(os.Getenv("SEED_DATABASE_URL"))
	if err != nil || os.Getenv("SEED_DATABASE_URL") == "" {
		log.Fatal("SEED_DATABASE_URL belum diisi atau tidak bisa dibaca")
	}
	if cfg.Host != "localhost" && cfg.Host != "127.0.0.1" {
		log.Fatal("surat hanya boleh dibuka di database lokal")
	}
	box, err := secret.New(os.Getenv("SECRET_KEY"))
	if err != nil {
		log.Fatal(err)
	}
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		log.Fatal("database tidak bisa dibuka")
	}
	defer conn.Close(ctx)
	rows, err := conn.Query(ctx, `SELECT sealed_message FROM identity.mail_outbox ORDER BY id DESC LIMIT 5`)
	if err != nil {
		log.Fatal(err)
	}
	var sealed []byte
	if _, err = pgx.ForEachRow(rows, []any{&sealed}, func() error {
		m, err := identity.OpenMail(box, sealed)
		if err != nil {
			return err
		}
		fmt.Printf("Ke: %s\nJudul: %s\n%s\n\n", m.To, m.Subject, m.Text)
		return nil
	}); err != nil {
		log.Fatal(err)
	}
}
