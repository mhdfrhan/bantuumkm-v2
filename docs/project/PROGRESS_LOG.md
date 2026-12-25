# Catatan kemajuan
Terbaru di atas. Yang dicatat hanya tugas besar, keamanan, dan perubahan perilaku.

## 25 Des 2026 — T04 bagian laporan, T05 bagian server — Laporan, absensi, dan nota tanpa internet
- **Status:** TESTED di server dan dashboard lokal. Penerima nota tanpa internet BACKEND_ONLY
- **Tujuan:** Angka laporan selalu cocok dengan notanya, absensi tidak gampang dicurangi, dan nota tanpa internet tidak dobel.
- **Pekerjaan yang selesai:** Beranda, laporan, banding cabang, aktivitas, absensi yang bisa dinyalakan atau dimatikan pemilik dengan pilihan wajib foto muka atau cukup PIN, izin dan sakit, betulkan jam, serta penerima nota tanpa internet. Jam mengikuti daerah cabang. Jenis usaha retail dibuka. Label kolom yang tidak sejajar dirapikan di komponen bersama atas laporan pemilik.
- **File/modul utama:** `apps/api/internal/reporting`, `attendance`, `sales/offline.go`, `packages/data/src/layanan-server-laporan.ts`, `muka.ts`, `muka-pola.ts`, `apps/dashboard/komponen/layar-absen.tsx`, `kamera-muka.tsx`, `foto-absen.tsx`, `packages/ui/src/components/isian-pin.tsx`, `isian.tsx`, `apps/mobile/src/komponen/layar-absen.tsx`.
- **Perubahan database/API:** Migrasi 00005 dan 00006. Kontrak bertambah jalur laporan, aktivitas, absensi, dan nota tanpa internet.
- **Keputusan teknis:** [0008](../decisions/0008-laporan-absensi-tanpa-internet.md), TD-32 sampai TD-35.
- **Testing:** Unit, 61 uji di PostgreSQL 18.3, 29 pengaman baru sengaja dirusak, govulncheck, 201 cek lewat penerjemah layar di tiga jenis usaha, semua uji data, dan alur di browser. Pengaman fase lama tidak dirusak ulang, atas arahan pemilik.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: absen lewat tengah malam di akhir bulan sempat tidak kelihatan, uang jaminan dan pengeluaran yang dibatalkan belum punya uji, dan PIN gampang ditebak baru ditolak di akhir.
- **Kendala tersisa:** Kamera di aplikasi HP dan pengiriman nota tanpa internet menunggu Fase 8. Kamera asli, HP murah, `-race`, dan uji beban belum. Belum ditinjau pihak luar.
- **Cara mundur:** Lihat 0008. Belum ada data nyata.
- **Langkah berikutnya:** Fase 5, mulai dari kafe.

## 24 Des 2026 — T03-A sampai T03-E — Toko lewat server
- **Status:** TESTED di server dan dashboard lokal
- **Tujuan:** Stok, kas, dan nota selalu cocok, dan tidak ada celah yang membuat toko rugi.
- **Pekerjaan yang selesai:** Barang sampai resep dan paket, stok per tanggal, belanja dan pemasok, pindah stok, kasir, dua cara bayar, retur, persetujuan, kas, pelanggan dan utang, wadah titipan, pengeluaran dan biaya rutin, tautan nota yang bisa dimatikan, dan Sampah untuk lima jenis data baru. Semua halamannya memakai server. Tampilan daftar di HP dirapikan atas laporan pemilik.
- **File/modul utama:** `apps/api/internal/product`, `inventory`, `stock`, `purchasing`, `sales`, `cash`, `customer`, `packages/data/src/layanan-server-toko.ts`, `packages/ui/src/components/daftar.tsx`.
- **Perubahan database/API:** Migrasi 00004. Kontrak bertambah semua jalur toko, dan Sampah bisa diminta per bagian.
- **Keputusan teknis:** [0007](../decisions/0007-inti-toko.md), TD-30, TD-31.
- **Testing:** Unit, 49 uji di PostgreSQL 18.3, 21 pengaman baru sengaja dirusak, govulncheck, 1.200 contoh hitungan, 149 cek lewat penerjemah layar di tiga jenis usaha, semua uji data, dan alur di browser. Pengaman fase lama tidak dirusak ulang, atas arahan pemilik.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: batas diskon dan larangan menyetujui permintaan sendiri belum punya uji tersendiri, layar tidak memuat ulang saat stoknya keburu berubah, tautan nota gagal dibagikan di sebagian browser, dan baris daftar kejepit di HP.
- **Kendala tersisa:** Beranda dan laporan menunggu Fase 4. QRIS masih dicek manual. `-race`, uji beban, dan HP asli belum.
- **Cara mundur:** Lihat 0007. Belum ada data nyata.
- **Langkah berikutnya:** Fase 4.

