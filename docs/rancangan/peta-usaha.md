# Peta jenis usaha, modul, dan peran
> Bahan pelengkap. Acuan utama tetap [Blueprint v2](../blueprint-v2/README.md). Kalau berbeda, ikuti v2 dan [arahan pemilik](../project/ARAHAN_PEMILIK.md).

Dibuat otomatis dari [peta-usaha.json](../../contracts/peta-usaha.json) oleh [peta-usaha.mjs](../../contracts/peta-usaha.mjs). Ubah JSON-nya, lalu jalankan ulang. Kategori, jenis usaha, alur, menu, dan fitur tambahan dicocokkan otomatis dengan [data v2](../blueprint-v2/data/README.md). Status: 2026-12-23, belum diuji ke pemilik usaha.

Isi: **10 kategori, 57 subkategori, 10 pola kerja, 25 menu, 30 fitur di dalam menu, 25 fitur tambahan, 7 peran.**

## Cara kerjanya
1. Pemilik memilih **jenis usaha**, misalnya Laundry kiloan.
2. Jenis usaha menunjuk satu **pola kerja** v2. Usaha yang cara kerjanya sama memakai layar yang sama.
3. Yang aktif = menu dasar + menu pola + fitur khas jenis usaha + fitur yang dibutuhkannya.
4. Saat daftar cuma ada tiga pertanyaan per pola. Sisanya dinyalakan di menu Fitur.
5. Yang terlihat tiap orang tetap disaring lagi oleh peran dan cabangnya, sesuai [arahan pemilik](../project/ARAHAN_PEMILIK.md) dan [v2 03](../blueprint-v2/docs/03-akses.md).

## Peran
| Peran | Tugas |
|---|---|
| Pemilik | Lihat dan atur semua usaha serta cabang. |
| Manajer | Ngurus cabang yang ditugaskan. |
| Kasir | Terima uang dan jaga shift sendiri. |
| Penerima pesanan (usulan baru) | Catat pesanan, tapi nggak pegang uang. |
| Staf stok | Terima, hitung, dan pindahin barang. |
| Keuangan | Catat pengeluaran, tagihan, dan baca laporan. |
| Pelaksana | Lihat dan kerjain tugas sendiri. |

Nama jabatan mengikuti jenis usaha, tetapi haknya selalu memakai salah satu peran di atas. Koki, kapster, mekanik, guru, dan kurir memakai peran Pelaksana. Penerima pesanan ditambahkan untuk pelayan, sales, dan resepsionis yang mencatat pesanan tanpa memegang uang.

### Hak tiap peran per modul
**Atur** = semua tindakan di cakupannya. **Catat** = tambah dan ubah catatan. **Lihat** = baca saja. **Punya sendiri** = tugas atau shift sendiri. **·** = tidak terlihat. Semua peran selain pemilik dibatasi pada cabang yang ditugaskan. Bila berbeda dengan 03, ikuti 03.

| Modul | Pemilik | Manajer | Kasir | Penerima pesanan | Staf stok | Keuangan | Pelaksana |
|---|---|---|---|---|---|---|---|
| Ringkasan | Lihat | Lihat | Punya sendiri | Punya sendiri | Punya sendiri | Lihat | Punya sendiri |
| Transaksi | Atur | Atur | Punya sendiri | Punya sendiri | · | Lihat | · |
| Kas dan pembayaran | Atur | Atur | Punya sendiri | · | · | Lihat | · |
| Pengeluaran | Atur | Catat | · | · | · | Catat | · |
| Pelanggan | Atur | Catat | Catat | Catat | · | Lihat | · |
| Laporan | Atur | Lihat | · | · | · | Lihat | · |
| Karyawan dan akses | Atur | · | · | · | · | · | · |
| Absensi | Atur | Atur | Punya sendiri | Punya sendiri | Punya sendiri | Lihat | Punya sendiri |
| Komisi | Atur | Catat | Punya sendiri | Punya sendiri | Punya sendiri | Lihat | Punya sendiri |
| Toko online | Atur | Atur | Catat | Catat | · | · | · |
| Cabang dan perangkat | Atur | Lihat | · | · | · | · | · |
| Fitur | Atur | · | · | · | · | · | · |
| Pengaturan | Atur | · | · | · | · | · | · |
| Kasir | Atur | Atur | Punya sendiri | · | · | · | · |
| Barang dan layanan | Atur | Catat | Lihat | Lihat | Lihat | Lihat | · |
| Pesanan dan uang muka | Atur | Atur | Catat | Catat | · | Lihat | Punya sendiri |
| Stok barang | Atur | Atur | Lihat | Lihat | Catat | Lihat | · |
| Belanja dan supplier | Atur | Catat | · | · | Catat | Catat | · |
| Produksi | Atur | Atur | · | · | Catat | Lihat | Punya sendiri |
| Dapur | Atur | Atur | Lihat | Catat | · | · | Punya sendiri |
| Pekerjaan | Atur | Atur | Catat | Catat | · | Lihat | Punya sendiri |
| Jadwal dan booking | Atur | Atur | Catat | Catat | · | · | Punya sendiri |
| Servis | Atur | Atur | Catat | Catat | Lihat | · | Punya sendiri |
| Sewa | Atur | Atur | Catat | Catat | · | Lihat | Punya sendiri |
| Proyek | Atur | Atur | · | · | · | Lihat | Punya sendiri |

### Halaman pertama setelah masuk
| Peran | Halaman pertama |
|---|---|
| Pemilik | Ringkasan semua cabang |
| Manajer | Ringkasan cabangnya |
| Kasir | Menu kerja pertama sesuai pola, setelah buka shift |
| Penerima pesanan | Pesanan, meja, jadwal, atau penerimaan barang sesuai pola |
| Staf stok | Barang datang, atau Pindah stok bila bertugas di gudang |
| Keuangan | Ringkasan uang dan tagihan |
| Pelaksana | Tugasku hari ini |

