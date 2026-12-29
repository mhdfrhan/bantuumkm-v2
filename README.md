# BantuUMKM
**Aplikasi usaha untuk UMKM. Satu akun pemilik, banyak usaha dan cabang.**

![BantuUMKM](assets/logo/BantuUMKM-Logo.png)

Kasir cukup melihat tugas di cabangnya. Uji keberhasilan awal: satu toko yang membeli beras per karung, menjual per gram, dan tetap melayani pembeli tunai saat internet putus.

## Mulai di sini
| Untuk | Baca |
|---|---|
| Acuan produk dan teknik | **[Blueprint v2](docs/blueprint-v2/README.md)**, [peta kerja](docs/blueprint-v2/MULAI-DI-SINI.md), [10 kategori dan 57 jenis usaha](docs/blueprint-v2/KATEGORI.md) |
| Penjelasan semua fitur, paket, dan fitur tambahan | **[Semua fitur](docs/FITUR.md)** |
| Aturan kerja agent | [AGENTS.md](AGENTS.md) |
| Keputusan pemilik di luar v2 | [Arahan pemilik](docs/project/ARAHAN_PEMILIK.md) |
| Kondisi sekarang | [Status](docs/project/CURRENT_STATUS.md), [catatan kemajuan](docs/project/PROGRESS_LOG.md) |
| Rencana | [Rencana induk](docs/project/MASTER_PLAN.md), [peta server](docs/project/PETA_SERVER.md), [backlog](docs/project/BACKLOG.md), [matriks fitur](docs/project/FEATURE_MATRIX.md) |
| Hasil pemeriksaan | [Audit](docs/project/PROJECT_AUDIT.md), [perbandingan dengan v2](docs/project/GAP_ANALYSIS.md), [keamanan](docs/project/SECURITY_CHECKLIST.md) |
| Ditunda dan layanan luar | [Fitur ditunda](docs/project/DEFERRED_FEATURES.md), [persiapan layanan](docs/project/EXTERNAL_SETUP.md), [sebelum rilis](docs/project/SEBELUM_RILIS.md) |
| Keputusan teknis | [Ringkasan](docs/project/TECHNICAL_DECISIONS.md), [rincian](docs/decisions/) |
| Bahan pelengkap | [Kasir dan untung](docs/rancangan/kasir-dan-untung.md), [pendaftaran dan AI](docs/rancangan/pendaftaran.md), [alur bisnis](docs/rancangan/alur-bisnis.md), [layar kerja](docs/rancangan/layar-kerja.md), [admin](docs/rancangan/admin.md), [perangkat](docs/rancangan/tambahan-perangkat-layanan.md), [rencana bisnis](docs/rancangan/rencana-bisnis.md), [peta usaha lama](docs/rancangan/peta-usaha.md) |

## Isi repositori
| Folder | Isi | Alamat lokal |
|---|---|---|
| `apps/web` | Situs publik | http://localhost:3000 |
| `apps/dashboard` | Daftar, masuk, dashboard pemilik dan karyawan. Data contoh waktu dikembangkan, atau lewat server | http://localhost:3001 |
| `apps/admin` | Admin tim BantuUMKM. Data contoh waktu dikembangkan, atau lewat server admin | http://localhost:3002 |
| `apps/mobile` | Aplikasi HP, versi browser. Masih data contoh | http://localhost:3003 |
| `apps/api` | Server Go. Cara menjalankan di [apps/api](apps/api/README.md) | http://localhost:8080, admin di 8081 |
| `packages/ui`, `packages/data` | Komponen bersama, katalog dan data contoh | |
| `contracts` | Kontrak API dan bahan rancangan | |

## Menjalankan tampilan
~~~powershell
pnpm install
pnpm dev
~~~
Periksa dengan `pnpm typecheck`, `pnpm build`, dan `pnpm --filter @bantu/data uji`.

## Logo
| Penggunaan | Vektor | PNG |
|---|---|---|
| Logo horizontal | [SVG](assets/logo/BantuUMKM-Logo.svg) | [2400 × 592](assets/logo/BantuUMKM-Logo.png) |
| Simbol aplikasi | [SVG](assets/logo/BantuUMKM-Ikon.svg) | [1024 × 1024](assets/logo/BantuUMKM-Ikon.png) |