## 24 Des 2026 — T01-C, T01-D, T01-E, T02, T04 bagian akses — Akun dan usaha
- **Status:** TESTED di server dan dashboard lokal
- **Tujuan:** Orang bisa daftar, masuk, dan mengatur karyawan serta cabang lewat server. Tidak ada yang bisa menaikkan aksesnya sendiri.
- **Pekerjaan yang selesai:** Daftar dengan masa coba, ingat saya, autentikator dan kode cadangan, cek email, lupa sandi, undangan, peran buatan, cabang, fitur dan jatah per paket, ganti jenis usaha, satu akun beberapa usaha, dan Sampah. Dashboard memakai server untuk semua itu. Menu "Akunku" untuk karyawan. Semua kabar pindah ke atas layar.
- **File/modul utama:** `apps/api/internal/identity`, `staff`, `tenant`, `workspace`, `access`, `packages/data/src/layanan-server.ts`, `qr.ts`, `apps/dashboard/komponen/sampah.tsx`, `akunku.tsx`, `packages/ui/src/components/kabar.tsx`.
- **Perubahan database/API:** Migrasi 00003. Kontrak bertambah jalur akun, usaha, karyawan, peran, cabang, dan Sampah.
- **Keputusan teknis:** [0006](../decisions/0006-akun-dan-akses.md), TD-27, TD-28, TD-29.
- **Testing:** Unit, 32 uji di PostgreSQL 18.3, 16 pengaman sengaja dirusak, govulncheck, semua uji data, build versi server, dan alur di browser.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi saat uji: formulir lama bisa ditekan dua kali dan menimpa perubahan orang lain, batas permintaan per akun dan per usaha belum punya uji, karyawan tidak punya tempat mengisi email, dan cerita "cabang satu, karyawan dua" salah dibaca.
- **Kendala tersisa:** Email belum terkirim sungguhan sampai Fase 9. Jenis usaha masih draft di database baru. `-race` dan uji beban belum. Belum ditinjau pihak luar.
- **Cara mundur:** Lihat 0006. Belum ada data nyata.
- **Langkah berikutnya:** Fase 3.

## 24 Des 2026 — T01-F — Peta server dan pondasi sepuluh kategori
- **Status:** TESTED di server. Belum tersambung ke tampilan
- **Tujuan:** Urutan kerja server jelas, dan kerusakan satu kategori tidak merusak yang lain.
- **Pekerjaan yang selesai:** [PETA_SERVER](PETA_SERVER.md) sepuluh fase, modul terpisah tiap kategori dengan skema, migrasi, dan akun database sendiri, jeda per kategori, katalog 57 jenis usaha, nomor kirim anti-dobel, dan mesin hitung uang di Go.
- **File/modul utama:** `apps/api/internal/modules/industry`, `internal/platform/idempotency`, `internal/money`, `cmd/industry`, `contracts/cek-peta-server.mjs`, `contracts/hitungan.json`.
- **Perubahan database/API:** Migrasi 00002 (`business_groups`, 57 `business_templates`, `idempotency_keys`) dan sepuluh skema `industry_*`. `roles.sql` bertambah sepuluh akun kategori. Konteks cabang bertambah `industry`.
- **Keputusan teknis:** [0005](../decisions/0005-kamar-kategori.md), TD-25, TD-26.
- **Testing:** Unit, aturan susunan kode, 18 uji di PostgreSQL 18.3, delapan pengaman dirusak di salinan, server asli dijalankan, govulncheck, dan uji data yang terkait.
- **Hasil testing:** Lulus. Celah yang ditutup: batas masuk per IP bisa diakali dengan ganti alamat IPv6, dan kode kategori bisa memanggil fungsi pengganti ruang usaha.
- **Kendala tersisa:** Aturan khas kategori masih kosong sampai Fase 5. Menu delapan kategori diisi di Fase 2 bersama daftar izin. `-race` belum bisa. Belum diuji beban.
- **Cara mundur:** Lihat 0005. Belum ada data nyata.
- **Langkah berikutnya:** Fase 2.

