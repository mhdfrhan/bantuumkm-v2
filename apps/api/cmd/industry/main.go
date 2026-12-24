// Perintah industry menjeda atau menjalankan lagi satu kategori usaha. Langsung berlaku tanpa menyalakan ulang server.
//
//	go run ./cmd/industry list
//	go run ./cmd/industry pause fnb "Hitungan bahan sedang diperbaiki"
//	go run ./cmd/industry resume fnb
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/jackc/pgx/v5"
)

func main() {
	args := os.Args[1:]
	if len(args) == 0 || len(args) != map[string]int{"list": 1, "pause": 3, "resume": 2}[args[0]] {
		log.Fatal(`pakai: list, pause <kategori> "<alasan>", atau resume <kategori>`)
	}
	if os.Getenv("MIGRATE_DATABASE_URL") == "" {
		log.Fatal("MIGRATE_DATABASE_URL belum diisi")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	conn, err := pgx.Connect(ctx, os.Getenv("MIGRATE_DATABASE_URL"))
	if err != nil {
		log.Fatal("database tidak bisa dibuka")
	}
	defer conn.Close(ctx)
	if args[0] != "list" {
		sql, values := `UPDATE business_groups SET paused_at = NULL, pause_reason = NULL WHERE id = $1`, []any{args[1]}
		if args[0] == "pause" {
			sql, values = `UPDATE business_groups SET paused_at = coalesce(paused_at, now()), pause_reason = $2 WHERE id = $1`, []any{args[1], args[2]}
		}
		tag, err := conn.Exec(ctx, sql, values...)
		if err != nil {
			log.Fatal(err)
		}
		if tag.RowsAffected() != 1 {
			log.Fatal("kategori tidak dikenal: ", args[1])
		}
	}
	rows, err := conn.Query(ctx, `SELECT id, schema_version, coalesce('dijeda: ' || pause_reason, 'jalan') FROM business_groups ORDER BY id`)
	if err != nil {
		log.Fatal(err)
	}
	var id, state string
	var version int64
	if _, err = pgx.ForEachRow(rows, []any{&id, &version, &state}, func() error {
		fmt.Printf("%-11s migrasi %d  %s\n", id, version, state)
		return nil
	}); err != nil {
		log.Fatal(err)
	}
}
