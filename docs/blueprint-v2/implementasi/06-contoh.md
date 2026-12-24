# Skenario ujung ke ujung untuk demo dan E2E
Semua contoh memakai data sintetis. Gunakan sebagai acuan perilaku, bukan data produksi. Baca setiap contoh dari sudut pemilik, petugas dan pembeli. Nama hak dan persyaratan komersial dirinci di folder bisnis.

## A. Kelontong satu outlet, tanpa add-on
1. Sari mendaftar, memilih Kelontong, menjawab ya untuk timbang dan kemasan, tidak untuk grosir. Ia langsung melihat Barang, Stok, Jual dan Uang sesuai peran pemilik. Tidak ada denah meja, dapur atau jadwal.
2. Di Barang → Tambah, isi Beras, satuan stok gram, jual per kg dengan langkah 1 g. Satuan terima karung 25.000 g. Harga Rp16.000/kg. Simpan aturan di tingkat varian.
3. Di Stok → Barang masuk, terima 2 karung. Catat mutasi +50.000 g. Undang kasir hanya di outlet ini. Kasir membuka laci Rp100.000.
4. Kasir memilih Beras dan menekan 250 g. Layar menampilkan Rp4.000, bayar Rp10.000, kembali Rp6.000. Satu penjualan, satu pembayaran, satu mutasi dan nota. Saldo laci Rp104.000.
5. Pembeli juga meminta mi instan. Di transaksi lain ganti pcs ke pak. Isi pak diambil dari produk mi, bukan konfigurasi beras. Jika saldo tidak cukup, tampilkan sisa dan minta kurangi jumlah.
6. Pemilik membeli scale_link setelah memilih model yang lulus uji. Setelah pairing, tombol “Ambil berat” muncul di panel jumlah pada outlet yang dibeli. Tombol manual tetap tersedia. Saat putus koneksi timbangan kasir bisa tetap menjual.

## B. Dua kedai dan satu laundry dalam paket Tumbuh
Pemilik memiliki tenant X. Bisnis K memiliki K1 dan K2. Bisnis L memiliki L1. Tumbuh menutup kuota tiga outlet. Tambah outlet keempat harus memunculkan pilihan perubahan paket, bukan akun pemilik baru.
1. Di K1 aktifkan meja dan resep. K2 hanya bungkus. Undang koki di K1 dan penerima cucian di L1. Staf L1 ditolak jika membuka tiket K1 melalui URL.
2. Pemilik membeli kds untuk K1 dan pay_auto untuk K setelah akun merchant terverifikasi. Total berulang Rp159.000 + Rp25.000 + Rp39.000 = Rp223.000. K2 dapat memakai pembayaran setelah pemetaan rekening, tetapi tidak layar dapur premium. L1 tidak mewarisi keduanya.
3. K1 menerima dua kopi Rp23.000/gelas. Pesanan meja → kasir konfirmasi → koki memulai → stok resep keluar → siap → antar. Rp46.000 dibayar melalui satu tagihan. Uang masuk digital terlihat di pemilik. Stok dan kas tunai K2 tidak berubah.
4. Jika pelanggan membatalkan setelah minuman dibuat, catat sisa bahan terpakai. Periksa apakah uang sudah diterima sebelum memproses pengembalian. Hindari pembalikan stok otomatis atas barang terbuang.
5. Ringkasan semua outlet hanya menggabungkan metrik sejenis, berlabel periode dan waktu pembaruan. Stok beras, gram kopi dan kilogram cucian tidak dijumlahkan menjadi “total barang”.

## C. Laundry dengan pengiriman dan pesan
1. Penerima membuka Pesanan → Baru, pilih cuci setrika, 3,5 kg × Rp7.000. Jadwal lusa. DP Rp10.000. Nota memuat total Rp24.500, sisa Rp14.500 dan kode ambil.
2. Staf menekan Mulai cuci → Kering → Setrika → Siap. Status pembayaran tetap Sebagian. Jika pelanggan tidak memberikan izin pesan otomatis, cukup tampilkan salin informasi untuk disampaikan lewat kanal yang disepakati.
3. Pelanggan meminta diantar. Opsi manual selalu tersedia sesuai konfigurasi. Untuk akun dengan delivery, ambil tarif resmi. Untuk akun dengan ai_dispatch, staf boleh meminta perbandingan. Saran valid memakan satu kredit, bukan satu pemesanan.
4. Pelanggan menyetujui tarif Rp18.000 ditanggung pelanggan. Total baru Rp42.500, sisa Rp32.500. Terbitkan tagihan baru atas saldo itu. Jika ongkir dibayar langsung kepada kurir, jangan masukkan sebagai uang yang diterima laundry.
5. Setelah konfirmasi, staf memesan kurir. Jika alamat berubah, cek ulang quote. Selesai setelah serah terima terverifikasi. Tampilkan bukti dan catatan pembayaran tanpa menyebarkan alamat pada grup staf.
6. Bulan berikut pemilik menghentikan delivery. Setelah hak berakhir, riwayat dan pelacakan kiriman lama tersedia, kredit AI tersimpan, pembuatan saran kirim baru ditahan. Antar manual tetap tersedia.

## D. Salon dengan reservasi dan kunjungan
1. Manajer menyusun jadwal dua terapis. Pemilik memilih reservasi internal saja. Pelanggan menelepon, staf menahan slot dari kalender tanpa biaya add-on.
2. Setelah booking_online dibeli, pelanggan hanya melihat slot kosong. Dua permintaan pada jam sama memperebutkan satu kursi. Hanya satu boleh terkonfirmasi. Pihak lain menerima alternatif jam.
3. Pelanggan dengan paket kunjungan datang. Cek saldo dan masa berlaku. Gunakan satu kunjungan setelah layanan selesai. Retry tidak mengurangi dua kali. Bila tidak hadir, ikuti kebijakan no-show yang disetujui.
4. Jika service_plan berhenti, pemilik tidak menjual paket baru melalui fitur itu. Catat pemenuhan saldo lama hingga selesai. Terapis tidak melihat komisi rekan kerja atau data pendapatan semua cabang.

## E. Pemilik mencoba membeli fitur
- Belum kompatibel → jelaskan prasyarat, misalnya “Aktifkan nomor meja dulu”. Jangan tampilkan tombol bayar yang tidak bisa dipakai.
- Sudah dimiliki → langsung ke Atur. Sudah dibayar tetapi setup gagal → “Lanjutkan pengaturan” tanpa invoice baru.
- Pembayaran belum pasti → “Sedang diperiksa”. Setelah sukses, perbarui hak di web dan mobile. Klik dua kali atau refresh tidak menggandakan manfaat.
- Staf tanpa izin → tidak melihat katalog pembelian. Bila mencoba langsung, tampilkan “Akses ini hanya untuk pemilik”. Jangan menampilkan nomor invoice.