## 24 Des 2026 — FE-07 — Paket, fitur terkunci, absensi, alur bayar, dan modul khusus
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Alur BantuUMKM sendiri lengkap di semua tampilan sebelum server dibuat.
- **Pekerjaan yang selesai:** Beda fitur tiap paket dengan ajakan naik paket, absensi sampai rekap, tagihan dan cara bayar siap Midtrans, paket Khusus dari cerita sampai perpanjangan, pesanan alat kasir, tiket bantuan, menu atas terbuka saat disorot, demo HP di halaman depan, halaman `/alat-kasir`, perbandingan isi paket di `/harga`, dan angka besar yang tetap lega.
- **File/modul utama:** `packages/data/src/langganan.ts`, `pengaturan.ts`, `admin-contoh.ts`, `apps/dashboard/komponen/khusus.tsx`, `halaman/paket.tsx`, `apps/mobile/src/halaman/absensi.tsx`, `apps/admin/halaman/khusus.tsx`, `apps/web/komponen/peraga.tsx`, `daftar-harga.tsx`.
- **Perubahan database/API:** Tidak ada di server. Kontrak tampilan dan admin bertambah.
- **Keputusan teknis:** TD-23, TD-24.
- **Testing:** Semua skrip uji data, typecheck, build tiga situs, dan alur di browser.
- **Hasil testing:** Lulus. Yang dibenahi: ganti paket lewat admin mengubah sisa hari paket murah jadi hari paket mahal, sisa masa coba hangus saat admin melunasi tagihan, dan rata-rata nota di laporan membagi jualan sepekan dengan nota sehari.
- **Kendala tersisa:** Semua masih di browser, admin dan dashboard belum berbagi data. Bungkusan Android belum diulang. HP asli belum dicoba.
- **Langkah berikutnya:** Pemilik menyetujui alur, lalu T01-C dan T06.

## 24 Des 2026 — MOB-04 — Aplikasi lebih halus, beli fitur tambahan, dan modul khusus
- **Status:** MOCK_IMPLEMENTED di aplikasi, UI_ONLY di situs publik
- **Pekerjaan yang selesai:** Panel bawah tidak berubah tinggi dan punya gerak tutup, pindah halaman memakai data terakhir dulu, menu Fitur tambahan khusus pemilik, halaman publik `/tambahan` dan `/modul-khusus`, menu atas situs memakai dropdown.
- **File/modul utama:** `apps/mobile/src/ui/panel.tsx`, `komponen/ruang.tsx`, `halaman/tambahan.tsx`, `packages/data/src/tambahan.ts`, `apps/web/app/tambahan`, `app/modul-khusus`, `komponen/kepala.tsx`.
- **Perubahan database/API:** Tidak ada di server. Kontrak tampilan bertambah empat method fitur tambahan.
- **Testing:** Semua skrip uji data termasuk 235 cek beli fitur tambahan, dan browser.
- **Kendala tersisa:** Kehalusan di HP asli belum diukur ulang. Build rilis web dan bungkusan Android belum diulang. Pembayaran dan formulir modul khusus masih simulasi.

