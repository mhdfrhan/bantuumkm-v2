# 0026 · BantuUMKM berbagi server dengan proyek lain
**Tanggal:** 28 Des 2026. **Diputuskan pemilik**, supaya bisa online dulu tanpa membeli server lagi. Melengkapi [0025](0025-pemasangan-server.md). Langkahnya di [rencana online](../rancangan/rencana-online.md).

## Pilihan
- **Akun Linux sendiri dan Docker tanpa root.** Yang lolos dari kontainer cuma jadi akun biasa, tanpa sudo.
- **Pintunya berkas soket, bukan port.** Cuma akun BantuUMKM dan Caddy server yang bisa membukanya. Kalau pakai port, proyek lain di server bisa mengaku sebagai siapa saja.
- **Kemasan dibuat di GitHub**, dan cuma disimpan kalau uji saling membobolnya lolos. Server tinggal memuatnya, jadi proyek lain tidak ikut berat.
- **Satu batas buat semuanya:** RAM 1,6 GB, swap 512 MB, satu inti CPU.
- **Docker versi root dikunci** (`mask`) sebelum paketnya dipasang, supaya aturan jaringan server tidak berubah.
- Situs dan dashboard mengambil setelan lewat `ALAMAT_API_DALAM`, tidak keluar dulu ke internet.

## Yang tetap dipakai bersama
Mesin, disk, inti Linux, internet, dan Caddy di depan. Alamat pengunjung dipercaya dari Cloudflare, jadi dinding api server harus tetap cuma menerima Cloudflare.

## Kapan pindah
Waktu pengguna mulai banyak, atau sebelum menerima uang pelanggan. Pindahnya memakai cara sendiri di 0025: pasang di server baru dengan `SECRET_KEY` dan `BACKUP_KEY` yang sama, pulihkan cadangan, lalu arahkan DNS.

## Membatalkan
Hapus baris `import /etc/caddy/bantuumkm.caddy` dan muat ulang Caddy, lalu matikan layanan akun `bantuumkm`. Proyek lain tidak perlu diubah.
