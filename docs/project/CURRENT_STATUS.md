# Status sekarang
Diperbarui 25 Des 2026.

**Fase:** P0 Fondasi. **Arah sekarang:** server, atas arahan pemilik 24 Des 2026, mengikuti [PETA_SERVER](PETA_SERVER.md). **Baru selesai:** Fase 4, yaitu Beranda, laporan, banding cabang, aktivitas, absensi dengan PIN atau foto muka, dan penerima nota tanpa internet. **Berikutnya:** Fase 5, sembilan kategori lain, mulai dari kafe.

## Ringkas
| Bagian | Keadaan |
|---|---|
| Acuan | Blueprint v2. v1 sudah dihapus |
| Situs publik | Tampilan jadi, 13 halaman termasuk fitur tambahan, modul khusus, dan alat kasir. Halaman depan memperagakan kasir, stok, absensi, dan laporan |
| Dashboard | 10 kategori dan 57 jenis usaha v2. 10 usaha contoh bisa dicoba dari halaman daftar dan masuk. Akun, karyawan, peran, cabang, fitur, pengaturan, semua halaman toko, Beranda, laporan, aktivitas, dan absensi sudah lewat server. Paket dan layar kerja kategori lain di versi server bilang "lagi disiapin", dan versi contohnya tetap bisa dicoba dari localStorage |
| Server | Laporan, absensi, nota tanpa internet, barang, stok, belanja, kasir, kas, retur, pelanggan, dan pengeluaran teruji. Akun, kode keamanan, pemulihan, karyawan, undangan, peran, cabang, fitur, jatah paket, Sampah, dan audit teruji di PostgreSQL sementara. Email belum terkirim sungguhan. Sepuluh kategori terpisah dan bisa dijeda satu per satu, tapi aturan khasnya belum diisi. Belum dipasang di mana pun |
| Database | Enam migrasi inti dan sepuluh migrasi kategori teruji dari database kosong. Belum ada database tetap |
| Admin | Tampilan 12 menu dengan data contoh, termasuk isi paket, modul khusus, tagihan Midtrans, fitur tambahan, kuota, perangkat, dan pendapatan. Yang diubah di admin belum sampai ke situs dan dashboard karena belum ada server |
| Aplikasi (`apps/mobile`) | Sepuluh jenis usaha jadi dengan data contoh, tiap jenis punya layar kerja dan beranda sendiri. Jual tanpa internet, pindai, printer, dan ganti petugas masih simulasi. Absen memakai PIN, kameranya di Fase 8 |
| Pembayaran langganan | Alur lengkap tapi masih simulasi. Midtrans belum disambungkan |
| AI | Belum ada |
| Siap dipakai pelanggan | **Belum** |

