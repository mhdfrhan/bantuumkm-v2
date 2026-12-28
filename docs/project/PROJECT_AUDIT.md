# Audit proyek
Tanggal: 23 Des 2026, sebelum server dibuat. Cara: membaca kode dan dokumen, menjalankan typecheck, build, dan uji yang ada. Kondisi setelahnya ada di [CURRENT_STATUS](CURRENT_STATUS.md).

## Ringkasan
Tampilan situs publik dan dashboard pemilik sudah jalan, tetapi **semua datanya tiruan di browser**. Belum ada server, database, login sungguhan, admin, atau aplikasi kasir Android. Belum ada satu pun fitur yang siap dipakai pelanggan.

| Bidang | Temuan | Nilai |
|---|---|---|
| Struktur | Monorepo pnpm: `apps/web`, `apps/dashboard`, `apps/api`, `packages/ui`, `packages/data`, `contracts` | Sesuai v2, ditambah dashboard terpisah atas arahan pemilik |
| Framework | Next.js 16.5.3, React 19.3.1, Tailwind 4, TypeScript 6.0.3, Radix/shadcn | Sesuai stack |
| Situs publik | 11 halaman | UI jadi, formulir kontak terkirim ke admin sejak 28 Des 2026 |
| Dashboard | Daftar, masuk, lupa sandi, 14 halaman berisi, sisanya “Lagi disiapin” | UI jadi, datanya tiruan |
| Routing | App Router. Dashboard memakai `/[modul]` dari peta usaha | Rapi, tetapi menunya belum memakai tab v2 |
| Design system | Token warna, tombol, isian, dialog, sheet, menu, grafik, gambar 3D di `packages/ui` | Bisa dipakai ulang |
| State | Context dan hook sendiri (`useAmbil`, `Formulir`) | TanStack Query, RHF, Zod, dan Zustand belum dipakai |
| Data tiruan | `packages/data/src/layanan-contoh.ts`, disimpan di sessionStorage, 4 usaha contoh | Terpusat di satu antarmuka `Layanan`, jadi mudah diganti |
| Backend dan API | `apps/api` hanya go.mod dan go.sum. Tidak ada OpenAPI | Belum ada |
| Database | Tidak ada migrasi. PostgreSQL dan Docker tidak terpasang di komputer ini | Belum ada |
| Login | Layar saja. Kode `123456` | Tiruan |
| Peran | Bisa diatur bebas, dijaga di layanan tiruan, 108 cek lolos | Aturannya bisa ditiru server, penjaganya belum nyata |
| Responsif | Dicek 320, 422, 768, 1024, 1440 | Belum di HP nyata, Safari, Firefox |
| Performa | Belum pernah diukur | Belum ada bukti |
| Uji | `uji-cerita.mjs`, `uji-layanan.mjs`, pemeriksa kontrak JSON | Tidak ada lint, uji komponen, E2E, atau CI |
| Git | Folder ini bukan repositori Git | Tidak ada riwayat atau cara kembali |

## Yang masih tiruan
Login, MFA, lupa sandi, AI pendaftaran, penjualan, stok, kas, laporan, karyawan, peran, dan formulir kontak. Semuanya tercatat di [SEBELUM_RILIS](SEBELUM_RILIS.md).

## Keamanan
- Tidak ada penjaga di server. Izin di browser hanya membantu tampilan.
- Header dasar sudah ada (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`). CSP belum.
- Tidak ditemukan kunci NVIDIA di dalam proyek. Kunci yang pernah dikirim lewat chat tetap harus diganti.
- Tidak ada berkas `.env`, dan `.gitignore` sudah menolaknya.

## Utang teknis
| Kode | Utang | Dampak | Ditangani di |
|---|---|---|---|
| D1 | Katalog aplikasi 20 kategori dan 129 jenis, v2 memakai 10 dan 57 | ID template di layar tidak cocok dengan server | Selesai 23 Des 2026 (FE-01) |
| D2 | Menu dashboard belum mengikuti tab v2 | Pengalaman berbeda dari rancangan | Selesai di tampilan 23 Des 2026 (FE-02) |
| D3 | Tidak ada Git dan CI | Sulit kembali kalau salah | OPS-01 |
| D4 | Tidak ada lint dan E2E | Kerusakan tampilan terlambat ketahuan | OPS-02 |
| D5 | `pratinjau/halaman-publik` masih menyimpan HTML lama | Membingungkan | OPS-03, tunggu persetujuan pemilik |
| D6 | gcc 64-bit tidak ada | `go test -race` tidak bisa jalan di sini | OPS-01 lewat CI |

## Dokumentasi
Paket v1 (`docs/01` sampai `18`) digantikan [Blueprint v2](../blueprint-v2/README.md). Arahan pemilik yang tadinya tertulis di sana pindah ke [ARAHAN_PEMILIK](ARAHAN_PEMILIK.md). Pemeriksa v2 lolos: 10 kategori, 57 template, 24 add-on, 4 contoh tagihan, tautan dalam utuh. Di Windows jalankan dengan `python -X utf8`.
