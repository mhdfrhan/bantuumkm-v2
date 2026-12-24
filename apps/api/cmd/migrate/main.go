// Perintah migrate menambah migrasi baru. Tidak ada pilihan mundur di sini supaya data tidak terhapus tanpa sengaja.
// Kalau satu kategori gagal, kategori lain tetap diperbarui dan perintah ini berakhir dengan kode 1.
package main

import (
	"context"
	"log"
	"os"

	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/migrations"
)

func main() {
	url := os.Getenv("MIGRATE_DATABASE_URL")
	if url == "" {
		log.Fatal("MIGRATE_DATABASE_URL belum diisi")
	}
	n, err := migrations.Up(context.Background(), url, all.Modules)
	log.Printf("%d migrasi dijalankan", n)
	if err != nil {
		log.Fatal(err)
	}
}