## Stok dan gudang
| Tingkat | Arti | Jumlah subkategori |
|---|---|---:|
| Tanpa stok | Menu stok tidak muncul | 24 |
| Stok di tempat | Barang atau bahan disimpan di cabang. Modul stok aktif atau bisa dinyalakan | 33 |

## Pola kerja

### Toko & perdagangan eceran
- Alur: Pilih barang → Tentukan satuan → Periksa total → Bayar → Serahkan nota
- Menu utama: Beranda, Jual, Riwayat, Kas, Lainnya
- Pertanyaan saat daftar: Jual pakai timbangan? (Timbang per kilo); Beli per dus, jual satuan? (Banyak satuan); Ada harga grosir? (Harga grosir)
- Modul pola: Kasir; Barang dan layanan; Stok barang; Belanja dan supplier
- Jabatan: Pemilik, Kepala toko (Manajer), Kasir (Kasir), Pramuniaga (Penerima pesanan), Penjaga stok (Staf stok), Admin keuangan (Keuangan)
- Tahap backend: P1

### Makanan & minuman
- Alur: Catat pesanan → Konfirmasi → Siapkan → Siap disajikan → Serahkan → Tutup pesanan
- Menu utama: Beranda, Pesanan, Dapur, Kas, Lainnya
- Pertanyaan saat daftar: Pakai nomor meja? (Nomor meja); Mau bahan menunya ikut dihitung? (Hitung bahan menu); Ada yang minta diantar? (Alamat antar)
- Modul pola: Kasir; Barang dan layanan; Dapur; Stok barang; Belanja dan supplier
- Jabatan: Pemilik, Manajer resto (Manajer), Kasir (Kasir), Pelayan (Penerima pesanan), Koki atau barista (Pelaksana), Penjaga bahan (Staf stok), Admin keuangan (Keuangan)
- Tahap backend: P3

### Jasa pengerjaan
- Alur: Terima barang → Hitung tarif → Konfirmasi → Kerjakan → Periksa → Siap diambil → Serahkan
- Menu utama: Beranda, Pesanan, Proses, Siap diambil, Lainnya
- Pertanyaan saat daftar: Tarifnya dihitung dari berat? (Timbang per kilo); Terima uang muka? (Uang muka); Pakai tanggal selesai? (Tanggal selesai)
- Modul pola: Pekerjaan; Barang dan layanan
- Jabatan: Pemilik, Kepala cabang (Manajer), Kasir (Kasir), Penerima pesanan (Penerima pesanan), Petugas kerja (Pelaksana), Kurir (Pelaksana)
- Tahap backend: P3

### Jasa reservasi
- Alur: Pilih layanan → Cari slot → Tahan sementara → Konfirmasi → Hadir → Selesai
- Menu utama: Beranda, Jadwal, Antrean, Layanan, Lainnya
- Pertanyaan saat daftar: Pelanggan bisa pilih pegawai? (Pilih pegawai); Perlu pesan ruangan atau tempat? (Pesan ruangan); Ada yang datang langsung tanpa janji? (Antrean langsung)
- Modul pola: Jadwal dan booking; Barang dan layanan
- Jabatan: Pemilik, Manajer (Manajer), Kasir (Kasir), Resepsionis (Penerima pesanan), Kapster atau terapis (Pelaksana)
- Tahap backend: P4

### Bengkel & perbaikan
- Alur: Terima → Periksa → Ajukan biaya → Disetujui → Perbaiki → Uji → Serahkan
- Menu utama: Beranda, Pekerjaan, Suku cadang, Riwayat, Lainnya
- Pertanyaan saat daftar: Jual suku cadang juga? (Kasir); Biayanya perlu disetujui dulu? (Persetujuan biaya); Kasih garansi? (Garansi)
- Modul pola: Servis; Barang dan layanan; Stok barang; Belanja dan supplier
- Jabatan: Pemilik, Kepala bengkel (Manajer), Kasir (Kasir), Penerima servis (Penerima pesanan), Mekanik atau teknisi (Pelaksana), Penjaga suku cadang (Staf stok)
- Tahap backend: P4

### Penyewaan aset
- Alur: Cek ketersediaan → Reservasi → Serah keluar → Dipakai → Dikembalikan → Periksa → Tutup
- Menu utama: Beranda, Kalender, Keluar, Kembali, Lainnya
- Pertanyaan saat daftar: Pakai uang jaminan? (Uang jaminan); Sewanya per jam atau per hari? (Sewa per jam atau hari); Kondisi barangnya dicek? (Cek kondisi)
- Modul pola: Sewa; Barang dan layanan
- Jabatan: Pemilik, Manajer (Manajer), Kasir (Kasir), Admin sewa (Penerima pesanan), Pengecek barang (Pelaksana), Kurir (Pelaksana)
- Tahap backend: P4

### Grosir & distribusi
- Alur: Pesan → Periksa batas kredit → Alokasikan stok → Kirim → Terima → Tagih → Lunas
- Menu utama: Beranda, Pesanan, Gudang, Tagihan, Lainnya
- Pertanyaan saat daftar: Beli banyak harganya beda? (Harga grosir); Pelanggan boleh bayar tempo? (Pelanggan bayar nanti); Bisa kirim sebagian dulu? (Kirim sebagian)
- Modul pola: Pesanan dan uang muka; Barang dan layanan; Banyak satuan; Stok barang; Belanja dan supplier
- Jabatan: Pemilik, Kepala operasional (Manajer), Sales (Penerima pesanan), Kasir (Kasir), Staf gudang (Staf stok), Sopir (Pelaksana), Admin keuangan (Keuangan)
- Tahap backend: P4

