# Status sekarang
Diperbarui 2 Jan 2027.

**Terpasang 2 Jan 2027, versi `b381f12f8d95`:** nomor meja opsional, pemindai dengan bunyi, cetak langsung ke printer 58 dan 80 mm dari web, dan denah meja yang lebih lega. Rinciannya di [PROGRESS_LOG](PROGRESS_LOG.md).

**Terpasang 31 Des 2026, versi `4182a0bffd9c`:** semua perbaikan dari uji menyeluruh ([0038](../decisions/0038-aturan-pesanan-toko.md)), alur toko online yang baru, janji bayar bon, dan catatan aktivitas 60 hari ([0039](../decisions/0039-alur-toko-dan-jatuh-tempo.md)). Migrasi baru 00067 dan 00068. Sepuluh pemeriksaan dari luar beres dan aplikasi lain di server tidak berubah. Aplikasi HP-nya dibangun dari kode sesudahnya (satu perbaikan tampilan bon), menunggu dipasang pemilik di HP asli.

**Yang tersisa sebelum dibuka umum:** delapan baris uji yang butuh alat asli (kamera absen, printer, pemindai), notifikasi toko di aplikasi baru, kontak di admin, dan akun Play Store.

**Dicek ke server asli 31 Des 2026:** toko percobaan `kopi-percobaan.bantuumkm.id` sudah menerima satu pesanan sampai jadi pesanan di kasir, dan chat dua arah. Cadangan terjadwal pertama sampai di R2 jam 02.00 WIB. Belum ada absen sama sekali, dan belum ada pesanan atau chat sejak aplikasi terbaru dipasang di HP pemilik.

**Terpasang 30 Des 2026, versi `545c285ff80a`:** revisi dari percobaan toko sungguhan dan isi notifikasi terkunci ([0037](../decisions/0037-isi-notifikasi-terkunci.md)). Migrasi baru 00064 sampai 00066. Aplikasi HP-nya sudah terpasang di HP asli pemilik, notifikasi toko belum dicoba di sana. 

**Terpasang 30 Des 2026, versi `b9bf1cd077b2`, menyala:** task 11, alamat toko `nama.bantuumkm.id` ([rencananya](../rancangan/rencana-alamat-toko.md)). Dicoba dengan toko percobaan pemilik: pesan, chat, status, dan bagikan ke WA.

**Uji menyeluruh 31 Des 2026:** 513 baris lolos, 1 tinggal dilihat ulang di aplikasi, 8 tidak bisa dicoba di laptop, 13 belum dan semuanya butuh HP tiruan ([daftarnya](UJI_MENYELURUH.md), [sambungannya](PETA_SAMBUNGAN.md), [keputusannya](../decisions/0038-aturan-pesanan-toko.md)). Semua temuan dibetulkan dan terpasang.

**Terpasang 30 Des 2026, versi `ed63bc2aaac1`, kuncinya diterima Google:** task 10, kabar ke layar HP Android ([0036](../decisions/0036-notifikasi-hp.md)). Migrasi baru 00063. Teruji di laptop dengan Google tiruan. Proyek Firebase sudah ada. Kabarnya sudah muncul di HP asli pemilik.

**Sebelumnya, 30 Des 2026:** sisa MVP task 1 sampai 8 ([rencananya](../rancangan/rencana-sisa-mvp.md), [0034](../decisions/0034-cadangan-luar-dan-kabar-tim.md)). Teruji di komputer, dan R2 terbukti di server asli. Beban di server asli belum diukur.

**Menyala di server asli 30 Des 2026:** kode lupa kata sandi lewat WA ([0029](../decisions/0029-kode-lewat-wa.md)) dan email ([0032](../decisions/0032-pengirim-email.md)), 6 angka.

**Terpasang 30 Des 2026, versi `2ef2e5286521`, R2 tersambung:** task 9, foto di R2 ([0035](../decisions/0035-foto-di-r2.md)), 30 Des 2026. Migrasinya 00062. R2 sungguhan bisa ditulis, dibaca, dan dihapus dari server. Foto toko asli sudah dicoba, foto absen asli belum.

**Sebelumnya:** template toko baru, harga fitur tambahan, dan catatan pengeluaran ([0028](../decisions/0028-harga-dan-pengeluaran.md)), 29 Des 2026.

**Sebelumnya:** toko online, 29 Des 2026 ([0027](../decisions/0027-toko-online.md)). Halaman tokonya bisa dipakai. Penjualan "Katalog dan pesanan online" masih ditutup di admin.

