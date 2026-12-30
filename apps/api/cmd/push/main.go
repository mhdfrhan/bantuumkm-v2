// Perintah push memeriksa kunci pengirim notifikasi HP tanpa mengirim apa pun.
package main

import (
	"context"
	"errors"
	"fmt"
	"os"

	"bantuumkm/api/internal/platform/fcm"
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(args []string) error {
	if len(args) != 1 || args[0] != "cek" {
		return errors.New("pakai: push cek")
	}
	c, err := fcm.New(os.Getenv("PUSH_ACCOUNT"))
	if err != nil {
		return err
	}
	if c == nil {
		return errors.New("pengirim notifikasi belum dipasang")
	}
	if err = c.Probe(context.Background()); err != nil {
		return err
	}
	fmt.Println("Google menerima kuncinya. Proyek " + c.Project())
	return nil
}
