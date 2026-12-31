# Daftar uji menyeluruh

Dijalankan **sesudah semua task MVP selesai**, sebelum aplikasi dibuka untuk umum. Ditulis 30 Des 2026 atas permintaan pemilik.

## Posisi terakhir
**Semuanya sudah terpasang di server 31 Des 2026, versi `4182a0bffd9c`.** Bagian baru: TO50 sampai TO56 dan NO23.
Dicatat 31 Des 2026, 14.04, diperbarui tiap satu langkah selesai. Kalau sesinya putus, lanjut dari baris pertama yang belum **Selesai**.

| Langkah | Status | Keterangan |
|---|---|---|
| 1. Betulkan semua temuan uji pertama | Selesai | Rinciannya di bagian Yang sudah dibetulkan |
| 2. Papan ketik dan tombol kembali di aplikasi | Selesai | TA14, TA15 |
| 3. Sidik jari di aplikasi | Selesai | AK9 |
| 4. PIN di aplikasi | Selesai | AK20, lolos di aplikasi baru |
| 5. Notifikasi di aplikasi | Selesai | NO1 sampai NO7 dan NO11. Kirimannya ditiru di laptop, belum lewat Google ke HP asli. Satu perbaikan kecil gulir chat ikut di bangunan berikutnya |
| 6. Bangun aplikasi versi terakhir | Selesai | Dua versi jadi jam 12.04. Berkasnya cuma buat HP tiruan, jangan dibagikan |
| 7. Lihat semua menu web di 320, 360, dan 1280 | Selesai | 193 menu per lebar di 10 usaha. 320 dan 1280 dilihat mata, halaman umum yang isinya sama cukup di beberapa usaha. Tiga temuan dibetulkan dan diukur ulang dari kode terbaru: papan Pesanan, menu bawah patah, kartu Produksi nempel tepi. |
| 8. Lihat aplikasi di 360, 430, dan huruf paling besar | Selesai | 360, 430, dan huruf 2,0 (paling besar) dilihat di HP tiruan. Lima temuan dibetulkan, dicek lagi di contoh-lanjut2.apk. |
| 9. Alur 21 jenis usaha | Selesai | 42 gabungan, tahapnya masuk akal dan yang belum lunas tidak bisa Selesai |
| 10. Semua tes otomatis | Selesai | 297 tes server lolos: 296 bersamaan, TestFloodStaysWithItsSender sendirian. 25 tes toko dan notifikasi diulang karena kodenya berubah. 40 berkas uji data, tes unit Go, dan cek tipe 4 aplikasi lolos. |
| 11. Catatan akhir dan laporan | Selesai | Yang belum bisa dicoba ada di hitungan T. Belum di-commit, belum dipasang. |
| Tambahan: kartu Mulai dari sini di Beranda | Selesai | Web 320 dan 1280, usaha kosong, sesudah menambah barang dan sesudah penjualan. Bukti lanjut-beranda3.txt. |

### Hitungan semua baris uji
"Lolos" berarti sudah dicoba dan benar di sedikitnya satu tempat. Kolom paling kanan menghitung baris yang belum dicoba langsung di aplikasi Android.

| Bagian | Lolos | Gagal | Tidak bisa dicoba | Belum sama sekali | Belum dicoba di Android |
|---|---|---|---|---|---|
| 1. Tampilan di setiap halaman | 18 | 0 | 0 | 0 | 8 |
| 2. Situs | 9 | 0 | 0 | 0 | 0 |
| 3. Daftar, masuk, dan akun | 20 | 0 | 1 | 0 | 16 |
| 4. Tiap menu | 113 | 0 | 5 | 0 | 112 |
| 5. Tiap kategori dan jenis usaha | 180 | 0 | 0 | 0 | 180 |
| 6. Toko online | 49 | 0 | 0 | 0 | 35 |
| 7. Notifikasi dan angka di menu | 28 | 0 | 1 | 0 | 20 |
| 8. Peran dan data orang lain | 13 | 0 | 0 | 0 | 11 |
| 9. Paket, bayar, dan alat | 13 | 0 | 0 | 0 | 12 |
| 10. Admin | 16 | 0 | 0 | 0 | 0 |
| 11. Dipakai lama dan ramai | 4 | 0 | 1 | 0 | 4 |
| 12. Fitur lain yang belum punya baris | 22 | 0 | 0 | 0 | 22 |
| 13. Sambungan antar fitur | 23 | 0 | 0 | 0 | 0 |
| 14. Yang bisa merugikan pemilik usaha | 10 | 0 | 0 | 0 | 0 |
| 15. Yang bisa merugikan BantuUMKM | 9 | 0 | 0 | 0 | 0 |
| **Jumlah** | **527** | **0** | **8** | **0** | **420** |

Yang belum sama sekali: tidak ada.