**Server asli:** terpasang 28 Des 2026 di server bersama, `bantuumkm.id` sudah online. Masa uji: pendaftaran terbuka, pembayaran simulasi, AI memakai kunci uji, dan posternya diatur dari admin. Usaha contoh ada di halaman masuk.

**Fase:** P0 Fondasi. **Arah sekarang:** server, atas arahan pemilik 24 Des 2026, mengikuti [PETA_SERVER](PETA_SERVER.md). **Baru selesai:** pembenahan sebelum Fase 9 ([rencananya](../rancangan/rencana-sebelum-fase-9.md), [0024](../decisions/0024-pembenahan-sebelum-fase-9.md)), 28 Des 2026. **Sebelumnya:** Fase 8, aplikasi HP tersambung ke server ([rencananya](../rancangan/rencana-fase-8-aplikasi.md), [0022](../decisions/0022-akun-aplikasi-hp.md), [0023](../decisions/0023-jualan-tanpa-internet-di-hp.md)), 27 Des 2026. HP asli, printer asli, dan iPhone belum dicoba. **Sebelumnya:** tambahan yang bisa diatur, uang balik, alat kasir, Paket Khusus, dan Syarat ([rencananya](../rancangan/rencana-uang-alat-khusus.md)), 27 Des 2026, sebelumnya sebelas fitur di [rencana fitur sebelum Fase 8](../rancangan/rencana-fitur-sebelum-fase-8.md), sebelumnya poin pelanggan di semua paket, sebelumnya halaman notifikasi dengan data contoh, sebelumnya laporan detail, Excel, tanya AI, dan tabel isi paket 26 Des 2026 (rinciannya di [SERAH_TERIMA](SERAH_TERIMA.md) bagian 9), sesudah pembayaran SumoPod dan Midtrans mode uji ([0015](../decisions/0015-dua-penyedia-bayar.md)), masuk tanpa autentikator ([0016](../decisions/0016-umkm-tanpa-autentikator.md)), sesudah Fase 7 ([0014](../decisions/0014-server-admin.md)). **Sebelumnya:** Fase 5 dan alur usaha yang bisa dipilih (T07-M) di server, web, dan aplikasi HP, lihat [0011](../decisions/0011-alur-usaha.md). **Juga selesai:** Fase 6, paket, tagihan, dan fitur tambahan, dengan penyedia bayar tiruan, lihat [0012](../decisions/0012-paket-dan-tagihan.md), serta nota digital dan desain nota, lihat [0013](../decisions/0013-nota-digital.md). **Berikutnya:** Fase 9, layanan luar, menunggu aba-aba pemilik.

## Ringkas
| Bagian | Keadaan |
|---|---|
| Acuan | Blueprint v2. v1 sudah dihapus |
| Situs publik | 13 halaman ditambah artikel. Harga, tulisan, tanya jawab, dan jenis usaha dibaca dari server, jadi ikut berubah dari admin |
| Dashboard | 10 kategori dan 57 jenis usaha v2. 10 usaha contoh bisa dicoba dari halaman daftar dan masuk. Akun, karyawan, peran, cabang, fitur, pengaturan, semua halaman toko, Beranda, laporan, aktivitas, dan absensi sudah lewat server, begitu juga layar kerja semua kategori, paket, tagihan, fitur tambahan, alat kasir, dan bantuan. Versi contohnya tetap bisa dicoba dari localStorage |
| Server | Laporan, absensi, nota tanpa internet, barang, stok, belanja, kasir, kas, retur, pelanggan, dan pengeluaran teruji. Akun, pemulihan, karyawan, undangan, peran, cabang, fitur, jatah paket, Sampah, dan audit teruji di PostgreSQL sementara. Email dan kode WA sudah terkirim sungguhan. Sepuluh kategori terpisah dan bisa dijeda satu per satu. Terpasang di server asli |
| Toko online | Halaman, pesanan, chat, dan pengecekan tim jadi di web, aplikasi HP, dan admin. Bayar di halaman dan Biteship tersembunyi. Dicoba pemilik di server asli. Penjualannya masih uji coba buat satu usaha |
| Database | 66 migrasi inti dan migrasi sepuluh kategori teruji dari database kosong, dan terpasang di server asli |
| Admin | Semua menu lewat server sendiri. Tim bisa membetulkan data usaha, tagihan, dan pengaturan tanpa membuka database. Ada pantauan server, cadangan terkunci, perawatan terjadwal, dan artikel. Cadangan terkirim ke R2 asli sejak 30 Des 2026 |
| Aplikasi (`apps/mobile`) | Semua layar lewat server. Jualan tunai tanpa internet, PIN tiap orang, sidik jari, daftar HP, Sampah, kamera, printer Bluetooth, dan notifikasi di dalam aplikasi sudah jadi. Versi rilisnya terpasang di HP asli pemilik, 30 Des 2026. Kamera absen, printer asli, dan iPhone belum dicoba. Versi contohnya tetap ada buat pengembangan |
| Pembayaran langganan | SumoPod dan Midtrans jalan di mode uji, dipilih dari admin. Uang balik diajukan pelanggan, dicek tim, lalu dikirim manual. Belum menerima uang sungguhan: webhook dan kunci asli dipasang di Fase 9 |
| AI | Isi otomatis di tambah barang, belanja, dan atur meja lewat server. Baru diuji dengan model tiruan. Kuncinya sudah ada di server, tinggal dicoba. Tanya AI dan cerita waktu daftar lewat server, sudah dicoba dengan NVIDIA asli 26 Des 2026 |
| Siap dipakai pelanggan | **Belum** |

