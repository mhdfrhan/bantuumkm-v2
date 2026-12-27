# BantuUMKM · Panduan pengembangan v2
**Rancangan produk dan teknik • 23 Desember 2026 • Bahasa Indonesia**

![BantuUMKM](assets/logo/BantuUMKM-Logo.png)

Satu akun pemilik bisa mengelola banyak usaha dan outlet. Kasir cukup melihat tugas di cabangnya. Uji keberhasilan awal dengan satu toko yang membeli beras per karung, menjual per gram, dan tetap melayani pembeli tunai saat internet putus.

## Versi 2 · panduan cepat
**[Mulai di sini untuk AI agent](MULAI-DI-SINI.md)** · [10 kategori dan 57 subkategori](KATEGORI.md) · [Contoh E2E](implementasi/06-contoh.md)

| Keputusan | Acuan |
|---|---|
| Apa yang aktif, gratis dan tambahan? | [Alur dan menu](implementasi/01-tampilan.md), [status](implementasi/02-state.md), [lokasi dan izin](bisnis/06-lokasi.md) |
| Apa yang dijual dan berapa? | [25 add-on](bisnis/01-addon.md), [harga & simulasi](bisnis/02-harga.md), [aturan pemberian hak](bisnis/03-hak.md) |
| Bagaimana integrasinya? | [Dua jalur pembayaran](bisnis/04-pembayaran.md), [pengiriman dan AI](bisnis/05-pengiriman-ai.md) |
| Apa yang dibangun agent? | [ERD dan API tambahan](implementasi/03-data-api.md), [backlog](implementasi/04-aturan-agent.md), [uji v2](implementasi/05-uji.md) |
| Apa yang bisa dibaca mesin? | [Penjelasan JSON](data/README.md), [template](data/templates.json), [SKU](data/addons.json), [hak fitur](data/rules.json), [contoh tagihan](data/examples.json), [pemeriksa](tools/validate.py) |

Folder usaha adalah rincian kategori, bisnis menentukan kontrak komersial, dan implementasi menjabarkan perilaku. Dokumen 01–18 di bawah tetap menjadi fondasi. Untuk harga dan siklus pembelian prioritaskan bisnis/02 dan 03. Untuk rute tambahan prioritaskan implementasi/03. Saat menemukan konflik izin, pilih penolakan paling aman dan laporkan.

## Fondasi produk dan teknologi
Ekstrak folder ini ke akar proyek baru. Untuk proyek lama, gabungkan aturan [AGENTS.md](AGENTS.md) dengan aturan yang sudah ada. Paket ini berisi spesifikasi dan aset. Belum ada aplikasi, migrasi yang bisa dijalankan, atau hasil audit.

| Saat mengerjakan | Baca |
|---|---|
| Semua tugas | [Aturan agent](AGENTS.md), [Produk & tahapan](docs/01-produk.md), [Hak akses](docs/03-akses.md), [Keamanan](docs/04-keamanan.md) |
| Alur dan menu | [Alur utama](docs/02-alur.md), [Modul usaha](docs/10-modul.md) |
| API dan data | [Arsitektur](docs/05-arsitektur.md), [Database](docs/06-data.md), [Go & API](docs/07-api.md) |
| Uang dan stok | [Transaksi](docs/08-transaksi.md), [Sinkronisasi](docs/09-offline.md) |
| Antarmuka | [Aplikasi kasir](docs/11-mobile.md), [Web & admin](docs/12-web.md), [Desain & bahasa](docs/13-desain.md) |
| Operasi | [Performa & SEO](docs/14-performa.md), [10.000 UMKM](docs/15-skala.md), [Pemulihan](docs/16-operasi.md) |
| Sebelum rilis | [Uji penerimaan](docs/17-uji.md), [Keputusan & referensi](docs/18-keputusan.md) |

## Contoh tugas pertama untuk agent
> Baca AGENTS.md dan dokumen untuk tugas API. Kerjakan P0 dari 01-produk. Gunakan data sintetis dua tenant dan dua outlet. Buat kontrak GET /v1/me, migrasi minimum, aturan akses, dan tes integrasi PostgreSQL. Tunjukkan bahwa pengguna A tidak bisa membaca outlet B. Laporkan perubahan, perintah yang benar-benar dijalankan dan risiko tersisa. Jangan mengerjakan P1 dulu.

## Logo transparan
| Penggunaan | Vektor | PNG |
|---|---|---|
| Logo horizontal | [SVG](assets/logo/BantuUMKM-Logo.svg) | [2400 × 592](assets/logo/BantuUMKM-Logo.png) |
| Simbol aplikasi | [SVG](assets/logo/BantuUMKM-Ikon.svg) | [1024 × 1024](assets/logo/BantuUMKM-Ikon.png) |

Gunakan master SVG pada permukaan terang. Uji pemotongan ikon sesuai platform sebelum publikasi.
