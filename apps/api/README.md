# Server BantuUMKM
Go, Chi, PostgreSQL, pgx, sqlc, Goose. Kontraknya [openapi.yaml](../../contracts/openapi.yaml), acuannya [Blueprint v2](../../docs/blueprint-v2/docs/05-arsitektur.md).

**Status:** Fase 1 sampai 4 lulus uji unit, HTTP, dan integrasi di PostgreSQL 18.3 sementara. Dashboard sudah memakainya untuk akun, karyawan, peran, cabang, fitur, semua halaman toko, laporan, dan absensi. Belum diuji beban, dan belum ditinjau pihak luar.

| Folder | Isi |
|---|---|
| `cmd/api`, `cmd/migrate`, `cmd/seed` | Server, migrasi, data rekaan lokal |
| `cmd/admin` | Server admin tim. `go run ./cmd/admin buat <email> <nama>` mencetak tautan undangan Admin Utama pertama |
| `cmd/backup` | Membuat, memeriksa, dan memulihkan cadangan data ke database kosong |
| `cmd/industry` | Lihat, jeda, atau jalankan lagi satu kategori usaha |
| `cmd/mail` | Lihat email yang menunggu dikirim, khusus lokal |
| `internal/api` | HTTP, sesi, CSRF, Origin. `openapi.gen.go` hasil generate |
| `internal/identity` | Daftar, sandi, sesi, kode keamanan, email, batas percobaan |
| `internal/workspace` | Pintu masuk satu ruang usaha: keanggotaan, hak, dan antrean perubahan |
| `internal/staff`, `internal/tenant` | Karyawan, undangan, peran. Usaha, cabang, fitur |
| `internal/product`, `stock`, `inventory`, `purchasing`, `sales`, `cash`, `customer` | Toko: barang, stok, belanja, kasir, kas, dan pelanggan, lihat [0007](../../docs/decisions/0007-inti-toko.md) |
| `internal/orders`, `internal/modules/industry/*` | Kerjaan sembilan kategori. Uang dan stok di `orders`, yang khas di kamar tiap kategori, lihat [0009](../../docs/decisions/0009-kerjaan-sembilan-kategori.md) |
| `internal/reporting`, `internal/attendance` | Laporan, aktivitas, dan absensi, lihat [0008](../../docs/decisions/0008-laporan-absensi-tanpa-internet.md) |
| `internal/ai` | Isi otomatis: tulisan bebas jadi isian form lewat NVIDIA NIM, lihat [0010](../../docs/decisions/0010-isi-otomatis-pakai-ai.md) |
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

## Mencoba bayar tanpa uang
Isi `PAYMENT_PROVIDER=fake` dan `PAYMENT_SIGNATURE_KEY` minimal 32 huruf, lalu buat tagihan dari dashboard. Kabar lunasnya dikirim sendiri:
~~~powershell
go run ./cmd/pay BU261225-ABC123 settlement
~~~
Selain `settlement` ada `deny`, `expire`, `cancel`, dan `refund`. Server menolak menyala kalau alamatnya bukan komputer sendiri. Aturannya di [0012](../../docs/decisions/0012-paket-dan-tagihan.md).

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

Setelah mengubah kontrak atau SQL, generate ulang dengan sqlc 1.31.1 (`sqlc generate`) dan oapi-codegen 2.9.0 (dua kali, `-config oapi.yaml` lalu `-config oapi.contract.yaml`, keduanya untuk `../../contracts/openapi.yaml`). Tipe untuk dashboard dibuat dari kontrak yang sama dengan openapi-typescript ke `packages/data/src/server.gen.ts`. Jangan mengedit hasilnya.

## Sementara
`go.mod` memaksa `puddle` 2.2.2 karena 2.2.3 belum terunduh di komputer ini. Hapus baris `replace` setelah unduhan diizinkan.