### Produksi sederhana
- Alur: Rencana → Hitung bahan → Keluarkan bahan → Proses → Periksa hasil → Masukkan stok jadi
- Menu utama: Beranda, Produksi, Bahan, Hasil, Lainnya
- Pertanyaan saat daftar: Pakai resep atau takaran bahan? (Hitung bahan menu); Pakai nomor produksi? (Nomor produksi); Mau catat yang rusak? (Barang rusak)
- Modul pola: Produksi; Barang dan layanan; Stok barang; Belanja dan supplier
- Jabatan: Pemilik, Kepala produksi (Manajer), Admin pesanan (Penerima pesanan), Petugas produksi (Pelaksana), Staf gudang (Staf stok), Admin keuangan (Keuangan)
- Tahap backend: P4

### Jasa profesional & lapangan
- Alur: Permintaan → Penawaran → Disepakati → Kerjakan → Tinjau → Serahkan → Tagih sisa
- Menu utama: Beranda, Proyek, Tugas, Tagihan, Lainnya
- Pertanyaan saat daftar: Kirim penawaran dulu? (Penawaran); Bayarnya bertahap? (Bayar bertahap); Ada batas revisi? (Batas revisi)
- Modul pola: Proyek; Barang dan layanan
- Jabatan: Pemilik, Koordinator (Manajer), Admin (Penerima pesanan), Anggota tim (Pelaksana), Admin keuangan (Keuangan)
- Tahap backend: P4

### Produk digital
- Alur: Buat pesanan → Verifikasi tujuan → Konfirmasi pembayaran → Proses → Cek hasil → Selesai
- Menu utama: Beranda, Pesanan, Diproses, Riwayat, Lainnya
- Pertanyaan saat daftar: Kirim ke nomor tujuan? (Nomor tujuan); Jual kode voucher? (Kode voucher); Catat nomor referensi pemasok? (Referensi pemasok)
- Modul pola: Pesanan dan uang muka; Barang dan layanan
- Jabatan: Pemilik, Penanggung jawab (Manajer), Kasir (Kasir)
- Tahap backend: P4

Pembatalan, tidak datang, dan pengembalian uang selalu tersedia sebagai jalur keluar. Status kerja dipisah dari status bayar.

## Isi tiap modul

### Inti
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Ringkasan**. Lihat kondisi usaha hari ini. _Isinya beda tiap peran. Kasir, penerima pesanan, stok, dan pelaksana cuma lihat tugas atau shift sendiri._ | Angka utama hari ini; Bandingkan periode dan cabang; Daftar yang perlu dicek; Aksi cepat sesuai peran | Beranda | · | P1 |
| **Transaksi**. Cari nota dan urus pembatalan. _Kasir hanya mengajukan retur. Manajer menyetujui sesuai batas, pemilik menyetujui semua._ | Riwayat dan pencarian; Detail nota; Cetak ulang dan bagikan; Ajukan dan setujui retur; Status bayar | Riwayat; Detail nota; Retur | · | P1 |
| **Kas dan pembayaran**. Terima uang dan cocokkan isi laci. _Dipakai semua jenis usaha, termasuk yang nggak punya layar kasir._ | Layar terima pembayaran; Buka dan tutup shift; Uang awal; Hitung uang fisik; Selisih dan alasannya; Uang muka dan sisa bayar | Terima pembayaran; Shift aktif; Tutup shift; Riwayat shift | · | P1 |
| **Pengeluaran**. Catat uang keluar. | Catat biaya; Kelompok biaya; Foto bukti; Biaya rutin | Daftar; Catat pengeluaran | · | P1 |
| **Pelanggan**. Simpan pelanggan yang memang perlu dicatat. _Kontak disamarkan kecuali ada izin khusus. Ekspor kontak butuh izin terpisah._ | Nama dan kontak opsional; Riwayat pesanan; Catatan; Alamat kirim | Daftar; Detail pelanggan | · | P1 |
| **Laporan**. Tahu hasil usaha per periode. _Ekspor hanya pemilik dan keuangan yang diberi izin, dengan verifikasi ulang._ | Penjualan; Uang masuk dan keluar; Laba kotor; Per cabang; Per karyawan; Ekspor | Pilih laporan; Detail laporan | · | P1 |
| **Karyawan dan akses**. Atur siapa boleh ngapain. | Undang karyawan; Pilih peran dan cabang; Cabut akses; Riwayat aktivitas | Daftar; Undang; Detail akses | · | P1 |
| **Absensi**. Catat jam masuk, pulang, dan izin karyawan. _Pilihan pemilik, 24 Des 2026. Bawaannya mati dan butuh paket Tumbuh._ | Absen masuk dan pulang; Hitung telat dari jam kerja; Ajukan izin dan sakit; Rekap jam kerja sebulan | Hari ini; Izin; Rekap | · | P2 |
| **Komisi**. Hitung komisi karyawan dari kerjaan dan jualannya. _Pilihan pemilik, 26 Des 2026. Bawaannya mati dan butuh paket Tumbuh._ | Atur komisi persen atau rupiah; Kehitung sendiri waktu lunas; Turun sendiri kalau ada retur; Bagi buat beberapa orang; Bayar dan tercatat di pengeluaran | Daftar; Rincian; Aturan | · | P2 |
| **Cabang dan perangkat**. Atur tempat usaha dan perangkatnya. | Tambah cabang; Jam dan zona waktu; Perangkat kasir; Printer | Daftar cabang; Detail cabang; Perangkat | · | P1 |
| **Fitur**. Nyalain fitur gratis dan lihat fitur tambahan. _Cuma pemilik yang boleh menyalakan atau membeli._ | Fitur gratis sesuai usaha; Fitur tambahan berbayar; Harga dan cara berhenti | Daftar fitur | · | P2 |
| **Pengaturan**. Atur usaha, nota, dan paket. | Profil usaha; Tampilan nota; Modul aktif; Paket dan masa coba; Keamanan akun | Profil usaha; Modul; Paket; Keamanan | · | P1 |

