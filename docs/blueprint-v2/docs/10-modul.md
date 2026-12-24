# 10 · Kategori dan fitur adaptif

Ringkasan lintas modul. Gunakan [indeks v2](../KATEGORI.md) untuk klasifikasi resmi rancangan. Retail khusus berada di bawah Retail. Produk digital memiliki alur pemenuhan sendiri.
Template mengatur istilah, beranda dan modul awal tiap bisnis. Fitur efektif = modul tersedia di versi ini ∩ hak paket ∩ konfigurasi aktif ∩ hak pengguna di outlet. Aksi juga memerlukan status objek dan perangkat yang sesuai. Kategori tidak pernah memberi hak administratif.

| Template dan contoh | Menu kerja utama | Tambahan sesuai kebutuhan |
|---|---|---|
| Retail · kelontong, buah, kain | Kasir, Barang, Stok, Pembelian | Barcode kemasan, timbang gram, meter/roll, kedaluwarsa, supplier, retur |
| Retail khusus · pakaian, elektronik | Kasir, Varian, Stok | Ukuran, warna, nomor seri, garansi |
| F&B · kedai, kafe, restoran | Pesanan, Menu, Dapur | Meja, bungkus, tambahan, resep, tiket dapur, QR menu, pisah tagihan |
| Jasa proses · laundry, percetakan | Terima pesanan, Proses, Siap diambil | Kg/pcs/m², tarif minimum, uang muka, tenggat, pengantaran |
| Reservasi · salon, barbershop | Jadwal, Antrean, Layanan | Durasi, pegawai, ruangan, komisi, cegah bentrok |
| Servis · bengkel, HP | Barang masuk, Pemeriksaan, Perbaikan | Persetujuan biaya, foto, suku cadang dan jasa satu nota |
| Rental · kamera, kendaraan | Ketersediaan, Sewa, Pengembalian | Deposit terpisah, kondisi aset, denda, perawatan |
| Grosir dan distribusi | Pesanan, Gudang, Kirim | Harga bertingkat, batas tempo, surat jalan, tagihan |
| Produksi · roti, konveksi | Bahan, Produksi, Hasil | Resep produksi, batch, produk gagal, biaya |
| Jasa umum · desain, fotografi | Layanan, Pekerjaan, Tagihan | Termin, jadwal dan persetujuan hasil |

## Contoh konfigurasi
- Pada toko tanyakan “Jual barang timbang?” dan “Beli per dus, jual satuan?”. Jawaban ya membuka pengaturan yang sesuai. Konversi tetap per produk. Timbangan manual tetap tersedia jika integrasi perangkat belum teruji.
- Laundry 3,5 kg × Rp7.000 = Rp24.500. Bayar awal Rp10.000 → sisa Rp14.500. Terima → cuci → keringkan → siap diambil → diserahkan. Pisahkan status bayar dari pengerjaan.
- Kafe bungkus tanpa meja tidak melihat denah meja. Minuman punya ukuran dan topping. Satu tiket dapur per pesanan dan revisi, retry tidak menggandakan tiket.
- Pet shop dapat menggabungkan jual barang dan reservasi grooming. Petugas grooming hanya melihat jadwal sendiri.

Saat menonaktifkan modul, periksa pekerjaan terbuka dan ketergantungan. Tawarkan penyelesaian atau arsip. Pertahankan riwayat dan kemampuan ekspor berizin. Jangan membuat tabel penjualan baru untuk tiap kategori.