## 24 Des 2026 — MOB-02 — Alur sembilan jenis usaha lain di aplikasi
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Semua jenis usaha bisa dicoba dari aplikasi, cepat dipahami, dan tidak membuat usaha rugi.
- **Pekerjaan yang selesai:** Denah meja dan dapur, loket sampai rak ambil, jadwal dan antrean, kelas, papan servis, kalender sewa, pesanan sampai tagihan grosir, produksi, proyek, dan loket pulsa. Beranda tiap usaha berbeda. Daftar akun di aplikasi menerima 57 jenis usaha. Jeda, jam ramai, dan wadah titipan bisa diatur dari aplikasi. Denah meja merapat sendiri kalau mejanya lebih dari 20.
- **File/modul utama:** `apps/mobile/src/halaman/kerja`, `komponen/atur-jadwal.tsx`, `packages/data/src/layanan-contoh.ts`, `uji-celah.mjs`, `apps/dashboard/halaman/kerja`.
- **Perubahan database/API:** Tidak ada di server.
- **Keputusan teknis:** Aturan bersama web dan aplikasi yang ditambah: pesanan grosir tidak bisa diterima sebelum semua terkirim, sewa tidak ditutup sebelum lunas dan jaminan kembali, produksi gagal dan bahan yang telanjur terpakai masuk barang rusak, biaya servis yang berubah harus disetujui lagi, dan sewa yang diambil lebih awal langsung terhitung keluar.
- **Testing:** Sepuluh skrip uji data, typecheck web, data, dan aplikasi, alur di browser, enam peran, lima ukuran layar, bungkusan Android.
- **Hasil testing:** Lulus. Yang dibenahi saat uji: barang sewa yang diambil lebih awal masih bisa dipesan orang lain, total tagihan toko tampil di beranda karyawan yang tidak memegang uang, angka belum dibayar di beranda kafe beda dari web, dan tulisan kepotong di HP kecil.
- **Kendala tersisa:** Belum dicoba di HP atau tablet asli. Alur dicoba pada usaha contoh, belum pada 57 jenis satu per satu. Layar web yang ikut diubah (meja, sewa, jadwal) dibuka ulang di lebar HP tanpa galat, tetapi alurnya tidak diulang dari awal. Nilai tagihan masih terlihat di menu Pesanan dan Tagihan oleh peran yang boleh membuka menunya, sama seperti di web.
- **Fitur yang ditunda:** Sambungan printer (MOB-03), impor dan unduh CSV di aplikasi.
- **Langkah berikutnya:** Pemilik mencoba dan menyetujui alur aplikasi, lalu server.

## 24 Des 2026 — MOB-01 — Kerangka aplikasi dan alur Toko
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Toko bisa dicoba dari aplikasi, dan pencatatannya tidak membuat toko rugi.
- **Pekerjaan yang selesai:** 16 halaman Toko, menu bawah di HP dan samping di layar lebar, keranjang yang tersimpan, jual tanpa internet, kunci layar, ganti petugas, dan contoh struk thermal. Di web dan aplikasi: nota tidak bisa dobel, harga yang berubah ditahan, uang laci tidak bisa minus, barang rusak masuk laporan, uang balik dari pemasok dicatat, peringatan jual di bawah modal, dan retur nota berisi banyak barang mulai dari nol.
- **File/modul utama:** `apps/mobile`, `packages/data/src/layanan-contoh.ts`, `harga.ts`, `cetak.ts`, `contracts/data-tampilan.ts`, `apps/dashboard/komponen/bayar.tsx`, `halaman/laporan.tsx`, `pembelian.tsx`, `transaksi.tsx`.
- **Perubahan database/API:** Tidak ada di server. Kontrak tampilan bertambah `id_kirim`, `tagih`, `putus`, `susut`, dan `uangBalikPemasok`.
- **Keputusan teknis:** TD-21, TD-22.
- **Testing:** Sembilan skrip uji data, typecheck web dan aplikasi, alur di browser, empat ukuran layar, bungkusan Android.
- **Hasil testing:** Lulus. Yang dibenahi: karyawan bisa membuka cabang lain, kasir bisa mengubah batas utang, uang balik dari pemasok tampil sebagai keluar minus di Kas, cabang yang tidak boleh dilihat tertulis Rp0.
- **Kendala tersisa:** Belum dicoba di HP atau printer asli. Keamanan baru sebatas aturan di aplikasi, server belum ada. Sisanya di SEBELUM_RILIS.
- **Fitur yang ditunda:** Sembilan jenis usaha lain, sambungan printer, impor dan unduh CSV di aplikasi.
- **Langkah berikutnya:** MOB-02.

