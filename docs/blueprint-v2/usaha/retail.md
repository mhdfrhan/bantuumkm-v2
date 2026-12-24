# Toko & perdagangan eceran · retail

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Pilih barang → Tentukan satuan → Periksa total → Bayar → Serahkan nota

**Menu kerja** — Jual · Riwayat · Kas · Lainnya

**Termasuk** — Barang, varian, penerimaan, kartu stok, kas dan retur.

**Pilihan tanpa biaya tambahan** — Timbang, kemasan, harga bertingkat, batch, nomor seri, pemasok.

**Data yang diperlukan** — SKU, satuan dasar, konversi per varian, harga per satuan, saldo awal, outlet.

Kasir menjual, petugas stok menerima, manajer mengesahkan selisih. Simpan perubahan harga sebagai versi baru. Stok keluar saat penjualan selesai. Retur rusak dipisah.

**Contoh lintas layar** — Beli dua karung 25 kg. Jual 250 g seharga Rp4.000 pada tarif Rp16.000/kg. Laci bertambah Rp4.000, sisa 49.750 g. Input 0,25 kg memberi hasil identik.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Kelontong & sembako · kelontong

- **Penyesuaian alur** — Aktifkan dus, pak, satuan dan berat untuk barang berbeda dalam satu nota.
- **Dasar harga** — gram, kg, pcs, dus.
- **Add-on relevan** — Koneksi timbangan (scale_link) · Cetak label lanjutan (labels).
- **Uji penerimaan** — Beli 5 dus isi 40. Jual 1 dus, 1 pak isi 5 dan 2 pcs. Sisa 153 pcs.

### Minimarket · minimarket

- **Penyesuaian alur** — Pindai barcode kemasan, tahan keranjang, panggil kembali saat pembeli siap.
- **Dasar harga** — pcs, pak.
- **Add-on relevan** — Cetak label lanjutan (labels) · Stok lanjutan (advanced_stock).
- **Uji penerimaan** — Pindai pak 6 botol, satu kali scan mengurangi 6 botol.

### Buah dan sayur · buah

- **Penyesuaian alur** — Pilih grade, tara wadah, catat penyusutan per lot.
- **Dasar harga** — gram, kg.
- **Add-on relevan** — Koneksi timbangan (scale_link) · Stok lanjutan (advanced_stock).
- **Uji penerimaan** — Berat 850 g termasuk wadah 50 g menagihkan 800 g.

### Kain dan tekstil · kain

- **Penyesuaian alur** — Tentukan roll, warna dan panjang yang dipotong.
- **Dasar harga** — cm, m, roll.
- **Add-on relevan** — Cetak label lanjutan (labels) · Katalog dan pesanan online (storefront).
- **Uji penerimaan** — Potong 1,75 m dari 20 m. Sisa roll 18,25 m.

### Bahan bangunan · bangunan

- **Penyesuaian alur** — Konversi per SKU, jual batang, keramik satu dus dan ongkir terpisah.
- **Dasar harga** — batang, sak, m².
- **Add-on relevan** — Kurir terhubung (delivery) · Dokumen usaha khusus (documents).
- **Uji penerimaan** — Dua dus isi 1,44 m² mencatat 2,88 m² tanpa mencampur dengan stok sak.

### Pakaian dan sepatu · fashion

- **Penyesuaian alur** — Pilih model, ukuran lalu warna. Tukar barang membuat retur dan nota pengganti.
- **Dasar harga** — pcs, pasang.
- **Add-on relevan** — Sinkron toko online (multichannel) · Cetak label lanjutan (labels).
- **Uji penerimaan** — Menjual M hitam tidak mengurangi M putih atau L hitam.

### Kosmetik · kosmetik

- **Penyesuaian alur** — Lacak warna, batch dan masa kedaluwarsa. Pilih batch layak yang paling dekat habis masa pakai.
- **Dasar harga** — pcs, set.
- **Add-on relevan** — Pelanggan setia (loyalty) · Cetak label lanjutan (labels).
- **Uji penerimaan** — Blok penjualan batch kedaluwarsa. Restok retur perlu cek kondisi.

### Elektronik & aksesori HP · elektronik

- **Penyesuaian alur** — Pindai nomor seri atau IMEI dan rekam garansi pada unit.
- **Dasar harga** — unit, pcs.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Katalog dan pesanan online (storefront).
- **Uji penerimaan** — Nomor seri keluar tidak dapat dijual ulang sebelum retur sah.

### Frozen food · frozen

- **Penyesuaian alur** — Pilih lot, berat kemasan dan tanggal habis. Catat rusak saat penyimpanan.
- **Dasar harga** — pak, kg.
- **Add-on relevan** — Kurir terhubung (delivery) · Stok lanjutan (advanced_stock).
- **Uji penerimaan** — Barang rusak membuat mutasi susut, tidak menaikkan jumlah terjual.

### Parfum isi ulang · parfum

- **Penyesuaian alur** — Tentukan volume cairan dan tipe botol, pisahkan harga botol.
- **Dasar harga** — ml, botol.
- **Add-on relevan** — Pelanggan setia (loyalty) · Cetak label lanjutan (labels).
- **Uji penerimaan** — Isi 30 ml dengan botol sendiri hanya mengurangi cairan.

### Pet shop · petshop

- **Penyesuaian alur** — Jual pakan curah dan produk, buka jadwal grooming bila dipilih.
- **Dasar harga** — kg, pcs, sesi.
- **Add-on relevan** — Reservasi online (booking_online) · Koneksi timbangan (scale_link).
- **Uji penerimaan** — Petugas grooming tidak dapat mengubah harga pakan. Booking butuh kalender aktif.

### Toko pertanian · pertanian

- **Penyesuaian alur** — Catat varietas benih, batch dan isi sak per produk.
- **Dasar harga** — sak, kg, liter.
- **Add-on relevan** — Stok lanjutan (advanced_stock) · Cetak label lanjutan (labels).
- **Uji penerimaan** — Ubah isi sak baru menjadi 20 kg tanpa mengubah histori sak lama 25 kg.

### Toko online barang fisik · online

- **Penyesuaian alur** — Cocokkan ID kanal, stok, kemas, resi dan retur.
- **Dasar harga** — pcs, paket.
- **Add-on relevan** — Sinkron toko online (multichannel) · Kurir terhubung (delivery).
- **Uji penerimaan** — Impor ulang pesanan tidak mengurangi stok dua kali. Gunakan pengiriman fisik, bukan alur pulsa.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