### Jualan
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Toko online**. Halaman jualan sendiri, bisa ke WA atau marketplace. _Permintaan pemilik, 29 Des 2026. Halamannya ada di semua paket, pesanan dan chat butuh fitur tambahan Toko online._ | Tampilan bebas diatur; Arahkan ke WA, Instagram, atau marketplace; Pesanan tercatat; Chat pembeli | Pesanan; Chat; Barang; Tampilan | · | P4 |
| **Kasir**. Jual langsung ke pembeli. | Cari dan pindai; Keranjang; Diskon sesuai batas; Simpan sementara; Nota cetak dan digital | Jual; Keranjang; Nota | Barang dan layanan | P1 |
| **Barang dan layanan**. Daftar yang kamu jual atau kerjakan. _Modal hanya terlihat pemilik, keuangan, dan manajer yang diberi izin. Ubah harga oleh manajer juga butuh izin._ | Barang, jasa, dan paket; Kelompok; Harga per cabang; Foto; Impor dari berkas; Arsip | Daftar; Tambah; Detail | · | P1 |
| **Pesanan dan uang muka**. Terima pesanan untuk nanti. | Tanggal ambil atau kirim; Uang muka; Status pesanan; Kalender pesanan | Daftar pesanan; Buat pesanan; Kalender | Barang dan layanan; Pelanggan | P3 |
| **Timbang per kilo**. Tombol cepat seperempat dan setengah kilo. | · | · | · | P1 |
| **Banyak satuan**. Beli per dus, jual per bungkus. | · | · | Barang dan layanan | P1 |
| **Harga grosir**. Harga turun sendiri kalau belinya banyak. | · | · | Barang dan layanan | P4 |
| **Ukuran dan warna**. Stok tiap ukuran dan warna dihitung sendiri. | · | · | Barang dan layanan | P3 |
| **Nomor seri dan garansi**. Catat nomor seri barang yang terjual. | · | · | · | P4 |
| **Tanggal kedaluwarsa**. Barang yang lewat tanggal nggak bisa dijual. | · | · | Stok barang | P4 |
| **Pelanggan bayar nanti**. Catat yang ambil dulu, bayar belakangan. | · | · | Pelanggan | P3 |
| **Poin pelanggan**. Belanja dapat poin, terus dipakai buat potong belanja berikutnya. _Pilihan pemilik, 26 Des 2026. Bawaannya mati dan ada di semua paket. Baru dihitung dari nota kasir._ | · | · | Pelanggan; Kasir | P2 |
| **Alamat antar**. Catat alamat buat yang minta diantar. | · | · | · | P4 |

### Stok
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Stok barang**. Tahu sisa barang dan perubahannya. _Kasir dan penerima pesanan cuma lihat jumlah, tanpa modal._ | Sisa per tempat; Batas menipis; Hitung stok fisik; Barang rusak; Riwayat perubahan | Sisa stok; Hitung fisik; Riwayat | Barang dan layanan | P1 |
| **Belanja dan supplier**. Catat belanja sampai barang datang. _Staf stok menerima barang. Keuangan mencatat pembayarannya._ | Daftar supplier; Pesanan belanja; Terima sebagian; Retur ke supplier; Tagihan yang harus dibayar | Daftar belanja; Barang datang; Supplier | Stok barang | P1 |
| **Produksi**. Dari bahan jadi barang siap jual. | Rencana produksi; Pakai bahan; Hasil jadi dan gagal; Biaya kerja; Nomor produksi | Rencana; Sedang dibuat; Hasil | Barang dan layanan; Stok barang | P4 |

### Makanan
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Dapur**. Pesanan langsung masuk ke dapur. | Antrean masak; Bagian dapur; Catatan pesanan; Tanda siap; Tiket cetak | Antrean dapur; Siap diantar | Barang dan layanan | P3 |
| **Nomor meja**. Pesanan nggak ketuker antar meja. | · | · | · | P3 |
| **Hitung bahan menu**. Bahan berkurang sendiri tiap menu terjual. | · | · | Barang dan layanan; Stok barang | P3 |

### Jasa
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Pekerjaan**. Pantau pesanan dari masuk sampai selesai. | Terima pesanan; Tahap kerja; Tenggat; Petugas; Label; Serah terima | Papan pekerjaan; Terima pesanan; Detail | Barang dan layanan; Pelanggan | P3 |
| **Jadwal dan booking**. Atur waktu tanpa bentrok. | Kalender; Jam kerja petugas; Ruangan atau tempat; Cegah bentrok; Pengingat | Kalender; Buat booking | Barang dan layanan; Pelanggan | P4 |
| **Servis**. Dari barang masuk sampai selesai diperbaiki. | Data barang atau kendaraan; Keluhan dan kondisi; Pemeriksaan; Persetujuan biaya; Suku cadang dan ongkos; Garansi servis | Barang masuk; Papan servis; Detail servis | Barang dan layanan; Pelanggan | P4 |
| **Sewa**. Pantau yang disewa dan kapan balik. _Uang jaminan dipisah dari omzet._ | Ketersediaan; Per jam, hari, atau bulan; Uang jaminan; Cek kondisi; Denda; Perawatan | Ketersediaan; Buat sewa; Pengembalian | Barang dan layanan; Pelanggan | P4 |
| **Proyek**. Pantau kerjaan besar per tahap. | Tahap dan tenggat; Rencana biaya; Biaya nyata; Bahan terpakai; Foto kemajuan; Tugas tim | Daftar proyek; Detail proyek; Biaya | Pelanggan; Barang dan layanan | P4 |
| **Uang muka**. Terima sebagian dulu, sisanya nanti. | · | · | · | P3 |
| **Tanggal selesai**. Tahu mana yang harus dikerjain duluan. | · | · | · | P3 |
| **Pilih pegawai**. Satu pegawai nggak bisa dipesan dua orang di jam yang sama. | · | · | · | P4 |
| **Pesan ruangan**. Satu ruangan nggak bisa dipakai dua orang di jam yang sama. | · | · | · | P4 |
| **Antrean langsung**. Catat nomor antrean yang datang tanpa janji. | · | · | · | P4 |
| **Persetujuan biaya**. Catat kapan pelanggan setuju sama biayanya. | · | · | · | P4 |
| **Garansi**. Catat garansi hasil kerja. | · | · | · | P4 |