## 23 Des 2026 — ADM-03 — Fitur tambahan, perangkat, dan pendapatan di admin
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Tim bisa mengatur, menjual, dan memantau fitur tambahan serta perangkat dari layar, sesuai aturan v2.
- **Pekerjaan yang selesai:** 24 fitur tambahan punya halaman rincian: tahap rilis, peserta uji coba, harga, syarat, paket, jenis usaha, peran, pembeli, uang masuk, tawaran, dan riwayat harga. Di tiap usaha fitur bisa dijual, dikasih gratis, diperpanjang, ditahan, dilanjutkan, dilepas, dan ditambah harinya. Kuota punya buku yang cuma bisa ditambah. Menu Perangkat berisi pesanan sampai garansi, set komplit, barang, dan stok. Tagihan punya halaman Pendapatan. Kesehatan memuat daftar pantauan dengan batas yang bisa diatur.
- **File/modul utama:** `packages/data/src/admin-tambahan.ts`, `admin-perangkat.ts`, `admin-contoh.ts`, `admin-periksa.ts`, `contracts/data-admin.ts`, `apps/admin/halaman/tambahan`, `perangkat.tsx`, `pendapatan.tsx`, `paket.tsx`, `tagihan.tsx`.
- **Perubahan database/API:** Tidak ada di server. Data contoh admin di browser naik ke versi 2, data lama dipindah otomatis.
- **Keputusan teknis:** TD-19, TD-20.
- **Testing:** 346 cek data dan izin, typecheck, build admin dan dashboard. Di browser: kasih gratis, tahan, lanjutkan, koreksi kuota, jual, lunas, uang balik, pesanan sampai klaim garansi, ubah harga lalu kembalikan, peran Dukungan, ukuran 320, 800x1280, dan 1280x800.
- **Hasil testing:** Lulus. Yang dibenahi: riwayat usaha belum memuat perubahan fitur, tagihan, dan pesanan.
- **Kendala tersisa:** Belum tersambung ke situs dan dashboard. Yang belum dicoba di layar ada di SEBELUM_RILIS.
- **Fitur yang ditunda:** Perpanjangan otomatis, sewa perangkat, ongkir otomatis, waktu sampai transaksi pertama.
- **Langkah berikutnya:** Desain aplikasi Android dan iOS.

## 23 Des 2026 — FE-06 — Sisa kekhasan usaha di dashboard
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Yang diminta dokumen tiap usaha tapi belum ada jadi bisa dicoba.
- **Pekerjaan yang selesai:** Titipan galon dan krat per pelanggan, sewa kembali sebagian dan barang hilang, laundry diambil sebagian, kelas dengan batas kursi, tarif jam ramai, stok per tanggal kedaluwarsa yang terdekat keluar duluan.
- **File/modul utama:** `packages/data/src/batch.ts`, `kelas.ts`, `sebagian.ts`, `harga.ts`, `layanan-contoh.ts`, `apps/dashboard/halaman/kerja`, `stok.tsx`, `kasir.tsx`, `pelanggan.tsx`.
- **Perubahan database/API:** Tidak ada. Server tidak disentuh.
- **Keputusan teknis:** Potong stok per tanggal memakai satu fungsi untuk semua jalan keluar barang.
- **Testing:** 61 cek alur khas, 252 cek layanan, 147 cek lanjutan, 972 cek selisih, 32 cek harga, 20 cerita, build, alur utama di browser.
- **Hasil testing:** Lulus.
- **Kendala tersisa:** Sebagian layar belum dicoba, daftarnya di SEBELUM_RILIS.
- **Fitur yang ditunda:** Resep per ukuran, foto barang, versi penawaran, voucher unik.
- **Langkah berikutnya:** ADM-03.

