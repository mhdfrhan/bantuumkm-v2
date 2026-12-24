# Produksi sederhana · production

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Rencana → Hitung bahan → Keluarkan bahan → Proses → Periksa hasil → Masukkan stok jadi

**Menu kerja** — Produksi · Bahan · Hasil · Lainnya

**Termasuk** — Komposisi, versi resep, batch, hasil baik, susut dan biaya.

**Pilihan tanpa biaya tambahan** — Tenaga kerja, produk samping, tanggal layak jual, kemasan.

**Data yang diperlukan** — Kode batch, target, bahan aktual, biaya, hasil lolos dan rusak.

Petugas produksi mengeluarkan bahan. Manajer mengesahkan hasil. Gunakan biaya batch dibagi unit lolos untuk satu jenis hasil tanpa produk samping. Nol hasil butuh pemeriksaan kerugian.

**Contoh lintas layar** — Biaya Rp180.000, 100 dibuat, 90 lolos dan 10 rusak. Biaya per unit baik Rp2.000. Jual satu unit hanya mengurangi produk jadi.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Produksi roti · bread

- **Penyesuaian alur** — Resep tepung, telur, batch panggang dan lot barang jadi.
- **Dasar harga** — batch, pcs.
- **Add-on relevan** — Cetak label lanjutan (labels) · Stok lanjutan (advanced_stock).
- **Uji penerimaan** — Posting batch sama dua kali tetap menambah hasil sekali.

### Konveksi · garment

- **Penyesuaian alur** — Catat kain, ukuran pesanan, hasil per ukuran dan sisa potong.
- **Dasar harga** — meter, potong.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Cetak label lanjutan (labels).
- **Uji penerimaan** — Jumlah hasil S M L sama dengan total hasil lolos.

### Kerajinan · craft

- **Penyesuaian alur** — Catat komponen, jam kerja dan barang pesanan khusus.
- **Dasar harga** — unit, jam.
- **Add-on relevan** — Katalog dan pesanan online (storefront) · Dokumen usaha khusus (documents).
- **Uji penerimaan** — Revisi desain memakai versi komposisi baru tanpa menghitung ulang batch lama.

### Minuman kemasan · bottle

- **Penyesuaian alur** — Produksi cairan, isi botol, catat tutup dan kemasan.
- **Dasar harga** — liter, ml, botol.
- **Add-on relevan** — Cetak label lanjutan (labels) · Stok lanjutan (advanced_stock).
- **Uji penerimaan** — 10 liter menghasilkan paling banyak 40 botol 250 ml sebelum susut.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