### Sewa
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Uang jaminan**. Dicatat terpisah dari uang sewa. | · | · | · | P4 |
| **Sewa per jam atau hari**. Catat lama sewanya. | · | · | · | P4 |
| **Cek kondisi**. Catat kondisi barang waktu keluar. | · | · | · | P4 |

### Grosir
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Kirim sebagian**. Catat yang udah dikirim dan sisanya. | · | · | · | P4 |

### Produksi
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Nomor produksi**. Lacak barang jadi dari satu kali produksi. | · | · | · | P4 |
| **Barang rusak**. Yang gagal nggak ikut masuk stok jadi. | · | · | · | P4 |

### Proyek
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Penawaran**. Catat isi penawaran sebelum disepakati. | · | · | · | P4 |
| **Bayar bertahap**. Catat rencana bayarnya berapa kali. | · | · | · | P4 |
| **Batas revisi**. Revisi di luar jatah gampang ketahuan. | · | · | · | P4 |

### Digital
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|
| **Nomor tujuan**. Nomornya disamarkan waktu ditampilin. | · | · | · | P4 |
| **Kode voucher**. Catat berapa kode yang dikasih. Kodenya sendiri nggak disimpan. | · | · | · | P4 |
| **Referensi pemasok**. Gampang nyari kalau pemasoknya telat jawab. | · | · | · | P4 |

## Semua jenis usaha
Modul inti (Ringkasan; Transaksi; Kas dan pembayaran; Pengeluaran; Pelanggan; Laporan; Karyawan dan akses; Cabang dan perangkat; Fitur; Pengaturan) selalu ada, jadi tidak ditulis lagi. Kolom “Langsung aktif” sudah termasuk modul pola.

### 1. Toko & perdagangan eceran
Jual barang, dari sembako sampai baju.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Kelontong & sembako** | Aktifkan dus, pak, satuan dan berat untuk barang berbeda dalam satu nota | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Timbang per kilo; Banyak satuan | Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |
| **Minimarket** | Pindai barcode kemasan, tahan keranjang, panggil kembali saat pembeli siap | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Banyak satuan | Timbang per kilo; Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |
| **Buah dan sayur** | Pilih grade, tara wadah, catat penyusutan per lot | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Timbang per kilo | Banyak satuan; Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |
| **Kain dan tekstil** | Tentukan roll, warna dan panjang yang dipotong | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Banyak satuan; Ukuran dan warna | Timbang per kilo; Harga grosir; Pelanggan bayar nanti; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |
| **Bahan bangunan** | Konversi per SKU, jual batang, keramik satu dus dan ongkir terpisah | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Banyak satuan | Timbang per kilo; Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |
| **Pakaian dan sepatu** | Pilih model, ukuran lalu warna. Tukar barang membuat retur dan nota pengganti | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Ukuran dan warna | Timbang per kilo; Banyak satuan; Harga grosir; Pelanggan bayar nanti; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |
| **Kosmetik** | Lacak warna, batch dan masa kedaluwarsa. Pilih batch layak yang paling dekat habis masa pakai | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Ukuran dan warna; Tanggal kedaluwarsa | Timbang per kilo; Banyak satuan; Harga grosir; Pelanggan bayar nanti; Nomor seri dan garansi; Alamat antar; Poin pelanggan | Stok di tempat |
| **Elektronik & aksesori HP** | Pindai nomor seri atau IMEI dan rekam garansi pada unit | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Nomor seri dan garansi | Timbang per kilo; Banyak satuan; Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |
| **Frozen food** | Pilih lot, berat kemasan dan tanggal habis. Catat rusak saat penyimpanan | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Timbang per kilo; Tanggal kedaluwarsa | Banyak satuan; Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Nomor seri dan garansi; Alamat antar; Poin pelanggan | Stok di tempat |
| **Parfum isi ulang** | Tentukan volume cairan dan tipe botol, pisahkan harga botol | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Banyak satuan | Timbang per kilo; Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |
| **Pet shop** | Jual pakan curah dan produk, buka jadwal grooming bila dipilih | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Timbang per kilo | Banyak satuan; Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Jadwal dan booking; Poin pelanggan | Stok di tempat |
| **Toko pertanian** | Catat varietas benih, batch dan isi sak per produk | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Timbang per kilo; Banyak satuan; Tanggal kedaluwarsa | Harga grosir; Pelanggan bayar nanti; Ukuran dan warna; Nomor seri dan garansi; Alamat antar; Poin pelanggan | Stok di tempat |
| **Toko online barang fisik** | Cocokkan ID kanal, stok, kemas, resi dan retur | Kasir; Barang dan layanan; Pesanan dan uang muka; Stok barang; Belanja dan supplier; Ukuran dan warna | Timbang per kilo; Banyak satuan; Harga grosir; Pelanggan bayar nanti; Nomor seri dan garansi; Tanggal kedaluwarsa; Alamat antar; Poin pelanggan | Stok di tempat |

- Perhatian, Toko pertanian: Pupuk bersubsidi dan pestisida punya aturan penjualan sendiri.

