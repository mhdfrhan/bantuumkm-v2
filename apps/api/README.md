# Server BantuUMKM
Go, Chi, PostgreSQL, pgx, sqlc, Goose. Kontraknya [openapi.yaml](../../contracts/openapi.yaml), acuannya [Blueprint v2](../../docs/blueprint-v2/docs/05-arsitektur.md).

**Status:** T01-A, T01-B, dan T01-F lulus uji unit, HTTP, dan isolasi data di PostgreSQL 18.3 sementara. Belum tersambung ke tampilan, belum diuji beban, dan belum ditinjau pihak luar.

| Folder | Isi |
|---|---|
| `cmd/api`, `cmd/migrate`, `cmd/seed` | Server, migrasi, data rekaan lokal |
| `cmd/industry` | Lihat, jeda, atau jalankan lagi satu kategori usaha |
| `internal/api` | HTTP, sesi, CSRF, Origin. `openapi.gen.go` hasil generate |
| `internal/identity` | Sandi, sesi, batas percobaan |
| `internal/access` | Izin per cabang |
| `internal/modules/industry` | Penjaga kamar kategori. Satu folder tiap kategori, lihat [0005](../../docs/decisions/0005-kamar-kategori.md) |
| `internal/money` | Hitungan uang tanpa float, sama dengan tampilan |
| `internal/platform` | Pengaturan, nomor kirim, dan database. `dbgen` hasil generate |
| `migrations`, `queries` | SQL |
| `internal/integration` | Uji isolasi di PostgreSQL nyata |

## Menjalankan
1. Admin PostgreSQL menjalankan `infrastructure/db/roles.sql` di database kosong, lalu memasang sandi `bantu_migrator` dan `bantu_app`.
2. Isi environment sesuai [.env.example](../../.env.example). Server membaca environment langsung dan tidak membuka berkas `.env` sendiri.
3. `go run ./cmd/migrate`, lalu `go run ./cmd/seed` untuk data rekaan, lalu `go run ./cmd/api`.

Akun rekaan: pemilik toko 0812 0000 0001, kasir 0812 0000 0002, manajer 0812 0000 0003, pemilik laundry 0812 0000 0004. Sandinya dari `SEED_PASSWORD`.

## Memeriksa
~~~powershell
go vet ./... && go test ./...
~~~
~~~powershell
go vet -tags integration ./... && go test -tags integration ./internal/integration
~~~
Uji kedua butuh `TEST_DATABASE_URL` ke database kosong khusus uji, atau `TEST_EMBEDDED=1` yang menjalankan PostgreSQL 18.3 sementara. Di komputer baru, pilihan ini mengunduh sekitar 25 MB dulu. Tanpa salah satunya uji itu gagal, bukan dilewati.

Kalau aturan hitung di tampilan memang diubah, tulis ulang contohnya lalu uji lagi:
~~~powershell
node ../../packages/data/src/uji-hitungan-server.mjs --tulis && go test ./internal/money
~~~

Setelah mengubah kontrak atau SQL, generate ulang dengan sqlc 1.31.1 (`sqlc generate`) dan oapi-codegen 2.9.0 (`oapi-codegen -config oapi.yaml ../../contracts/openapi.yaml`). Jangan mengedit hasilnya.

## Sementara
`go.mod` memaksa `puddle` 2.2.2 karena 2.2.3 belum terunduh di komputer ini. Hapus baris `replace` setelah unduhan diizinkan.
