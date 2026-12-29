# Katalog add-on · usulan untuk pengujian

Seluruh harga dalam rupiah. SKU adalah kode tetap. Biaya provider terpisah kecuali kredit yang sudah termasuk konsumsi sesuai penawaran. Belum ada SKU yang otomatis tersedia untuk pembelian. Gunakan daftar rilis dan tabel keputusan.

[Aturan jual](02-harga.md) · [Hak dan siklus hidup](03-hak.md) · [Data katalog](../data/addons.json)

Prasyarat online berarti tersedia koneksi. customers, staff, reports, receipt dan support adalah kemampuan dasar. inventory, weight, kitchen, table dan booking mengikuti konfigurasi. Kode SKU lain menandakan add-on induk yang harus aktif.

## Berlangganan per bulan

### Pembayaran otomatis · pay_auto

**Rp39.000 / usaha** · Prasyarat: online.

- Pengguna: Kasir menerima tagihan QR dinamis atau tautan dan memeriksa status.
- Hasil: Konfirmasi dan pencocokan otomatis per pesanan.
- Bila berhenti atau habis: Hentikan tagihan baru, proses tagihan lama, sengketa dan refund.

### Kurir terhubung · delivery

**Rp29.000 / usaha** · Prasyarat: online.

- Pengguna: Staf meminta ongkir lalu memesan penjemputan.
- Hasil: Pilihan layanan, resi dan pelacakan.
- Bila berhenti atau habis: Hanya lacak dan tangani kiriman berjalan.

### Pesan WhatsApp otomatis · wa_auto

**Rp25.000 / usaha** · Prasyarat: online.

- Pengguna: Pemilik menyusun aturan pesan untuk pelanggan yang setuju.
- Hasil: Antrean, riwayat, batas pengeluaran dan status pengiriman.
- Bila berhenti atau habis: Jeda pemicu baru, sediakan bagikan manual.

### Pelanggan setia · loyalty

**Rp29.000 / usaha** · Prasyarat: customers.

- Pengguna: Kasir mencatat atau menukar poin dengan persetujuan pembeli.
- Hasil: Buku poin, hadiah dan pembalikan saat retur.
- Bila berhenti atau habis: Hentikan akrual, selesaikan kewajiban poin lama.

### Katalog dan pesanan online · storefront

**Rp39.000 / usaha** · Prasyarat: online.

- Pengguna: Pemilik menerbitkan produk terpilih dan menerima pesanan.
- Hasil: Halaman publik dan antrean masuk terpisah.
- Bila berhenti atau habis: Tutup pesanan baru, tuntaskan pesanan lama.

### Pesan dari meja · qr_order

**Rp29.000 / outlet** · Prasyarat: table.

- Pengguna: Pelanggan memindai kode meja, staf menyetujui pesanan.
- Hasil: Antrean permintaan per meja, tanpa hak kasir.
- Bila berhenti atau habis: Nonaktifkan kode, proses pesanan lama.

### Layar dapur · kds

**Rp25.000 / outlet** · Prasyarat: kitchen.

- Pengguna: Koki menandai tiket dan waktu selesai.
- Hasil: Layar per area dan urutan tiket.
- Bila berhenti atau habis: Kembali ke daftar dapur standar.

### Reservasi online · booking_online

**Rp35.000 / usaha** · Prasyarat: booking.

- Pengguna: Pelanggan memilih layanan dan slot kosong.
- Hasil: Halaman booking dan daftar permintaan.
- Bila berhenti atau habis: Tutup slot publik, kalender internal tetap aktif.

### Komisi otomatis · commission

**Rp25.000 / usaha** · Prasyarat: staff.

- Pengguna: Manajer membuat aturan komisi menurut layanan.
- Hasil: Rekap hak staf dan penyesuaian retur.
- Bila berhenti atau habis: Bekukan aturan, pertahankan hak yang sudah timbul.

### Stok lanjutan · advanced_stock

**Rp39.000 / usaha** · Prasyarat: inventory.

- Pengguna: Petugas membuat saran belanja dan permintaan persetujuan.
- Hasil: Batas per pemasok, rencana beli dan usulan pemindahan.
- Bila berhenti atau habis: Jangan hilangkan stok, batch dan dokumen lama.

### Sinkron toko online · multichannel

**Rp59.000 / usaha** · Prasyarat: inventory.

- Pengguna: Pemilik memetakan SKU dan stok cadangan antarkanal.
- Hasil: Sinkron stok dan impor pesanan ber-ID unik.
- Bila berhenti atau habis: Jeda impor, tampilkan daftar pesanan tertunda.

### Paket kunjungan · service_plan

**Rp29.000 / usaha** · Prasyarat: customers.

- Pengguna: Staf menggunakan saldo kunjungan pelanggan.
- Hasil: Buku hak dan masa berlaku paket.
- Bila berhenti atau habis: Larang penerbitan baru, layani saldo lama.

