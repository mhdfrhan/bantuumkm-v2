// Perintah backup membuat, memeriksa, dan memulihkan cadangan database. Memulihkan cuma bisa ke database baru yang masih kosong.
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/signal"
	"path/filepath"
	"time"

	"bantuumkm/api/internal/platform/vault"
)

const usage = `pakai:
  backup buat
  backup cek <berkas>
  backup cek-luar            tempat di luar servernya bisa dipakai atau tidak
  backup daftar-luar
  backup ambil <berkas>      dari luar server ke BACKUP_DIR
  backup pulihkan <berkas>   tujuannya RESTORE_DATABASE_URL, harus sudah dimigrasi dan masih kosong`

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

// outside mengurus cadangan di luar server. Tidak ada perintah hapus, dan memang tidak akan dibuat.
func outside(ctx context.Context, v *vault.Vault, args []string) (bool, error) {
	list := (args[0] == "daftar-luar" || args[0] == "cek-luar") && len(args) == 1
	if !list && (args[0] != "ambil" || len(args) != 2) {
		return false, nil
	}
	o, err := vault.NewRemote(os.Getenv("BACKUP_R2_URL"), os.Getenv("BACKUP_R2_BUCKET"), os.Getenv("BACKUP_R2_ID"), os.Getenv("BACKUP_R2_SECRET"))
	if err != nil {
		return true, err
	}
	if o == nil {
		return true, errors.New("tempat cadangan di luar server belum dipasang")
	}
	if !list {
		if err = o.Fetch(ctx, v, args[1]); err != nil {
			return true, err
		}
		r, err := v.Check(args[1])
		if err != nil {
			return true, fmt.Errorf("berkasnya sudah diambil, tapi tidak bisa dibuka: %w", err)
		}
		fmt.Printf("Beres. %d tabel, %d baris, dibuat %s\n", r.Tables, r.Rows, r.Head.At.Format(time.RFC3339))
		return true, nil
	}
	if args[0] == "cek-luar" {
		if err = o.Probe(ctx, v); err != nil {
			return true, err
		}
		fmt.Println("Bisa ditulis dan dibaca lagi")
		return true, nil
	}
	rows, err := o.List(ctx)
	for _, x := range rows {
		fmt.Printf("%s  %s  %d byte\n", x.Name, x.At.Format(time.RFC3339), x.Size)
	}
	return true, err
}

func run(args []string) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if len(args) == 0 {
		return errors.New(usage)
	}
	dir := os.Getenv("BACKUP_DIR")
	if len(args) == 2 && args[0] != "ambil" {
		dir = filepath.Dir(args[1])
	}
	v, err := vault.New(os.Getenv("BACKUP_DATABASE_URL"), os.Getenv("BACKUP_KEY"), dir)
	if err != nil {
		return err
	}
	if done, err := outside(ctx, v, args); done || err != nil {
		return err
	}
	var r vault.Report
	switch {
	case args[0] == "buat" && len(args) == 1:
		name := "bantu-" + time.Now().UTC().Format("20060102-150405") + "-manual.btb"
		if r, err = v.Save(ctx, name); err == nil {
			fmt.Println(filepath.Join(dir, name))
		}
	case args[0] == "cek" && len(args) == 2:
		r, err = v.Check(filepath.Base(args[1]))
	case args[0] == "pulihkan" && len(args) == 2:
		to := os.Getenv("RESTORE_DATABASE_URL")
		if to == "" {
			return errors.New("RESTORE_DATABASE_URL belum diisi")
		}
		r, err = v.Restore(ctx, args[1], to)
	default:
		return errors.New(usage)
	}
	if err != nil {
		return err
	}
	fmt.Printf("Beres. %d tabel, %d baris, dibuat %s, sidik %s\n", r.Tables, r.Rows, r.Head.At.Format(time.RFC3339), r.Digest)
	return nil
}