## Cara memakainya
- Isi kolomnya: **L** lolos, **G** gagal, **T** tidak bisa dicoba, kosong belum dicoba. Tanda `-` berarti memang tidak ada di sana. **Lt** dan **Gt** berarti dicoba di HP tiruan, bukan HP asli.
- Kolom terakhir berisi bukti singkat atau alasannya. Gambarnya di luar repo, di `uji-sementara/k/`.
- Jangan mengubah nomornya. Berkas ini dibuat skrip, dan skripnya menyimpan hasil yang sudah diisi. Permintaan lengkapnya di [PROMPT_UJI_MENYELURUH](PROMPT_UJI_MENYELURUH.md).
- Yang gagal ditulis di [bagian terakhir](#yang-gagal) dengan nomornya, usahanya, dan gambarnya. Jangan diperbaiki sambil jalan, supaya semuanya terlihat dulu.
- Yang sudah diperbaiki **diuji ulang** di semua jenis usaha yang memakai bagian itu, bukan cuma di tempat ketemunya.
- Laptop: Chrome lebar 1280 ke atas. HP di browser: Chrome Android dan Safari iPhone. Android: aplikasi di HP asli.
- **iPhone cuma lewat Safari.** Aplikasi iPhone belum pernah dibangun, karena butuh akun Apple. Kolomnya ditambah kalau nanti ada.
- Uang sungguhan tidak dipakai. Surat dikirim sesedikit mungkin, karena jatahnya terbatas.

## Akun yang disiapkan
| Akun | Dipakai buat |
|---|---|
| Satu pemilik dengan 10 usaha, satu tiap kategori | Bagian kategori |
| Tujuh orang di satu usaha: pemilik, manajer, kasir, penerima pesanan, staf stok, keuangan, pelaksana | Bagian peran |
| Pembeli tanpa akun, di HP lain | Toko online |
| Pemilik kedua yang tidak kenal pemilik pertama | Memastikan data tidak bocor |
| Admin Utama dan satu admin dengan izin sedikit | Bagian admin |

## 1. Tampilan di setiap halaman
Diulang di **semua** jenis usaha, karena menunya beda.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| TA1 | Buka tiap menu satu per satu, gulir sampai bawah | Tidak ada yang terpotong, bertumpuk, atau keluar dari kartunya | L | L | L | Browser: menu Pesanan Pulsa dan Voucher digital terbuka lagi, 3 dari 3 kali. HP tiruan: 10 usaha |
| TA2 | Lihat jarak antar kartu dan isi kartunya | Tidak ada kartu besar yang isinya sedikit, tidak ada kotak bolong | L | L |  | Laptop dan HP, 18 halaman. Ruang kosong di Pengeluaran, Fitur tambahan, Cabang, dan Jual sudah dirapikan |
| TA3 | Lihat tombol cepat di Beranda | Berisi empat tombol. Yang izinnya sedikit boleh kurang, tanpa ruang kosong | L | L | L | Empat tombol di kafe, pulsa, voucher, laundry, roti, bengkel, dan barber |
| TA4 | Lihat label warna di daftar, misalnya "Belum dibayar" | Rata kanan di kolom kanan, sejajar dengan angkanya | L | L |  | Rata kanan, sejajar angkanya |
| TA5 | Lihat deret tombol, misalnya "Cari nama" dan "Tambah" | Tinggi sama, tidak ada yang membesar sendiri | L | L | L | Dilihat di Barang, Stok, Riwayat, dan Jual |
| TA6 | Lihat huruf g, p, dan y di judul dan angka besar | Ekor hurufnya utuh | L | L | L | Judul dan angka besar di 57 jenis usaha, ekornya utuh |
| TA7 | Pakai nama barang 60 huruf dan harga Rp999.999.999 | Turun baris atau dipendekkan dengan rapi | L | L |  | Lebar 320, 390, dan 1366. Tidak keluar kartu. Di 320 harganya terbelah dua baris |
| TA8 | Kecilkan layar sampai 320 lebar | Tidak bisa digeser ke samping, kecuali yang memang bisa digeser | L | L | - | Warung, 14 halaman di lebar 320 |
| TA9 | Pakai HP kecil (360) dan HP besar (430) | Tetap rapi | - |  | Lt | Emulator 360 dan 430. Periksa juga temuan huruf besar di TA10. |
| TA10 | Besarkan huruf HP ke paling besar | Masih terbaca dan tombolnya masih bisa ditekan | - |  | Lt | Huruf 2,0 di 4 usaha, semua menu. Nama barang, total, nomor WA, dan label tidak patah. Nota bisa dibuka. |
| TA11 | Buka halaman yang belum ada isinya | Ada gambar, penjelasan, dan tombol yang harus ditekan | L | L |  | Kelima belas halaman kosong yang dilihat punya gambar dan penjelasan |
| TA12 | Matikan internet, buka halaman | Tertulis internetnya putus, bukan layar putih | L | L |  | Tetap di dashboard dengan tulisan internetnya putus. Tokonya juga aman |
| TA13 | Nyalakan lagi internetnya | Isinya muncul sendiri | L | L |  | Kembali sendiri dalam 6 detik |
| TA14 | Buka panel, tekan tombol kembali HP | Panelnya yang tertutup, bukan aplikasinya | - |  | Lt | Tombol kembali menutup papan ketik, lalu panelnya. Aplikasinya tetap di Barang |
| TA15 | Isi formulir panjang waktu papan ketiknya terbuka | Isian yang sedang diketik tetap kelihatan | - |  | Lt | Tadinya papan ketik menutupi isian. Dibetulkan, kelima isian kelihatan di atas papan ketik |
| TA16 | Pakai papan ketik saja, tanpa tetikus | Semua tombol bisa dicapai dan kelihatan mana yang dipilih | L | - | - | 14 tombol pertama Beranda, semuanya kelihatan dipilih |
| TA17 | Muat ulang halaman dan tekan tombol kembali di tengah pengisian | Tidak error, dan tidak ada yang tersimpan dua kali |  | L |  | Tidak error dan tidak tersimpan. Isian yang belum disimpan hilang tanpa ditanya |
| TA18 | Buka dengan internet lambat | Ada tanda lagi memuat, isinya tidak loncat waktu datang |  | L |  | Jaringan sangat lambat: kerangkanya muncul di detik ke-4,5, isinya di detik ke-6 |

## 2. Situs
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| SI1 | Buka tiap halaman: depan, harga, jenis usaha, kegunaan, cara daftar, cara pakai, tambahan, alat kasir, modul khusus, artikel, bantuan, kontak, lisensi | Terbuka, tidak ada tautan mati | L | L | - | 16 halaman di lebar 360, tidak ada tautan mati, tidak bisa digeser ke samping |
| SI2 | Bandingkan harga di situs, dashboard, dan admin | Sama | L | L | - | Situs, dashboard, dan admin sama: Rp69.000, Rp159.000, Rp299.000, khusus mulai Rp250.000 |
| SI3 | Kirim formulir kontak | Masuk ke admin | L | L | - | Tersimpan dan ada kalimat penutupnya |
| SI4 | Baca Syarat dan Privasi | Isinya sama dengan yang di waktu daftar, tanpa bagian kosong | L | L | - | Satu sumber dengan yang di pendaftaran, jadi tidak bisa beda. Tidak ada bagian kosong |
| SI5 | Bagikan tautan situs ke WA | Muncul gambar dan judulnya | L | L | - | Gambar dan judulnya ada, dicek dari halamannya, bukan dari WA |
| SI6 | Tekan tombol daftar dari tiap halaman | Sampai ke pendaftaran | L | L | - | 12 halaman, semuanya punya |
| SI7 | Buka halaman Tutup akun | Menjelaskan caranya, dan tombolnya sampai ke tempatnya | L | L | - | Cara untuk karyawan dan pemilik, dan 30 hari untuk berubah pikiran |
| SI8 | Buka satu artikel dari daftarnya | Gambar dan tulisannya lengkap, bisa dibagikan |  | L | - | Artikel contoh: tulisan, gambar, dan tombol Salin link ada |
| SI9 | Buka alamat yang tidak ada | Ada penjelasan dan jalan pulang, bukan halaman putih | L | L | - | Ada penjelasan dan tombol kembali |

## 3. Daftar, masuk, dan akun
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| AK1 | Daftar dengan nomor WA | Langsung masuk, tanpa disuruh masuk lagi | L | L |  | Dari nol di HP 390 sampai Beranda, 4 layar, tanpa kode |
| AK2 | Daftar dengan cerita usaha ke AI | Jenis usahanya ditebak, dan bisa diganti | L | L |  | Pakai jawaban AI tiruan. Jenisnya ditebak, ada tombol Ganti jenis usaha |
| AK3 | Daftar tanpa AI | Selesai dengan pilihan biasa | L | L |  | Pilih sendiri, lalu Kelontong |
| AK4 | Daftar dengan nomor yang sudah dipakai | Tidak membocorkan milik siapa | L |  |  | Tes otomatis server: TestLoginLimits. Layarnya belum ditekan satu per satu |
| AK5 | Masuk dengan sandi salah berkali-kali | Disuruh menunggu, makin lama | L |  |  | Tes otomatis server: TestLoginLimits, TestStrangerCannotLockOwnerOut. Layarnya belum ditekan satu per satu |
| AK6 | Lupa sandi lewat WA dan lewat email | Kodenya sampai, dan langsung masuk sesudah ganti sandi | L |  |  | Tes otomatis server: TestRecovery, TestWhatsAppRecovery, TestRecoveryCodeCheck. Layarnya belum ditekan satu per satu |
| AK7 | Tutup aplikasi, buka lagi besoknya | Masih masuk | T | T | T | Butuh aplikasi yang tersambung ke server di HP asli |
| AK8 | Matikan "Ingat saya", tutup browser | Harus masuk lagi | L |  | - | Tes otomatis server: TestRememberMe. Layarnya belum ditekan satu per satu |
| AK9 | Masuk pakai sidik jari | Masuk tanpa mengetik sandi | - | - | Lt | Jari salah ditolak, jari terdaftar langsung masuk. Tes server: TestFingerprintLogin |
| AK10 | Masuk dari HP lain | Pemilik dikabari ada perangkat baru | L |  |  | Tes otomatis server: TestNotifyNewDevice. Layarnya belum ditekan satu per satu |
| AK11 | Cabut satu perangkat dari Akunku | Perangkat itu keluar sendiri | L |  |  | Tes otomatis server: TestRemovingALostPhone. Layarnya belum ditekan satu per satu |
| AK12 | Ganti sandi | Perangkat lain keluar, yang ini tetap masuk | L |  |  | Tes otomatis server: TestSessionLifecycle. Layarnya belum ditekan satu per satu |
| AK13 | Punya dua usaha, pindah antar usaha | Semua angka ikut berganti | L | L |  | Semua angka ikut berganti di 390 dan 1280 |
| AK14 | Undang karyawan, terima undangannya | Masuk dengan peran dan cabang yang benar | L |  |  | Tes otomatis server: TestStaffAndInvitations. Layarnya belum ditekan satu per satu |
| AK15 | Pakai undangan yang sudah dipakai atau kedaluwarsa | Ditolak dengan penjelasan | L |  |  | Tes otomatis server: TestStaffAndInvitations. Layarnya belum ditekan satu per satu |
| AK16 | Unduh data, lalu tutup akun | Berkasnya lengkap. Akunnya tertutup dan bisa dibatalkan dalam 30 hari | L |  |  | Tes otomatis server: TestCloseBusiness. Layarnya belum ditekan satu per satu |
| AK17 | Masuk dari perangkat baru waktu aplikasi lamanya ditutup | Kabarnya muncul di layar HP, bukan cuma di lonceng | - | - | L | Sudah tampil di HP asli pemilik 30 Des |
| AK18 | Ganti nomor WA dan email | Minta kode dulu. Nomor lama tidak bisa dipakai masuk lagi | L |  |  | Tes otomatis server: TestWhatsAppProvesPhone. Layarnya belum ditekan satu per satu |
| AK19 | Kehilangan nomor dan email, minta dibantu tim | Masuk ke admin, butuh dua orang tim, dan pemiliknya dikabari | L |  |  | Tes otomatis server: TestRescueNeedsTwo, TestRescueCannotBeTricked. Layarnya belum ditekan satu per satu |
| AK20 | Pasang dan pakai PIN aplikasi | PIN salah berkali-kali harus masuk lagi pakai sandi | - | - | Lt | Salah 5 kali ditahan semenit, lalu server menahan 15 menit, dan harus masuk pakai sandi. Terkunci terus sesudah masuk pakai sandi sudah dibetulkan dan lolos di aplikasi baru. Tes server: TestAppPin |
| AK21 | Karyawan menutup akunnya sendiri | Usahanya tidak ikut tertutup | L |  |  | Tes otomatis server: TestCloseOwnAccount. Layarnya belum ditekan satu per satu |

## 4. Tiap menu

Dicoba di satu usaha yang memakainya, lalu dilihat ulang di usaha lain waktu bagian 5.

### Ringkasan

Isinya: angka utama hari ini, bandingkan periode dan cabang, daftar yang perlu dicek, aksi cepat sesuai peran.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-RINGK-1 | Bandingkan uang masuk dengan jumlah nota hari itu | Sama persis | L |  |  | Rp36.500, sama dengan notanya |
| M-RINGK-2 | Ganti Hari ini, 7 hari, 30 hari | Angka dan grafiknya ikut | - | L |  | Uang masuknya cocok dan judul grafiknya ikut berganti |
| M-RINGK-3 | Tekan tiap baris "Perlu dicek" | Sampai ke tempat membereskannya | - | L |  | Dua baris dicoba, membuka halaman yang benar |
| M-RINGK-4 | Ada chat atau pesanan toko yang belum dibuka | Muncul di "Perlu dicek" dan angkanya di menu | L | L |  | Sama dengan NO15 |

### Transaksi

Isinya: riwayat dan pencarian, detail nota, cetak ulang dan bagikan, ajukan dan setujui retur, status bayar.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-TRANS-1 | Cari nota, saring cara bayar dan tanggal | Yang muncul cuma yang cocok | - | L |  | Cari nota dan saring cara bayar benar, tunai Rp67.000 dan QRIS Rp15.500. Saring tanggal belum dicoba |
| M-TRANS-2 | Buka rincian dan cetak ulang | Sama dengan nota pertama | - | L |  | Rinciannya lengkap, tombol cetak ada. Cetak ke kertas belum dicoba |
| M-TRANS-3 | Balikin sebagian barang | Uang dan stoknya kembali sesuai jumlahnya | L |  |  | Tes otomatis server: TestReturns. Layarnya belum ditekan satu per satu |
| M-TRANS-4 | Balikin lebih dari yang dibeli | Ditolak | L |  |  | Tes otomatis server: TestReturns. Layarnya belum ditekan satu per satu |

### Kas dan pembayaran

Isinya: layar terima pembayaran, buka dan tutup shift, uang awal, hitung uang fisik, selisih dan alasannya, uang muka dan sisa bayar.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-KAS-1 | Buka shift, jual tunai, catat uang keluar, tutup shift | Uang yang harusnya ada sama dengan hitungan tangan | L |  |  | Tes otomatis server: TestCashDrawer. Layarnya belum ditekan satu per satu |
| M-KAS-2 | Isi hitungan yang beda | Ditanya alasannya dan selisihnya tercatat | L |  |  | Tes otomatis server: TestCashDrawer. Layarnya belum ditekan satu per satu |
| M-KAS-3 | Ambil dan tambah uang laci | Tercatat dengan nama orangnya | L |  |  | Tes otomatis server: TestCashDrawer. Layarnya belum ditekan satu per satu |

### Pengeluaran

Isinya: catat biaya, kelompok biaya, foto bukti, biaya rutin.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-PENGE-1 | Catat uang keluar tunai | Uang laci berkurang | L |  |  | Tes otomatis server: TestCashDrawer. Layarnya belum ditekan satu per satu |
| M-PENGE-2 | Buat biaya rutin | Diingatkan waktu jatuh tempo | - | L |  | Listrik Rp150.000 tersimpan, tertulis jatuh hari ini dan ada tombol Bayar |
| M-PENGE-3 | Batalkan pengeluaran | Laporannya kembali, jejaknya tetap ada | L |  |  | Tes otomatis server: TestCashDrawer. Layarnya belum ditekan satu per satu |

### Pelanggan

Isinya: nama dan kontak opsional, riwayat pesanan, catatan, alamat kirim.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-PELAN-1 | Tambah pelanggan, jual ke dia | Riwayatnya bertambah | - | L |  | Riwayat belanjanya muncul, Rp31.000 |
| M-PELAN-2 | Jual bayar nanti, lalu terima cicilan | Sisa utangnya benar | L |  |  | Tes otomatis server: TestDebts. Layarnya belum ditekan satu per satu |
| M-PELAN-3 | Lewati batas utangnya | Ditolak atau minta persetujuan | L |  |  | Tes otomatis server: TestDebts. Layarnya belum ditekan satu per satu |

### Laporan

Isinya: penjualan, uang masuk dan keluar, laba kotor, per cabang, per karyawan, ekspor.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-LAPOR-1 | Bandingkan hasil jualan, modal, dan pengeluaran dengan hitungan tangan | Sama persis | L |  |  | Tes otomatis server: TestReportMatchesTheNotes. Layarnya belum ditekan satu per satu |
| M-LAPOR-2 | Saring per cabang dan per karyawan | Jumlah semua cabang sama dengan totalnya | L |  |  | Tes otomatis server: TestReportMatchesTheNotes. Layarnya belum ditekan satu per satu |
| M-LAPOR-3 | Unduh dan buka berkasnya | Angkanya sama dengan di layar | - | L |  | CSV dibuka, angkanya sama dengan layar. Excel khusus paket Maju, belum dicoba |
| M-LAPOR-4 | Buka lewat peran yang tidak boleh melihat untung | Modal dan untungnya tidak tampil | L |  |  | Tes otomatis server: TestReportShowsOnlyWhatTheRoleMay. Layarnya belum ditekan satu per satu |
| M-LAPOR-5 | Buka laporan rinci, pilih kolomnya | Jumlahnya sama dengan laporan biasa | L |  |  | 90.000 dan 72.000, sama persis di dua laporan |
| M-LAPOR-6 | Tanya laporan ke AI | Jawabannya memakai angka yang sama, dan bilang kalau tidak tahu | L |  |  | Tes otomatis server: TestAskReport. Layarnya belum ditekan satu per satu |

### Karyawan dan akses

Isinya: undang karyawan, pilih peran dan cabang, cabut akses, riwayat aktivitas.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-KARYA-1 | Ubah peran seseorang | Menunya langsung berubah di HP-nya | L |  |  | Tes otomatis server: TestChangesTakeTurns. Layarnya belum ditekan satu per satu |
| M-KARYA-2 | Cabut akses | Langsung keluar | L |  |  | Tes otomatis server: TestAccessStopsAtOnce. Layarnya belum ditekan satu per satu |
| M-KARYA-3 | Hitung dan bayar gaji | Potongannya benar dan masuk pengeluaran | L |  |  | Tes otomatis server: TestPayroll. Layarnya belum ditekan satu per satu |
| M-KARYA-4 | Lihat Aktivitas | Perubahan harga dan stok tercatat siapa dan kapan | - | L |  | Tercatat siapa, apa, dan jam berapa |

### Absensi

Isinya: absen masuk dan pulang, hitung telat dari jam kerja, ajukan izin dan sakit, rekap jam kerja sebulan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-ABSEN-1 | Absen masuk dan pulang dengan foto wajah | Jamnya benar, fotonya cuma terlihat pengatur | T | T | T | Butuh kamera dan wajah asli |
| M-ABSEN-2 | Absen pakai foto orang lain atau foto dari layar | Ditolak | T | T | T | Butuh kamera dan wajah asli |
| M-ABSEN-3 | Absen telat | Dihitung telat sesuai jam kerjanya | L |  |  | Tes otomatis server: TestLeaveAndFixes. Layarnya belum ditekan satu per satu |
| M-ABSEN-4 | Ajukan izin, lalu setujui | Muncul di rekap | L |  |  | Tes otomatis server: TestLeaveAndFixes. Layarnya belum ditekan satu per satu |
| M-ABSEN-5 | Absen pakai PIN waktu wajahnya tidak terbaca | Bisa, dan ditandai | L |  |  | Tes otomatis server: TestClockWithPinOnly. Layarnya belum ditekan satu per satu |

### Komisi

Isinya: atur komisi persen atau rupiah, kehitung sendiri waktu lunas, turun sendiri kalau ada retur, bagi buat beberapa orang, bayar dan tercatat di pengeluaran.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-KOMIS-1 | Selesaikan pekerjaan berkomisi sampai lunas | Komisinya terhitung ke orang yang benar | L |  |  | Tes otomatis server: TestCommissionWork. Layarnya belum ditekan satu per satu |
| M-KOMIS-2 | Balikin notanya | Komisinya ikut turun | L |  |  | Tes otomatis server: TestCommissionSales. Layarnya belum ditekan satu per satu |
| M-KOMIS-3 | Bayar komisi | Masuk pengeluaran | L |  |  | Tes otomatis server: TestCommissionPay. Layarnya belum ditekan satu per satu |

### Toko online

Isinya: tampilan bebas diatur, arahkan ke wa, instagram, atau marketplace, pesanan tercatat, chat pembeli.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-TOKOO-1 | Lihat bagian Toko online di bawah | Semuanya lolos | L | L |  | Semua baris TO yang bisa dicoba di laptop lolos |
| M-TOKOO-2 | Bandingkan hitungan ketukan tombolnya | Naik sesuai yang ditekan pembeli | L | L |  | Tiga ketukan WA tampil 3 |

### Cabang dan perangkat

Isinya: tambah cabang, jam dan zona waktu, perangkat kasir, printer.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-CABAN-1 | Tambah cabang | Stok, kas, dan laporannya terpisah | L |  |  | Tes otomatis server: TestOutlets. Layarnya belum ditekan satu per satu |
| M-CABAN-2 | Atur jam buka dan zona waktu | Laporan harian ikut jamnya | L |  |  | Laporan harian bergeser sesuai zona waktunya |
| M-CABAN-3 | Sambungkan printer dan cetak uji | Tercetak rapi | T | T | T | Butuh printer asli |

### Fitur

Isinya: fitur gratis sesuai usaha, fitur tambahan berbayar, harga dan cara berhenti.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-FITUR-1 | Matikan satu fitur | Menunya hilang, catatannya tetap ada | L |  |  | Tes otomatis server: TestFeaturesAndTemplate. Layarnya belum ditekan satu per satu |
| M-FITUR-2 | Nyalakan lagi | Catatan lamanya kembali | - | L |  | Dimatikan lalu dinyalakan lagi, langsung berlaku |

### Pengaturan

Isinya: profil usaha, tampilan nota, modul aktif, paket dan masa coba, keamanan akun.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-PENGA-1 | Ganti logo dan tampilan nota | Nota berikutnya ikut |  | L |  | Logo, gaya, alamat, dan ucapannya ikut di nota berikutnya |
| M-PENGA-2 | Ganti cara usaha | Pesanan yang sedang jalan tidak rusak | L |  |  | Tes otomatis server: TestFlowSettings. Layarnya belum ditekan satu per satu |

### Kasir

Isinya: cari dan pindai, keranjang, diskon sesuai batas, simpan sementara, nota cetak dan digital.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-KASIR-1 | Jual tiga barang, bayar tunai Rp100.000 | Kembaliannya benar, stok berkurang, nota keluar | L |  |  | Rp36.500 dibayar Rp100.000, kembali Rp63.500. Dua barang lain dan stoknya cocok |
| M-KASIR-2 | Jual pakai QRIS, transfer, dan dua cara sekaligus | Tercatat di cara bayar yang benar | L |  |  | Tes otomatis server: TestSplitTable. Layarnya belum ditekan satu per satu |
| M-KASIR-3 | Kasih diskon melebihi batas peran | Minta persetujuan atau ditolak | L |  |  | Tes otomatis server: TestApprovals. Layarnya belum ditekan satu per satu |
| M-KASIR-4 | Tahan keranjang, layani orang lain, ambil lagi | Isinya utuh | L |  |  | Ditahan, muat ulang, diambil lagi, isinya utuh |
| M-KASIR-5 | Pindai barcode | Barangnya masuk keranjang | T | T | T | Butuh kamera atau pemindai asli |
| M-KASIR-6 | Jual waktu internet mati, lalu nyalakan | Terkirim sekali saja, tidak dobel | L |  |  | Tes otomatis server: TestOfflineNoteIsPostedOnce. Layarnya belum ditekan satu per satu |
| M-KASIR-7 | Tekan Bayar dua kali cepat | Cuma satu nota | L |  |  | Ditekan dua kali cepat, satu nota |
| M-KASIR-8 | Cetak nota ke printer dan bagikan ke WA | Isinya sama dan benar | T | T | T | Butuh printer asli |

### Barang dan layanan

Isinya: barang, jasa, dan paket, kelompok, harga per cabang, foto, impor dari berkas, arsip.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-KATAL-1 | Tambah barang dengan dua satuan dan foto | Muncul di kasir |  | L |  | Dua satuan muncul di kasir. Foto sendiri memang belum bisa dipasang di Barang, cuma di Toko online. Gambarnya dari nama barang |
| M-KATAL-2 | Ubah harga | Nota lama tidak berubah | L |  |  | Lewat server: nota lama tetap Rp4.000 dan Rp8.000 sesudah harganya naik |
| M-KATAL-3 | Masukkan dari berkas | Jumlahnya cocok, yang salah ditunjukkan barisnya | L |  |  | Lewat server: satu masuk, tiga ditolak dan disebut alasannya satu per satu |
| M-KATAL-4 | Hapus, lalu pulihkan dari Sampah | Kembali utuh | L |  |  | Tes otomatis server: TestShopTrash. Layarnya belum ditekan satu per satu |
| M-KATAL-5 | Isi lewat AI | Bisa dicek dulu sebelum disimpan |  | L |  | Pakai jawaban AI tiruan. Sebelum disimpan, di server 0. Angka yang tidak ada di tulisan diminta dicek lagi |

### Pesanan dan uang muka

Isinya: tanggal ambil atau kirim, uang muka, status pesanan, kalender pesanan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-PESAN-1 | Terima uang muka, lalu lunasi | Dua kali bayar, satu pesanan, jumlahnya pas | L |  |  | Tes otomatis server: TestDepositIsNotIncome, TestFlowDatedOrder. Layarnya belum ditekan satu per satu |
| M-PESAN-2 | Batalkan sesudah uang muka | Ditanya uangnya diapakan | L |  |  | Tes otomatis server: TestMoneyGoesBack. Layarnya belum ditekan satu per satu |
| M-PESAN-3 | Majukan sampai Selesai padahal belum lunas | Ditahan sampai lunas | L |  |  | Tes otomatis server: TestEveryFlowAddsUp. Layarnya belum ditekan satu per satu |

### Stok barang

Isinya: sisa per tempat, batas menipis, hitung stok fisik, barang rusak, riwayat perubahan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-STOK-1 | Hitung stok fisik | Selisihnya tercatat dengan alasan | L |  |  | Tes otomatis server: TestStock. Layarnya belum ditekan satu per satu |
| M-STOK-2 | Catat barang rusak | Stok turun, untung di laporan ikut | L |  |  | Tes otomatis server: TestStock. Layarnya belum ditekan satu per satu |
| M-STOK-3 | Turunkan sampai batas menipis | Pemilik dikabari | L |  |  | "Kopi tinggal 5 pcs" muncul di Perlu dicek |
| M-STOK-4 | Pindah stok antar cabang | Berkurang di sini, bertambah di sana sesudah diterima | L |  |  | Tes otomatis server: TestTransfers. Layarnya belum ditekan satu per satu |

### Belanja dan supplier

Isinya: daftar supplier, pesanan belanja, terima sebagian, retur ke supplier, tagihan yang harus dibayar.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-PEMBE-1 | Pesan ke supplier, terima sebagian | Stok naik sesuai yang diterima | L |  |  | Tes otomatis server: TestPurchases, TestPartialPickup. Layarnya belum ditekan satu per satu |
| M-PEMBE-2 | Bayar sebagian | Sisa utangnya benar | L |  |  | Tes otomatis server: TestPurchases. Layarnya belum ditekan satu per satu |
| M-PEMBE-3 | Balikin ke supplier | Stok turun dan tagihannya berkurang | L |  |  | Tes otomatis server: TestPurchases. Layarnya belum ditekan satu per satu |

### Produksi

Isinya: rencana produksi, pakai bahan, hasil jadi dan gagal, biaya kerja, nomor produksi.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-PRODU-1 | Rencanakan, pakai bahan, catat hasil | Bahan berkurang, barang jadi bertambah | L |  |  | Tes otomatis server: TestProduction. Layarnya belum ditekan satu per satu |
| M-PRODU-2 | Catat hasil gagal | Biaya per barangnya ikut naik | L |  |  | Tes otomatis server: TestProduction. Layarnya belum ditekan satu per satu |
| M-PRODU-3 | Bahannya kurang | Diberi tahu bahan apa dan berapa | L |  |  | Tes otomatis server: TestProduction. Layarnya belum ditekan satu per satu |

### Dapur

Isinya: antrean masak, bagian dapur, catatan pesanan, tanda siap, tiket cetak.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-DAPUR-1 | Kirim pesanan dari kasir | Langsung muncul di layar dapur tanpa dimuat ulang | L |  |  | Tes otomatis server: TestTillFeedsKitchen, TestKitchen. Layarnya belum ditekan satu per satu |
| M-DAPUR-2 | Tandai siap | Pelayan melihatnya | L |  |  | Tes otomatis server: TestKitchen. Layarnya belum ditekan satu per satu |
| M-DAPUR-3 | Buka layar dapur di perangkat lain | Sama isinya | L |  |  | Tes otomatis server: TestLiveKitchenScreen. Layarnya belum ditekan satu per satu |

### Pekerjaan

Isinya: terima pesanan, tahap kerja, tenggat, petugas, label, serah terima.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-PEKER-1 | Terima, kerjakan, siap diambil, serahkan | Tiap tahap tercatat, uangnya sesuai cara usahanya | L |  |  | Tes otomatis server: TestLaundry. Layarnya belum ditekan satu per satu |
| M-PEKER-2 | Lewati tenggatnya | Ditandai telat | L |  |  | Tertulis Telat |
| M-PEKER-3 | Cetak label | Nomornya bisa dipindai | L |  |  | Laundry, jahit, sepatu. Ada kode batangnya, belum dipindai alat sungguhan |

### Jadwal dan booking

Isinya: kalender, jam kerja petugas, ruangan atau tempat, cegah bentrok, pengingat.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-JADWA-1 | Buat dua janji di jam dan petugas yang sama | Yang kedua ditolak | L |  |  | Tes otomatis server: TestBooking. Layarnya belum ditekan satu per satu |
| M-JADWA-2 | Panggil antrean | Nomor berikutnya naik | L |  |  | 1 lalu 2, tidak pernah kembar |
| M-JADWA-3 | Pelanggan tidak datang | Jamnya kosong lagi |  | L |  | Tertulis dibatalin, Nggak datang. Jamnya bisa dipakai pelanggan lain |

### Servis

Isinya: data barang atau kendaraan, keluhan dan kondisi, pemeriksaan, persetujuan biaya, suku cadang dan ongkos, garansi servis.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-SERVI-1 | Terima, periksa, ajukan biaya, disetujui, perbaiki | Tidak bisa dikerjakan sebelum disetujui | L |  |  | Tes otomatis server: TestRepair. Layarnya belum ditekan satu per satu |
| M-SERVI-2 | Pakai suku cadang | Stoknya berkurang | L |  |  | Tes otomatis server: TestRepair. Layarnya belum ditekan satu per satu |
| M-SERVI-3 | Buka lagi waktu garansi | Tercatat sebagai garansi | L |  |  | Tes otomatis server: TestRepair. Layarnya belum ditekan satu per satu |

### Sewa

Isinya: ketersediaan, per jam, hari, atau bulan, uang jaminan, cek kondisi, denda, perawatan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-SEWA-1 | Sewakan barang yang sama di tanggal yang sama | Ditolak kalau unitnya habis | L |  |  | Tes otomatis server: TestRental. Layarnya belum ditekan satu per satu |
| M-SEWA-2 | Kembalikan telat dan rusak | Dendanya dihitung, jaminannya dipotong sesuai | L |  |  | Tes otomatis server: TestRental. Layarnya belum ditekan satu per satu |
| M-SEWA-3 | Jaminan dikembalikan | Tidak dihitung sebagai penjualan | L |  |  | Tes otomatis server: TestRental. Layarnya belum ditekan satu per satu |

### Proyek

Isinya: tahap dan tenggat, rencana biaya, biaya nyata, bahan terpakai, foto kemajuan, tugas tim.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| M-PROYE-1 | Buat penawaran sampai disetujui | Totalnya terkunci | L |  |  | Tes otomatis server: TestProject. Layarnya belum ditekan satu per satu |
| M-PROYE-2 | Tagih bertahap | Jumlah semua tagihan sama dengan nilai proyek | L |  |  | Tes otomatis server: TestProject. Layarnya belum ditekan satu per satu |
| M-PROYE-3 | Lewati batas revisi | Diingatkan | L | L |  | Tertulis "Lewat 2, boleh nambah biaya" |

### Kemampuan kecil

Tiap kemampuan dinyalakan, dipakai sekali, lalu dimatikan. Waktu mati, isiannya tidak boleh tampil.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| KC1 | Timbang per kilo, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Tombol 1/4 dan 1/2 kilo mengisi 250 dan 500 gram. Harganya pas, stok turun sebanyak itu | L |  |  | Lewat server: 0,25 dan 0,5 kg jadi Rp4.000 dan Rp8.000, stok 10 jadi 9,25 |
| KC2 | Banyak satuan, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Beli 1 dus isi 40, stok naik 40 bungkus. Jual 1 dus, stok turun 40, harganya harga dus | L |  |  | Tes otomatis server: TestUnits, TestSellByWeightOnce. Layarnya belum ditekan satu per satu |
| KC3 | Harga grosir, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Di bawah batas pakai harga biasa. Pas di batas, harganya turun sendiri | L |  |  | Tes otomatis server: TestWholesale, TestPrices. Layarnya belum ditekan satu per satu |
| KC4 | Ukuran dan warna, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Jual ukuran M: stok M turun, ukuran lain tetap. Ukuran yang habis tidak bisa dipilih | L |  |  | Lewat server: M turun, L tetap, yang kurang ditolak |
| KC5 | Nomor seri dan garansi, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Nomor serinya boleh kosong. Kalau diisi, tertulis di nota, dan tidak bisa dijual dua kali | L |  |  | Seri yang sudah dijual ditolak. Tanpa nomor seri tetap bisa, sesuai layarnya |
| KC6 | Tanggal kedaluwarsa, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Yang paling dekat tanggalnya keluar duluan. Yang lewat tanggal ditolak kasir | L |  |  | Lewat server: yang paling dekat keluar duluan, yang lewat tanggal ditolak |
| KC7 | Pelanggan bayar nanti, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Uang laci tidak bertambah, utang pelanggan naik. Waktu dicicil, dua-duanya berubah pas | L |  |  | Tes otomatis server: TestDebts. Layarnya belum ditekan satu per satu |
| KC8 | Poin pelanggan, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Poin naik sesudah lunas, bisa memotong belanja, dan ditarik lagi waktu diretur | L |  |  | Tes otomatis server: TestPointsEarnUseReturn, TestPointsExpire. Layarnya belum ditekan satu per satu |
| KC9 | Alamat antar, dipakai di: Kelontong & sembako, Minimarket, Buah dan sayur, Kain dan tekstil, Bahan bangunan | Alamatnya wajib diisi kalau diantar, dan cuma dilihat yang berhak | L |  |  | Empat usaha. Kain dan tekstil tidak punya papan pesanan, jadi cuma lewat kasir dan tidak dicoba terpisah. TestAddressStaysPrivate |
| KC10 | Nomor meja, dipakai di: Kafe & kedai kopi, Restoran & rumah makan | Mejanya terisi waktu dipesan, kosong lagi sesudah dibayar. Tidak tertukar | L |  |  | Tes otomatis server: TestTableOrders. Layarnya belum ditekan satu per satu |
| KC11 | Hitung bahan menu, dipakai di: Kafe & kedai kopi, Restoran & rumah makan, Gerobak & jajanan, Toko roti, Katering | Jual 1 gelas, bahannya turun sesuai resep. Retur mengembalikan sesuai aturannya | L |  |  | Tes otomatis server: TestRecipeRevision. Layarnya belum ditekan satu per satu |
| KC12 | Uang muka, dipakai di: Laundry kiloan, Laundry satuan, Cuci sepatu dan tas, Percetakan dan fotokopi, Penjahit dan permak | Sisa = total dikurangi uang muka. Tidak bisa lebih besar dari totalnya | L |  |  | Tes otomatis server: TestFlowDatedOrder. Layarnya belum ditekan satu per satu |
| KC13 | Tanggal selesai, dipakai di: Laundry kiloan, Laundry satuan, Cuci sepatu dan tas, Percetakan dan fotokopi, Penjahit dan permak | Yang paling dekat ada di atas, yang lewat ditandai telat |  |  | L | Janji hari ini ada di atas, besok di bawah. Tanda telat terlihat di rental |
| KC14 | Pilih pegawai, dipakai di: Barbershop, Salon & spa, Studio foto atau musik, Lapangan olahraga, Grooming hewan | Petugas yang sudah dipesan di jam itu tidak bisa dipilih lagi | L |  |  | Tes otomatis server: TestBooking. Layarnya belum ditekan satu per satu |
| KC15 | Pesan ruangan, dipakai di: Barbershop, Salon & spa, Studio foto atau musik, Lapangan olahraga, Grooming hewan | Ruangan yang sudah dipesan di jam itu ditolak | L |  |  | Tes otomatis server: TestRoomChecksPlace. Layarnya belum ditekan |
| KC16 | Antrean langsung, dipakai di: Barbershop, Salon & spa, Studio foto atau musik, Lapangan olahraga, Grooming hewan | Nomornya naik satu, dan mulai dari 1 lagi besoknya | L |  |  | Naik satu, besoknya mulai dari 1 lagi. TestQueueNumbersNeverRepeat |
| KC17 | Persetujuan biaya, dipakai di: Bengkel motor, Bengkel mobil, Servis HP, Servis laptop dan komputer, Servis elektronik rumah | Tidak bisa dikerjakan sebelum disetujui. Jam dan biayanya tercatat | L |  |  | Tes otomatis server: TestRepair. Layarnya belum ditekan satu per satu |
| KC18 | Garansi, dipakai di: Bengkel motor, Bengkel mobil, Servis HP, Servis laptop dan komputer, Servis elektronik rumah | Tanggal habisnya terhitung sendiri. Yang lewat ditandai habis | L |  |  | Lima usaha lewat server, bengkel motor di browser |
| KC19 | Uang jaminan, dipakai di: Rental motor & mobil, Kamera & lensa, Alat camping, Alat pesta, Kostum | Tidak masuk penjualan. Dikembalikan penuh atau dipotong, kasnya pas | L |  |  | Tes otomatis server: TestRental. Layarnya belum ditekan satu per satu |
| KC20 | Sewa per jam atau hari, dipakai di: Rental motor & mobil, Kamera & lensa, Alat camping, Alat pesta, Kostum | Lama dikali tarif, pembulatannya sesuai setelan | L |  |  | Tes otomatis server: TestRentIsEarnedOverTime. Layarnya belum ditekan satu per satu |
| KC21 | Cek kondisi, dipakai di: Rental motor & mobil, Kamera & lensa, Alat camping, Alat pesta, Kostum | Kondisi waktu keluar tampil lagi waktu kembali | L |  |  | Lima usaha lewat server, tiga di browser |
| KC22 | Kirim sebagian, dipakai di: Grosir sembako, Agen minuman, Pemasok restoran, Distributor umum | Dikirim + sisa = dipesan. Tidak bisa mengirim melebihi sisanya | L |  |  | Tes otomatis server: TestWarehousePickup. Layarnya belum ditekan satu per satu |
| KC23 | Nomor produksi, dipakai di: Produksi roti, Konveksi, Kerajinan, Minuman kemasan | Dari nomornya ketemu bahan dan tanggal pembuatannya |  | L |  | Nomor, tanggal, dan bahannya tampil. Produksi roti di browser, sisanya tes server |
| KC24 | Barang rusak, dipakai di: Produksi roti, Konveksi, Kerajinan, Minuman kemasan | Yang gagal tidak menambah stok jadi. Biayanya dibagi ke yang bagus | L |  |  | Tes otomatis server: TestProduction. Layarnya belum ditekan satu per satu |
| KC25 | Penawaran, dipakai di: Desain grafis, Pembuatan website, Fotografi acara, Jasa kebersihan, Konsultasi | Berubah sesudah disetujui jadi versi baru, yang lama tetap ada | L |  |  | Lima usaha lewat server. Versi 1 dan 2 dua-duanya tersimpan |
| KC26 | Bayar bertahap, dipakai di: Desain grafis, Pembuatan website, Fotografi acara, Jasa kebersihan, Konsultasi | Jumlah semua termin = nilai proyek, sampai rupiah terakhir | L |  |  | Tes otomatis server: TestProject. Layarnya belum ditekan satu per satu |
| KC27 | Batas revisi, dipakai di: Desain grafis, Pembuatan website, Fotografi acara, Jasa kebersihan, Konsultasi | Lewat jatah ada tandanya, dan bisa ditambah biayanya | L | L |  | Ada tandanya dan bisa ditambah biaya |
| KC28 | Nomor tujuan, dipakai di: Pulsa dan kuota, Voucher digital | Di daftar cuma beberapa angka yang tampil. Lengkapnya cuma di yang mengerjakan | L |  |  | Tes otomatis server: TestDigital. Layarnya belum ditekan satu per satu |
| KC29 | Kode voucher, dipakai di: Pulsa dan kuota, Voucher digital | Jumlahnya tercatat, kodenya tidak tersimpan di mana pun | L |  |  | Tes otomatis server: TestDigital. Layarnya belum ditekan satu per satu |
| KC30 | Referensi pemasok, dipakai di: Pulsa dan kuota, Voucher digital | Nomornya bisa dicari dan tampil di rincian | L | L |  | Pulsa dan voucher, dicari dan ketemu |

## 5. Tiap kategori dan jenis usaha

10 kategori, 57 jenis usaha. Tiap jenis **didaftarkan dari awal**, bukan memakai data contoh.

### 5.1 Toko & perdagangan eceran

Menu bawah: Jual, Riwayat, Kas. Tahapnya: Pilih barang, Tentukan satuan, Periksa total, Bayar, Serahkan nota. Jabatannya: Kepala toko, Kasir, Pramuniaga, Penjaga stok, Admin keuangan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K1-1 | **Kelontong & sembako**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: aktifkan dus, pak, satuan dan berat untuk barang berbeda dalam satu nota |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-2 | Kelontong & sembako, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-3 | Kelontong & sembako, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-4 | **Minimarket**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pindai barcode kemasan, tahan keranjang, panggil kembali saat pembeli siap |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-5 | Minimarket, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-6 | Minimarket, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-7 | **Buah dan sayur**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih grade, tara wadah, catat penyusutan per lot |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-8 | Buah dan sayur, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-9 | Buah dan sayur, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-10 | **Kain dan tekstil**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tentukan roll, warna dan panjang yang dipotong |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-11 | Kain dan tekstil, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-12 | Kain dan tekstil, cara T2: Dilayani dulu, bayar di kasir | Pelayan bantu pilih, Catatannya masuk ke kasir, Bayar di kasir, Barang diserahin. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Titip keranjang, bayar, stok 10 jadi 7, laci pas, tidak bisa dibayar dua kali |
| K1-13 | **Bahan bangunan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: konversi per sku, jual batang, keramik satu dus dan ongkir terpisah |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-14 | Bahan bangunan, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-15 | Bahan bangunan, cara T2: Dilayani dulu, bayar di kasir | Pelayan bantu pilih, Catatannya masuk ke kasir, Bayar di kasir, Barang diserahin. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Sama dengan K1-12 |
| K1-16 | Bahan bangunan, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-17 | **Pakaian dan sepatu**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih model, ukuran lalu warna. tukar barang membuat retur dan nota pengganti |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-18 | Pakaian dan sepatu, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-19 | Pakaian dan sepatu, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-20 | **Kosmetik**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: lacak warna, batch dan masa kedaluwarsa. pilih batch layak yang paling dekat habis masa pakai |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-21 | Kosmetik, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-22 | Kosmetik, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-23 | **Elektronik & aksesori HP**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pindai nomor seri atau imei dan rekam garansi pada unit |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-24 | Elektronik & aksesori HP, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-25 | Elektronik & aksesori HP, cara T2: Dilayani dulu, bayar di kasir | Pelayan bantu pilih, Catatannya masuk ke kasir, Bayar di kasir, Barang diserahin. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Sama dengan K1-12 |
| K1-26 | Elektronik & aksesori HP, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-27 | **Frozen food**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih lot, berat kemasan dan tanggal habis. catat rusak saat penyimpanan |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-28 | Frozen food, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-29 | Frozen food, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-30 | **Parfum isi ulang**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tentukan volume cairan dan tipe botol, pisahkan harga botol |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-31 | Parfum isi ulang, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-32 | **Pet shop**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: jual pakan curah dan produk, buka jadwal grooming bila dipilih |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-33 | Pet shop, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-34 | Pet shop, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-35 | **Toko pertanian**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat varietas benih, batch dan isi sak per produk |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-36 | Toko pertanian, cara T1: Pilih, bayar, bawa | Pembeli pilih barang, Kasir hitung, Bayar, Barang dibawa. Bayar di kasir. Kas, stok, dan laporannya cocok | L |  |  | Bayar di kasir: stok, kas, dan laporan cocok, dicoba di warung lewat server. Layar jenis usaha ini belum ditekan |
| K1-37 | Toko pertanian, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-38 | **Toko online barang fisik**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: cocokkan id kanal, stok, kemas, resi dan retur |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K1-39 | Toko online barang fisik, cara T4: Pesanan marketplace | Nomor pesanan dicatat, Barang dikemas, Dikirim, Sampai, Uangnya cair. Lewat marketplace. Kas, stok, dan laporannya cocok | L |  |  | Cara T4 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K1-40 | Toko online barang fisik, cara T3: Pesan dulu, diambil atau diantar | Pesanan masuk, Barang disiapin, Diambil atau diantar, Lunas, beres. Boleh uang muka, lunas waktu sampai. Kas, stok, dan laporannya cocok | L |  |  | Cara T3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |

### 5.2 Makanan & minuman

Menu bawah: Pesanan, Dapur, Kas. Tahapnya: Catat pesanan, Konfirmasi, Siapkan, Siap disajikan, Serahkan, Tutup pesanan. Jabatannya: Manajer resto, Kasir, Pelayan, Koki atau barista, Penjaga bahan, Admin keuangan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K2-1 | **Kafe & kedai kopi**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih ukuran, gula, es dan topping. buat tiket minuman terpisah |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K2-2 | Kafe & kedai kopi, cara M1: Bayar dulu, diantar ke meja | Pesan di kasir, Bayar, Dapat nomor meja, Dibikin, Diantar ke meja. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara M1 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayFirst, TestFlowSettings. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-3 | Kafe & kedai kopi, cara M2: Bayar dulu, ambil sendiri | Pesan di kasir, Bayar, Dapat nomor antrean, Dibikin, Dipanggil, terus diambil. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara M2 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayFirst, TestFlowSettings. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-4 | Kafe & kedai kopi, cara M3: Makan dulu, bayar di akhir | Pilih meja, Pesan, Dimasak dan diantar, Boleh nambah, Bayar, Meja kosong lagi. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara M3 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayFirst, TestFlowPayLater. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-5 | **Restoran & rumah makan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: buka meja, tambah beberapa putaran, pindah meja dan pecah pembayaran |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K2-6 | Restoran & rumah makan, cara M3: Makan dulu, bayar di akhir | Pilih meja, Pesan, Dimasak dan diantar, Boleh nambah, Bayar, Meja kosong lagi. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara M3 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayFirst, TestFlowPayLater. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-7 | Restoran & rumah makan, cara M1: Bayar dulu, diantar ke meja | Pesan di kasir, Bayar, Dapat nomor meja, Dibikin, Diantar ke meja. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara M1 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayFirst, TestFlowSettings. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-8 | Restoran & rumah makan, cara M4: Pilih, bayar, langsung dibawa | Pembeli pilih, Kasir hitung, Bayar, Dibawa. Bayar langsung. Kas, stok, dan laporannya cocok | L |  |  | Cara M4 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayLater. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-9 | **Gerobak & jajanan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tampilkan favorit, jumlah cepat dan antrean tanpa denah meja |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K2-10 | Gerobak & jajanan, cara M4: Pilih, bayar, langsung dibawa | Pembeli pilih, Kasir hitung, Bayar, Dibawa. Bayar langsung. Kas, stok, dan laporannya cocok | L |  |  | Cara M4 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayLater. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-11 | Gerobak & jajanan, cara M2: Bayar dulu, ambil sendiri | Pesan di kasir, Bayar, Dapat nomor antrean, Dibikin, Dipanggil, terus diambil. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara M2 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayFirst, TestFlowSettings. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-12 | **Toko roti**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih hasil produksi per batch dan jam tarik produk dari etalase |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K2-13 | Toko roti, cara M4: Pilih, bayar, langsung dibawa | Pembeli pilih, Kasir hitung, Bayar, Dibawa. Bayar langsung. Kas, stok, dan laporannya cocok | L |  |  | Cara M4 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowPayLater. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-14 | Toko roti, cara M5: Pesan buat tanggal tertentu | Pesan jumlah dan tanggalnya, Uang muka, Belanja dan masak, Diambil atau diantar, Lunasi. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara M5 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowDatedOrder, TestFlowDelivered. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-15 | **Katering**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tentukan tanggal acara, jumlah porsi, alamat, tenggat perubahan dan dp |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K2-16 | Katering, cara M5: Pesan buat tanggal tertentu | Pesan jumlah dan tanggalnya, Uang muka, Belanja dan masak, Diambil atau diantar, Lunasi. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara M5 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowDatedOrder, TestFlowDelivered. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-17 | **Dapur pesanan online**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: masuk dari beberapa kanal, cek id sumber, siapkan, panggil kurir |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K2-18 | Dapur pesanan online, cara M6: Pesanan aplikasi | Pesanan masuk, Nomornya dicatat, Dibikin, Diambil kurir, Uangnya masuk. Lewat aplikasi, atau langsung. Kas, stok, dan laporannya cocok |  | L |  | Tampil di dapur dengan nomornya. Kas tunai tetap Rp0, stok 20 jadi 18, laporan Rp40.000. Nomor yang sama ditolak |
| K2-19 | **Depot air minum**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat galon kosong diterima, galon keluar dan jaminan wadah |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K2-20 | Depot air minum, cara M7: Isi atau tukar galon di tempat | Galon kosong datang, Diisi atau ditukar, Bayar, Dibawa. Bayar langsung. Kas, stok, dan laporannya cocok | L |  |  | Cara M7 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowDelivered. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K2-21 | Depot air minum, cara M8: Galon diantar | Pesan, Galon disiapin, Diantar, Galon kosong diambil, Bayar. Bayar waktu diantar. Kas, stok, dan laporannya cocok | L |  |  | Cara M8 lolos dari awal sampai uangnya masuk laporan, lewat TestFlowDelivered. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |

### 5.3 Jasa pengerjaan

Menu bawah: Pesanan, Proses, Siap diambil. Tahapnya: Terima barang, Hitung tarif, Konfirmasi, Kerjakan, Periksa, Siap diambil, Serahkan. Jabatannya: Kepala cabang, Kasir, Penerima pesanan, Petugas kerja, Kurir.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K3-1 | **Laundry kiloan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: timbang bersih, tampilkan minimum, urutkan cuci, kering, setrika, kemas |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K3-2 | Laundry kiloan, cara K1: Tinggal dulu, bayar waktu ambil | Barang diterima, Biayanya dihitung, Dikerjain, Siap diambil, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara K1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-3 | Laundry kiloan, cara K2: Tinggal dulu, bayar di awal | Barang diterima, Biayanya dihitung, Bayar, Dikerjain, Siap diambil, Diserahin. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara K2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-4 | Laundry kiloan, cara K4: Dijemput dan diantar | Minta dijemput, Biayanya dihitung, Dikerjain, Diantar balik, Bayar. Bayar waktu diantar. Kas, stok, dan laporannya cocok | L |  |  | Cara K4 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-5 | **Laundry satuan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: identifikasi setiap kain, label tiket, catat perlakuan khusus |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K3-6 | Laundry satuan, cara K1: Tinggal dulu, bayar waktu ambil | Barang diterima, Biayanya dihitung, Dikerjain, Siap diambil, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara K1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-7 | Laundry satuan, cara K2: Tinggal dulu, bayar di awal | Barang diterima, Biayanya dihitung, Bayar, Dikerjain, Siap diambil, Diserahin. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara K2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-8 | Laundry satuan, cara K4: Dijemput dan diantar | Minta dijemput, Biayanya dihitung, Dikerjain, Diantar balik, Bayar. Bayar waktu diantar. Kas, stok, dan laporannya cocok | L |  |  | Cara K4 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-9 | **Cuci sepatu dan tas**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat material, kerusakan awal dan foto atas izin |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K3-10 | Cuci sepatu dan tas, cara K1: Tinggal dulu, bayar waktu ambil | Barang diterima, Biayanya dihitung, Dikerjain, Siap diambil, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara K1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-11 | Cuci sepatu dan tas, cara K2: Tinggal dulu, bayar di awal | Barang diterima, Biayanya dihitung, Bayar, Dikerjain, Siap diambil, Diserahin. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara K2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-12 | Cuci sepatu dan tas, cara K4: Dijemput dan diantar | Minta dijemput, Biayanya dihitung, Dikerjain, Diantar balik, Bayar. Bayar waktu diantar. Kas, stok, dan laporannya cocok | L |  |  | Cara K4 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-13 | **Percetakan dan fotokopi**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih ukuran, sisi, tinta, bahan, finishing dan persetujuan desain |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K3-14 | Percetakan dan fotokopi, cara K3: Ditunggu sampai jadi | Datang, masuk antrean, Dikerjain, Bayar, Beres. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara K3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-15 | Percetakan dan fotokopi, cara K5: Disetujui dulu baru dikerjain | Pesan, Diukur atau dibikinin desain, Pelanggan setuju, Uang muka, Dikerjain dan dicoba, Lunasi, diserahin. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara K5 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-16 | **Penjahit dan permak**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat ukuran yang perlu, jenis perubahan, jadwal pas dan koreksi |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K3-17 | Penjahit dan permak, cara K1: Tinggal dulu, bayar waktu ambil | Barang diterima, Biayanya dihitung, Dikerjain, Siap diambil, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara K1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-18 | Penjahit dan permak, cara K3: Ditunggu sampai jadi | Datang, masuk antrean, Dikerjain, Bayar, Beres. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara K3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-19 | Penjahit dan permak, cara K5: Disetujui dulu baru dikerjain | Pesan, Diukur atau dibikinin desain, Pelanggan setuju, Uang muka, Dikerjain dan dicoba, Lunasi, diserahin. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara K5 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-20 | **Cuci kendaraan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih kelas kendaraan, paket, jalur cuci dan antrean |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K3-21 | Cuci kendaraan, cara K3: Ditunggu sampai jadi | Datang, masuk antrean, Dikerjain, Bayar, Beres. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara K3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K3-22 | Cuci kendaraan, cara K1: Tinggal dulu, bayar waktu ambil | Barang diterima, Biayanya dihitung, Dikerjain, Siap diambil, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara K1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |

### 5.4 Jasa reservasi

Menu bawah: Jadwal, Antrean, Layanan. Tahapnya: Pilih layanan, Cari slot, Tahan sementara, Konfirmasi, Hadir, Selesai. Jabatannya: Manajer, Kasir, Resepsionis, Kapster atau terapis.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K4-1 | **Barbershop**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih barber, antre langsung atau pesan jam. gabungkan potong dan cuci |  | L |  | 17 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K4-2 | Barbershop, cara J1: Datang langsung, antre | Datang, Dapat nomor, Dipanggil, Dilayani, Bayar. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara J1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestQueueIsNotALoophole. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-3 | Barbershop, cara J2: Janji dulu, bayar setelah selesai | Pilih jam, Dikonfirmasi, Datang, Dilayani, Bayar. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara J2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-4 | Barbershop, cara J3: Janji pakai uang muka | Pilih jam, Uang muka, Jamnya kekunci, Datang dan dilayani, Lunasi. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara J3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-5 | **Salon & spa**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: gabungkan terapis, ruang, durasi dan bahan |  | L |  | 17 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K4-6 | Salon & spa, cara J2: Janji dulu, bayar setelah selesai | Pilih jam, Dikonfirmasi, Datang, Dilayani, Bayar. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara J2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-7 | Salon & spa, cara J1: Datang langsung, antre | Datang, Dapat nomor, Dipanggil, Dilayani, Bayar. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara J1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestQueueIsNotALoophole. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-8 | Salon & spa, cara J3: Janji pakai uang muka | Pilih jam, Uang muka, Jamnya kekunci, Datang dan dilayani, Lunasi. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara J3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-9 | Salon & spa, cara J6: Paket beberapa kali datang | Pilih paket, Bayar, Tiap datang jatahnya berkurang, Habis, Beli lagi. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara J6 lolos lewat TestVisitPackage. Layar jenis usaha ini belum ditekan |
| K4-10 | **Studio foto atau musik**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih ruangan, jam, alat tambahan dan jeda persiapan |  | L |  | 17 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K4-11 | Studio foto atau musik, cara J3: Janji pakai uang muka | Pilih jam, Uang muka, Jamnya kekunci, Datang dan dilayani, Lunasi. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara J3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-12 | Studio foto atau musik, cara J4: Bayar lunas dulu, baru pakai | Pilih jam, Bayar lunas, Jamnya kekunci, Datang dan pakai, Beres. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara J4 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-13 | **Lapangan olahraga**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tetapkan lapangan dan tarif menurut jam ramai |  | L |  | 17 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K4-14 | Lapangan olahraga, cara J4: Bayar lunas dulu, baru pakai | Pilih jam, Bayar lunas, Jamnya kekunci, Datang dan pakai, Beres. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara J4 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-15 | Lapangan olahraga, cara J3: Janji pakai uang muka | Pilih jam, Uang muka, Jamnya kekunci, Datang dan dilayani, Lunasi. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara J3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestFlowStaysInItsCategory. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-16 | **Grooming hewan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih ukuran hewan, groomer, catatan dan jadwal ambil |  | L |  | 17 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K4-17 | Grooming hewan, cara J5: Dititip, terus dijemput | Janji dulu, Datang, dititip, Dikerjain, Siap dijemput, Bayar, Diserahin. Bayar waktu dijemput. Kas, stok, dan laporannya cocok | L |  |  | Cara J5 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-18 | **Kursus dan kelas**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: atur kapasitas kelas, paket pertemuan dan kehadiran |  | L |  | 17 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K4-19 | Kursus dan kelas, cara J7: Kelas dengan jadwal tetap | Daftar ke kelas, Bayar, Kursinya kekunci, Hadir tiap pertemuan, Paket selesai. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara J7 lolos dari awal sampai uangnya masuk laporan, lewat TestClassFlow. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K4-20 | Kursus dan kelas, cara J6: Paket beberapa kali datang | Pilih paket, Bayar, Tiap datang jatahnya berkurang, Habis, Beli lagi. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara J6 lolos lewat TestVisitPackage. Layar jenis usaha ini belum ditekan |
| K4-21 | Kursus dan kelas, cara J8: Iuran tiap bulan | Daftar, Tagihan bulan pertama, Ikut kelas, Bulan depan ditagih lagi, Berhenti kapan aja. Bayar tiap bulan. Kas, stok, dan laporannya cocok | L |  |  | Cara J8 lolos lewat TestMonthlyBills. Layar jenis usaha ini belum ditekan |

### 5.5 Bengkel & perbaikan

Menu bawah: Pekerjaan, Suku cadang, Riwayat. Tahapnya: Terima, Periksa, Ajukan biaya, Disetujui, Perbaiki, Uji, Serahkan. Jabatannya: Kepala bengkel, Kasir, Penerima servis, Mekanik atau teknisi, Penjaga suku cadang.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K5-1 | **Bengkel motor**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat kendaraan, kilometer dan bagian yang diganti |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K5-2 | Bengkel motor, cara B2: Servis cepat, ditunggu | Datang, Harga disetujui di tempat, Dikerjain, Bayar, Beres. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara B2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestQuickRepair. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K5-3 | Bengkel motor, cara B1: Dicek, disetujui, baru dikerjain | Barang diterima, Dicek, Pelanggan setuju biayanya, Dikerjain dan dites, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara B1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K5-4 | **Bengkel mobil**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: buat daftar pemeriksaan per bagian, jam teknisi dan persetujuan tambahan |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K5-5 | Bengkel mobil, cara B1: Dicek, disetujui, baru dikerjain | Barang diterima, Dicek, Pelanggan setuju biayanya, Dikerjain dan dites, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara B1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K5-6 | Bengkel mobil, cara B2: Servis cepat, ditunggu | Datang, Harga disetujui di tempat, Dikerjain, Bayar, Beres. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara B2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestQuickRepair. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K5-7 | **Servis HP**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: kode perangkat, kondisi layar, aksesori masuk. jangan simpan pin pelanggan |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K5-8 | Servis HP, cara B1: Dicek, disetujui, baru dikerjain | Barang diterima, Dicek, Pelanggan setuju biayanya, Dikerjain dan dites, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara B1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K5-9 | Servis HP, cara B2: Servis cepat, ditunggu | Datang, Harga disetujui di tempat, Dikerjain, Bayar, Beres. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara B2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestQuickRepair. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K5-10 | **Servis laptop dan komputer**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat adaptor, izin tindakan pada data, hasil pengujian |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K5-11 | Servis laptop dan komputer, cara B1: Dicek, disetujui, baru dikerjain | Barang diterima, Dicek, Pelanggan setuju biayanya, Dikerjain dan dites, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara B1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K5-12 | **Servis elektronik rumah**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: jadwal kunjungan, hasil pemeriksaan dan biaya transport |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K5-13 | Servis elektronik rumah, cara B3: Teknisi datang ke rumah | Pesan jadwal, Teknisi datang, Dicek, Pelanggan setuju biayanya, Diperbaiki, Bayar di tempat. Bayar di tempat. Kas, stok, dan laporannya cocok | L |  |  | Cara B3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K5-14 | Servis elektronik rumah, cara B1: Dicek, disetujui, baru dikerjain | Barang diterima, Dicek, Pelanggan setuju biayanya, Dikerjain dan dites, Bayar, Diserahin. Bayar waktu ambil. Kas, stok, dan laporannya cocok | L |  |  | Cara B1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |

### 5.6 Penyewaan aset

Menu bawah: Kalender, Keluar, Kembali. Tahapnya: Cek ketersediaan, Reservasi, Serah keluar, Dipakai, Dikembalikan, Periksa, Tutup. Jabatannya: Manajer, Kasir, Admin sewa, Pengecek barang, Kurir.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K6-1 | **Rental motor & mobil**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih unit, jarak tempuh, bahan bakar dan jam kembali |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K6-2 | Rental motor & mobil, cara S1: Pesan tanggal, terus ambil | Pesan tanggalnya, Bayar sewa dan jaminan, Dibawa, Dikembaliin, Dicek, jaminan balik. Lunas sebelum dibawa. Kas, stok, dan laporannya cocok | L |  |  | Cara S1 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-3 | Rental motor & mobil, cara S2: Datang langsung sewa | Datang, Bayar sewa dan jaminan, Langsung dibawa, Dikembaliin, Dicek, jaminan balik. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara S2 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-4 | Rental motor & mobil, cara S4: Pakai sopir | Pesan tanggal dan tujuan, Uang muka, Sopir jemput, Dipakai, Lunasi. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara S4 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-5 | **Kamera & lensa**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pilih nomor seri dan cek baterai serta aksesori |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K6-6 | Kamera & lensa, cara S1: Pesan tanggal, terus ambil | Pesan tanggalnya, Bayar sewa dan jaminan, Dibawa, Dikembaliin, Dicek, jaminan balik. Lunas sebelum dibawa. Kas, stok, dan laporannya cocok | L |  |  | Cara S1 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-7 | Kamera & lensa, cara S2: Datang langsung sewa | Datang, Bayar sewa dan jaminan, Langsung dibawa, Dikembaliin, Dicek, jaminan balik. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara S2 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-8 | **Alat camping**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tentukan paket tenda, jumlah pasak dan waktu pengeringan |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K6-9 | Alat camping, cara S1: Pesan tanggal, terus ambil | Pesan tanggalnya, Bayar sewa dan jaminan, Dibawa, Dikembaliin, Dicek, jaminan balik. Lunas sebelum dibawa. Kas, stok, dan laporannya cocok | L |  |  | Cara S1 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-10 | Alat camping, cara S2: Datang langsung sewa | Datang, Bayar sewa dan jaminan, Langsung dibawa, Dikembaliin, Dicek, jaminan balik. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara S2 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-11 | **Alat pesta**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: sewa berdasarkan jumlah, jadwal kirim, pasang dan bongkar |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K6-12 | Alat pesta, cara S3: Diantar, dipasang, dibongkar | Pesan tanggal acara, Uang muka, Diantar dan dipasang, Acara, Dibongkar dan dihitung, Lunasi. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara S3 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-13 | Alat pesta, cara S1: Pesan tanggal, terus ambil | Pesan tanggalnya, Bayar sewa dan jaminan, Dibawa, Dikembaliin, Dicek, jaminan balik. Lunas sebelum dibawa. Kas, stok, dan laporannya cocok | L |  |  | Cara S1 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-14 | **Kostum**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: ukuran, jadwal pas, perlengkapan, jadwal cuci setelah kembali |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K6-15 | Kostum, cara S1: Pesan tanggal, terus ambil | Pesan tanggalnya, Bayar sewa dan jaminan, Dibawa, Dikembaliin, Dicek, jaminan balik. Lunas sebelum dibawa. Kas, stok, dan laporannya cocok | L |  |  | Cara S1 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K6-16 | Kostum, cara S2: Datang langsung sewa | Datang, Bayar sewa dan jaminan, Langsung dibawa, Dikembaliin, Dicek, jaminan balik. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara S2 lolos dari awal sampai uangnya masuk laporan, lewat TestRentalFlows. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |

### 5.7 Grosir & distribusi

Menu bawah: Pesanan, Gudang, Tagihan. Tahapnya: Pesan, Periksa batas kredit, Alokasikan stok, Kirim, Terima, Tagih, Lunas. Jabatannya: Kepala operasional, Sales, Kasir, Staf gudang, Sopir, Admin keuangan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K7-1 | **Grosir sembako**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tentukan ambang per produk, harga berjenjang dan konversi |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K7-2 | Grosir sembako, cara G1: Pesan, kirim, bayar tempo | Pesanan masuk, Batas utang dicek, Barang disiapin, Dikirim dan diterima, Ditagih sampai lunas. Bayar sesuai tempo. Kas, stok, dan laporannya cocok | L |  |  | Cara G1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K7-3 | Grosir sembako, cara G2: Ambil di gudang, bayar langsung | Pesan di tempat, Barang disiapin, Bayar, Dibawa. Bayar langsung. Kas, stok, dan laporannya cocok | L |  |  | Cara G2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestWarehousePickup. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K7-4 | **Agen minuman**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: pisahkan peti dan botol yang harus kembali, catat jaminan |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K7-5 | Agen minuman, cara G1: Pesan, kirim, bayar tempo | Pesanan masuk, Batas utang dicek, Barang disiapin, Dikirim dan diterima, Ditagih sampai lunas. Bayar sesuai tempo. Kas, stok, dan laporannya cocok | L |  |  | Cara G1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K7-6 | Agen minuman, cara G2: Ambil di gudang, bayar langsung | Pesan di tempat, Barang disiapin, Bayar, Dibawa. Bayar langsung. Kas, stok, dan laporannya cocok | L |  |  | Cara G2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp, TestWarehousePickup. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K7-7 | **Pemasok restoran**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: jadwal rutin, berat aktual, menu pengganti berdasarkan konfirmasi |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K7-8 | Pemasok restoran, cara G3: Kiriman rutin | Harinya udah tetap, Jumlahnya dipastiin, Ditimbang dan dikirim, Ditagih sesuai yang diterima. Bayar sesuai tempo. Kas, stok, dan laporannya cocok | L |  |  | Cara G3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K7-9 | Pemasok restoran, cara G1: Pesan, kirim, bayar tempo | Pesanan masuk, Batas utang dicek, Barang disiapin, Dikirim dan diterima, Ditagih sampai lunas. Bayar sesuai tempo. Kas, stok, dan laporannya cocok | L |  |  | Cara G1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K7-10 | **Distributor umum**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: daftar muat, sales, area pengiriman dan tagihan per toko |  | L |  | 19 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K7-11 | Distributor umum, cara G4: Sales ambil pesanan | Sales datang ke toko, Pesanan dicatat, Dimuat per area, Dikirim, Ditagih per toko. Bayar sesuai tempo. Kas, stok, dan laporannya cocok | L |  |  | Cara G4 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K7-12 | Distributor umum, cara G5: Sales bawa barang keliling | Barang dimuat, Dijual langsung di toko, Sisanya dihitung, Uangnya disetor. Disetor waktu sales balik. Kas, stok, dan laporannya cocok | L |  |  | Cara G5 lolos lewat TestCarriedBySales. Layar jenis usaha ini belum ditekan |
| K7-13 | Distributor umum, cara G1: Pesan, kirim, bayar tempo | Pesanan masuk, Batas utang dicek, Barang disiapin, Dikirim dan diterima, Ditagih sampai lunas. Bayar sesuai tempo. Kas, stok, dan laporannya cocok | L |  |  | Cara G1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |

### 5.8 Produksi sederhana

Menu bawah: Produksi, Bahan, Hasil. Tahapnya: Rencana, Hitung bahan, Keluarkan bahan, Proses, Periksa hasil, Masukkan stok jadi. Jabatannya: Kepala produksi, Admin pesanan, Petugas produksi, Staf gudang, Admin keuangan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K8-1 | **Produksi roti**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: resep tepung, telur, batch panggang dan lot barang jadi |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K8-2 | Produksi roti, cara P1: Bikin buat stok | Rencana, Bahan dihitung, Dibikin, Hasilnya dicek, Masuk stok, Dijual. Bayar waktu barangnya dijual. Kas, stok, dan laporannya cocok | L |  |  | Cara P1 lolos dari awal sampai uangnya masuk laporan, lewat TestMadeToOrder. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K8-3 | Produksi roti, cara P2: Bikin sesuai pesanan | Pesanan dan ukurannya, Uang muka, Dibikin, Hasilnya dicek, Lunasi, Diserahin. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara P2 lolos dari awal sampai uangnya masuk laporan, lewat TestMadeToOrder. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K8-4 | Produksi roti, cara P4: Titip jual ke warung | Barang dititip, Dicek berkala, Yang laku ditagih, Sisanya tetap atau diambil. Setelah laku. Kas, stok, dan laporannya cocok | L |  |  | Cara P4 lolos lewat TestConsignment. Layar jenis usaha ini belum ditekan |
| K8-5 | **Konveksi**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat kain, ukuran pesanan, hasil per ukuran dan sisa potong |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K8-6 | Konveksi, cara P2: Bikin sesuai pesanan | Pesanan dan ukurannya, Uang muka, Dibikin, Hasilnya dicek, Lunasi, Diserahin. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara P2 lolos dari awal sampai uangnya masuk laporan, lewat TestMadeToOrder. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K8-7 | Konveksi, cara P1: Bikin buat stok | Rencana, Bahan dihitung, Dibikin, Hasilnya dicek, Masuk stok, Dijual. Bayar waktu barangnya dijual. Kas, stok, dan laporannya cocok | L |  |  | Cara P1 lolos dari awal sampai uangnya masuk laporan, lewat TestMadeToOrder. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K8-8 | Konveksi, cara P3: Bahan dari pelanggan | Bahan titipan diterima, Dihitung, Dikerjain, Sisa bahannya dicek, Bayar upah, Diserahin. Upahnya aja, waktu diambil. Kas, stok, dan laporannya cocok | L |  |  | Cara P3 lolos lewat TestCustomerMaterials. Layar jenis usaha ini belum ditekan |
| K8-9 | **Kerajinan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat komponen, jam kerja dan barang pesanan khusus |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K8-10 | Kerajinan, cara P1: Bikin buat stok | Rencana, Bahan dihitung, Dibikin, Hasilnya dicek, Masuk stok, Dijual. Bayar waktu barangnya dijual. Kas, stok, dan laporannya cocok | L |  |  | Cara P1 lolos dari awal sampai uangnya masuk laporan, lewat TestMadeToOrder. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K8-11 | Kerajinan, cara P2: Bikin sesuai pesanan | Pesanan dan ukurannya, Uang muka, Dibikin, Hasilnya dicek, Lunasi, Diserahin. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara P2 lolos dari awal sampai uangnya masuk laporan, lewat TestMadeToOrder. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K8-12 | **Minuman kemasan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: produksi cairan, isi botol, catat tutup dan kemasan |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K8-13 | Minuman kemasan, cara P1: Bikin buat stok | Rencana, Bahan dihitung, Dibikin, Hasilnya dicek, Masuk stok, Dijual. Bayar waktu barangnya dijual. Kas, stok, dan laporannya cocok | L |  |  | Cara P1 lolos dari awal sampai uangnya masuk laporan, lewat TestMadeToOrder. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K8-14 | Minuman kemasan, cara P4: Titip jual ke warung | Barang dititip, Dicek berkala, Yang laku ditagih, Sisanya tetap atau diambil. Setelah laku. Kas, stok, dan laporannya cocok | L |  |  | Cara P4 lolos lewat TestConsignment. Layar jenis usaha ini belum ditekan |

### 5.9 Jasa profesional & lapangan

Menu bawah: Proyek, Tugas, Tagihan. Tahapnya: Permintaan, Penawaran, Disepakati, Kerjakan, Tinjau, Serahkan, Tagih sisa. Jabatannya: Koordinator, Admin, Anggota tim, Admin keuangan.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K9-1 | **Desain grafis**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: brief, jumlah konsep, revisi dan persetujuan berkas |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K9-2 | Desain grafis, cara R1: Penawaran, terus bayar bertahap | Permintaan, Penawaran, Sepakat, Uang muka, Dikerjain dan direvisi, Tagih sisanya. Bayar bertahap. Kas, stok, dan laporannya cocok | L |  |  | Cara R1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K9-3 | Desain grafis, cara R2: Harga tetap, langsung dikerjain | Pilih layanan, Uang muka atau lunas, Dikerjain, Revisi sesuai jatah, Diserahin. Bayar di awal, boleh dibagi dua. Kas, stok, dan laporannya cocok | L |  |  | Cara R2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K9-4 | **Pembuatan website**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tahap desain, implementasi, penerimaan dan masa pemeliharaan |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K9-5 | Pembuatan website, cara R1: Penawaran, terus bayar bertahap | Permintaan, Penawaran, Sepakat, Uang muka, Dikerjain dan direvisi, Tagih sisanya. Bayar bertahap. Kas, stok, dan laporannya cocok | L |  |  | Cara R1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K9-6 | Pembuatan website, cara R6: Langganan bulanan | Sepakat isi dan harganya, Tagihan bulan pertama, Dikerjain tiap bulan, Bulan depan ditagih lagi, Berhenti kapan aja. Bayar tiap bulan. Kas, stok, dan laporannya cocok | L |  |  | Cara R6 lolos lewat TestMonthlyBillAttacks. Layar jenis usaha ini belum ditekan |
| K9-7 | **Fotografi acara**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: tanggal acara, kru, hasil foto, seleksi dan serah |  | L |  | Menunya dibuka di HP 390 lewat browser, masih kosong |
| K9-8 | Fotografi acara, cara R3: Paket buat tanggal acara | Pilih paket dan tanggal, Uang muka, tanggal kekunci, Acara, Pilih dan edit hasil, Lunasi, Hasil dikirim. Uang muka, terus dilunasi. Kas, stok, dan laporannya cocok | L |  |  | Cara R3 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K9-9 | **Jasa kebersihan**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: lokasi, luas, tim, waktu kunjungan dan bukti selesai |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K9-10 | Jasa kebersihan, cara R4: Datang ke lokasi, sekali selesai | Pesan jadwal dan alamat, Tim datang, Dikerjain, Dicek bareng, Bayar. Bayar setelah selesai. Kas, stok, dan laporannya cocok | L |  |  | Cara R4 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K9-11 | Jasa kebersihan, cara R1: Penawaran, terus bayar bertahap | Permintaan, Penawaran, Sepakat, Uang muka, Dikerjain dan direvisi, Tagih sisanya. Bayar bertahap. Kas, stok, dan laporannya cocok | L |  |  | Cara R1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K9-12 | Jasa kebersihan, cara R6: Langganan bulanan | Sepakat isi dan harganya, Tagihan bulan pertama, Dikerjain tiap bulan, Bulan depan ditagih lagi, Berhenti kapan aja. Bayar tiap bulan. Kas, stok, dan laporannya cocok | L |  |  | Cara R6 lolos lewat TestMonthlyBillAttacks. Layar jenis usaha ini belum ditekan |
| K9-13 | **Konsultasi**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: catat jenis sesi, durasi dan hasil minimum |  | L |  | 18 menu dibuka di HP 390 lewat browser, masih kosong. Yang khasnya belum dicoba |
| K9-14 | Konsultasi, cara R5: Per sesi | Janji, Sesinya jalan, Ringkasan ditulis, Bayar. Bayar di akhir. Kas, stok, dan laporannya cocok | L |  |  | Cara R5 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K9-15 | Konsultasi, cara R1: Penawaran, terus bayar bertahap | Permintaan, Penawaran, Sepakat, Uang muka, Dikerjain dan direvisi, Tagih sisanya. Bayar bertahap. Kas, stok, dan laporannya cocok | L |  |  | Cara R1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |

### 5.10 Produk digital

Menu bawah: Pesanan, Diproses, Riwayat. Tahapnya: Buat pesanan, Verifikasi tujuan, Konfirmasi pembayaran, Proses, Cek hasil, Selesai. Jabatannya: Penanggung jawab, Kasir.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| K10-1 | **Pulsa dan kuota**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: konfirmasi nomor tersamarkan, nominal dan operator | L | L |  | Menu Pesanan terbuka lagi |
| K10-2 | Pulsa dan kuota, cara D1: Bayar dulu, baru diproses | Nomornya dicek, Bayar, Diproses, Hasilnya dicek, Beres. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara D1 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |
| K10-3 | **Voucher digital**. Daftar, lalu lihat Beranda dan semua menunya | Menunya pas, bukan menu usaha lain. Yang khas: alokasikan satu kode hanya kepada satu order terbayar | L | L |  | Menu Pesanan terbuka lagi |
| K10-4 | Voucher digital, cara D2: Bayar dulu, dapat kode | Pilih voucher, Bayar, Satu kode dikasih, Beres. Bayar di awal. Kas, stok, dan laporannya cocok | L |  |  | Cara D2 lolos dari awal sampai uangnya masuk laporan, lewat TestEveryFlowAddsUp. Mesinnya dipakai bersama. Layar jenis usaha ini belum ditekan |

## 6. Toko online
Alur baru di [rencana alur toko](../rancangan/rencana-alur-toko.md) ditambahkan ke sini sesudah dibuat.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| TO1 | Buka toko, pilih alamat, pajang barang, terbitkan | Menunggu dicek tim, lalu tayang di nama.bantuumkm.id | L | L |  | Dari kosong sampai tayang. Alamat depannya dicoba di laptop, bukan nama.bantuumkm.id |
| TO2 | Pakai alamat terlarang atau yang mirip nama orang lain | Ditolak dengan saran | L | L |  | Ditolak dengan benar. Kabar dari tim tampil di lonceng, paling lama 5 menit |
| TO3 | Coba semua template, warna, dan modulnya | Yang dilihat pembeli sama dengan contohnya | L | L | - | 10 template dengan 1 dan 3 barang. Tulisan contoh dan janji kirim tidak ikut tampil |
| TO4 | Pembeli memesan dari HP lain | Nomor pesanannya muncul dan notifikasi penjual bunyi | L | L |  | Warung dan kafe, dua layar. Bunyi di HP belum dicoba |
| TO5 | Penjual menerima, mengemas, mengirim | Halaman pembeli berubah sendiri tanpa dimuat ulang | L | L |  | Roti di 390 dan kafe di 1280 |
| TO6 | Penjual menolak dengan alasan | Pembeli membaca alasannya | L | L |  | Alasannya terbaca tanpa dimuat ulang |
| TO7 | Pembeli membatalkan sebelum dijawab | Penjual melihatnya langsung | L | L |  | Tertulis "Dibatalin pembeli", berubah sendiri dalam 3 detik |
| TO8 | Penjual menerima bersamaan dengan pembeli membatalkan | Cuma satu yang menang, dua layarnya sama | L | L |  | 15 kali bersamaan lewat server: selalu satu pemenang, dua sisi sama |
| TO9 | Matikan internet pembeli, tekan Pesan | Tertulis internetnya putus, tidak ada pesanan dobel | L | L | - | Tertulis koneksinya bermasalah, dikirim lagi jadi satu pesanan |
| TO10 | Ubah harga sesudah pembeli mengisi keranjang | Pembeli melihat harga baru dulu | L | L |  | Lewat server: total lama ditolak, disuruh cek lagi |
| TO11 | Pesan melebihi stok, atau lebih dari 99 | Ditolak | L | L |  | 11 dari stok 10 dan jumlah 100 ditolak server |
| TO12 | Kirim empat pesanan dengan nomor yang sama | Yang keempat ditolak | L | L |  | Ditolak, juga kalau nomornya ditulis +62 |
| TO13 | Tekan "Kirim nota" sesudah pesanan diterima | Nomor WA pembelinya sudah terisi | L | L |  | Nomornya terisi, dari Pesanan maupun Riwayat |
| TO14 | Tautan di dalam WA | Alamat sungguhan, bukan localhost | L | L |  | Tautannya memakai alamat situs yang dibuka. Kode situs asli tidak memuat localhost satu pun |
| TO15 | Balas chat dari dua sisi | Langsung muncul, yang sudah dibaca bertanda | L | L |  | 3 usaha, lebar 360, 390, 1280. Tanda Udah dibaca muncul |
| TO16 | Kirim chat 13 kali semenit, dari pembeli lalu dari penjual | Disuruh menunggu, makin lama kalau diulang | L | L |  | 15 detik, 1, 5, 15, 60 menit di pembeli dan penjual, lewat server |
| TO17 | Geser chat panjang ke atas, lalu terima pesan baru | Posisinya tidak loncat, ada tombol ke bawah | L | L |  | Tidak ditarik, ada tombol Pesan baru. Warnanya menyatu dengan balon hijau |
| TO18 | Blokir satu pembeli | Chatnya ditolak, pembeli lain tidak terganggu | L | L |  | Lewat server: yang diblokir ditolak, pembeli lain tetap bisa |
| TO19 | Tekan tombol ke atas di kaki halaman toko | Kembali ke atas | L | L | - | 10 template, tombolnya utuh dan sejajar. Menekannya belum dicoba |
| TO20 | Pembeli membuka lagi pesanannya besok | Masih ada di HP yang sama | L | L | - | Masih ada sesudah dimuat ulang. Daftarnya tidak menampilkan status dan total |
| TO21 | Tiap jenis usaha yang pesanannya belum tercatat | Tombolnya mengarah ke WA atau tautan, tidak ada tombol pesan yang mati | L | L | - | 7 jenis usaha dicoba: keranjang, jumlah, dan pesannya benar, lalu pindah ke WA |
| TO22 | Tekan Terima, tanpa diberi tahu siapa pun | Tertulis harus ngapain dan ada tombol langsung ke tempatnya | L | L |  | Ada penjelasan dan tombol ke menunya, di warung dan kafe |
| TO23 | Penjual mencatat bayaran | Tulisan lunas muncul sendiri di layar penjual dan pembeli | L | L |  | Muncul sendiri, juga kalau dicatat belakangan |
| TO24 | Aplikasi penjual sedang offline, tekan Terima | Diberi tahu gagal. Tidak ada pesanan setengah jadi, dan diulang tidak dobel | L | L |  | Tertulis belum pasti tersimpan. Sesudah tersambung bisa ditekan lagi, terterima sekali |
| TO25 | Pesanan diambil sendiri, dari pesan sampai selesai | Ada alamat dan jam ambilnya, tanpa ongkir. Pembeli tahu kapan siap | L | L |  | Dikemas, Siap diambil, Selesai. 21 gabungan usaha dan cara |
| TO26 | Pesanan diantar kurir toko | Wilayah dan ongkirnya sesuai setelan, alamatnya sampai ke yang mengantar | L | L |  | Lewat server: ongkir Rp10.000 masuk total, wilayah karangan ditolak |
| TO27 | Pesanan lewat ekspedisi | Ongkir diisi penjual waktu Terima, resinya tampil dan bisa disalin pembeli | L | L |  | Lewat server: ongkir wajib diisi waktu terima, resi JNE sampai ke pembeli |
| TO28 | Buka dan pesan di luar jam buka | Pembeli tahu tokonya lagi tutup dan kapan dijawab | L | L | - | Tanda tutup di paling atas, chatnya tetap bisa. Tutupnya lewat tombol, belum ikut jam buka sendiri |
| TO29 | Pesanan tidak dijawab 24 jam | Gugur di dua layar dan tidak bisa diterima lagi | L | L |  | Gugur di pembeli dan tidak bisa diterima, lewat server |
| TO30 | Penjual dan pembeli sama-sama lupa menekan Selesai | Tidak menggantung selamanya, atau ada yang mengingatkan | L | L |  | Diingatkan di Perlu dicek selama belum selesai |
| TO31 | Pesan iseng dengan nomor WA berbeda-beda | Ada batas per toko. Stok dan laporan tidak berubah sebelum diterima | L | L |  | 3 per nomor, 20 per jam per alamat internet, 200 menunggu per toko. Stok baru berkurang waktu diterima |
| TO32 | Chat pembeli dibiarkan lama | Penjual diingatkan lagi, dan tetap tampil di "Perlu dicek" | L | L |  | Diingatkan selama belum dibalas. Tes server: TestStoreReminds |
| TO33 | Kirim chat waktu obrolannya panjang, dari dua sisi | Turun sendiri ke paling bawah | L | L |  | 3 usaha, dua sisi |
| TO34 | Lihat bawah kolom ketik chat, papan ketik terbuka dan tertutup | Tidak ada ruang kosong | L | L |  | Papan ketik HP asli belum dicoba |
| TO35 | Kirim chat satu huruf, 1.000 huruf, satu kata sangat panjang, dan banyak baris | Balonnya utuh di semua ukuran layar | L | L |  | 1 huruf, 900 huruf, kata 300 huruf, 5 baris |
| TO36 | Tekan "Bikin dokumen" dan "Kirim status" di pesanan toko | Gunanya jelas dari tulisannya, dan hasilnya sesuai | L | L |  | Kirim status menjelaskan gunanya. Bikin dokumen menawarkan Paket Tumbuh |
| TO37 | Barang habis, disembunyikan, atau dihapus waktu ada di keranjang | Ditandai habis dan tidak bisa dipesan | L | L | - | Lewat server: barang dihapus dan harga lama ditolak dengan penjelasan |
| TO38 | Tekan Kirim pesanan dua kali, dan muat ulang waktu mengirim | Cuma satu pesanan | L | L | - | Ditekan dua kali cepat, satu pesanan |
| TO39 | Toko tanpa foto sama sekali | Tetap rapi, tidak ada gambar rusak | L | L | - | 10 template, memakai huruf depan barangnya |
| TO40 | Nama barang 60 huruf, harga ratusan juta, 30 macam barang di keranjang | Tidak terpotong dan totalnya benar | L | L | - | 30 macam barang, totalnya tepat, dan kabarnya tidak menutupi judul |
| TO41 | Tutup toko sebentar, lalu buka lagi | Pembeli tidak bisa memesan waktu tutup, dan tertulis alasannya | L | L |  | Pesanan ditolak, tandanya di atas, dan pembeli masih bisa bertanya |
| TO42 | Laporkan toko dari halaman pembeli | Masuk ke admin, pelapornya diberi tahu terkirim | L | L | - | Masuk ke Beranda admin dan daftar toko |
| TO43 | Tim menutup toko | Halamannya hilang, pesanan yang jalan tetap bisa diurus | L | L |  | Pembeli tidak bisa membuka, penjual membaca alasannya. Dibuka lagi dari admin belum dicoba |
| TO44 | Bagikan alamat dan QR toko | Alamat sungguhan, ada gambar dan judulnya di WA | L | L |  | Judul, gambar, dan QR ada. Pratinjaunya belum dilihat di WA sungguhan |
| TO45 | Ganti alamat toko | Alamat lama mengantar ke yang baru | L | L | - | Yang lama mengantar ke yang baru. Ganti lagi harus menunggu 30 hari |
| TO46 | Penjual mengubah atau membatalkan pesanan toko yang sudah diterima | Halaman pembeli ikut, uang dan stoknya kembali | L | L |  | Tertulis tokonya yang membatalkan. Uang dan stoknya kembali tepat |
| TO47 | Tambahan toko habis masa pakainya waktu ada pesanan jalan | Yang sudah masuk tetap bisa dilayani | L | L |  | Pesanan lama tetap bisa dilayani. Penjual diberi tahu dan ada tombol perpanjang |
| TO48 | Tekan kembali di tengah memesan | Kembali ke langkah sebelumnya, keranjangnya utuh | L | L | - | Keranjangnya utuh sesudah kembali dan dimuat ulang |
| TO49 | Pilih barang dengan beberapa satuan atau ukuran, dan beri catatan | Yang diterima penjual sama persis | L | L | - | Satuan, ukuran, dan catatannya sama persis |

## 7. Notifikasi dan angka di menu
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| NO1 | Terima chat waktu aplikasinya terbuka, di belakang, dan ditutup | Nama dan isi chatnya langsung tampil | - | - | Lt | Tampil nama dan isinya di tiga keadaan. Kirimannya ditiru, belum lewat Google |
| NO2 | Terima chat waktu HP terkunci | Ikut setelan HP-nya, tampil atau disembunyikan | - | - | Lt | Ikut setelan layar kunci HP, tampil atau disembunyikan. Kirimannya ditiru |
| NO3 | Tiap jenis notifikasi: pesanan, stok, tagihan, gaji, izin, paket, perangkat baru | Menyebut nama dan rinciannya, tidak ada kalimat umum | - | - | Lt | Pesanan, chat, stok, uang laci, pengeluaran, barang balik, paket, dan perangkat baru menyebut nama dan rinciannya. Izin lolos di tes server. Kabar gaji memang belum ada jenisnya |
| NO4 | Terima lima chat beruntun | Bunyi tiap kali, tidak menumpuk jadi lima | - | - | Lt | Lima chat jadi satu notifikasi, bunyi 5 kali. Android 16 bisa mengecilkan bunyi beruntun sendiri, itu setelan HP-nya |
| NO5 | Terima pesanan jam 23.00 | Bunyi | - | - | Lt | Tes server: TestStoreRingsAtNight |
| NO6 | Terima kabar stok jam 23.00 | Menunggu pagi | - | - | Lt | Tes server: TestStoreRingsAtNight, kabar biasa menunggu pagi |
| NO7 | Tekan notifikasinya | Terbuka di pesanan atau chat yang dimaksud | - | - | Lt | Chat langsung ke percakapannya, juga waktu aplikasinya ditutup. Pesanan ke tab Pesanan, yang lain ke rinciannya |
| NO8 | Hapus satu notifikasi, lalu semuanya | Hilang di semua perangkat dan di server | L |  |  | Tes TestNotifyDelete. Hilang di yang menghapus, isinya kosong di server sesudah semua orang menghapusnya |
| NO9 | Bandingkan angka di menu, Beranda, dan halamannya | Sama, dan hilang sesudah dibuka | L | L |  | 10 kategori, angkanya sama dengan server |
| NO10 | Pakai peran yang tidak boleh membuka toko | Tidak dapat kabar toko | L |  |  | Tes TestNotifyFollowsPermissions dan TestStoreChatRingsEachTime |
| NO11 | Keluar dari akun, lalu ada pesanan | HP itu tidak dapat kabar lagi | - | - | Lt | Tes server: TestPushStopsWithAccess |
| NO12 | Lihat angka di tombol Lainnya dan di menunya, untuk tiap jenis kabar | Ada di semua jenis dan semua kategori, jumlahnya sama | L | L |  | 14 jenis kabar di 10 kategori. Kabar akun, misalnya perangkat baru, cuma di lonceng |
| NO13 | Riwayat dan notifikasi lebih dari 60 hari | Terhapus sendiri di server | L |  |  | Tes TestNotifyDelete memundurkan umurnya jadi 61 hari |
| NO14 | Matikan satu jenis notifikasi dari pengaturannya | Jenis itu tidak bunyi, yang lain tetap | L |  |  | Pilihannya tersimpan. Belum dibuktikan di HP asli |
| NO15 | Biarkan chat dan pesanan belum diurus, buka Beranda | "Perlu dicek" tidak pernah bilang aman | L | L |  | Pesanan belum dijawab dan yang tinggal diproses ikut disebut |
| NO16 | Kabar barang mau habis | Menyebut nama barang dan sisanya, membuka stok | L |  |  | Tes TestNotifyFollowsPermissions |
| NO17 | Kabar belanjaan belum datang | Menyebut pemasok dan tanggalnya | L |  |  | Tes TestNotifyLatePurchaseAndHelp, pemasoknya disebut |
| NO18 | Kabar pesanan baru dan pesanan lewat waktu | Menyebut nomor, nama, dan tenggatnya, membuka pesanannya | L |  |  | Tes TestNotifyWork |
| NO19 | Kabar tugas buatmu | Cuma sampai ke yang dikasih tugas | L |  |  | Tes TestNotifyWork, rekan lain tidak dapat |
| NO20 | Kabar uang laci selisih | Menyebut selisihnya, cuma ke pengatur kas | L |  |  | Kurang Rp1.000 disebut, yang menutup kas tidak dikabari |
| NO21 | Kabar kasir belum ditutup | Cuma ke yang membuka | L |  |  | Sesudah 12 jam, cuma ke yang membuka |
| NO22 | Kabar barang dikembalikan | Menyebut nota dan jumlahnya | L |  |  | Tes TestNotifyFollowsPermissions |
| NO23 | Kabar utang jatuh tempo | Menyebut siapa dan berapa | L | L |  | Bon punya janji bayar sejak 31 Des. Kabarnya diuji lewat TestDebtDue, layarnya dilihat di 390. Muncul di HP asli belum dilihat |
| NO24 | Kabar pengeluaran besar | Menyebut jumlah dan siapa yang mencatat | L |  |  | Di bawah batas tidak dikabari, tepat di batas dikabari |
| NO25 | Kabar ringkasan harian | Angkanya sama dengan laporan | L |  |  | Jam 20.00, sekali sehari, uangnya cuma ke yang boleh melihat |
| NO26 | Kabar karyawan telat, minta izin, dan izin dijawab | Menyebut orangnya, sampai ke orang yang tepat | L |  |  | Tes TestNotifyFollowsPermissions |
| NO27 | Kabar paket mau habis dan harga naik | Cuma ke pemilik, menyebut tanggal dan harganya | L |  |  | Tes TestNotifyFollowsPermissions dan TestPriceRiseNeedsNotice |
| NO28 | Kabar bantuan dibalas | Membuka percakapannya | L |  |  | Catatan dalam tim tidak ikut terkirim |
| NO29 | Kabar salah sandi dan minta bantuan masuk | Menyebut kapan dan dari mana | L |  |  | Tes TestNotifyNewDevice |

## 8. Peran dan data orang lain
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| PE1 | Masuk sebagai pemilik, buka semua menunya | Semua. Menu lain tidak muncul | L |  |  | 18 sampai 21 menu |
| PE2 | Masuk sebagai manajer, buka semua menunya | Hampir semua, kecuali yang cuma milik pemilik. Menu lain tidak muncul | L |  |  | 14 menu, karyawan tidak bisa dibuka |
| PE3 | Masuk sebagai kasir, buka semua menunya | Jualan, kas, pelanggan. Menu lain tidak muncul | L |  |  | Jual, pesanan, riwayat, kas, pelanggan, barang, stok. Laporan ditolak |
| PE4 | Masuk sebagai penerima pesanan, buka semua menunya | Menerima pesanan, tanpa laporan. Menu lain tidak muncul | L |  |  | Tanpa kas dan laporan |
| PE5 | Masuk sebagai staf stok, buka semua menunya | Barang dan stok, tanpa uang. Menu lain tidak muncul | L |  |  | Barang, stok, belanja. Tidak ada uang di Beranda |
| PE6 | Masuk sebagai keuangan, buka semua menunya | Kas, laporan, tagihan. Menu lain tidak muncul | L |  |  | Kas, pengeluaran, laporan. Karyawan ditolak |
| PE7 | Masuk sebagai pelaksana, buka semua menunya | Pekerjaannya sendiri. Menu lain tidak muncul | L |  |  | Cuma Beranda dan Pesanan |
| PE8 | Buka alamat menu yang tidak boleh, langsung dari kolom alamat | Ditolak server, bukan cuma disembunyikan | L |  | - | Tes otomatis server: TestEveryRouteIsClosed. Layarnya belum ditekan satu per satu |
| PE9 | Pelaksana membuka pekerjaan orang lain | Ditolak | L |  |  | Tes otomatis server: TestOrdersStayInTheirTenant, TestEveryRouteIsClosed. Layarnya belum ditekan satu per satu |
| PE10 | Pemilik kedua membuka alamat nota atau pesanan pemilik pertama | Seperti tidak pernah ada | L |  |  | Tes otomatis server: TestMeShowsOwnTenantOnly, TestRowSecurity. Layarnya belum ditekan satu per satu |
| PE11 | Kasir di cabang A membuka cabang B | Ditolak | L |  |  | Tes otomatis server: TestCashierCannotLeaveOutlet. Layarnya belum ditekan satu per satu |
| PE12 | Buat peran sendiri, matikan satu izinnya | Izin itu ditolak server saat itu juga | L |  |  | Tes otomatis server: TestChangesTakeTurns, TestNobodyClimbs. Layarnya belum ditekan satu per satu |
| PE13 | Semua jalur server dibuka tanpa masuk | Ditolak, kecuali yang memang untuk umum | L |  | - | Tes otomatis server: TestEveryRouteIsClosed. Layarnya belum ditekan satu per satu |

## 9. Paket, bayar, dan alat
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| BA1 | Lihat masa coba di Beranda dan Paket | Sisa harinya sama | L | L |  | 45 hari di Pengaturan dan Paket |
| BA2 | Biarkan masa coba habis | Catatan tetap bisa dilihat dan diunduh | L |  |  | Tes otomatis server: TestEndedSubscription. Layarnya belum ditekan satu per satu |
| BA3 | Beli paket lewat penyedia bayar versi coba | Aktif sekali, walau kabarnya datang dua kali | L |  |  | Tes otomatis server: TestOnePaymentOneBenefit, TestPaidButNobodyTold. Layarnya belum ditekan satu per satu |
| BA4 | Tutup halaman waktu membayar | Statusnya tetap benar waktu dibuka lagi |  | L |  | Tertulis Nunggu dibayar. Sesudah dibayar jadi Lunas dan aktif |
| BA5 | Beli fitur tambahan | Menunya langsung muncul | L | L |  | Menu Toko online muncul begitu dibeli |
| BA6 | Turun paket | Yang melebihi jatah tidak hilang, cuma tidak bisa ditambah | L |  |  | Tes otomatis server: TestQuotaShrinks. Layarnya belum ditekan satu per satu |
| BA7 | Ajukan uang balik | Masuk ke admin, jumlahnya dihitung server | L |  |  | Tes otomatis server: TestRefundRequests. Layarnya belum ditekan satu per satu |
| BA8 | Pesan alat kasir sampai diterima | Tiap tahapnya kelihatan | L |  |  | Tes otomatis server: TestHardware, TestHardwareSteps. Layarnya belum ditekan satu per satu |
| BA9 | Ubah harga dari layar sebelum dikirim | Server menolak | L | - | - | Tes otomatis server: TestPriceTiers, TestOnePaymentOneBenefit. Layarnya belum ditekan satu per satu |
| BA10 | Baca tulisan tiap fitur tambahan, lalu bandingkan isinya | Yang dijual memang ada, yang belum ada tidak bisa dibeli | L |  |  | Yang belum jadi tertutup dari awal. Di laptop sempat terbuka karena skrip ujiku sendiri |
| BA11 | Pesan modul khusus, bayar uang mukanya | Tahap dan sisa bayarnya jelas | L |  |  | Tes otomatis server: TestCustomPrepaid, TestSupportAndCustom. Layarnya belum ditekan satu per satu |
| BA12 | Bayar pakai saldo dan tarik saldo | Saldonya pas, tidak bisa minus | L |  |  | Tes otomatis server: TestBalance. Layarnya belum ditekan satu per satu |
| BA13 | Ajukan klaim garansi alat | Masuk ke admin dan dijawab | L | L |  | Masuk ke Beranda admin dan daftar Perangkat, dijawab, dan jawabannya tampil di pemilik |

## 10. Admin
Admin cuma dipakai dari laptop.

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| AD1 | Masuk dengan sandi dan kode | Masuk. Tanpa kode ditolak | L | - | - | Tes otomatis server: TestTeamDoor. Layarnya belum ditekan satu per satu |
| AD2 | Buka tiap menu admin | Terbuka dan rapi | L | - | - | 14 menu di lebar 1366, tanpa error |
| AD3 | Setujui dan tolak toko | Pemiliknya dikabari | L | - | - | Pemiliknya dikabari di lonceng, paling lama 5 menit |
| AD4 | Ubah harga paket | Situs dan dashboard ikut, pembeli lama tetap harga lama | L | - | - | Tes otomatis server: TestPriceRiseNeedsNotice, TestPriceRaisedAfterPaid. Layarnya belum ditekan satu per satu |
| AD5 | Balas bantuan | Sampai ke pemilik usahanya | L | - | - | Tes otomatis server: TestSupportAndCustom. Layarnya belum ditekan satu per satu |
| AD6 | Admin dengan izin sedikit membuka menu lain | Ditolak server | L | - | - | Tes otomatis server: TestTeamRoles. Layarnya belum ditekan satu per satu |
| AD7 | Lihat catatan aktivitas tim | Semua tindakan tadi tercatat | L | - | - | Tes otomatis server: TestTeamRoles. Layarnya belum ditekan satu per satu |
| AD8 | Jalankan cadangan dan coba pulihkan di tempat uji | Datanya kembali utuh | L | - | - | Tes otomatis server: TestBackupAndUpkeep, TestBackupLeavesTheServer. Layarnya belum ditekan satu per satu |
| AD9 | Undang admin baru, atur izinnya, lalu cabut | Langsung berlaku dan tercatat | L | - | - | Tes otomatis server: TestTeamRoles, TestTeamDoor. Layarnya belum ditekan satu per satu |
| AD10 | Tulis dan terbitkan artikel | Muncul di situs | L | - | - | Tes otomatis server: TestArticles. Layarnya belum ditekan satu per satu |
| AD11 | Putuskan uang balik | Tidak bisa melebihi yang dibayar, uangnya cuma keluar sekali | L | - | - | Tes otomatis server: TestRefundTwoPeople, TestRefundReturnsWhatLeft. Layarnya belum ditekan satu per satu |
| AD12 | Bantu buka data pelanggan | Butuh izin pemiliknya, ada batas waktunya, dan tercatat | L | - | - | Tes otomatis server: TestTeamHelpsTenant. Layarnya belum ditekan satu per satu |
| AD13 | Buka Pendapatan, Untung, dan Pengeluaran | Jumlahnya cocok dengan tagihan yang lunas | L | - | - | Tes otomatis server: TestTeamMoney, TestProfitPerSource. Layarnya belum ditekan satu per satu |
| AD14 | Hapus dan pulihkan usaha dari Sampah | Kembali utuh | L | - | - | Tes otomatis server: TestCloseBusiness. Layarnya belum ditekan satu per satu |
| AD15 | Baca laporan toko dari pembeli | Jelas toko mana dan bisa ditindak | L | - | - | Tampil di Beranda admin dan di daftar toko yang perlu diurus |
| AD16 | Lihat Server, nomor WA, dan surat keluar | Yang bermasalah ditandai jelas | L | - | - | Tes otomatis server: TestTeamSeesStuckPushes, TestWhatsAppOffice. Layarnya belum ditekan satu per satu |

## 11. Dipakai lama dan ramai
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| RA1 | Usaha dengan 500 barang dan 5.000 nota | Kasir dan laporan tetap cepat | L | L |  | 500 barang dan 5.003 nota: Beranda, Kasir, Riwayat, dan Laporan terbuka di bawah 1 detik |
| RA2 | Tiga kasir menjual barang terakhir bersamaan | Cuma satu yang berhasil | L |  |  | Tes otomatis server: TestLastItem. Layarnya belum ditekan satu per satu |
| RA3 | Biarkan aplikasi terbuka seharian | Tidak melambat dan angkanya tetap baru | T | T | T | Butuh ditunggu seharian |
| RA4 | Server dinyalakan ulang waktu orang berjualan | Nota yang tertunda terkirim sekali | L |  |  | Tes otomatis server: TestOfflineNoteIsPostedOnce. Layarnya belum ditekan satu per satu |
| RA5 | Pakai HP murah dengan internet lambat | Tetap bisa berjualan | - | L |  | Ditiru: internet 400 kbps dan HP 6 kali lebih lambat. Halaman pertama 14 detik, sesudah itu satu penjualan 8 detik |

## 12. Fitur lain yang belum punya baris
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| FL1 | Pajak dan biaya layanan di nota | Hitungannya benar, tidak kena ke yang dikecualikan | L |  |  | Tes otomatis server: TestChargesAtTheTill, TestChargesAttacks. Layarnya belum ditekan satu per satu |
| FL2 | Promo beli banyak gratis satu | Gratisnya benar dan ikut waktu diretur | L |  |  | Tes otomatis server: TestBuyGetFree. Layarnya belum ditekan satu per satu |
| FL3 | Bagi bayar satu meja jadi beberapa orang | Jumlah semua bagian = total | L |  |  | Tes otomatis server: TestSplitTable. Layarnya belum ditekan satu per satu |
| FL4 | Pesan dari QR meja | Masuk ke kasir dan dapur, mejanya benar | L |  |  | Tes otomatis server: TestTableOrders, TestTableOrdersPaidFirst. Layarnya belum ditekan satu per satu |
| FL5 | Booking lewat tautan umum | Jam penuh tidak bisa dipilih, pemilik dikabari | L |  |  | Tes otomatis server: TestOnlineBookings, TestBookingCapacityAndFlood. Layarnya belum ditekan satu per satu |
| FL6 | Buka layar dapur dengan kode | Kodenya bisa dicabut dan tidak membuka data lain | L |  |  | Tes otomatis server: TestKitchenScreen, TestKitchenScreenAttacks. Layarnya belum ditekan satu per satu |
| FL7 | Buka nota digital dari tautan | Isinya sama dengan nota, tautan ngawur ditolak | L |  |  | Tes otomatis server: TestReceiptLink. Layarnya belum ditekan satu per satu |
| FL8 | Kirim dokumen dan disetujui pelanggan | Isinya terkunci sesudah disetujui | L |  |  | Tes otomatis server: TestDocuments, TestDocumentAttacks. Layarnya belum ditekan satu per satu |
| FL9 | Wadah titipan, misalnya galon | Jumlah yang di luar dan di dalam selalu cocok | L |  |  | Tes otomatis server: TestContainers. Layarnya belum ditekan satu per satu |
| FL10 | Titip jual dan dibawa sales | Yang laku dibayar, sisanya kembali ke stok | L |  |  | Tes otomatis server: TestConsignment, TestCarriedBySales. Layarnya belum ditekan satu per satu |
| FL11 | Paket kunjungan dan voucher | Sisa kunjungannya turun satu, tidak bisa dipakai dua kali | L |  |  | Tes otomatis server: TestVisitPackage, TestVoucherOnce. Layarnya belum ditekan satu per satu |
| FL12 | Kelas dan daftar hadir | Kursinya tidak bisa melebihi jatah | L |  |  | Tes otomatis server: TestClassFlow. Layarnya belum ditekan satu per satu |
| FL13 | Tagihan bulanan pelanggan | Terbit sekali sebulan, tidak dobel | L |  |  | Tes otomatis server: TestMonthlyBills, TestMonthlyBillAttacks. Layarnya belum ditekan satu per satu |
| FL14 | Rencana belanja dan izin belanja | Yang di atas batas harus disetujui | L |  |  | Tes otomatis server: TestPurchasePlan. Layarnya belum ditekan satu per satu |
| FL15 | Cetak label dan barcode | Bisa dipindai lagi | L |  |  | Tes otomatis server: TestLabelCodes. Layarnya belum ditekan satu per satu |
| FL16 | Bikin poster dan QR | Alamatnya benar dan gambarnya utuh | L |  |  | Pasang poster dari admin jalan. QR belum dipindai |
| FL17 | Nota offline yang aneh | Ditahan sampai diputuskan pemilik, tidak hilang | L |  |  | Tes otomatis server: TestOddOfflineNotesWaitForTheOwner. Layarnya belum ditekan satu per satu |
| FL18 | Tarif jam ramai dan jeda antar janji | Berlaku di jamnya saja | L |  |  | Tes otomatis server: TestPeakHours. Layarnya belum ditekan satu per satu |
| FL19 | Harga khusus pelanggan | Cuma buat dia | L |  |  | Tes otomatis server: TestPrices. Layarnya belum ditekan satu per satu |
| FL20 | Bahan titipan pelanggan | Tidak masuk stok sendiri | L |  |  | Tes otomatis server: TestCustomerMaterials. Layarnya belum ditekan satu per satu |
| FL21 | Kirim pertanyaan ke Bantuan | Masuk ke admin, jawabannya kembali | L |  |  | Tes otomatis server: TestSupportAndCustom. Layarnya belum ditekan satu per satu |
| FL22 | Pindah stok, kirim antar cabang, dan izin pindah harga | Semua cabang jumlahnya tetap | L |  |  | Tes otomatis server: TestTransfers, TestShortDelivery. Layarnya belum ditekan satu per satu |

## 13. Sambungan antar fitur
Angkanya dicatat sebelum dan sesudah tiap kejadian. Peta sambungannya di [PETA_SAMBUNGAN](PETA_SAMBUNGAN.md).

| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| SB1 | Jual tunai | Stok turun, laci naik, laporan naik, poin dan komisi terhitung | L | - | - | 3 beras Rp30.000: stok, laci, jual, modal, poin 300, komisi Rp3.000 pas |
| SB2 | Terima pesanan toko | Baru di sini stoknya ditahan dan pesanannya masuk hitungan | L | - | - | Stok turun waktu Terima, bukan waktu dipesan |
| SB3 | Bayar sebagian lalu lunas | Bayaran + sisa = total di tiap langkah | L | - | - | Tidak bisa selesai sebelum lunas, di 21 gabungan usaha dan cara |
| SB4 | Uang muka | Masuk laci, tapi belum dihitung hasil jualan | L | - | - | Masuk laci Rp10.000, jualan tetap 0 |
| SB5 | Diskon | Total, poin, komisi, dan untung ikut turun | L | - | - | Diskon Rp2.000 menurunkan jualan dan poin. Kasir harus minta persetujuan |
| SB6 | Batalkan pesanan yang sudah ada bayarannya | Uang, stok, poin, dan komisi balik tepat sekali | L | - | - | Laci kembali ke Rp100.000, stok balik sekali. Poin dan komisi belum dicek |
| SB7 | Retur sebagian lalu sisanya | Jumlah semua retur = notanya, tidak lebih | L | - | - | 1 lalu 2, yang keempat ditolak. Poin dan komisi ikut balik |
| SB8 | Uang balik dari BantuUMKM | Paket dan saldonya ikut, uangnya keluar sekali | L | - | - | Tes TestRefundReturnsWhatLeft dan TestRefundTwoPeople |
| SB9 | Ubah isi pesanan | Total, stok, dan sisanya dihitung ulang | L | - | - | 3 jadi 5, lalu diskon Rp5.000, sisanya pas |
| SB10 | Tutup kas | Uang yang harusnya ada = semua uang masuk dan keluar shift itu | L | - | - | Yang harusnya ada Rp190.000, dihitung Rp189.000, selisihnya tercatat |
| SB11 | Belanja stok | Stok dan modal naik, utang ke pemasok benar | L | - | - | Stok naik waktu barangnya datang, bayar lebih dari utang ditolak |
| SB12 | Produksi | Bahan turun, barang jadi naik, modalnya ikut | L | - | - | Tes TestProduction, 100 roti rusak 10, modalnya jadi Rp2.000 |
| SB13 | Pindah cabang | Jumlah semua cabang tetap | L | - | - | 5 keluar, 5 masuk, jumlahnya nol |
| SB14 | Retur sesudah kas ditutup | Masuk ke shift yang sekarang, shift lama tidak berubah | L | - | - | Masuk shift sekarang, shift lama tidak berubah sama sekali |
| SB15 | Batal sesudah dibayar sebagian | Yang kembali cuma yang sudah dibayar | L | - | - | Rp10.000 kembali, batal kedua ditolak |
| SB16 | Hapus barang yang masih ada di pesanan | Ditolak, atau pesanannya tetap utuh | L | - | - | Barang boleh dihapus, pesanannya tetap utuh dan bisa diteruskan |
| SB17 | Ubah harga di tengah pesanan | Pesanan lama tetap harga lama | L | - | - | Rp10.000 jadi Rp12.000, pesanan lama tetap |
| SB18 | Keluarkan karyawan yang masih punya komisi | Komisinya tetap ada dan bisa dibayar | L | - | - | Aksesnya mati, komisi Rp4.500 tetap ada dan bisa dibayar |
| SB19 | Paket habis waktu ada pesanan jalan | Yang jalan bisa diselesaikan | L | - | - | Tes TestEndedSubscription dan TestOpenOrdersHoldTheDoor |
| SB20 | Dua kasir menjual barang terakhir | Satu berhasil, satu ditolak | L | - | - | Dua kasir satu barang: satu menang, stok 0 |
| SB21 | Kasir dan toko online berebut stok yang sama | Tidak pernah minus | L | - | - | Berebut 2 topi terakhir: satu menang, stok 0 |
| SB22 | Tekan bayar atau terima dua kali | Cuma tercatat sekali | L | - | - | Bayar dan Terima bersamaan, tercatat sekali |
| SB23 | Internet putus waktu menyimpan, lalu dikirim ulang | Tidak ada nota, bayaran, atau pesanan dobel | L | - | - | Nota yang sama dikirim 4 kali, tercatat sekali |

## 14. Yang bisa merugikan pemilik usaha
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| RP1 | Ubah harga, diskon, ongkir, jumlah, atau total dari layar pembeli | Server menghitung sendiri dan menolak yang beda | L | - | - | 8 cara mengubah angka, semua ditolak |
| RP2 | Jumlah nol, minus, pecahan, dan sangat besar | Ditolak | L | - | - | 0, minus, pecahan, 100, dan sangat besar ditolak |
| RP3 | Pembeli mengaku sudah transfer | Tidak jadi lunas sendiri | L | - | - | Lunas cuma kalau penjual mencatat |
| RP4 | Buka, ubah, dan batalkan pesanan orang lain | Seperti tidak pernah ada | L | - | - | Kunci salah dijawab sama dengan yang tidak ada, isinya tidak tertimpa |
| RP5 | Pesanan iseng beruntun | Stok dan laporan tidak berubah, toko tetap bisa menerima pembeli asli | L | - | - | Stok tidak berubah sebelum diterima. Batas 20 per jam bisa kena pembeli asli yang satu jaringan |
| RP6 | Karyawan tanpa hak memberi diskon, membatalkan, melihat laporan, mengubah harga dan kas | Ditolak server | L | - | - | Diskon kasir ditahan. Semua alamat dicek TestEveryRouteIsClosed |
| RP7 | Karyawan yang dikeluarkan atau diganti perannya | Aksesnya berubah saat itu juga | L | - | - | Akses mati saat itu juga, dan pengamannya sudah dicoba dirusak |
| RP8 | Hapus jejak selisih kas | Tidak bisa, siapa dan kapannya tetap ada | L | - | - | Tes TestCashDrawer dan TestRollbackKeepsRecords |
| RP9 | Data, foto, chat, dan pelanggan usaha lain | Tidak bisa dibuka | L | - | - | Tagihan, pesanan, dan chat usaha lain dijawab tidak ada. Tes TestRowSecurity |
| RP10 | Tulisan berbahaya di nama barang, catatan, dan chat | Tampil sebagai tulisan biasa di semua layar | L | - | - | Nama barang, cerita, nama pembeli, catatan, dan isi chat, di 12 layar |

## 15. Yang bisa merugikan BantuUMKM
| Nomor | Langkah | Hasil yang benar | Laptop | HP di browser | Android | Bukti atau alasan |
|---|---|---|---|---|---|---|
| RB1 | Paket atau tambahan aktif tanpa bayar, harga diubah, kabar bayar palsu dan berulang | Ditolak, aktifnya sekali | L | - | - | Harga Rp1 ditolak, kabar palsu 403, lunas 4 kali cuma aktif sekali |
| RB2 | Masa coba diulang dengan akun atau usaha baru | Ada pencegahnya | L | - | - | Pencegahnya ditambah: TestTrialPerDevice. Sisa celahnya kecil, rinciannya di chat |
| RB3 | Tembus jatah cabang, karyawan, perangkat, dan foto | Ditolak server | L | - | - | Cabang kedua dan karyawan keempat ditolak server |
| RB4 | Uang balik dua kali atau melebihi yang dibayar | Ditolak | L | - | - | Tes TestRefundRequests, TestRefundRules, dan TestRefundTwoPeople |
| RB5 | Surat, kode WA, AI, dan unggahan foto dipakai beruntun | Ada batasnya, per orang dan total | L | - | - | Tes TestChatCannotBeAbused, TestWhatsAppStopsItself, TestAskQuotaReturned |
| RB6 | Admin dengan izin sedikit melakukan yang bukan haknya | Ditolak dan tercatat | L | - | - | Tes TestTeamRoles dan TestTeamDoor |
| RB7 | Toko dipakai menipu atau meniru nama | Dicek sebelum tayang, bisa dilaporkan dan ditutup | L | - | - | Dicek tim sebelum tayang, bisa dilaporkan dan ditutup |
| RB8 | Harga Kuota WA dibanding biaya aslinya | Tidak dijual rugi | L | - | - | Sudah Rp49.000 sejak 29 Des dan server menolak di bawah modal. SEBELUM_RILIS.md masih menulis yang lama |
| RB9 | Tombol simulasi bayar sesudah pembayaran asli dibuka | Hilang, dan servernya menolak | L | - | - | Cuma hidup kalau penyedianya tiruan. Pembayaran asli belum pernah dibuka |

## 16. Fitur di kode dan nomor ujinya

Dicocokkan 31 Des 2026 dari halaman situs, dashboard, aplikasi, admin, dan jalur servernya.

| Fitur di kode | Diuji di |
|---|---|
| Situs: 17 halaman | SI1 sampai SI9 |
| Halaman toko pembeli: belanja, keranjang, pesanan, chat, lapor | TO1 sampai TO49 |
| Toko online di dashboard dan aplikasi: tampilan, barang, info, pesanan, chat | TO1 sampai TO49, M-TOKOO |
| Masuk, daftar, lupa sandi, undangan, Akunku, perangkat, tutup akun | AK1 sampai AK21 |
| Beranda | M-RINGK, TA3, NO15 |
| Kasir, tahan keranjang, bagi bayar, biaya di nota, promo | M-KASIR, FL1 sampai FL3 |
| Riwayat, retur, izin retur | M-TRANS, SB7 |
| Kas dan shift | M-KAS, SB10 |
| Barang, impor, foto, isi lewat AI, label | M-KATAL, FL15 |
| Stok, hitung stok, kirim antar cabang | M-STOK, FL22 |
| Belanja, rencana belanja, izin belanja | M-PEMBE, FL14 |
| Pengeluaran dan biaya rutin | M-PENGE |
| Pelanggan, poin, wadah, harga khusus | M-PELAN, KC, FL9, FL19 |
| Laporan, laporan rinci, tanya AI, bandingkan cabang | M-LAPOR |
| Karyawan, peran, gaji, aktivitas | M-KARYA, PE |
| Absensi | M-ABSEN |
| Komisi | M-KOMIS |
| Cabang, printer | M-CABAN |
| Fitur dan pengaturan | M-FITUR, M-PENGA |
| Papan kerja: dapur, meja, jadwal, kelas, servis, sewa, produksi, proyek, grosir, digital | M-*, K1 sampai K10 |
| Dokumen, nota digital, tautan pelanggan | FL7, FL8, TO36 |
| QR meja, booking umum, layar dapur | FL4 sampai FL6 |
| Titip jual, sales, paket kunjungan, tagihan bulanan, bahan titipan | FL10 sampai FL13, FL20 |
| Poster | FL16 |
| Nota offline | M-KASIR-6, FL17 |
| Sampah | M-KATAL-4, AD14 |
| Notifikasi dan setelannya | NO1 sampai NO29 |
| Paket, tambahan, saldo, uang balik, alat, modul khusus | BA1 sampai BA13 |
| Bantuan | FL21, AD5 |
| Admin: usaha, tiket, jenis, paket, perangkat, tagihan, tulisan, artikel, sistem, tim, catatan, server | AD1 sampai AD16 |
| Kabar bayar dan kabar WA dari luar | RB1, RB5 |
| WA penjawab AI | Tidak diulang, sudah 121 pertanyaan |
| **Ada barisnya, fiturnya belum:** bayar QRIS di toko dan kurir otomatis | Menunggu Midtrans dan kurir. Tombolnya disembunyikan |
| **Ada barisnya, fiturnya belum:** tombol "Udah aku terima", selesai otomatis, siap diambil | Rencana alur toko, belum disetujui. TO25 dan TO30 dinilai apa adanya |

## 17. Temuan pemilik yang wajib dicek ulang
21 keluhan pemilik dari HP asli, 30 Des 2026, ditambah yang sebelumnya. Tidak boleh terulang.

| Nomor | Keluhan | Diuji di |
|---|---|---|
| 1 | Pesan terbaru di bawah, dua sisi | TO15, TO33 |
| 2 | Balon chat terpotong | TO15, TO35 |
| 3 | Sesudah mengirim turun ke bawah, tidak ditarik kalau lagi di atas | TO17, TO33 |
| 4 | Ruang kosong di bawah kolom ketik | TO34 |
| 5 | Chat lama belum dibalas diingatkan | TO32 |
| 6 | Pengirim beruntun menunggu makin lama | TO16 |
| 7 | Bunyi tiap chat dan pesanan, juga waktu ditutup dan malam | NO1, NO4, NO5 |
| 8 | Isinya nama dan rincian, bukan kalimat umum | NO3, NO16 sampai NO29 |
| 9 | Ditekan membuka hal yang dimaksud | NO7 |
| 10 | Bisa dihapus, hilang juga di server | NO8, NO13 |
| 11 | Perlu dicek tidak bilang aman | NO15, M-RINGK-4 |
| 12 | Angka di Lainnya dan di menunya, semua jenis dan kategori | NO9, NO12 |
| 13 | Halaman pembeli berubah sendiri | TO5, TO23 |
| 14 | Terima dan batal bersamaan | TO8 |
| 15 | Internet mati, tidak dobel | TA12, TO9, TO24 |
| 16 | Jelas sesudah menekan Terima | TO22 |
| 17 | Nomor WA pembeli diminta lagi | TO13 |
| 18 | Tautan mengarah ke localhost | TO14, TO44 |
| 19 | Tombol ke atas di kaki halaman toko | TO19 |
| 20 | Ruang kosong antar kartu, terpotong, label tidak sejajar | TA1, TA2, TA4, TA5 |
| 21 | Tombol cepat di Beranda ada empat | TA3 |

## Yang gagal
| Nomor | Usaha dan perangkat | Langkah mengulanginya | Yang terjadi | Yang seharusnya | Seberapa parah |
|---|---|---|---|---|---|
| - | Semuanya sudah dibetulkan di kode. Yang di atas masih **G** tinggal dilihat ulang | | | | |

## Yang sudah dibetulkan
Semuanya baru ada di laptop. **Belum di-commit dan belum dipasang ke server.** Yang dicetak tebal belum selesai diuji ulang.

### Temuan uji pertama
| Nomor | Tadinya | Sekarang | Uji ulangnya |
|---|---|---|---|
| SB3 | Pesanan toko dan pesanan biasa bisa Selesai tanpa lunas, lalu dihitung sebagai jualan | Ditahan sampai lunas | Lolos di 21 gabungan usaha dan cara, ambil sendiri dan dikirim. Tes: TestStoreOrderNeverEndsUnpaid, TestPlainOrderNeverEndsUnpaid |
| TO46 | Pembeli membaca "udah kamu batalin" padahal tokonya yang membatalkan | Tertulis tokonya yang membatalkan dan harus menghubungi siapa. Alasan dari toko sengaja tidak ditampilkan, karena bisa berisi catatan dalam | Lolos di 390 dan 1280 |
| TO46 | Barang yang sudah dihapus memunculkan kalimat buat pembeli di layar penjual | Dijelaskan barangnya sudah dihapus | Lolos lewat tes server |
| TO10 | Pesanan yang harganya naik selalu gagal diterima | Diterima dengan harga yang disetujui pembeli | Lolos: TestStoreKeepsAgreedPrice |
| TO32, TO29 | Chat yang sudah dibaca dan pesanan yang mau gugur tidak pernah diingatkan | Diingatkan selama belum dibalas. Pesanan diingatkan sesudah 1 jam dan 12 jam | Lolos: TestStoreReminds |
| TO25 | Pesanan diambil sendiri tetap lewat tahap Dikirim | Dikemas, Siap diambil, Selesai | Lolos di 21 gabungan, laptop dan HP |
| TO3 | Tulisan contoh dan janji kirim ke luar kota ikut tampil, judul template Malam tertutup foto, setengah layar kosong | Yang belum diisi tidak tampil, janjinya dihapus, kartunya melebar | Lolos di 10 template. |
| TO23 | Lunas sesudah Selesai tidak muncul di layar pembeli | Muncul sendiri | Lolos di browser |
| TO28, TO41 | Tanda tutup cuma di kaki halaman, chatnya hilang | Tanda tutup di paling atas, tombol beli hilang, chat tetap bisa | Lolos: TestClosedStore dan di browser |
| TA2, TA3 | Kartu Beranda tinggi tapi kosong, tombol cepat cuma tiga | Kartunya setinggi isinya, tombolnya empat | Lolos di 7 jenis usaha, laptop dan HP |
| TO2, AD3 | Admin membaca "Pemiliknya udah dikabari", padahal tidak | Pemiliknya dapat kabar sungguhan | Lolos, tampil di lonceng |
| TO2 | Penjaga nama tiruan belum lengkap | Daftarnya ditambah. Tim tetap mengecek | Lolos lewat tes server |
| TO2, BA5 | Sesudah membeli Toko online, menunya belum menyala dan pemiliknya ditolak | Menunya langsung muncul | Lolos di browser |
| RB2 | Pencegah masa coba berulang belum lengkap | Pencegahnya ditambah, belum menutup semua cara. Sisanya keputusan pemilik, rinciannya di chat | Lolos: TestTrialPerDevice |
| RP5 | 20 pesanan per jam dari satu jaringan menolak pembeli sungguhan | Dihitung per toko dan lebih longgar | Lolos: TestStoreLimits |
| TO13 | Kirim nota di Riwayat minta nomor WA lagi | Terisi dari pesanannya | Lolos di browser |
| TA12 | Pindah menu waktu internet putus membuka halaman bawaan Chrome | Tetap di dashboard dengan tulisan internetnya putus | Lolos di browser |
| TO47 | Tertulis "Tokomu lagi buka" padahal masa pakainya habis | Diberi tahu pesanannya berhenti dan ada tombol perpanjang | Lolos di browser |
| TO40 | Kabar "Masuk keranjang" menutupi judul | Pindah ke bawah | Lolos dengan 30 macam barang |
| TA1, K10-1, K10-3 | Menu Pesanan Pulsa dan Voucher digital tidak bisa dibuka | Terbuka | Lolos 3 dari 3 kali di tiap usaha, laptop dan HP |
| TA10 | Nama barang di Riwayat hilang waktu hurufnya besar | Namanya turun baris | Lolos di aplikasi baru, huruf 2,0 |
| KC5 | Daftar ini menulis nomor seri wajib, layarnya menulis boleh kosong | Yang dibetulkan tulisan di daftar ini, bukan programnya | Seri yang sama tetap tidak bisa dijual dua kali |

### Ketemu waktu menguji baris sisanya
| Nomor | Tadinya | Sekarang | Uji ulangnya |
|---|---|---|---|
| KC16 | Dua karyawan yang mencatat bersamaan bisa dapat nomor antrean yang sama | Nomornya tidak pernah kembar | TestQueueNumbersNeverRepeat |
| M-PEKER-3 | Label laundry, sepatu, dan jahit tidak bisa dicetak | Bisa, dengan kode batang, tanpa harga | Laundry, jahit, sepatu |
| KC30 | Nomor referensi pulsa dan voucher tidak bisa dicari | Ada daftar yang sudah beres dan pencariannya | 390 dan 1280 |
| KC18 | Tanggal habis garansi harus dihitung sendiri | Tinggal pilih 7, 30, atau 90 hari. Yang lewat ditandai habis | 5 jenis usaha |
| KC23 | Rincian produksi tidak menampilkan bahan dan tanggalnya | Keduanya tampil | Produksi roti, dan tes server |
| TO44 | Toko tanpa foto tidak punya gambar waktu dibagikan, dan belum ada QR | Ada gambar pratinjau dan kartu QR siap cetak | Isi QR dicocokkan titik per titik, 0 dari 841 salah. Belum dipindai pakai kamera |
| TO50 | Pembeli menekan Udah aku terima | Yang lunas Selesai, yang belum berhenti di Diterima dan masuk Perlu dicek | L | L |  | TestBuyerSaysArrived, dan ditekan di browser |
| TO51 | Pembeli diam sesudah barang dikirim | Dianggap sampai: makanan 3 jam, kurir toko 2 hari, ekspedisi 7 hari. Ambil sendiri tidak pernah | L |  |  | TestStoreArrivesItself dengan jam dimajukan |
| TO52 | Pembeli bilang ada masalah | Hitungannya berhenti sampai penjual menandai beres | L | L |  | Ditekan dari dua sisi di browser |
| TO53 | Pembeli minta batal | Cuma sebelum Dikemas, sekali, dan pesanannya terkunci sampai dijawab | L | L |  | Dibatalkan dari layar penjual, stoknya balik. Balikin tunai ditolak kalau kasir belum dibuka |
| TO54 | Uang muka | Jumlahnya tampil sebelum pesan, dan barangnya tidak bisa disiapkan sebelum dicatat | L | L |  | TestStoreDeposit, tampil di keranjang dan Info toko |
| TO55 | Blokir nomor pembeli | Nomor itu tidak bisa pesan lagi di toko itu saja | L |  |  | TestStoreBlocksBuyer. Layarnya belum ditekan |
| TO56 | Aktivitas biasa lewat 60 hari | Dibuang, yang soal uang dan akses tetap ada | L |  |  | TestActivityFades |
| AK | Formulir masuk dan daftar bisa ditekan sebelum halamannya siap | Tombolnya baru bisa ditekan sesudah siap | Diuji ulang di browser |
| TA2 | Ruang bolong di Pengeluaran, Fitur tambahan, dan Cabang di laptop | Kartunya mengisi lebar penuh | Dilihat di 1280 |
| TA2 | Kartu barang di Jual disejajarkan tingginya, jadi banyak ruang kosong | Tiap kartu setinggi isinya, yang di bawahnya naik mengisi | 320, 390, dan 1280 |
| TA7 | Nama barang panjang kejepit harganya di HP, "per pcs" terbelah per huruf | Namanya selebar kartu, harganya turun ke bawah | 320 dan 390 |
| BA13 | Di daftar admin, pesanan yang ada laporan rusaknya cuma tertulis Selesai | Tertulis Ada laporan rusak dan naik ke paling atas | Dilihat di admin |
| TA5 | "Hitung semua" di Stok turun dua baris di layar 320 | Sebaris | 320 |

### Ketemu waktu melihat ulang semua layar
| Nomor | Tadinya | Sekarang | Uji ulangnya |
|---|---|---|---|
| TA10 | Total uang di Riwayat aplikasi terbelah dua baris waktu hurufnya besar | Totalnya sebaris sendiri selebar layar | Grosir Rp3.845.000, huruf 2,0 |
| TA10 | Tulisan Pengeluaran di Laporan patah, nomor WA terbelah, "Siap diambil" terpotong, angka lencana turun | Semuanya utuh | Grosir dan laundry huruf 2,0, kafe huruf biasa |
| TA5 | Menu bawah web patah di 320 ("Berand-a", "Pekerjaa-n") di bengkel dan laundry | Tiap kata utuh | 10 usaha di 320, 360, 390 |
| TA2 | Papan Pesanan membuat halaman laptop melebar 12 piksel | Cuma papannya yang bergeser | Roti, kelontong, kafe di 5 lebar |
| TA5 | Kartu pertama di Produksi nempel ke tepi layar HP | Ada jarak seperti kartu lain | Roti di 320 dan 390. Meja dan foto barang toko dibetulkan dengan cara sama, belum dilihat satu per satu |