### Analisis lanjutan · reports_plus

**Rp35.000 / ruang** · Prasyarat: reports.

- Pengguna: Pemilik membuat perbandingan periode dan pengiriman berkala.
- Hasil: Laporan tersimpan dan pengiriman terbatas penerima berizin.
- Bila berhenti atau habis: Hentikan jadwal, laporan dasar dan ekspor tetap tersedia.

### Tambahan 5 staf · staff5

**Rp19.000 / ruang** · Prasyarat: staff.

- Pengguna: Pemilik menambah blok 5 staf.
- Hasil: Tambah kapasitas tanpa memberi hak otomatis.
- Bila berhenti atau habis: Pilih staf aktif sebelum turun kuota, jangan hapus riwayat.

### Tambahan 1 cabang · outlet1

**Rp59.000 / cabang** · Prasyarat: support. Paling banyak 2, bisa diganti dari admin (keputusan pemilik 27 Des 2026).

- Pengguna: Pemilik menambah jatah satu cabang.
- Hasil: Tambah kapasitas cabang di paket mana pun.
- Bila berhenti atau habis: Cabang paling baru cuma bisa dilihat, datanya tetap utuh.

## Lisensi satu kali

### Desain nota premium · brand_receipt

**Rp49.000 / usaha** · Prasyarat: receipt.

- Pengguna: Pemilik memilih tata letak dan gaya merek tambahan.
- Hasil: Lisensi tema untuk satu bisnis, cetak dan bagikan tanpa biaya per nota.
- Bila berhenti atau habis: Tetap melekat selama bisnis tersedia, fallback standar saat tak kompatibel.

### Cetak label lanjutan · labels

**Rp79.000 / usaha** · Prasyarat: inventory.

- Pengguna: Staf membuat lembar barcode dan label rak.
- Hasil: Lisensi format label dan cetak massal lokal.
- Bila berhenti atau habis: Label lama tetap dapat dibaca, simpan konfigurasi.

### Dokumen usaha khusus · documents

**Rp69.000 / usaha** · Prasyarat: receipt.

- Pengguna: Pemilik menata surat kerja, penawaran atau serah terima.
- Hasil: Lisensi tata letak tambahan, dokumen standar tetap gratis.
- Bila berhenti atau habis: Pertahankan hasil yang sudah diterbitkan.

### Koneksi timbangan · scale_link

**Rp119.000 / outlet** · Prasyarat: weight.

- Pengguna: Kasir membaca berat dari model timbangan teruji.
- Hasil: Adapter lokal satu outlet, tanpa perangkat fisik.
- Bila berhenti atau habis: Input angka manual tetap tersedia.

## Kuota prabayar

### Asisten kirim AI · ai_dispatch

**Rp15.000 / 100 saran** · Prasyarat: delivery.

- Pengguna: Staf membandingkan tawaran kurir sesuai biaya dan tenggat.
- Hasil: Rekomendasi beralasan dan draf pesan, satu kredit per saran valid.
- Bila berhenti atau habis: Pilihan manual dan riwayat tetap ada.

### Asisten pesan AI · ai_message

**Rp15.000 / 100 draf** · Prasyarat: online.

- Pengguna: Staf membuat draf pesan dari status pesanan.
- Hasil: Satu kredit per draf valid, kirim perlu konfirmasi.
- Bila berhenti atau habis: Tulis sendiri atau gunakan templat.

### Kuota pesan · wa_credits

**Rp49.000 / 100 pesan** · Prasyarat: wa_auto.

- Pengguna: Satu pesan bertemplat dari aturan aktif.
- Hasil: Satu kredit per pesan diterima provider yang memenuhi tarif paket.
- Bila berhenti atau habis: Tahan pengiriman baru, simpan draf.

### Ringkasan usaha AI · ai_summary

**Rp29.000 / 50 ringkasan** · Prasyarat: online.

- Pengguna: Pemilik meminta penjelasan angka pada periode tertentu.
- Hasil: Satu kredit per ringkasan valid disertai tautan angka.
- Bila berhenti atau habis: Laporan standar tetap tersedia.

## Jasa satu kali

### Bantuan atur usaha · setup

**Rp149.000 / sesi** · Prasyarat: support.

- Pengguna: Pendamping membantu penyiapan satu usaha sampai 60 menit.
- Hasil: Satu sesi terjadwal, tanpa akses permanen.
- Bila berhenti atau habis: Tutup tiket dan cabut akses pendamping.

### Migrasi katalog · migration

**Rp129.000 / 1000 baris** · Prasyarat: support.

- Pengguna: Pemilik menyetujui pratinjau pemindahan data.
- Hasil: Satu batch hingga 1.000 baris dengan laporan gagal.
- Bila berhenti atau habis: Hapus file sementara sesuai retensi.
