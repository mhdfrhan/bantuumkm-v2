// Perintah setup menyiapkan database dan akunnya di server, sebelum migrate: setup <roles.sql>
// setup tutup-uji menghitung data percobaan, dan setup tutup-uji <hitungannya> menghapusnya.
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/setup"
	"bantuumkm/api/internal/trial"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	defer cancel()
	if len(os.Args) > 1 && os.Args[1] == "tutup-uji" {
		if err := closeTrial(ctx, os.Args[2:]); err != nil {
			log.Fatal(err)
		}
		return
	}
	if len(os.Args) != 2 {
		log.Fatal("pakai: setup <roles.sql>, atau setup tutup-uji [hitungannya]")
	}
	roles, err := os.ReadFile(os.Args[1])
	if err != nil {
		log.Fatal(err)
	}
	if err = setup.Run(ctx, os.Getenv("SETUP_DATABASE_URL"), string(roles), setup.Accounts{
		Migrator: os.Getenv("MIGRATE_DATABASE_URL"), App: os.Getenv("DATABASE_URL"), Admin: os.Getenv("ADMIN_DATABASE_URL"), Backup: os.Getenv("BACKUP_DATABASE_URL"),
	}); err != nil {
		log.Fatal(err)
	}
	log.Print("database dan akunnya siap")
}

func closeTrial(ctx context.Context, args []string) error {
	if len(args) > 1 {
		return errors.New("pakai: setup tutup-uji [hitungannya]")
	}
	// Pesan aslinya tidak diteruskan, karena memuat alamat databasenya.
	boss, err := pgx.ParseConfig(os.Getenv("SETUP_DATABASE_URL"))
	if err != nil || os.Getenv("SETUP_DATABASE_URL") == "" {
		return errors.New("SETUP_DATABASE_URL belum diisi atau tidak bisa dibaca")
	}
	target, err := pgx.ParseConfig(os.Getenv("MIGRATE_DATABASE_URL"))
	if err != nil || os.Getenv("MIGRATE_DATABASE_URL") == "" || target.Host != boss.Host || target.Port != boss.Port {
		return errors.New("MIGRATE_DATABASE_URL belum diisi atau menunjuk server lain")
	}
	boss.Database = target.Database
	conn, err := pgx.ConnectConfig(ctx, boss)
	if err != nil {
		return errors.New("database tidak bisa dibuka dengan akun pengelola")
	}
	defer conn.Close(context.WithoutCancel(ctx))
	token := ""
	if len(args) == 1 {
		if token = args[0]; token == "" {
			return errors.New("hitungannya kosong")
		}
	}
	c, err := trial.Close(ctx, conn, token)
	if err != nil {
		return err
	}
	if token == "" {
		fmt.Printf("Data percobaan: %d usaha, %d akun, %d nota, %d catatan semuanya\nHITUNGAN %s\n", c.Businesses, c.People, c.Sales, c.Rows, c.Token())
		return nil
	}
	fmt.Printf("Dihapus: %d usaha, %d akun, %d nota, %d catatan semuanya\n", c.Businesses, c.People, c.Sales, c.Rows)
	return nil
}