## 23 Des 2026 — ADM-02 — Tampilan admin
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Tim bisa mengurus pelanggan dan mengatur sistem dari layar tanpa coding.
- **Pekerjaan yang selesai:** Masuk dengan kode, kunci layar, 11 menu, lima peran tim yang bisa ditambah, perbaikan data usaha langsung, editor jenis usaha dan cara kerja dengan pratinjau, paket, promo, tagihan, tulisan, pengaturan, jadwal berlaku, persetujuan dua orang (awalnya mati), catatan sebelum dan sesudah, serta Urungkan.
- **File/modul utama:** `apps/admin`, `contracts/data-admin.ts`, `packages/data/src/admin-*.ts`, `packages/data/src/tulisan.ts`.
- **Perubahan database/API:** Tidak ada. Server tidak disentuh.
- **Keputusan teknis:** TD-16, TD-17, TD-18.
- **Testing:** 152 cek data dan izin, typecheck, build, alur utama dan lima peran di browser, tiga ukuran layar.
- **Hasil testing:** Lulus. Yang dibenahi: jatah khusus lama menahan paket yang lebih besar, pilihan kosong untuk peran berakses sempit, tombol kepanjangan di layar 320.
- **Kendala tersisa:** Belum tersambung ke situs dan dashboard. Belum dites di perangkat asli.
- **Fitur yang ditunda:** Kirim email dan WA, ganti logo, pantauan server, isi kunci layanan luar.
- **Langkah berikutnya:** FE-06, lalu desain aplikasi.

## 23 Des 2026 — FE-04 — Diskon, ganti harga, modal, dan kelengkapan dashboard
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Harga bisa diatur di kasir tanpa membuka modal, dan menu dashboard sesuai v2 docs/12.
- **Pekerjaan yang selesai:** Diskon per barang dan nota, ganti harga dengan alasan, batas tiap peran, minta dan setujui harga, bayar dua cara, kelompok harga, promo, bagian sales, rincian modal, paket barang, impor CSV. Retur yang diajukan, tukar barang, cetak nota lewat browser, uang laci, biaya rutin, tagihan pemasok, belanja sebagian, retur ke pemasok, barang rusak, hitung stok, kirim antar cabang, jam kerja, jam buka, jeda janji, biaya proyek, riwayat pelanggan, catatan aktivitas. Potong berat wadah, hitung luas, nomor seri tidak bisa dijual dua kali.
- **File/modul utama:** `packages/data/src/harga.ts`, `layanan-contoh.ts`, `csv.ts`, `apps/dashboard/komponen/keranjang.tsx`, `apps/dashboard/halaman`.
- **Perubahan database/API:** Tidak ada. Server tidak disentuh.
- **Keputusan teknis:** Layar dan layanan memakai satu mesin hitung, lihat TD-14 dan TD-15.
- **Testing:** Typecheck, build, lima skrip uji data, semua halaman di tujuh ukuran, alur uang dan stok di browser.
- **Hasil testing:** Lulus. Temuan yang dibenahi: uang laci tidak tampil di rincian kas, retur mengurangi penjualan orang yang salah, sisa pesanan tidak ikut di pelanggan dan batas utang, sebagian perubahan penting tidak masuk catatan aktivitas.
- **Kendala tersisa:** Batas diskon awal (kasir 5%, manajer 20%) masih angka usulan. Belum dicoba di tablet dan printer asli. Uang kembali dari pemasok setelah retur yang sudah lunas belum bisa dicatat.
- **Fitur yang ditunda:** FE-06, biaya layanan, ongkir, pajak, pembulatan tunai, promo beli dua gratis satu, foto barang.
- **Langkah berikutnya:** FE-06, lalu ADM-02.

## 23 Des 2026 — FE-05 — Layar kerja khas tiap usaha
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Tiap jenis usaha terasa seperti dibuat untuk cara kerjanya, dan rapi di tablet Advan A10.
- **Pekerjaan yang selesai:** Sembilan pola selain toko punya layar kerja, urutan kerja, dan beranda sendiri. Rinciannya di [layar kerja](../rancangan/layar-kerja.md). Keranjang, menu samping, kalender sewa, dan jadwal disesuaikan untuk tablet.
- **File/modul utama:** `apps/dashboard/halaman/kerja`, `halaman/kasir.tsx`, `halaman/beranda.tsx`, `packages/data/src/layanan-contoh.ts`, `contracts/data-tampilan.ts`.
- **Perubahan database/API:** Tidak ada. Server tidak disentuh.
- **Keputusan teknis:** Layar dipilih menurut pola usaha, bukan per jenis, jadi 57 jenis tetap memakai satu sumber.
- **Testing:** Typecheck 4 paket, build web dan dashboard, 20 cerita, 252 cek layanan, pemeriksa katalog dan v2, 141 halaman di sembilan ukuran, alur sembilan usaha di browser.
- **Hasil testing:** Lulus setelah perbaikan. Skrip uji browser sementara dan tidak disimpan di proyek.
- **Kendala tersisa:** Ukuran tablet baru disimulasikan. Belum dicoba di Advan A10 asli, Safari, dan Firefox.
- **Fitur yang ditunda:** Pelayan tanpa hak kasir, jeda antarjanji, biaya periksa saat servis ditolak, cetak surat jalan.
- **Langkah berikutnya:** Masukan pemilik, lalu FE-04.