## Hasil pemeriksaan terakhir
| Cek | Hasil |
|---|---|
| Go: gofmt, vet, uji unit dan HTTP | Lulus |
| Go: uji integrasi | Lulus, 61 uji di PostgreSQL 18.3, 24 Des 2026. Pengaman yang sengaja dirusak: 8 di Fase 1, 16 di Fase 2, 21 di Fase 3, dan 29 di Fase 4. Semuanya ketahuan |
| Semua fungsi toko, laporan, aktivitas, dan absensi lewat server, kelontong, minimarket, dan depot air | Lulus 25 Des 2026, 201 cek tiap jenis, `packages/data/src/uji-server-toko.mjs` |
| Toko lewat server di browser: barang, buka kasir, jual ditimbang, nota, tautan nota dan matiinnya, retur, pengeluaran, pelanggan, belanja sampai datang, Sampah, tutup kas | Lulus, dijalankan sekali. Halaman toko di 320, 360, 800, dan 1280 tanpa geser mendatar |
| Dashboard lewat server di browser: daftar, masuk, ingat saya, autentikator, kode cadangan, cek email, lupa sandi, undangan, dua usaha satu akun, peran, cabang, fitur, Sampah, akses dicabut, data bentrok, dan koneksi putus | Lulus, dijalankan sekali di komputer pengembang |
| Beranda, laporan, aktivitas, dan absen foto muka lewat server di browser | Lulus, dijalankan sekali. Dilihat di 320, 360, dan 1280. Kameranya memakai gambar, bukan kamera asli |
| Pencari wajah di 100 foto wajah dan 100 gambar tanpa wajah | 88 langsung pas dan 12 diminta membetulkan posisi. Tidak ada gambar tanpa wajah yang lolos. Sekitar 5,5 ms tiap gambar di komputer pengembang, HP murah **belum diukur** |
| Go: server asli dari migrasi, masuk, konteks menu, sampai jeda satu kategori | Lulus di database sementara, dijalankan sekali |
| Hitungan uang server dan tampilan | Sama di 1.200 contoh |
| Tiap fungsi tampilan punya fase server | 154 fungsi dashboard dan 42 fungsi admin, `node contracts/cek-peta-server.mjs` |
| Go: `-race` | **Belum bisa**, butuh gcc 64-bit atau CI |
| govulncheck | Tidak ada temuan dengan Go 1.27.5 |
| Kode hasil generate | Sama dengan sumbernya |
| Tampilan: typecheck, build web, dashboard, dan admin | Lulus 24 Des 2026 |
| Kecepatan versi jadi di komputer pengembang, tanpa server dan tanpa jeda internet | Pindah halaman situs 52 sampai 179 ms, dashboard 5 sampai 20 ms sampai judulnya muncul. HP murah dan server asli **belum diukur** |
| Data contoh: 338 cek paket, absensi, alat, bantuan, dan modul khusus, 235 cek beli fitur tambahan, 20 cerita, 32 cek harga, 281 cek izin, jual, dan Sampah, 972 cek selisih uang dan stok, 150 cek lanjutan, 116 cek rugi dan akses, 34 cek struk cetak, 23 cek celah alur kerjaan | Lulus |
| Aplikasi di browser: semua halaman Toko di 320, 844x390, 800x1280, dan 1280x800 | Tidak ada geser mendatar atau tombol di bawah 44, kecuali batang grafik di lebar 320 |
| Aplikasi di browser, alur: jual tanpa internet sampai terkirim, harga berubah, stok kurang, PIN salah lima kali, retur, belanja dan uang balik, barang rusak, laporan, akses kasir, penjaga stok, dan manajer | Lulus, dijalankan sekali dengan skrip sementara |
| Aplikasi di browser, MOB-02: layar utama sembilan usaha di 320, 390, 844x390, 800x1280, dan 1280x800 | Tidak ada geser mendatar. Tombol di bawah 44 tinggal kotak tanggal kalender sewa di lebar 320 (32x46) |
| Aplikasi di browser, MOB-02: 198 bukaan layar untuk enam peran di sembilan usaha | Tidak ada galat, untung tidak tampil ke peran operasional |
| Aplikasi di browser, MOB-02: alur uang dan stok kesembilan usaha, denah 50 meja | Lulus, dijalankan sekali dengan skrip sementara |
| Aplikasi: bungkusan Android (`expo export`) | Berhasil dibuat. **Belum dijalankan** di HP atau emulator |
| Dashboard di browser: semua halaman 10 usaha contoh di tujuh ukuran, 320 sampai 1440, termasuk Advan A10 tidur dan berdiri | Tidak ada galat atau geser mendatar. Perbaikan sesudahnya hanya diuji di layar yang diubah. Simulasi, satu mesin browser |
| Alur kerja 9 usaha selain toko, dari awal sampai lunas atau selesai | Lulus, dijalankan dengan skrip sementara |
| Alur di browser: jual, bayar nanti, retur, stok datang, tutup kas, pesanan, jadwal bentrok, karyawan, cabang, daftar baru | Lulus, dijalankan sekali dengan skrip sementara |
| Alur FE-04 di browser: minta dan setujui harga, bayar dua cara, retur diajukan, laci, belanja sebagian, retur pemasok, kirim antar cabang, impor, biaya proyek | Lulus, dijalankan sekali dengan skrip sementara |
| Alur khas usaha: 61 cek | Lulus |
| Admin: 389 cek data dan izin | Lulus |
| FE-07 di browser: modul khusus dari cerita sampai aktif di dashboard dan aplikasi, spanduk masa tenggang dan berhenti, angka sampai Rp1,25 miliar, 12 menu admin di 375, halaman publik baru di 320, 800, dan 1024 | Lulus, dijalankan sekali dengan skrip sementara |
| Admin ADM-03 di browser: fitur tambahan, kuota, uang balik, pesanan perangkat sampai garansi, peran Dukungan, tiga ukuran | Lulus, dijalankan sekali dengan skrip sementara |
| Admin di browser: semua menu di 320, 800x1280, dan 1280x800. Lima peran. Ubah lalu urungkan, promo, tagihan sampai lunas, tiket, data usaha, jadwal, kode ulang, kunci layar | Lulus, dijalankan sekali dengan skrip sementara |
| Tablet Advan A10 asli, HP nyata, printer thermal, Safari, Firefox | **Belum diuji** |
| Pemeriksa Blueprint v2 | Lulus |

## Penghambat
| Hal | Butuh |
|---|---|
| CI | Repo Git sudah ada sejak 24 Des 2026, pemeriksa otomatisnya belum dipasang (OPS-01) |

## Berikutnya
1. Pemilik mencoba semua alur tampilan, termasuk paket, absensi, dan modul khusus, lalu aplikasi di HP asli.
2. MOB-03: sambungan printer Bluetooth, menunggu izin pemilik.
3. Server Fase 5: sembilan kategori lain satu per satu, mulai dari kafe.
