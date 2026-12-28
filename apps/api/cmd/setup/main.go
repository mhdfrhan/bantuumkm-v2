// Perintah setup menyiapkan database dan akunnya di server, sebelum migrate: setup <roles.sql>
package main

import (
	"context"
	"log"
	"os"
	"time"

	"bantuumkm/api/internal/platform/setup"
)

func main() {
	if len(os.Args) != 2 {
		log.Fatal("pakai: setup <roles.sql>")
	}
	roles, err := os.ReadFile(os.Args[1])
	if err != nil {
		log.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	if err = setup.Run(ctx, os.Getenv("SETUP_DATABASE_URL"), string(roles), setup.Accounts{
		Migrator: os.Getenv("MIGRATE_DATABASE_URL"), App: os.Getenv("DATABASE_URL"), Admin: os.Getenv("ADMIN_DATABASE_URL"), Backup: os.Getenv("BACKUP_DATABASE_URL"),
	}); err != nil {
		log.Fatal(err)
	}
	log.Print("database dan akunnya siap")
}
