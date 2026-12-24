# 05 · Arsitektur dan batas kepercayaan
Satu backend Go modular untuk seluruh klien. Website pemilik dan kasir berbagi kontrak REST versi /v1. Worker dapat dijalankan terpisah dari API dengan basis kode yang sama.

~~~mermaid
flowchart LR
  W[Next.js pemilik] --> Edge[HTTPS dan batas trafik]
  M[React Native kasir] --> Edge
  M <--> S[(SQLite lokal)]
  A[Admin terpisah] --> Gate[Gerbang akses admin]
  Gate --> API[Go API]
  Edge --> API
  P[Provider] --> V[Validasi webhook]
  V --> API
  API --> DB[(PostgreSQL utama)]
  API --> F[File privat]
  DB --> O[Outbox]
  O --> J[Go worker]
  J --> N[Notifikasi dan laporan]
~~~

## Susunan repo yang dituju
- apps/api — Go Modules. cmd/api, cmd/worker, internal/platform, internal/modules, migrations, queries. Platform menangani koneksi, konfigurasi, log dan middleware.
- apps/web dan apps/admin — Next.js + TypeScript, Tailwind, shadcn/ui. Landing dapat memakai rute publik terpisah. Admin di origin khusus.
- apps/mobile — React Native + Expo development build, TypeScript, SQLite, SecureStore dan adapter printer. Uji modul native pada perangkat nyata.
- packages/api-client dan design-tokens — tipe hasil OpenAPI dan token desain bersama. pnpm workspace untuk TS. Go memakai toolchain sendiri.
- contracts/openapi.yaml, docs, assets/logo, infrastructure. CI menguji tiap bagian terdampak.

## Pemilik data per modul
Identity mengelola sesi. Tenant mengelola bisnis dan akses. Billing mengelola hak paket. Catalog mengelola barang, jasa, satuan dan harga. Inventory memiliki mutasi. Sales mengorkestrasi penjualan. Payments memverifikasi uang. Reporting membaca proyeksi. Sync menangani pengiriman ulang. Modul industri memanggil layanan inti lewat antarmuka sempit.

Contoh: Sales meminta Inventory memposting mutasi dengan transaksi DB yang sama. Modul lain tidak menulis langsung saldo. Outbox disimpan bersama perubahan bisnis. Worker memproses laporan/notifikasi secara idempoten setelah commit. Redis opsional untuk cache atau antrean. Simpan sumber kebenaran uang dan stok di PostgreSQL.

## Deployment
Mulai dengan Docker Compose, reverse proxy Caddy dan backup di lokasi terpisah. Batasi akses jaringan DB ke aplikasi. Pisahkan lingkungan lokal, staging, produksi beserta kunci, data dan akun provider. Saat perlu HA gunakan beberapa replika API stateless dan database dengan failover teruji. Lihat [kapasitas](15-skala.md).