### 2. Makanan & minuman
Kafe, warung makan, katering, dan depot air.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Kafe & kedai kopi** | Pilih ukuran, gula, es dan topping. Buat tiket minuman terpisah | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Dapur | Nomor meja; Hitung bahan menu; Alamat antar; Pelanggan bayar nanti; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Restoran & rumah makan** | Buka meja, tambah beberapa putaran, pindah meja dan pecah pembayaran | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Dapur; Nomor meja | Hitung bahan menu; Alamat antar; Pelanggan bayar nanti; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Gerobak & jajanan** | Tampilkan favorit, jumlah cepat dan antrean tanpa denah meja | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Dapur | Hitung bahan menu; Alamat antar; Pelanggan bayar nanti; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Toko roti** | Pilih hasil produksi per batch dan jam tarik produk dari etalase | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Dapur | Hitung bahan menu; Alamat antar; Pelanggan bayar nanti; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Katering** | Tentukan tanggal acara, jumlah porsi, alamat, tenggat perubahan dan DP | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Dapur; Alamat antar | Hitung bahan menu; Pelanggan bayar nanti; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Dapur pesanan online** | Masuk dari beberapa kanal, cek ID sumber, siapkan, panggil kurir | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Dapur | Hitung bahan menu; Alamat antar; Pelanggan bayar nanti; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Depot air minum** | Catat galon kosong diterima, galon keluar dan jaminan wadah | Kasir; Barang dan layanan; Stok barang; Belanja dan supplier; Dapur | Hitung bahan menu; Alamat antar; Pelanggan bayar nanti; Ukuran dan warna; Poin pelanggan | Stok di tempat |

### 3. Jasa pengerjaan
Terima barang, kerjain, terus serahin.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Laundry kiloan** | Timbang bersih, tampilkan minimum, urutkan cuci, kering, setrika, kemas | Barang dan layanan; Pekerjaan; Timbang per kilo; Tanggal selesai | Uang muka; Alamat antar; Kasir; Poin pelanggan | Tanpa stok |
| **Laundry satuan** | Identifikasi setiap kain, label tiket, catat perlakuan khusus | Barang dan layanan; Pekerjaan; Tanggal selesai | Timbang per kilo; Uang muka; Alamat antar; Kasir; Poin pelanggan | Tanpa stok |
| **Cuci sepatu dan tas** | Catat material, kerusakan awal dan foto atas izin | Barang dan layanan; Pekerjaan | Timbang per kilo; Uang muka; Tanggal selesai; Alamat antar; Kasir; Poin pelanggan | Tanpa stok |
| **Percetakan dan fotokopi** | Pilih ukuran, sisi, tinta, bahan, finishing dan persetujuan desain | Barang dan layanan; Pekerjaan | Timbang per kilo; Uang muka; Tanggal selesai; Alamat antar; Kasir; Poin pelanggan | Tanpa stok |
| **Penjahit dan permak** | Catat ukuran yang perlu, jenis perubahan, jadwal pas dan koreksi | Barang dan layanan; Pekerjaan; Uang muka; Tanggal selesai | Timbang per kilo; Alamat antar; Kasir; Poin pelanggan | Tanpa stok |
| **Cuci kendaraan** | Pilih kelas kendaraan, paket, jalur cuci dan antrean | Barang dan layanan; Pekerjaan | Timbang per kilo; Uang muka; Tanggal selesai; Alamat antar; Kasir; Poin pelanggan | Tanpa stok |

### 4. Jasa reservasi
Pelanggan datang sesuai jadwal atau antre.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Barbershop** | Pilih barber, antre langsung atau pesan jam. Gabungkan potong dan cuci | Barang dan layanan; Jadwal dan booking; Pilih pegawai | Pesan ruangan; Antrean langsung; Kasir; Poin pelanggan | Tanpa stok |
| **Salon & spa** | Gabungkan terapis, ruang, durasi dan bahan | Barang dan layanan; Jadwal dan booking | Pilih pegawai; Pesan ruangan; Antrean langsung; Kasir; Poin pelanggan | Tanpa stok |
| **Studio foto atau musik** | Pilih ruangan, jam, alat tambahan dan jeda persiapan | Barang dan layanan; Jadwal dan booking; Pesan ruangan | Pilih pegawai; Antrean langsung; Kasir; Poin pelanggan | Tanpa stok |
| **Lapangan olahraga** | Tetapkan lapangan dan tarif menurut jam ramai | Barang dan layanan; Jadwal dan booking; Pesan ruangan | Pilih pegawai; Antrean langsung; Kasir; Poin pelanggan | Tanpa stok |
| **Grooming hewan** | Pilih ukuran hewan, groomer, catatan dan jadwal ambil | Barang dan layanan; Jadwal dan booking | Pilih pegawai; Pesan ruangan; Antrean langsung; Kasir; Poin pelanggan | Tanpa stok |
| **Kursus dan kelas** | Atur kapasitas kelas, paket pertemuan dan kehadiran | Barang dan layanan; Jadwal dan booking | Pilih pegawai; Pesan ruangan; Antrean langsung; Kasir; Poin pelanggan | Tanpa stok |