## 23 Des 2026 — FE-01, FE-02 — Tampilan mengikuti v2 dan bisa dicoba
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Orang bisa mencoba alur tiap jenis usaha tanpa mendaftar dan tanpa server.
- **Pekerjaan yang selesai:** Katalog 10 kategori dan 57 jenis v2, menu sesuai jenis usaha, 10 usaha contoh, tombol coba cepat di daftar dan masuk, penyimpanan di localStorage, serta tambah, ubah, dan hapus di barang, belanja, pengeluaran, pesanan, jadwal, karyawan, dan cabang. Retur, bayar nanti, buka dan tutup kas, halaman Fitur, Balikin data contoh.
- **File/modul utama:** `contracts/peta-usaha.json`, `contracts/tambahan.json`, `packages/data/src`, `apps/dashboard/halaman`, `apps/dashboard/komponen`, `apps/web/isi`.
- **Perubahan database/API:** Tidak ada. Server tidak disentuh.
- **Keputusan teknis:** Halaman tetap lewat antarmuka `Layanan`, jadi nanti cukup ganti isinya. Transaksi uang dibatalkan dengan catatan, tidak dihapus.
- **Testing:** Typecheck 4 paket, build web dan dashboard, uji cerita dan layanan, pemeriksa katalog dan v2, 141 halaman di lima lebar layar, alur utama di browser.
- **Hasil testing:** Lulus. Uji alur browser memakai skrip sementara yang tidak disimpan di proyek.
- **Kendala tersisa:** Data hilang kalau data browser dihapus dan tidak pindah antar perangkat. Belum diuji di HP nyata, Safari, dan Firefox.
- **Fitur yang ditunda:** Diskon, ganti harga, rincian modal (FE-04), cetak struk, foto barang, server lanjutan.
- **Langkah berikutnya:** Masukan pemilik, lalu FE-04.

## 23 Des 2026 — T01-A, T01-B — Pembuktian di PostgreSQL nyata
- **Status:** TESTED, server saja
- **Tujuan:** Membuktikan data usaha A tidak bisa dibuka dari usaha B, dan kasir tidak bisa keluar dari cabangnya.
- **Pekerjaan yang selesai:** Go diperbarui ke 1.27.5, PostgreSQL 18.3 sementara diunduh atas izin pemilik, uji integrasi dijalankan, uji batas percobaan per IP ditambah.
- **File/modul utama:** `apps/api/internal/integration`, `apps/api/go.mod`.
- **Perubahan database/API:** Tidak ada. Database uji dibuat dari kosong lalu dibuang.
- **Keputusan teknis:** Uji harus ikut gagal saat pengamannya dirusak. Dicoba di salinan: RLS dimatikan, dan pemeriksaan cabang dilepas.
- **Testing:** SEC01, SEC02, bagian login dan sesi dari SEC03 dan SEC07, cabut akses, audit, govulncheck.
- **Hasil testing:** 9 dari 9 uji integrasi lulus. Unit dan HTTP lulus. Tidak ada temuan celah. Dua perusakan sengaja tertangkap.
- **Kendala tersisa:** `-race` belum bisa di komputer ini. Belum diuji beban dan belum ditinjau pihak luar.
- **Fitur yang ditunda:** T01-C, T01-D, T01-E.
- **Langkah berikutnya:** FE-01.