## Hasil pemeriksaan terakhir
| Cek | Hasil |
|---|---|
| Go: gofmt, vet, uji unit dan HTTP | Lulus |
| Go: uji integrasi | Lulus, 252 uji di PostgreSQL sementara, 29 Des 2026. Satu uji (`TestFloodStaysWithItsSender`) cuma lulus kalau dijalankan sendirian, karena butuh laptop yang nggak sibuk. Pengaman yang sengaja dirusak: 44 di Fase 5, 14 di Fase 6, dan 10 di Fase 7, semuanya ketahuan |
| Semua fungsi admin lewat server dari penerjemah layar, bentuk jawabannya dicocokkan dengan data contoh | 145 dari 146 cek lulus 28 Des 2026. Satu yang gagal: bikin cadangan, karena tempatnya tidak dipasang di server uji. `packages/data/src/uji-server-admin.mjs` |
| Toko online lewat server, dari layar pemilik, tim, dan pembeli | Lulus 29 Des 2026, 108 cek, kurir dan bayarnya tiruan. `packages/data/src/uji-server-toko-online.mjs` |
| Toko online di browser dengan data contoh: dashboard dan aplikasi versi web di 320 sampai 1280, admin di 360, 800, dan 1280 | Tanpa galat dan tanpa geser mendatar. HP asli belum |
| Admin dan artikel lewat server di browser: undangan tim, masuk, semua menu utama, editor, dan bagikan artikel | Dilihat sekali di 375 dan 1280, tanpa geser mendatar di halaman yang dicek |
| Sembilan kategori, ditambah langganan, titip jual, dan bahan titipan, lewat server dari penerjemah layar | Lulus 28 Des 2026, dua belas bagian. `packages/data/src/uji-server-kerja.mjs` |
| Semua fungsi toko, laporan, aktivitas, dan absensi lewat server, kelontong dan minimarket | Lulus 28 Des 2026, 222 cek tiap jenis, `packages/data/src/uji-server-toko.mjs` |
| Toko lewat server di browser: barang, buka kasir, jual ditimbang, nota, tautan nota dan matiinnya, retur, pengeluaran, pelanggan, belanja sampai datang, Sampah, tutup kas | Lulus, dijalankan sekali. Halaman toko di 320, 360, 800, dan 1280 tanpa geser mendatar |
| Dashboard lewat server di browser: daftar, masuk, ingat saya, autentikator, kode cadangan, cek email, lupa sandi, undangan, dua usaha satu akun, peran, cabang, fitur, Sampah, akses dicabut, data bentrok, dan koneksi putus | Lulus, dijalankan sekali di komputer pengembang |
| Beranda, laporan, aktivitas, dan absen foto muka lewat server di browser | Lulus, dijalankan sekali. Dilihat di 320, 360, dan 1280. Kameranya memakai gambar, bukan kamera asli |
| Pencari wajah di 100 foto wajah dan 100 gambar tanpa wajah | 88 langsung pas dan 12 diminta membetulkan posisi. Tidak ada gambar tanpa wajah yang lolos. Sekitar 5,5 ms tiap gambar di komputer pengembang, HP murah **belum diukur** |
| Go: server asli dari migrasi, masuk, konteks menu, sampai jeda satu kategori | Lulus di database sementara, dijalankan sekali |
| Hitungan uang server dan tampilan | Sama di 4.800 contoh |
| Paket, tagihan, dan fitur tambahan lewat server dari penerjemah layar | Lulus 28 Des 2026, 82 cek, dengan penyedia tiruan. `packages/data/src/uji-server-bayar.mjs` |
| Semua jenis pembayaran sampai uang balik, titipan Khusus, dan Saldo | Lulus 28 Des 2026, 123 cek, **dengan penyedia tiruan**. SumoPod dan Midtrans asli belum diulang. `packages/data/src/uji-bayar-semua.mjs` |
| Uang balik, alat, Khusus, dan Syarat di browser dengan data contoh: dashboard, admin, web, dan aplikasi versi web di 375 | Dilihat sekali 27 Des 2026, tiap layar di satu ukuran. HP asli belum |
| Fitur baru di browser dengan data contoh, 375 dan 1280: komisi, label, layar dapur, dokumen, rencana beli, gaji, pesan dari meja, booking, dan sesi bantuan. Aplikasi versi web di 375 | Dilihat sekali, tanpa geser mendatar di yang dicek. Sebagian cuma di satu ukuran. HP asli belum |
| Admin lewat server di browser: undangan, masuk, Untung, Cara bayar, rincian Tagihan | Dilihat sekali. Angka untung bersihnya cocok dihitung tangan |
| Nota digital: isi, desain, logo, dan pesan WA | Lulus 25 Des 2026. 7 pengaman sengaja dirusak, semuanya ketahuan. Layar dilihat sekali di 390 dan 1280, aplikasi di 390 |
| Harga paket dan 25 fitur tambahan di layar dan server | Sama, diperiksa `node contracts/cek-peta-server.mjs` |
| Paket, bayar, fitur tambahan, gaya nota, dan tautan nota lewat server di browser | Dilihat sekali di 360 dan 1280, tanpa geser mendatar |
| Tiap fungsi tampilan punya fase server | Cocok 28 Des 2026, `node contracts/cek-peta-server.mjs` |
| Go: `-race` | **Belum bisa**, butuh gcc 64-bit atau CI |
| govulncheck | Tidak ada temuan dengan Go 1.27.5 |
| Alur usaha: 1.177 cek data contoh, ditambah alur dan sembilan kategori lewat server dari penerjemah layar | Lulus 25 Des 2026 |
| Alur usaha di aplikasi: daftar, pengaturan, kasir sampai lunas, jual paket kunjungan, dan layar kerja sepuluh usaha di 390, sebagian di 1024 | Lulus lewat browser, dijalankan sekali. HP asli belum |
| Kode hasil generate | Sama dengan sumbernya |
| Tampilan: typecheck semua, build dashboard, admin, dan web | Lulus 28 Des 2026. Bundel Android dan iPhone juga berhasil dibuat |
| Biaya di nota, keranjang, bayar, struk, langganan, titip jual, dan bahan titipan di browser dengan data contoh: dashboard dan aplikasi versi web di 375 | Dilihat sekali 28 Des 2026, tiap layar di satu ukuran. HP asli belum |
| Kecepatan versi jadi di komputer pengembang, tanpa server dan tanpa jeda internet | Pindah halaman situs 52 sampai 179 ms, dashboard 5 sampai 20 ms sampai judulnya muncul. HP murah dan server asli **belum diukur** |
| Data contoh: 338 cek paket, absensi, alat, bantuan, dan modul khusus, 235 cek beli fitur tambahan, 20 cerita, 32 cek harga, 281 cek izin, jual, dan Sampah, 972 cek selisih uang dan stok, 150 cek lanjutan, 116 cek rugi dan akses, 34 cek struk cetak, 23 cek celah alur kerjaan | Lulus |
| Aplikasi di browser: semua halaman Toko di 320, 844x390, 800x1280, dan 1280x800 | Tidak ada geser mendatar atau tombol di bawah 44, kecuali batang grafik di lebar 320 |
| Aplikasi di browser, alur: jual tanpa internet sampai terkirim, harga berubah, stok kurang, PIN salah lima kali, retur, belanja dan uang balik, barang rusak, laporan, akses kasir, penjaga stok, dan manajer | Lulus, dijalankan sekali dengan skrip sementara |
| Aplikasi di browser, MOB-02: layar utama sembilan usaha di 320, 390, 844x390, 800x1280, dan 1280x800 | Tidak ada geser mendatar. Tombol di bawah 44 tinggal kotak tanggal kalender sewa di lebar 320 (32x46) |
| Aplikasi di browser, MOB-02: 198 bukaan layar untuk enam peran di sembilan usaha | Tidak ada galat, untung tidak tampil ke peran operasional |
| Aplikasi di browser, MOB-02: alur uang dan stok kesembilan usaha, denah 50 meja | Lulus, dijalankan sekali dengan skrip sementara |
| Aplikasi Android versi rilis | Lulus di emulator Android 16, 27 Des 2026: masuk, jual, server dibunuh, aplikasi ditutup paksa waktu server mati, notanya masuk sekali saja, uang laci dan stok cocok, isi berkas di HP terkunci, PIN, sidik jari (jari lain ditolak), kamera, logo, izin printer, huruf 200%. Ukuran 57 MB. HP asli belum |
| Kasir HP lawan server asli: internet acak, jawaban hilang, aplikasi ditutup paksa, server dibunuh, ganti orang, HP dikeluarkan | Lulus 28 Des 2026, 115 cek. Nota, uang, stok, dan laci cocok. Kode aplikasinya asli, bagian HP-nya ditiru di Node. `apps/mobile/uji/uji-server-hp.mjs` |
| Dashboard di browser: semua halaman 10 usaha contoh di tujuh ukuran, 320 sampai 1440, termasuk Advan A10 tidur dan berdiri | Tidak ada galat atau geser mendatar. Perbaikan sesudahnya hanya diuji di layar yang diubah. Simulasi, satu mesin browser |
| Alur kerja 9 usaha selain toko, dari awal sampai lunas atau selesai | Lulus, dijalankan dengan skrip sementara |
| Alur di browser: jual, bayar nanti, retur, stok datang, tutup kas, pesanan, jadwal bentrok, karyawan, cabang, daftar baru | Lulus, dijalankan sekali dengan skrip sementara |
| Alur FE-04 di browser: minta dan setujui harga, bayar dua cara, retur diajukan, laci, belanja sebagian, retur pemasok, kirim antar cabang, impor, biaya proyek | Lulus, dijalankan sekali dengan skrip sementara |
| Alur khas usaha: 69 cek | Lulus |
| Admin: 389 cek data dan izin | Lulus |
| FE-07 di browser: modul khusus dari cerita sampai aktif di dashboard dan aplikasi, spanduk masa tenggang dan berhenti, angka sampai Rp1,25 miliar, 12 menu admin di 375, halaman publik baru di 320, 800, dan 1024 | Lulus, dijalankan sekali dengan skrip sementara |
| Admin ADM-03 di browser: fitur tambahan, kuota, uang balik, pesanan perangkat sampai garansi, peran Dukungan, tiga ukuran | Lulus, dijalankan sekali dengan skrip sementara |
| Admin di browser: semua menu di 320, 800x1280, dan 1280x800. Lima peran. Ubah lalu urungkan, promo, tagihan sampai lunas, tiket, data usaha, jadwal, kode ulang, kunci layar | Lulus, dijalankan sekali dengan skrip sementara |
| Tablet Advan A10 asli, HP nyata, printer thermal, Safari, Firefox | **Belum diuji** |
| Pemeriksa Blueprint v2 | Lulus |