### 5. Bengkel & perbaikan
Benerin kendaraan, HP, dan elektronik.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Bengkel motor** | Catat kendaraan, kilometer dan bagian yang diganti | Barang dan layanan; Stok barang; Belanja dan supplier; Servis | Kasir; Persetujuan biaya; Garansi; Nomor seri dan garansi; Poin pelanggan | Stok di tempat |
| **Bengkel mobil** | Buat daftar pemeriksaan per bagian, jam teknisi dan persetujuan tambahan | Barang dan layanan; Stok barang; Belanja dan supplier; Servis | Kasir; Persetujuan biaya; Garansi; Nomor seri dan garansi; Poin pelanggan | Stok di tempat |
| **Servis HP** | Kode perangkat, kondisi layar, aksesori masuk. Jangan simpan PIN pelanggan | Barang dan layanan; Stok barang; Belanja dan supplier; Servis; Garansi | Kasir; Persetujuan biaya; Nomor seri dan garansi; Poin pelanggan | Stok di tempat |
| **Servis laptop dan komputer** | Catat adaptor, izin tindakan pada data, hasil pengujian | Barang dan layanan; Stok barang; Belanja dan supplier; Servis | Kasir; Persetujuan biaya; Garansi; Nomor seri dan garansi; Poin pelanggan | Stok di tempat |
| **Servis elektronik rumah** | Jadwal kunjungan, hasil pemeriksaan dan biaya transport | Barang dan layanan; Stok barang; Belanja dan supplier; Servis | Kasir; Persetujuan biaya; Garansi; Nomor seri dan garansi; Poin pelanggan | Stok di tempat |

- Perhatian, Servis HP: PIN atau pola kunci HP pelanggan jangan dicatat di sini, ya.

### 6. Penyewaan aset
Sewain barang, terus balik lagi.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Rental motor & mobil** | Pilih unit, jarak tempuh, bahan bakar dan jam kembali | Barang dan layanan; Sewa | Uang jaminan; Sewa per jam atau hari; Cek kondisi; Alamat antar | Tanpa stok |
| **Kamera & lensa** | Pilih nomor seri dan cek baterai serta aksesori | Barang dan layanan; Sewa; Uang jaminan | Sewa per jam atau hari; Cek kondisi; Alamat antar | Tanpa stok |
| **Alat camping** | Tentukan paket tenda, jumlah pasak dan waktu pengeringan | Barang dan layanan; Sewa | Uang jaminan; Sewa per jam atau hari; Cek kondisi; Alamat antar | Tanpa stok |
| **Alat pesta** | Sewa berdasarkan jumlah, jadwal kirim, pasang dan bongkar | Barang dan layanan; Sewa | Uang jaminan; Sewa per jam atau hari; Cek kondisi; Alamat antar | Tanpa stok |
| **Kostum** | Ukuran, jadwal pas, perlengkapan, jadwal cuci setelah kembali | Barang dan layanan; Sewa | Uang jaminan; Sewa per jam atau hari; Cek kondisi; Alamat antar | Tanpa stok |

### 7. Grosir & distribusi
Jual banyak ke toko atau resto.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Grosir sembako** | Tentukan ambang per produk, harga berjenjang dan konversi | Barang dan layanan; Pesanan dan uang muka; Stok barang; Belanja dan supplier; Timbang per kilo; Banyak satuan | Harga grosir; Pelanggan bayar nanti; Kirim sebagian; Kasir; Alamat antar; Poin pelanggan | Stok di tempat |
| **Agen minuman** | Pisahkan peti dan botol yang harus kembali, catat jaminan | Barang dan layanan; Pesanan dan uang muka; Stok barang; Belanja dan supplier; Banyak satuan | Harga grosir; Pelanggan bayar nanti; Kirim sebagian; Kasir; Alamat antar; Poin pelanggan | Stok di tempat |
| **Pemasok restoran** | Jadwal rutin, berat aktual, menu pengganti berdasarkan konfirmasi | Barang dan layanan; Pesanan dan uang muka; Stok barang; Belanja dan supplier; Timbang per kilo; Banyak satuan | Harga grosir; Pelanggan bayar nanti; Kirim sebagian; Kasir; Alamat antar; Poin pelanggan | Stok di tempat |
| **Distributor umum** | Daftar muat, sales, area pengiriman dan tagihan per toko | Barang dan layanan; Pesanan dan uang muka; Stok barang; Belanja dan supplier; Banyak satuan | Harga grosir; Pelanggan bayar nanti; Kirim sebagian; Kasir; Alamat antar; Poin pelanggan | Stok di tempat |

### 8. Produksi sederhana
Bikin sendiri dari bahan sampai jadi.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Produksi roti** | Resep tepung, telur, batch panggang dan lot barang jadi | Barang dan layanan; Stok barang; Belanja dan supplier; Produksi; Hitung bahan menu | Nomor produksi; Barang rusak; Kasir; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Konveksi** | Catat kain, ukuran pesanan, hasil per ukuran dan sisa potong | Barang dan layanan; Stok barang; Belanja dan supplier; Produksi | Hitung bahan menu; Nomor produksi; Barang rusak; Kasir; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Kerajinan** | Catat komponen, jam kerja dan barang pesanan khusus | Barang dan layanan; Stok barang; Belanja dan supplier; Produksi | Hitung bahan menu; Nomor produksi; Barang rusak; Kasir; Ukuran dan warna; Poin pelanggan | Stok di tempat |
| **Minuman kemasan** | Produksi cairan, isi botol, catat tutup dan kemasan | Barang dan layanan; Stok barang; Belanja dan supplier; Produksi | Hitung bahan menu; Nomor produksi; Barang rusak; Kasir; Ukuran dan warna; Poin pelanggan | Stok di tempat |

### 9. Jasa profesional & lapangan
Kerjaan per proyek, sesi, atau kunjungan.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Desain grafis** | Brief, jumlah konsep, revisi dan persetujuan berkas | Barang dan layanan; Proyek | Penawaran; Bayar bertahap; Batas revisi; Kasir; Poin pelanggan | Tanpa stok |
| **Pembuatan website** | Tahap desain, implementasi, penerimaan dan masa pemeliharaan | Barang dan layanan; Proyek | Penawaran; Bayar bertahap; Batas revisi; Kasir; Poin pelanggan | Tanpa stok |
| **Fotografi acara** | Tanggal acara, kru, hasil foto, seleksi dan serah | Barang dan layanan; Proyek | Penawaran; Bayar bertahap; Batas revisi; Kasir; Poin pelanggan | Tanpa stok |
| **Jasa kebersihan** | Lokasi, luas, tim, waktu kunjungan dan bukti selesai | Barang dan layanan; Proyek | Penawaran; Bayar bertahap; Batas revisi; Kasir; Poin pelanggan | Tanpa stok |
| **Konsultasi** | Catat jenis sesi, durasi dan hasil minimum | Barang dan layanan; Proyek | Penawaran; Bayar bertahap; Batas revisi; Kasir; Poin pelanggan | Tanpa stok |

