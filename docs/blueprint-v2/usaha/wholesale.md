# Grosir & distribusi · wholesale

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Pesan → Periksa batas kredit → Alokasikan stok → Kirim → Terima → Tagih → Lunas

**Menu kerja** — Pesanan · Gudang · Tagihan · Lainnya

**Termasuk** — Harga bertingkat, konversi, surat jalan, kirim parsial, piutang dan jatuh tempo.

**Pilihan tanpa biaya tambahan** — Limit pelanggan, gudang, sales dan persetujuan potongan.

**Data yang diperlukan** — Pelanggan, batas kredit, tingkat harga, satuan, lokasi, jatuh tempo.

Sales membuat order. Manajer menangani batas terlampaui. Gudang mencatat barang aktual. Keuangan mencocokkan cicilan dengan faktur. Penjualan sesuai barang diserahkan.

**Contoh lintas layar** — Pesan 10 dus, kirim 6 kemudian 4. Buka sisa 4 tanpa menggandakan tagihan. Setelah pembayaran Rp400.000 untuk faktur Rp600.000, tampilkan sisa Rp200.000.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Grosir sembako · grocery_wh

- **Penyesuaian alur** — Tentukan ambang per produk, harga berjenjang dan konversi.
- **Dasar harga** — dus, karung.
- **Add-on relevan** — Stok lanjutan (advanced_stock) · Kurir terhubung (delivery).
- **Uji penerimaan** — Ambang 10 dus tidak diberikan untuk 9 dus kecuali aturan setara satuan terpenuhi.

### Agen minuman · drink

- **Penyesuaian alur** — Pisahkan peti dan botol yang harus kembali, catat jaminan.
- **Dasar harga** — krat, botol.
- **Add-on relevan** — Kurir terhubung (delivery) · Analisis lanjutan (reports_plus).
- **Uji penerimaan** — Peti yang dikembalikan mengurangi titipan tanpa mengubah penjualan minuman.

### Pemasok restoran · b2b

- **Penyesuaian alur** — Jadwal rutin, berat aktual, menu pengganti berdasarkan konfirmasi.
- **Dasar harga** — kg, lot.
- **Add-on relevan** — Kurir terhubung (delivery) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — Pesan 10 kg namun diterima 9,8 kg, tagihan memakai kuantitas yang diterima sesuai akad.

### Distributor umum · distributor

- **Penyesuaian alur** — Daftar muat, sales, area pengiriman dan tagihan per toko.
- **Dasar harga** — karton, satuan.
- **Add-on relevan** — Komisi otomatis (commission) · Stok lanjutan (advanced_stock).
- **Uji penerimaan** — Satu pelanggan membayar dua faktur dengan alokasi eksplisit tanpa bayar ganda.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
