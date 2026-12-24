# Produk digital · digital

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Buat pesanan → Verifikasi tujuan → Konfirmasi pembayaran → Proses → Cek hasil → Selesai

**Menu kerja** — Pesanan · Diproses · Riwayat · Lainnya

**Termasuk** — Nomor referensi, tujuan tersamarkan, harga modal dan status pemenuhan.

**Pilihan tanpa biaya tambahan** — Koneksi pemasok terpisah, penanganan gagal, bukti pemenuhan.

**Data yang diperlukan** — Jenis produk, tujuan minimal, referensi internal dan eksternal, harga, status.

Pisahkan uang diterima dari pemenuhan pemasok. Periksa status bila timeout. Jangan mengirim ulang produk sampai usaha sebelumnya dipastikan gagal. Integrasi pemasok memerlukan kontrak tersendiri.

**Contoh lintas layar** — Pembeli membayar Rp52.000 untuk pulsa Rp50.000. Pemasok belum menjawab. Tampilkan “Uang diterima, pulsa sedang diproses”. Selesaikan atau refund setelah konfirmasi.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Pulsa dan kuota · pulsa

- **Penyesuaian alur** — Konfirmasi nomor tersamarkan, nominal dan operator.
- **Dasar harga** — nominal, paket.
- **Add-on relevan** — Pembayaran otomatis (pay_auto) · Desain nota premium (brand_receipt).
- **Uji penerimaan** — Timeout pemasok tidak memicu top-up kedua.

### Voucher digital · voucher

- **Penyesuaian alur** — Alokasikan satu kode hanya kepada satu order terbayar.
- **Dasar harga** — kode, nominal.
- **Add-on relevan** — Pembayaran otomatis (pay_auto) · Katalog dan pesanan online (storefront).
- **Uji penerimaan** — Kode tidak tercetak di log dan tidak dapat dialokasikan dua kali.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