- Perhatian, Pembuatan website: Jangan simpan kata sandi klien di catatan proyek.
- Perhatian, Konsultasi: Catatan pribadi klien jangan ditulis di pesanan.

### 10. Produk digital
Jual pulsa, kuota, dan voucher.

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|
| **Pulsa dan kuota** | Konfirmasi nomor tersamarkan, nominal dan operator | Barang dan layanan; Pesanan dan uang muka; Nomor tujuan | Kode voucher; Referensi pemasok; Pelanggan bayar nanti | Tanpa stok |
| **Voucher digital** | Alokasikan satu kode hanya kepada satu order terbayar | Barang dan layanan; Pesanan dan uang muka; Kode voucher | Nomor tujuan; Referensi pemasok; Pelanggan bayar nanti | Tanpa stok |

- Perhatian, Pulsa dan kuota: Kirim pulsanya tetap lewat aplikasi pemasokmu. Di sini cuma buat nyatat.
- Perhatian, Voucher digital: Kodenya tetap di aplikasi pemasokmu. Di sini cuma buat nyatat.

## Fitur tambahan berbayar
Harga usulan v2, pembeliannya belum dibuka.

| Fitur | Guna | Harga | Per | Butuh |
|---|---|---:|---|---|
| Pembayaran otomatis | Uang QRIS atau tautan bayar dicek sendiri, jadi kasir nggak perlu lihat bukti transfer. | Rp39.000 bulan | usaha | online |
| Kurir terhubung | Cek ongkir, panggil kurir, dan lacak paket dari sini. | Rp29.000 bulan | usaha | online |
| Asisten kirim AI | Bandingin kurir sesuai biaya dan waktu. Kamu tetap yang milih. | Rp15.000 kredit | 100 saran | delivery |
| Asisten pesan AI | Bikinin draf pesan buat pelanggan. Kamu cek dulu sebelum kirim. | Rp15.000 kredit | 100 draf | online |
| Pesan WhatsApp otomatis | Nota dan kabar pesanan terkirim sendiri ke WA pelanggan. | Rp25.000 bulan | usaha | online |
| Kuota pesan | Tambahan jatah kirim pesan WA. | Rp49.000 kredit | 100 pesan | wa_auto |
| Ringkasan usaha AI | Ringkasan usaha dalam bahasa biasa, lengkap sama angka sumbernya. | Rp29.000 kredit | 50 ringkasan | online |
| Pelanggan setia | Poin dan hadiah buat pelanggan yang sering balik. | Rp29.000 bulan | usaha | customers |
| Katalog dan pesanan online | Halaman jualan sendiri, pesanannya masuk ke sini. | Rp39.000 bulan | usaha | online |
| Pesan dari meja | Pelanggan pesan dari meja, tinggal pindai QR. | Rp29.000 bulan | outlet | table |
| Layar dapur | Pesanan tampil di layar khusus dapur. | Rp25.000 bulan | outlet | kitchen |
| Reservasi online | Pelanggan pilih jam sendiri dari HP. | Rp35.000 bulan | usaha | booking |
| Komisi otomatis | Bagian tiap pegawai kehitung sendiri. | Rp25.000 bulan | usaha | staff |
| Stok lanjutan | Saran belanja ulang dan pindah stok antar cabang. | Rp39.000 bulan | usaha | inventory |
| Sinkron toko online | Stok toko online dan toko kamu jadi satu. | Rp59.000 bulan | usaha | inventory |
| Paket kunjungan | Paket sekian kali datang, sisanya kecatat. | Rp29.000 bulan | usaha | customers |
| Analisis lanjutan | Bandingin cabang, jam ramai, dan untung lebih dalam. | Rp35.000 bulan | ruang | reports |
| Tambahan 5 staf | Tambah lima akun karyawan. | Rp19.000 bulan | ruang | staff |
| Tambahan 1 cabang | Buka satu cabang lagi tanpa naik paket. | Rp59.000 bulan | cabang | support |
| Desain nota premium | Pasang logo, tagline, dan sosmed di nota, plus pilih desainnya. | Rp49.000 sekali | usaha | receipt |
| Cetak label lanjutan | Cetak label harga dan barcode sesuai ukuranmu. | Rp79.000 sekali | usaha | inventory |
| Dokumen usaha khusus | Penawaran, surat jalan, dan tanda terima pakai nama usahamu. | Rp69.000 sekali | usaha | receipt |
| Koneksi timbangan | Berat dari timbangan langsung masuk ke kasir. | Rp119.000 sekali | outlet | weight |
| Bantuan atur usaha | Ditemani tim waktu awal ngatur usaha. | Rp149.000 jasa | sesi | support |
| Migrasi katalog | Daftar barang lama dipindahin sama tim. | Rp129.000 jasa | 1000 baris | support |

## Yang belum dicakup
Kos dan penginapan, ternak, pinjaman, gadai, borongan bangunan, rekam medis, dan transaksi pulsa otomatis tidak ada di v2, jadi tidak dibuka. Pemiliknya tetap bisa mengajukan jenis usaha baru sambil memakai pola yang paling mirip. Lihat [pendaftaran](pendaftaran.md).