## 23 Des 2026 — T01-A, T01-B — Fondasi server dan login
- **Status:** PARTIAL
- **Tujuan:** Server Go yang memisahkan data tiap ruang usaha dan memeriksa izin per cabang.
- **Pekerjaan yang selesai:** Kontrak API, migrasi pertama, akun database, login WA dan sandi, sesi, CSRF, batas percobaan, `/v1/me`, daftar usaha, konteks menu, ganti nama cabang dengan audit, dua usaha rekaan.
- **File/modul utama:** `contracts/openapi.yaml`, `apps/api`, `infrastructure/db/roles.sql`, `.env.example`.
- **Perubahan database/API:** Migrasi 00001 (13 tabel, RLS paksa di 8 tabel ruang usaha). Enam rute `/v1`. Belum diterapkan ke database mana pun.
- **Keputusan teknis:** [0004](../decisions/0004-fondasi-server.md).
- **Testing:** Unit dan HTTP di `internal/access`, `identity`, `config`, `api`. Uji integrasi SEC01, SEC02, sebagian SEC03 dan SEC07, serta cabut akses sudah ditulis.
- **Hasil testing:** Unit dan HTTP lulus. **Uji integrasi belum dijalankan.** `-race` belum bisa. govulncheck menemukan 2 celah di Go 1.27.4.
- **Kendala tersisa:** PostgreSQL belum ada di komputer ini. Go perlu 1.27.5.
- **Fitur yang ditunda:** MFA (T01-C), pemulihan akun (T01-D), penyambungan dashboard (T01-E).
- **Langkah berikutnya:** Jalankan uji integrasi setelah PostgreSQL diizinkan.

## 23 Des 2026 — DOC-01 — Pindah ke Blueprint v2
- **Status:** IMPLEMENTED
- **Tujuan:** Satu acuan yang jelas.
- **Pekerjaan yang selesai:** v2 diekstrak, proyek diaudit dan dibandingkan, 11 dokumen proyek dibuat, AGENTS dan README diarahkan ke v2, dokumen v1 dihapus.
- **File/modul utama:** `docs/blueprint-v2`, `docs/project`, `docs/rancangan`, `AGENTS.md`, `README.md`.
- **Perubahan database/API:** Tidak ada.
- **Keputusan teknis:** Arahan pemilik yang tidak ada di v2 dipindah ke [ARAHAN_PEMILIK](ARAHAN_PEMILIK.md). Rancangan setelah v1 disimpan di `docs/rancangan` sebagai bahan pelengkap. ZIP v2 dipertahankan.
- **Testing:** Pemeriksa v2, pemeriksa katalog, tautan antar dokumen, typecheck, build.
- **Hasil testing:** Lulus.
- **Kendala tersisa:** Tampilan masih memakai 129 jenis usaha lama (FE-01).
- **Fitur yang ditunda:** Lihat [DEFERRED_FEATURES](DEFERRED_FEATURES.md).
- **Langkah berikutnya:** FE-01 dan FE-02.

## 22 Des 2026 — UI-01 — Tampilan awal
- **Status:** MOCK_IMPLEMENTED
- **Tujuan:** Alur dan gaya bisa dicoba pemilik sebelum server dibuat.
- **Pekerjaan yang selesai:** Situs publik, pendaftaran, masuk, dashboard dengan data contoh, peran yang bebas diatur.
- **File/modul utama:** `apps/web`, `apps/dashboard`, `packages/ui`, `packages/data`.
- **Perubahan database/API:** Tidak ada.
- **Keputusan teknis:** [0001](../decisions/0001-aplikasi-dan-alamat.md), [0002](../decisions/0002-addon-dan-perangkat.md), [0003](../decisions/0003-hak-akses-fleksibel.md).
- **Testing:** 108 cek izin dan jual, 16 cerita, lima lebar layar.
- **Hasil testing:** Lulus. Belum diuji di HP nyata, Safari, dan Firefox.
- **Kendala tersisa:** Semua data hanya ada di browser.
- **Fitur yang ditunda:** Diskon kasir, rincian HPP, retur, cetak nota.
- **Langkah berikutnya:** Diganti server satu per satu mulai T01-E.
