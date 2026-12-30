// Perintah photos memeriksa tempat foto di R2 dan menarik semuanya balik ke database sebelum R2 dilepas.
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/signal"

	"bantuumkm/api/internal/photos"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
)

const usage = `pakai:
  photos cek             kuncinya bisa menulis, membaca, dan menghapus atau tidak
  photos tarik           semua foto balik ke database, lalu berkasnya di R2 dihapus
  photos tarik lewati    sama, tapi yang berkasnya sudah hilang dilewati`

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(args []string) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	skip := len(args) == 2 && args[0] == "tarik" && args[1] == "lewati"
	if !skip && (len(args) != 1 || (args[0] != "cek" && args[0] != "tarik")) {
		return errors.New(usage)
	}
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	if cfg.Photos == nil {
		return errors.New("tempat foto di R2 belum dipasang")
	}
	if args[0] == "cek" {
		if err = cfg.Photos.Probe(ctx); err != nil {
			return err
		}
		fmt.Println("Bisa ditulis, dibaca lagi, dan dihapus")
		return nil
	}
	// Server yang masih memindahkan bisa mengirim lagi foto yang baru saja ditarik.
	if !cfg.PhotoHold {
		return errors.New("FOTO_R2_TAHAN belum ya, jadi servernya masih memindahkan foto")
	}
	d, err := db.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer d.Close()
	b, err := photos.Mover{DB: d, Box: cfg.Box, Store: cfg.Photos, Hold: true}.Return(ctx, skip)
	if err != nil {
		return fmt.Errorf("%d foto sudah balik, lalu berhenti: %w", b.Returned, err)
	}
	fmt.Printf("%d foto balik ke database\n", b.Returned)
	if b.Lost > 0 && !skip {
		return fmt.Errorf("%d foto tidak ketemu di R2. Periksa dulu embernya benar atau tidak", b.Lost)
	}
	if b.Lost > 0 {
		fmt.Printf("%d foto tidak ketemu di R2 dan dilewati\n", b.Lost)
	}
	return nil
}
