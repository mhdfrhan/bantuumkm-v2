# Makanan & minuman · fnb

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Catat pesanan → Konfirmasi → Siapkan → Siap disajikan → Serahkan → Tutup pesanan

**Menu kerja** — Pesanan · Dapur · Kas · Lainnya

**Termasuk** — Menu, varian, tambahan, catatan, tiket dapur dasar, resep sederhana.

**Pilihan tanpa biaya tambahan** — Meja, makan di tempat, bungkus, giliran, uang muka, bagi tagihan, pengantaran manual.

**Data yang diperlukan** — Menu, harga, pilihan wajib, resep per ukuran, area dapur, nomor pesanan.

Kasir boleh menagih sebelum atau sesudah masak sesuai konfigurasi. Dapur hanya melihat item dan catatan. Potong bahan saat mulai dibuat, satu kali per baris. Pembatalan setelah dibuat mencatat bahan terpakai tanpa potong kedua kali.

**Contoh lintas layar** — Kopi Rp18.000 + es krim Rp5.000, dua gelas Rp46.000. Resep 18 g kopi dan 150 ml susu per gelas memakai 36 g dan 300 ml. Topping terpisah. Retry tiket tidak menggandakan stok.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Kafe & kedai kopi · kafe

- **Penyesuaian alur** — Pilih ukuran, gula, es dan topping. Buat tiket minuman terpisah.
- **Dasar harga** — gelas, topping.
- **Add-on relevan** — Layar dapur (kds) · Pelanggan setia (loyalty).
- **Uji penerimaan** — Ukuran besar memakai resep besar. Opsi tanpa gula melewati gula.

### Restoran & rumah makan · restoran

- **Penyesuaian alur** — Buka meja, tambah beberapa putaran, pindah meja dan pecah pembayaran.
- **Dasar harga** — porsi, meja.
- **Add-on relevan** — Pesan dari meja (qr_order) · Layar dapur (kds).
- **Uji penerimaan** — Satu meja Rp120.000 dibayar Rp70.000 dan Rp50.000, baru boleh tutup setelah keduanya sah.

### Gerobak & jajanan · gerobak

- **Penyesuaian alur** — Tampilkan favorit, jumlah cepat dan antrean tanpa denah meja.
- **Dasar harga** — porsi, bungkus.
- **Add-on relevan** — Pembayaran otomatis (pay_auto) · Desain nota premium (brand_receipt).
- **Uji penerimaan** — Bayar tunai untuk dua bungkus tidak meminta nama pembeli.

### Toko roti · bakery

- **Penyesuaian alur** — Pilih hasil produksi per batch dan jam tarik produk dari etalase.
- **Dasar harga** — pcs, kotak.
- **Add-on relevan** — Katalog dan pesanan online (storefront) · Cetak label lanjutan (labels).
- **Uji penerimaan** — Penjualan roti jadi tidak memotong tepung yang sudah dicatat saat produksi.

### Katering · katering

- **Penyesuaian alur** — Tentukan tanggal acara, jumlah porsi, alamat, tenggat perubahan dan DP.
- **Dasar harga** — porsi, paket.
- **Add-on relevan** — Kurir terhubung (delivery) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — 100 porsi × Rp25.000 dikurangi DP Rp500.000 menyisakan Rp2.000.000.

### Dapur pesanan online · cloud_kitchen

- **Penyesuaian alur** — Masuk dari beberapa kanal, cek ID sumber, siapkan, panggil kurir.
- **Dasar harga** — menu, paket.
- **Add-on relevan** — Katalog dan pesanan online (storefront) · Kurir terhubung (delivery).
- **Uji penerimaan** — Pesanan ulang dari ID kanal sama hanya menghasilkan satu tiket.

### Depot air minum · depot

- **Penyesuaian alur** — Catat galon kosong diterima, galon keluar dan jaminan wadah.
- **Dasar harga** — galon, isi ulang.
- **Add-on relevan** — Kurir terhubung (delivery) · Pelanggan setia (loyalty).
- **Uji penerimaan** — Tukar dua galon tanpa membeli wadah baru tidak menagih wadah.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