## Penghambat
| Hal | Butuh |
|---|---|
| Pemeriksa otomatis | Sudah ada di GitHub (`cek.yml`), tapi cuma jalan di `main` dan pull request. Cabang `server-berbagi` belum ikut diperiksa. Menunggu izin pemilik |

## Berikutnya
1. Pemilik mencoba semua alur tampilan, termasuk paket, absensi, dan modul khusus, lalu aplikasi di HP asli.
2. Coba aplikasi, printer 58 dan 80 mm, sidik jari, dan kamera di HP Android asli. iPhone butuh Mac dan akun Apple.
3. Kunci NVIDIA buat uji coba sudah ada di `.env`. T07-L perlu diuji dengan model asli: tepat atau tidaknya, dan berapa detik.
4. Pemilik mengisi modal dan harga alat di admin, dan membawa Syarat serta Saldo ke orang hukum.
5. Fase 9 sudah mulai, [rencananya](../rancangan/rencana-fase-9.md). Bagian A (berkas pemasangan server) selesai, lolos dipasang dari nol di GitHub. Server dan domain sudah menyala. Sisanya mitra luar, daftarnya di [EXTERNAL_SETUP](EXTERNAL_SETUP.md).

Sejak 25 Des 2026 orang UMKM masuk tanpa autentikator (0016), dan bayar lewat SumoPod atau Midtrans mode uji (0015).
