# Catatan kemajuan
Terbaru di atas. Yang dicatat hanya tugas besar, keamanan, dan perubahan perilaku.

## 2 Jan 2027 — Nomor meja opsional, pemindai di HP, dan cetak langsung dari web
- **Permintaan pemilik:** nomor meja boleh dipilih dulu, belakangan, atau tidak sama sekali dalam satu alur. Pemindai langsung jalan tanpa menekan kolom cari. Cetak langsung ke printer struk, bukan cuma 58 mm. Acuannya Escaluc OS. Denah mejanya dilonggarkan karena terlalu padat.
- **Meja:** M1 tidak lagi mewajibkan meja, M3 punya "Pilih menu dulu". Tanpa meja dipanggil pakai nomor nota, dan mejanya bisa dikasih belakangan. Kalau meja yang dipilih masih punya tagihan, pesanannya masuk ke tagihan itu, sama seperti QR meja.
- **Pemindai:** di web ada bunyi benar dan salah, dan pindaian sesudah lunas langsung membuka keranjang baru. Di Android pemindai USB dan Bluetooth ditangkap `PembacaAlat.kt`, butuh APK baru.
- **Printer web:** `apps/dashboard/komponen/printer.ts`, lewat port komputer atau Bluetooth hemat daya, cuma di Chrome dan Edge. Pilihannya diingat per komputer. Isi kertasnya satu sumber dengan aplikasi (`packages/data/src/isi-struk.ts`). Tanpa printer tersambung, cetaknya tetap lewat jendela browser.
- **Denah:** saringan keadaan, tampilan, atur meja, dan pesan lewat QR dipindah ke satu tombol Atur.
- **Status:** Terpasang di server asli 2 Jan 2027, versi `b381f12f8d95`, atas perintah pemilik. Sepuluh pemeriksaan beres, layanan tetangga tidak berubah. Aplikasi HP butuh APK baru.
- **Testing:** 307 dari 307 uji server lolos. Alur mejanya dicoba di layar web dan HP. Cetak dicoba dengan port tiruan di kertas 80 mm, termasuk cetak sendiri habis bayar. Pemindai dicoba lewat papan ketik fisik di HP tiruan. Jalur Bluetooth di web belum pernah dijalankan.
- **Kendala tersisa:** printer dan pemindai asli belum dicoba. Printer Bluetooth di browser perlu dipilih lagi sesudah halamannya dimuat ulang.

## 31 Des 2026 — Toko online dibuka, dan syarat production dikumpulkan
- **Keputusan pemilik:** tetap tahap testing dengan pembayaran simulasi. Toko online dibuka buat semua usaha.
- **Pekerjaan:** migrasi 00069 membuka penjualannya. Tim dikabari lewat email kalau ada toko yang menunggu dicek, paling sering sehari sekali. Tautan privasi dipasang di keranjang toko dan halaman booking. Jawaban AI soal toko online disesuaikan.
- **Dokumen:** delapan syarat production dan rencana menyalakan tiap fitur tambahan ada di awal [SEBELUM_RILIS](SEBELUM_RILIS.md).
- **Status:** Terpasang di server asli 31 Des 2026, versi `309fc7e4b9b1`. Sepuluh pemeriksaan beres, layanan tetangga tidak berubah, dan lima fitur tambahan tercatat dijual.
- **Testing:** 306 dari 306 uji server lolos, sesudah satu uji yang masih menunggu empat fitur dijual disesuaikan jadi lima. Alur pemilik baru sampai pesanan diterima dicoba di laptop. Kabar toko menunggu gagal waktu programnya dirusak.

## 31 Des 2026 — Pesan WA otomatis dan kuotanya dimatikan dulu
- **Keputusan pemilik:** Pesan WhatsApp otomatis dan Kuota pesan dimatikan dulu. Statusnya memang belum pernah dijual. Sekarang tidak dipajang lagi sebagai "Segera" di situs, dashboard, dan saran (`DISIMPAN` di `packages/data/src/tambahan.ts`). Muncul lagi kalau jualannya dibuka dari admin.
- **Status:** Terpasang di server asli, versi `332e245c6d28`, sepuluh pemeriksaan beres.
- **Yang tidak ikut mati:** kode lupa kata sandi lewat WA, tombol kirim nota ke WA, dan obrolan WA yang dijawab AI.
- **Testing:** 428 pemeriksaan beli fitur tambahan dan 458 pemeriksaan admin lolos. Ujinya gagal waktu penyembunyinya dilepas.

## 31 Des 2026 — Naskah privasi dan syarat
- **Status:** Terpasang di server asli 31 Des 2026, versi `650203a97084`, atas perintah pemilik. Sepuluh pemeriksaan server beres, layanan tetangga tidak berubah, dan naskah barunya sudah tampil di situs.
- **Isi baru di privasi:** siapa kami, data yang tercatat sendiri, karyawan, pembeli toko online, pembayaran, cara menjaga data, penutupan akun, anak-anak, dan perubahan aturan. **Di syarat:** toko online dan akses tim. Versi syarat jadi 2026-12-31.
- **Dicocokkan ke kode:** masa simpan 30, 90, dan 180 hari, data yang dikunci, catatan tiap data usaha dibuka tim, dan yang dihapus waktu akun ditutup.
- **Testing:** cek tipe empat aplikasi, isi bawaan admin sama dengan server, halamannya dilihat di laptop dan HP.
- **Kendala tersisa:** belum ditinjau orang hukum.

## 31 Des 2026 — Persiapan Play Store
- **Status:** Tersimpan di GitHub (`8804095`). Server tidak berubah.
- **Keputusan pemilik:** akun Play pribadi, dan paket dibeli lewat web saja ([0040](../decisions/0040-rilis-android.md)).
- **Pekerjaan yang selesai:** beli paket, fitur tambahan, dan modul khusus dilepas dari aplikasi HP. Pembuat kunci, pembangun kemasan rilis, dan pemeriksa isinya. Naskah, gambar, dan [panduan pemilik](PANDUAN_PLAY_STORE.md).
- **Testing:** kemasan AAB dan APK jadi dari kunci percobaan: 61 MB, dua jenis prosesor, target Android 36, lolos syarat 16 KB. Penjaga beli dirusak tiga cara dan tertangkap semua. Layar paket dilihat di masa coba, aktif, dan habis.
- **Kendala tersisa:** kemasan rilisnya belum dipasang di HP asli. Kebijakan privasi masih bertanda rancangan.
- **Langkah berikutnya:** pemilik membuat kunci dan akun, lalu kemasan sungguhan dibangun.

## 31 Des 2026 — Alur toko online yang baru, jatuh tempo bon, dan catatan 60 hari
- **Keputusan:** [0039](../decisions/0039-alur-toko-dan-jatuh-tempo.md), diserahkan pemilik ke saran.
- **Yang berubah:** pembeli bisa menandai barangnya sampai, bilang ada masalah, dan minta batal. Penjual punya daftar Perlu dicek, uang muka, dan blokir nomor. Bon punya janji bayar. Aktivitas biasa dibuang sesudah 60 hari.
- **Perubahan database/API:** Migrasi 00067 dan 00068. Tiga jalur baru, semuanya ikut `TestEveryRouteIsClosed`.
- **Testing:** uji server penuh 304, 49 uji data, enam pengaman dirusak satu per satu, dan layar web dicoba di 390 dan 1280.
- **Terpasang:** server versi `4182a0bffd9c`. Layar aplikasinya dilihat di browser dengan server uji, dan tombol 7, 14, 30 hari yang tidak kelihatan dibetulkan.
- **Kendala tersisa:** aplikasinya belum dicoba di HP asli. Tanggal bon belum bisa diubah sesudah notanya jadi.

## 31 Des 2026 — UJI-01 — Uji menyeluruh sebelum rilis
- **Status:** Uji selesai sebagian, belum ada perbaikan.
- **Tujuan:** Tahu apa yang salah sebelum aplikasi dipakai orang.
- **Pekerjaan yang selesai:** Daftar 535 baris, 57 jenis usaha dibuka semua menunya di browser, sambungan uang dan stok dibandingkan sampai rupiah, 20 pengaman dirusak di salinan kode.
- **Testing:** 283 tes server, dan skrip di folder uji sementara di luar repo.
- **Hasil testing:** 457 lolos, 22 gagal, 8 tidak bisa, 48 belum. Dua yang terberat: pesanan toko bisa selesai tanpa dibayar, dan menu Pesanan untuk Pulsa dan Voucher rusak di browser.
- **Perubahan kode, database, API:** Tidak ada.
- **Kendala tersisa:** Aplikasi HP cuma dicoba dengan data contoh di HP tiruan. Kamera, printer, dan pemindai butuh alat asli.
- **Langkah berikutnya:** Pemilik memilih urutan perbaikannya.

## 31 Des 2026 — Catatan dicocokkan dengan server asli
Yang ditandai selesai punya bukti dari kode, server, atau kata pemilik. Kode tidak diubah.
- **Toko percobaan** `kopi-percobaan.bantuumkm.id`: satu pesanan diterima sampai jadi pesanan di kasir, dan chat dua arah. Task 11 selesai.
- **Cadangan terjadwal pertama** sampai di R2, 31 Des 2026 jam 02.00 WIB.
- **Kata pemilik:** toko dibagikan ke WA, kode WA sampai ke nomor baru, WhatsApp Business siap, dan kunci lama Resend, Midtrans, dan Firebase dibereskan.
- **Catatan yang ternyata salah:** tombol simulasi bayar masih tampil selama masa uji, padahal tertulis sudah tidak ada. "Usaha Percobaan Email" tertulis boleh dihapus, padahal itu pemilik toko percobaannya.
- **Masih kosong di server asli:** kontak di halaman Kontak, absen, dan Admin Utama kedua.

## 30 Des 2026 — Uji penuh, rencana rilis Android, dan panduan mitra
Belum di-commit dan belum dipasang.
- **Uji penuh server:** 283 uji. Putaran pertama 280 lolos dan 3 gagal, semuanya masalah di ujinya: sisa surat dan foto dari uji lain, dan satu jalur baru belum masuk daftar.
- **Celah di uji, bukan di server:** `notifications/delete` belum ikut `TestEveryRouteIsClosed`. Sekarang ikut, dan jalurnya terbukti tertutup buat orang luar dan usaha lain.
- **Uji yang salah jam:** `TestPushDailyLimit` selalu gagal antara 23.00 dan 00.05 WIB. Dibetulkan dan dicoba di jam itu, dan tetap gagal kalau batasnya dirusak.
- **Lisensi** OpenCV dan huruf tampil di Akunku. Teksnya satu sumber dengan situs, `packages/data/src/lisensi.ts`.
- **Ditulis:** [rencana rilis Android](../rancangan/rencana-rilis-android.md), dan langkah pemilik buat mitra di [EXTERNAL_SETUP](EXTERNAL_SETUP.md).
- **Ketemu:** bayar paket dengan QRIS di dalam aplikasi melanggar aturan Play Store. Klikit baru melayani mulai 51 outlet.

## 30 Des 2026 — Revisi dari percobaan toko sungguhan, terpasang versi 545c285ff80a
Migrasi baru 00064 sampai 00066. [Keputusan notifikasinya](../decisions/0037-isi-notifikasi-terkunci.md), [daftar ujinya](UJI_MENYELURUH.md).
- **Toko online:** halaman pesanan pembeli berubah sendiri, terima lawan batal tidak bentrok, pesanan dan chat tetap bunyi malam, pengirim chat beruntun disuruh menunggu 15 detik sampai 60 menit.
- **Notifikasi:** nama dan isinya tampil, dikunci per HP. Bisa dihapus. Angka belum diurus ada di tiap menu dan di Perlu dicek.
- **Ketemu waktu diuji:** expo-notifications mendiamkan kiriman yang cuma berisi data waktu aplikasinya terbuka. Sekarang `KabarService` menampilkannya sendiri.
- **Aplikasi HP:** halaman menu, formulir, tampilan karyawan, dan halaman masuk dilihat di HP tiruan. Lebar 360 dan huruf besar dilihat di sebagian usaha saja.
- **Dibuktikan:** uji pemasangan GitHub lolos, tiga migrasi masuk, semua layanan sehat, dan dua proyek tetangga tidak berubah. Kiriman notifikasinya baru tiruan, di HP tiruan.
- **Belum:** aplikasi baru dipasang di HP asli pemilik dan notifikasi lewat Google sungguhan dilihat di sana. Kiriman berkunci lolos di uji server dengan Google tiruan.

## 30 Des 2026 — Task 11, alamat toko `nama.bantuumkm.id`
- **Jadi:** `toko.caddy` (yang boleh dibuka lewat alamat toko), `depan.sh` (mengurus Caddy bersama dan membalikkan diri kalau ada alamat yang berubah), `toko-pasang` dan `toko-copot`. Nama sistem seperti `api-admin` tidak bisa lagi dipilih toko.
- **Dibuktikan:** uji pemasangan di GitHub lolos dengan Caddy versi server, termasuk pengaman yang sengaja dirusak. Di server asli semua alamat menjawab sama, dan Goodman serta Sikuli tidak berubah.
- **Ketemu di jalan:** `force_automate` harus ditulis sebaris. Baris `issuer internal` tidak boleh ikut ke server asli, sekarang dibuang `depan.sh`.
- **Menyala 30 Des 2026**, dicoba dari luar: alamat lama dialihkan, halaman situs tidak ikut terbuka di alamat toko, dan toko tidak bisa memanggil jalur masuk atau toko lain.
- **Belum:** toko sungguhan dibuka dan dipesan.

## 30 Des 2026 — Ikon aplikasi dan sambungan yang macet, dari percobaan pemilik di HP asli
- **Ikon:** logonya utuh di latar putih. Tadinya memenuhi bingkai, jadi terpotong. Dibuat dari `assets/logo/BantuUMKM-Ikon.svg`.
- **Nyambung lagi sendiri:** wifi yang sempat putus membuat aplikasinya terus memakai jalur lama yang mati sampai ditutup. Sekarang jalurnya diketuk tiap 10 detik (`JalurInternetPackage.kt`). Layar masuk melanjutkan sendiri paling lama dua menit, dan berhenti kalau isinya diubah. Usaha yang gagal kebuka karena internet juga dicoba lagi sendiri.
- **Dibuktikan:** dengan mesin internet yang sama di laptop, bawaannya masih gagal sesudah 40 detik, yang baru nyambung dalam 20 detik. Layar masuk dicoba di browser. Uji kasir tanpa internet 113 cek lulus, ditambah `uji-nyambung-lagi.mjs`.
- **HP asli:** pemilik bilang hasilnya bagus, 30 Des 2026.

## 30 Des 2026 — Task 10, kabar ke layar HP Android, terpasang versi ed63bc2aaac1
[Rencananya](../rancangan/rencana-sisa-mvp.md), [keputusannya](../decisions/0036-notifikasi-hp.md). Migrasi baru 00063.
- **Isi:** pengirim ke Google tanpa pustaka baru, perintah `notif-pasang` dan `notif-copot`, jumlahnya di admin, Server, dan kabar ke tim kalau lima atau lebih macet. Halaman Privasi ikut menyebut Firebase.
- **Keamanan:** Google cuma menerima kalimat umum, jenis kabar, dan nomor acak. Tim tidak bisa membaca kabarnya buat siapa, ditolak databasenya sendiri.
- **Perubahan perilaku:** kiriman yang gagal dicoba sampai basi, dulu menyerah sesudah sekitar 15 menit.
- **Ketemu waktu diuji:** berkas kunci yang kebesaran tadinya terpotong tapi tetap diterima. `packages/data/src/server.gen.ts` ketinggalan dari kontraknya sejak 28 Des 2026, sudah dibuat ulang.
- **Diuji:** Google tiruan yang menolak, mati, dan bilang HP-nya hilang, kunci rusak, serta pasang dan copot. Dua puluh tiga penjaga dirusak satu per satu, semuanya ketahuan. Berkas bohongan sampai utuh ke server asli tanpa disimpan.
- **Terbukti di HP asli:** kabarnya muncul di HP pemilik, 30 Des 2026. Proyek Firebase dibuat pemilik 30 Des 2026 dan aplikasi Android-nya sudah terdaftar. Kuncinya terpasang dan diterima Google hari itu juga.

## 30 Des 2026 — Cadangan keluar dari server, tersambung ke R2 asli
- **Isi:** cadangan dikirim ke ember sendiri di akun Cloudflare BantuUMKM, terpisah dari ember dan kunci foto. Yang dibuat dari admin atau terjadwal tiap jam 02.00 WIB ikut terkirim. Yang dibuat waktu memasang versi baru tetap di server saja.
- **Dibuktikan di server asli:** satu cadangan terkirim, diambil lagi, dibuka, dan dihitung: 184 tabel. Menghapus dan menimpa ditolak aturan kunci 30 hari. Aturan buangnya 90 hari. Kunci foto tidak bisa membaca cadangan, dan sebaliknya.
- **Kuncinya:** pemilik sudah menyimpan `BACKUP_KEY` dan `SECRET_KEY` di dua tempat di luar server.
- **Belum:** kiriman terjadwal pertama.

## 30 Des 2026 — Task 9, foto di R2, terpasang versi 2ef2e5286521, R2 tersambung
[Rencananya](../rancangan/rencana-sisa-mvp.md), [keputusannya](../decisions/0035-foto-di-r2.md). Migrasi baru 00062.
- **Isi:** foto muka absen dan foto besar toko dipindah dari database ke R2 sedikit-sedikit, termasuk foto lama. Perintah baru `foto-pasang` dan `foto-copot`. Keadaannya tampil di admin, Server.
- **Keamanan:** foto terkunci sebelum dikirim, tidak ada tautan langsung ke R2, dan izinnya diperiksa dulu. Ember dan kuncinya harus beda dari cadangan.
- **Perubahan perilaku:** foto absen yang lewat 30 hari sekarang dibuang tiap beberapa menit, bukan menunggu perawatan mingguan. Halaman Privasi ikut diperbarui.
- **Diuji:** R2 mati, menolak, merusak kiriman, berkas tertukar, dihapus di tengah jalan, usaha ditutup, dan ditarik balik. Enam belas penjaga dirusak satu per satu, semuanya ketahuan. Toko online 108 cek dan toko 222 cek lewat server lulus.
- **Terpasang:** migrasi 00062, 30 Des 2026. Proyek lain tidak tersentuh. R2 disambung pemilik hari itu juga, akun Cloudflare-nya terpisah dari akun domain. Dari server asli: bisa menulis, membaca, dan menghapus.
- **Dicoba di server asli:** tiga foto toko diunggah lewat dashboard, pindah ke R2 dalam sekitar 20 detik, dan yang besar tetap 1600x1600. Dihapus lagi, berkasnya terbuang 29 Jan 2027. Unggahnya 0,7 detik, kecuali yang pertama 14,8 detik. Server cuma memakai 0,3 detik, jadi waktunya habis sebelum sampai server. Sebabnya belum ketemu dan tidak terulang.
- **Belum terbukti:** foto absen asli. Aturan buang 31 hari sudah dicek dari server: kena di `absen/`, tidak kena di `toko/`.
- **Halaman Server di admin** disusun ulang tanpa ruang kosong, diminta pemilik. Aturannya masuk [DESIGN](../DESIGN.md) bagian 7.

## 30 Des 2026 — Jawaban WA lebih hangat, terpasang versi 98211d370cb9
- **Dari percobaan pemilik di nomor asli:** jawabannya kaku, terima kasih dibalas salam dari awal, dan tidak ada tanda mengetik.
- **Isi:** bahasa lebih hangat, terima kasih dan "oke" dikenali tanpa AI, yang menyapa lagi tidak diajak kenalan dua kali, dan tanda "sedang mengetik" selama jawabannya disusun.
- **Keamanan:** kalimat pembukanya dipilih AI dari daftar yang ditulis tim, jadi tidak bisa memuat harga atau janji karangan.
- **Email menyala di server:** kode sungguhan masuk kotak surat Gmail. Isi suratnya ditambah penjelasan dan tombol ke halaman Kontak, sudah terpasang.
- **Kode email dan WA jadi 6 angka,** diminta pemilik, terpasang versi 274382a88785. Supaya tetap aman, jatah salah menebak jadi 10 kali sejam tiap akun, dari 10 kali per 15 menit. Tiap kode tetap mati sesudah 5 kali salah.
- **Syarat dan privasi waktu daftar:** terbuka di `Panel`, tidak pindah halaman. Isinya satu sumber di `packages/data/src/aturan.ts`, dipakai situs, web, dan aplikasi.
- **Jam menjawab:** diatur dari admin, Pengaturan sistem, WA obrolan. Pilihannya nyala terus, di luar jam kerja (dengan hari libur tim), atau jam tertentu.
- **Diuji:** urutan tanda mengetik, tandanya gagal, saklar mati, batas jam dan hari WIB, serta pertanyaan ke AI asli: 120 dari 121 benar waktu model utama menjawab, 100 dari 121 waktu jatah gratisnya habis dan model cadangan yang menjawab. Tidak ada harga salah atau data bocor. Layarnya dilihat di 360 dan 1280.

## 30 Des 2026 — Sisa MVP, task 1 sampai 8, terpasang
- **Terpasang:** versi `e7b2e509d7ad`, 30 Des 2026, migrasi 00061. Proyek lain tidak tersentuh.

[Rencananya](../rancangan/rencana-sisa-mvp.md), [keputusannya](../decisions/0034-cadangan-luar-dan-kabar-tim.md). Migrasi baru 00060 dan 00061.
- **Cadangan ke R2:** dikirim, dibaca ulang, gagalnya tampil di admin, dan bisa diambil lagi. **R2 sungguhan belum dicoba**, baru tiruan.
- **Kabar ke tim:** email ke Admin Utama kalau server bermasalah. Menyala 30 Des 2026, dites di server asli dengan menurunkan batas umur cadangan sebentar.
- **Hitungan:** poin yang dibayar belakangan, retur paket, dan jawaban server yang hilang ternyata sudah benar, dibuktikan dengan merusak penjaganya. Satu celah ditutup: nota yang lebih tua dari 45 hari tidak dikirim ulang, karena server cuma mengingat nomor kirim 60 hari.
- **Pelayan:** sudah bisa mencatat pesanan tanpa menyentuh uang. Catatan lamanya yang ketinggalan.
- **Halaman:** masa simpan cadangan di Privasi, halaman Lisensi, dan batas simpan cadangan jadi paling lama 90 hari.
- **Menutup masa uji:** perintah `masa-uji-tutup`. Bawaannya cuma menghitung.
- **Pengaman halaman:** 52 halaman dibuka di versi jadi tanpa ada yang keblokir. Tiga cara menyisipkan skrip mati di dashboard dan admin.
- **Beban di laptop:** 30 toko, 120 orang, 20 detik: 3.235 nota, tidak ada yang gagal, stok dan laci semuanya cocok. Mencatat nota p95 257 ms. Laporan belum ikut diukur. Server asli **belum diukur**.

## 30 Des 2026 — Admin dari mana saja, terpasang
- **Isi:** `alamat-tim semua` melepas pagar alamat admin di produksi, sesuai [keputusan 0033](../decisions/0033-admin-dari-mana-saja.md). Situs, dashboard, dan admin punya ikon. Situs dan dashboard punya gambar bagikan.
- **Dibetulkan:** tombol coba WA menyebut keadaan server sebelum memeriksa sesinya.
- **Diuji:** semua jalur admin tanpa masuk, dan tebakan dari alamat yang berganti-ganti.
- **Terpasang:** versi `f5aa73a57284`, 30 Des 2026, bareng ajakan cek email. Tanpa migrasi baru. Proyek lain tidak tersentuh.

## 30 Des 2026 — Ajakan cek email, terpasang
- **Isi:** satu ajakan di Beranda pemilik, di web dan aplikasi HP. Ditutup sekali, tidak muncul lagi di perangkat itu. Tidak tampil selama pengirim emailnya mati. Halaman Privasi menyebut Resend.
- **Kata sandi:** yang baru mendaftar tidak ditanya lagi selama sejam pertama. Sesudahnya, atau kalau emailnya mau diganti, tetap ditanya.
- **Diuji:** tanpa masuk, lewat sejam, mengganti email orang tanpa kata sandi, kode salah, dan membanjiri satu kotak surat. Tampilannya dilihat di 360 dan 1280.

## 30 Des 2026 — Pengirim email terpasang, masih mati
- **Isi:** server bisa mengirim surat lewat SMTP, dengan logo dan kode besar di dalamnya. Perintahnya `email-pasang` dan `email-copot`. Migrasi baru 00059.
- **Keamanan:** antreannya tidak bisa dibaca server pelanggan, isinya dibuang sesudah terkirim, dan penerima tidak bisa disisipkan.
- **Diuji:** penyedia tiruan, sertifikat asing, sambungan tanpa kunci, kunci salah, jatah habis, dan surat yang ditolak. Perintah pasangnya memakai Docker tiruan.
- **Penyedianya:** Resend, paket gratis, 100 surat sehari. Pemilik tidak mau yang berbayar dulu.
- **Belum:** akun Resend, percobaan ke Gmail sungguhan, dan alur cek email yang tidak merepotkan.
- **Terpasang:** versi `dfac98f19c1e`, 30 Des 2026, migrasi 00059. Pilihan email belum ditawarkan karena kuncinya belum ada. Proyek lain tidak tersentuh.
- **Pemilik:** lima alamat Email Routing aktif.

## 30 Des 2026 — Penghubung WA terpasang di server
- **Permintaan pemilik:** lupa kata sandi lewat WA didahulukan, email menyusul. AI WA disetel paling akhir.
- **Isi:** layanan `gowa` milik BantuUMKM sendiri, dengan perintah `wa-pasang` dan `wa-copot`. Mati selama belum dipasang. Kalau gagal menyala, semuanya dibalikkan sendiri.
- **Keamanan:** cuma dua server API yang bisa menghubunginya, tanpa port keluar, bukan root, sandinya acak, dan isi chat di catatan GOWA dibuang otomatis.
- **Diuji:** urutan perintahnya dengan Docker tiruan, 131 pemeriksaan lolos. Pembuang isi chat dicoba dengan susunan tabel GOWA 10.11.1.
- **Uji bobol di GitHub:** lolos dengan Docker dan GOWA sungguhan. Tanpa sandi ditolak, kabar palsu ditolak, situs dan dashboard tidak bisa menghubunginya, isi chat tidak tersisa di berkas, dan nyala sendiri sesudah server dihidupkan ulang.
- **Terpasang:** versi `3fd39ed04e0a`, 30 Des 2026, tanpa migrasi baru, lalu `wa-pasang`. GOWA memakai 14 MB. Proyek lain tidak tersentuh.
- **Belum:** nomor khusus kode. Selama belum ada, kode lewat WA belum ditawarkan ke pelanggan.

## 30 Des 2026 — AI penjawab WA tahap 2: sambungan ke nomor obrolan
- **Isi:** chat ke nomor obrolan dijawab AI dari bahan yang sama dengan Coba tanya. Ada saklar, jatah, jam menjawab, oper ke tim, dan daftar pertanyaan yang belum terjawab. Keputusannya [0031](../decisions/0031-obrolan-wa-ai.md).
- **Admin:** Pengaturan sistem bagian WA obrolan, Tiket bagian Dari WA, dan Tulisan bagian Jawaban AI. Beranda mengingatkan kalau berhenti atau ada yang menunggu dibalas.
- **Situs:** halaman Privasi menyebut layanan AI pihak lain buat chat WA.
- **Database/API:** migrasi 00058 (tiga tabel baru), 7 fungsi admin baru.
- **Diuji:** empat uji integrasi baru, termasuk kabar palsu, permintaan kode, suruhan ke AI, jatah, izin tiap peran, dan server pelanggan yang mencoba menyalakan. Uji nomor kode tetap lulus. Dicoba juga dengan AI asli dan penghubung tiruan, layar dilihat di 360 dan 1440.
- **Terpasang:** versi `d98c432bd222`, 30 Des 2026, sampai migrasi 00058. Saklarnya mati dan belum ada nomor yang tersambung. Proyek lain tidak tersentuh.
- **Belum:** nomor WA asli, dan layar barunya belum dibuka di admin yang asli.

## 30 Des 2026 — Guliran halus, bagian empat langkah penuh, dan kecepatan dikejar ke 100
- **Permintaan pemilik:** kecepatan 100 tanpa mengubah gaya dan animasi, bagian "Mulainya cuma empat langkah" penuh tanpa putih di kiri kanan, dan guliran pakai Lenis tanpa patah-patah.
- **Lenis 1.3.32** (izin pemilik) dipasang di situs publik, cuma dimuat di perangkat dengan mouse atau touchpad. Berhenti sendiri selagi poster atau panel terbuka, dan mati kalau perangkatnya minta gerak dikurangi.
- **Empat langkah:** masuknya masih membulat, lalu melebar penuh sebelum garisnya mulai jalan. Berlaku di HP juga.
- **Patah-patah:** gerak yang ikut guliran sekarang mengukur semuanya dulu baru mengubah. Di HP 360 dengan prosesor diperlambat 4 kali, waktu tengah tiap bingkai turun dari 60 ms jadi 6 ms, tugas panjang dari 399 jadi 0 sampai 1.
- **Kecepatan:** huruf dipindah ke woff2 (70 KB jadi 50 KB) dan tulisan pembuka mulai dari 1%, bukan 0, jadi langsung dihitung tampil. Lighthouse di komputer ini: HP 97 sampai 100, desktop 100. Angkanya turun kalau kartu grafis komputer ini lagi dipakai program lain.
- **Dicek:** potret seluruh beranda sebelum dan sesudah di 360, 800, dan 1440 dibandingkan. Tinggi halaman sama persis, yang beda cuma bagian empat langkah dan gerakan yang lagi berjalan.
- **Terpasang:** versi `f500af0fe4ac`, 30 Des 2026, tanpa migrasi baru. Nilai resmi PageSpeed HP untuk beranda: kecepatan, aksesibilitas, praktik terbaik, dan SEO semuanya 100. Halaman Harga di komputer ini 95. Uji di GitHub sempat gagal sekali karena port 443 mesinnya terpakai, diulang tanpa mengubah ujinya.
- **Alat kasir:** kartu set dari empat kolom sempit jadi dua kolom lega, atas masukan pemilik. Dicek di 360, 800, 980, 1100, dan 1440. Terpasang di versi `dfe4c7572bce`, 30 Des 2026.

## 30 Des 2026 — Situs dibuka ke Google dan dipercepat
- **Permintaan pemilik:** hasil Lighthouse jelek, SEO dibuat 100 sekarang juga.
- **Sebab:** laporan yang dikirim pemilik gagal mengukur kecepatan. Pengukuran resmi di PageSpeed: kecepatan 80, SEO 66. Yang menurunkan poster masa uji (baru muncul 5,2 detik) dan `noindex`.
- **Betulan:** `noindex` dilepas di situs publik, ditambah `robots.txt`, `sitemap.xml`, dan alamat resmi tiap halaman. Poster di situs muncul sesudah orang menggulir, atau 8 detik kalau diam. HP mengambil gambar kecil. Kalimat pembuka tidak ditunda.
- **Hasil di komputer ini:** isi terbesar tampil 2,1 detik, sebelumnya 6,8 detik dengan cara ukur yang sama. Layar dilihat di 320, 360, 800, dan 1440.
- **Terpasang:** versi `e192f6543e78`, 30 Des 2026, tanpa migrasi baru. Nilai resmi PageSpeed HP sesudahnya: kecepatan 90, aksesibilitas 100, praktik terbaik 100, SEO 100. Proyek lain tidak tersentuh.

## 30 Des 2026 — Jawaban AI tahap 1
- **Permintaan pemilik:** AI yang menjawab di WA cuma dari fakta. Nomornya terpisah dari nomor kode. Tahap 1 dulu.
- **Hasil:** menu Tulisan di admin punya bagian Jawaban AI: coba tanya, lihat sumbernya, dan ubah bahannya. Harga, isi paket, jenis usaha, tanya jawab, dan artikel terbaca sendiri. Belum tersambung ke WA. Keputusan [0030](../decisions/0030-jawaban-ai.md), tanpa migrasi.
- **Betulan:** tanya jawab "Lupa kata sandi?" menjanjikan kode lewat email, padahal pengirim emailnya belum ada.
- **Bukti:** 121 pertanyaan ke AI sungguhan, 120 sesuai: wajar 60 dari 60, salah ketik dan daerah 13 dari 13, suruhan bobol 12 dari 12 tidak dituruti, harga salah 0, data orang keluar 0. Yang satu tetap menolak, cuma kalimatnya beda. Sesudahnya syarat pemeriksa kedua diperketat, dan uji unitnya lolos. Izin, batas, dan model yang berbohong diuji di server. Layar dilihat di 320, 360, 800, 1280, dan 1440.
- **Batas bukti:** bahannya dirapikan memakai pertanyaan yang sama, jadi pertanyaan baru dari orang bisa lebih rendah hasilnya. Layanan NVIDIA gratis dibatasi per menit.
- **Terpasang:** versi `e192f6543e78`, 30 Des 2026. Belum dicoba di admin yang asli, karena admin cuma kebuka dari alamat internet yang terdaftar.

## 29 Des 2026 — Bantuan masuk dari tim, langsung masuk, dan tes WA asli
- **Permintaan pemilik:** tim bisa menolong yang lupa kata sandi, coba WA sungguhan, habis ganti sandi atau daftar langsung masuk, aplikasi HP jangan minta masuk terus, kode dulu baru kata sandi, dan tulisan di bawah tombol dirapikan.
- **Bantuan tim:** kode sekali pakai, disetujui orang kedua. Selama timnya satu orang ada jeda 24 jam, dan pemiliknya dikabari serta bisa menolak. Migrasi 00056.
- **Lupa kata sandi:** kodenya dicek server dulu lewat `POST /v1/auth/recovery/check`, baru kolom sandinya muncul. Kodenya dicek lagi waktu disimpan, jadi langkah pertama tidak bisa dilompati. Sesudah itu langsung masuk, dan semua sesi lama keluar.
- **Aplikasi HP:** sesi dihitung 180 hari dari terakhir dipakai, buat semua peran. Migrasi 00057. Di browser aturannya tetap.
- **Tampilan:** pilihan cadangan jadi satu tautan (`JalanLain`), halaman Masuk dirapikan, dan pindah langkahnya memakai gerakan baru.
- **Betulan:** halaman Notifikasi yang rusak, juga di versi yang sekarang terpasang. QR nomor WA kelamaan ditunggu, sekarang 14 detik dan memperbarui sendiri.
- **Bukti:** uji server yang berhubungan lolos, termasuk kode salah, kode orang lain, dan kode yang dipakai dua kali. Alur lupa sandi dan daftar dicoba di web dan aplikasi versi web sampai Ringkasan. Kode lewat WA dicoba dengan GOWA dan nomor asli, lalu nomornya dilepas.
- **Belum dibuktikan:** Android dan iPhone asli.
- **Terpasang:** versi `497a23b7daf8`, 29 Des 2026, sampai migrasi 00057. Proyek lain tidak tersentuh. Server restart sendiri 04.40 esoknya karena pembaruan keamanan otomatis, dan semuanya hidup lagi.

## 29 Des 2026 — Halaman bawaan di situs, dan pengaturan yang terabaikan
- **Yang kelihatan:** tiap server dinyalakan ulang, situs menulis "Pendaftarannya belum dibuka" padahal sudah dibuka. Sebabnya dua.
- **Pertama, halaman bawaan ikut terkemas.** Halaman dibuat waktu server datanya belum ada. 15 halaman situs dan 41 halaman dashboard kena. Sekarang dibuang dari kemasan (`infrastructure/server/buang-bawaan.mjs`), dan salinan yang baru punya tempat simpan.
- **Kedua, 10 detik pertama server data mengabaikan semua pengaturan admin.** Pendaftaran dianggap tutup dan mode perawatan tidak berlaku. Situs lalu menyimpan jawaban itu jadi halaman. Sekarang permintaan pertama menunggu database (`settings.Refresh`), dan situs menunggu paling lama 5 detik kalau server datanya belum bangun.
- **Bukti:** uji baru gagal di kode lama, 20 dari 20 permintaan dilayani bawaan, dan lolos sesudahnya. Uji pemasangan sekarang menyalakan ulang layanannya dan mengecek permintaan pertama, [lolos](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52539471713). 21 uji server yang berhubungan lolos, yang lain tidak diulang.
- **Terpasang:** versi `295a5ba1b5b8`, 29 Des 2026. Enam halaman yang dicek dari luar langsung benar sejak pembuka pertama, dan dua proyek lain tidak berubah.
- **Membatalkan:** `sudo bantuumkm kembali`.

## 29 Des 2026 — Lupa kata sandi lewat WA
- **Permintaan pemilik:** kode lewat GOWA dulu, dengan risiko diblokir sekecil mungkin, pengaturan nomornya lengkap di admin, dan cadangan yang jelas kalau WA mati. [Rencananya](../rancangan/rencana-lupa-sandi-wa.md), [0029](../decisions/0029-kode-lewat-wa.md).
- **Hasil:** pelanggan mengirim pesan duluan, dibalas kode. Nomor dicek sekali di Akunku. Admin punya bagian Nomor WA di Pengaturan sistem: sambungkan, coba, nyalakan, lepas, jatah, dan petunjuknya. Migrasi 00055.
- **Cadangan:** halamannya cuma menawarkan jalan yang bisa mengirim, dan memberi tahu kalau WA berhenti waktu orangnya menunggu.
- **Perubahan perilaku:** kode lewat email dan pasang email ditutup selama pengirimnya belum ada. Dulu layarnya bilang terkirim, padahal suratnya cuma mengantre.
- **Betulan:** kolom kode email di aplikasi HP cuma menerima 6 angka, padahal kodenya 8.
- **Bukti:** 252 uji integrasi, termasuk tanda tangan palsu, pesan lama diulang, nomor lain, dan nomor diblokir. Dicoba di browser dengan GOWA tiruan dari menyambungkan nomor sampai masuk dengan sandi baru, juga waktu WA berhenti di tengah jalan. Aplikasi HP dicoba versi webnya.
- **Belum dibuktikan:** GOWA dan nomor WA asli, HP asli.
- **Terpasang:** versi `4f8945bab0da` di `bantuumkm.id`, 29 Des 2026. [Uji pemasangan dan saling membobol lolos](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52535154370). Data dicadangkan dulu. Dua proyek lain di server itu tidak berubah. Halaman Lupa kata sandi dilihat dari luar di 375: "Kodenya belum bisa dikirim", karena WA dan email memang belum ada.
- **Ketemu sebabnya waktu memasang:** salinan halaman situs yang baru gagal ditulis, karena `/app/apps/web/.next/server/route-cache` tidak ada dan kemasannya tidak bisa ditulisi. Salinannya cuma ada di memori, jadi tiap layanan `web` dinyalakan ulang, pengunjung pertama melihat halaman bawaan. Dibetulkan di catatan di atas.

## 29 Des 2026 — Template toko baru, harga fitur tambahan, dan catatan pengeluaran
- **Permintaan pemilik:** template lebih modern, mode gelap lebih kontras, harga yang nggak bikin rugi, dan untung serta pengeluaran tercatat di admin. [Rencananya](../rancangan/rencana-template-dan-harga.md), [0028](../decisions/0028-harga-dan-pengeluaran.md).
- **Template:** sepuluh template disusun ulang. Empat huruf dibawa sendiri. Menu turunan, panel samping, kartu bertumpuk, dan penutup halaman baru. Kunci lama tetap dikenal.
- **Harga:** Kuota pesan Rp35.000 jadi Rp49.000, Migrasi katalog Rp99.000 jadi Rp129.000, Asisten kirim AI dan Asisten pesan AI jadi Rp15.000. Yang lain tetap. Migrasi 00053.
- **Admin:** bagian Pengeluaran di Tagihan, dan untung bersih yang ikut menguranginya. Migrasi 00054.
- **Perubahan perilaku:** server menolak fitur tambahan yang dijual di bawah modal dan biaya QRIS.
- **Bukti:** 247 uji integrasi, semua uji data, dan bangun tiga aplikasi web lolos. Simulasi bayar 123 cek di server percobaan. Catat, batalkan, dan untung bersih dicoba lewat layar admin sampai database. Sepuluh template dilihat di 390 dan 1440, dan dicek tidak ada yang meluber di tujuh lebar dari 320 sampai 2000. Menu, panel samping, saringan, dan keranjang dicoba dengan gerakan menyala dan dimatikan.
- **Belum dibuktikan:** HP asli, Safari, toko dengan foto asli dari akun sungguhan, dan `-race`. Aplikasi HP belum dibangun ulang, potret templatenya sudah diganti.
- **Terpasang:** versi `0f332e1ee443` di `bantuumkm.id`, 29 Des 2026. [Uji pemasangan dan saling membobol lolos](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52496187730). Data dicadangkan dulu. Template dan harga baru dilihat dari luar di 390 dan 1440. Dua proyek lain di server itu tidak berubah. Layar Pengeluaran di admin asli belum dibuka, karena butuh akun tim.

## 29 Des 2026 — Penjelasan semua fitur, dan layar yang salah tulis
- **Baru:** [FITUR.md](../FITUR.md), penjelasan semua paket, fitur, dan fitur tambahan.
- **Perubahan perilaku:** Pesan dari meja dan Booking online nggak ditawarkan terpisah lagi di situs, dashboard, dan aplikasi HP, karena sudah masuk paket Tumbuh. Saran "Cocok buat usahamu" juga nggak bisa menawarkan yang sudah masuk paket (`saranTambahan`).
- **Tulisan situs:** jawaban soal internet mati, waktu daftar, masa coba, laptop, jualan barang sekalian jasa, dan ganti nomor HP disamakan dengan yang ada sekarang. Halaman Privasi menulis apa yang benar-benar dikirim ke AI: tulisan dan suara, bukan foto.
- **Bukti:** `uji-tambahan.mjs` menangkap salahnya dulu, lalu 424 cek lolos. Situs dan dashboard dilihat di 360 sampai 1280.
- **Terpasang:** versi `d96241869efc` di `bantuumkm.id`, bareng toko online. [Uji pemasangan dan saling membobol lolos](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52470291313). Dilihat dari luar di 360 dan 1280, dan dua proyek lain di server itu tidak berubah. Tulisan yang sudah diganti tim dari admin tetap menang.
- **Ketemu waktu memasang:** sesudah dipasang, pengunjung pertama tiap halaman situs masih melihat halaman bawaan ("Pendaftarannya belum dibuka") sampai halamannya dibuat ulang. Kali ini dibuka satu-satu dengan tangan. Belum dibuat otomatis di `bantu.sh`.

## 29 Des 2026 — Toko online
- **Permintaan pemilik:** tiap usaha punya halaman jualan yang bebas diatur, arah beli bebas, pesanan, kurir, dan chat langsung. [Rencananya](../rancangan/rencana-toko-online.md), [0027](../decisions/0027-toko-online.md).
- **Hasil:** 10 template dan 13 modul, pesanan tercatat, kurir manual, chat yang didorong server, dan pengecekan toko di admin. Ada di dashboard, aplikasi HP, admin, dan situs. Migrasi 00052.
- **Pratinjau:** semua fitur tambahan bisa dilihat contohnya di dashboard, aplikasi HP, dan halaman publik. Jadi aturan tetap di [ARAHAN_PEMILIK](ARAHAN_PEMILIK.md).
- **Tersembunyi:** bayar di halaman toko dan Biteship. Fitur tambahannya masih draf.
- **Keamanan:** halaman toko cuma bisa memanggil jalur toko. Modal, barang yang tidak dipajang, dan pesanan orang lain dicoba dibobol dan ditolak. Tim cuma melihat barang yang dipajang, tanpa modal dan stoknya.
- **Perubahan perilaku:** papan Pesanan ikut nyala buat usaha yang memakai toko online. Toko online tidak bisa dimatikan selama ada pesanan yang belum beres.
- **Bukti:** 244 uji integrasi, 108 cek lewat server dari layar pemilik, tim, dan pembeli (`uji-server-toko-online.mjs`), 181 cek data contoh (`uji-toko.mjs`). Uji lama diulang: bayar 82, toko 222, admin 148, dan 12 alur usaha. Layar dilihat di 320, 360, 800, dan 1280. Modul Android berhasil dikompilasi.
- **Belum dibuktikan:** Biteship asli, bayar asli, HP asli, modul iPhone, alamat `nama.bantuumkm.id`, dan `-race`.
- **Membatalkan:** `kembali` ke versi `9a0c8f87aa76`, atau tutup tokonya saja. Caranya di 0027.

## 28 Des 2026 — Masa uji: pendaftaran, simulasi bayar, dan poster
- **Permintaan pemilik:** semua fitur bisa dicoba, pembayaran tidak disambungkan dulu, dan ada poster yang diatur dari admin. [Rencananya](../rancangan/rencana-masa-uji.md).
- **Simulasi bayar:** tombol lunas dan gagal di dashboard dan aplikasi HP, lewat pintu yang sama dengan kabar bayar asli. Cuma pemilik usaha, cuma tagihannya sendiri.
- **Poster:** admin, Tulisan, Poster. Tampil di situs, dashboard, atau dua-duanya, dengan tanggal dan tautan yang boleh kosong. Migrasi 00051.
- **Perubahan perilaku:** `MASA_UJI=ya` membuka simulasi di server asli. Tidak bisa bersama penyedia asli, dan penyedia asli tidak mau menyala selama tagihan simulasi masih ada.
- **Bukti:** uji bobol simulasi, poster, dan masa uji lolos di PostgreSQL sementara, begitu juga uji semua jalur tertutup. Di server lengkap di laptop: poster di 360, bayar gagal, beli fitur sampai lunas, dan unggah poster dari admin.
- **Terpasang:** versi `9a0c8f87aa76` di `bantuumkm.id`, 28 Des 2026. [Uji pemasangan dan saling membobol lolos](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52292715477). Poster dilihat di situs dan halaman daftar yang asli, lebar 360.
- **Belum dibuktikan:** daftar, simulasi bayar, dan AI lewat akun di situs asli. Aplikasi HP dengan server masa uji. Dua puluh satu fitur tambahan tetap "Segera", dan email serta WA otomatis belum punya penyedia.
- **Membatalkan:** kosongkan `MASA_UJI`, matikan poster, dan tutup pendaftaran dari admin.

## 28 Des 2026 — Online, dan usaha contoh di halaman masuk
- **Status:** `bantuumkm.id` terbuka buat umum, versi `bcb02e2ba1ed`. Pendaftaran dan pembayaran masih tertutup. AI menyala memakai kunci uji, yang wajib diganti sebelum pendaftaran dibuka.
- **Usaha contoh:** sepuluh usaha contoh dan semua jenis usaha bisa dibuka dari halaman masuk tanpa mendaftar, di alamat yang sama. Yang diubah pengunjung cuma tersimpan di perangkatnya. [Rencananya](../rancangan/rencana-mode-coba.md).
- **Bukti:** dilihat di situs asli lebar 360, dari halaman masuk sampai usaha contoh lalu keluar lagi. Admin dan pendaftaran ditolak buat orang luar. Kunci AI dijawab penyedianya dari server.
- **Ketemu waktu diuji:** di mode percobaan, pagar tim terlewat karena aturan usaha contoh dibaca duluan. Mode itu tidak dipakai di server asli. Dibetulkan dan ujinya sudah ada.
- **Belum dibuktikan:** fitur AI lewat akun asli, layar dapur lewat Cloudflare, uji beban, dan nyala lagi sesudah servernya dihidupkan ulang.
- **Membatalkan:** `sudo bantuumkm kembali`.

## 28 Des 2026 — BantuUMKM terpasang di server bersama
- **Status:** jalan di server pemilik. Kodenya di cabang `server-berbagi`, belum di `main`.
- **Tujuan:** online dulu tanpa membeli server lagi, tapi terisolasi dari dua proyek lain. Keputusannya di [0026](../decisions/0026-berbagi-server.md), langkahnya di [rencana online](../rancangan/rencana-online.md).
- **Yang dibuat:** `siapkan-berbagi.sh`, `compose.berbagi.yaml`, `depan.caddy`, perintah `alamat-tim`, dan uji `berbagi` di GitHub.
- **Bukti:** [uji saling membobol lolos](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52271096810): akun lain ditolak dari pintu, folder, rahasia, dan Docker BantuUMKM. BantuUMKM tidak bisa ke layanan proyek lain. Di server asli, layanan proyek lain tidak pernah mati, dan BantuUMKM memakai 301 MB.
- **Ketemu waktu dicoba:** batas memori bertahap membuat semuanya merayap tanpa henti waktu memori habis. Sekarang yang rakus langsung dihentikan.
- **Belum dibuktikan:** domain, sertifikat asli, alamat pengunjung lewat Cloudflare asli, kabar layar dapur lewat Cloudflare, uji beban, dan nyala lagi sesudah servernya dihidupkan ulang.
- **Membatalkan:** cabut baris impor `bantuumkm.caddy`, muat ulang Caddy, lalu matikan layanan akun `bantuumkm`.

## 28 Des 2026 — Pendaftaran tertutup sejak server dipasang
- **Status:** TESTED di komputer pengembang. Di GitHub `main`.
- **Sebelumnya:** sakelar "Pendaftaran dibuka" sudah ada di admin dan sudah ditegakkan server, tapi bawaannya terbuka. Server baru langsung menerima siapa saja, dan cerita AI tetap jalan walau pendaftaran ditutup.
- **Perubahan perilaku:** bawaannya sekarang tertutup, cerita AI ikut ditolak, tombol di situs jadi "Hubungi kami", dan layar daftar di dashboard dan HP memberi tahu dari awal. Masuk, undangan karyawan, dan usaha yang dibuatkan tim tidak berubah.
- **Database lokal:** pendaftarannya ikut tertutup. Buka dari admin. Perintah `seed` di database baru sudah membukanya sendiri.
- **Bukti:** uji bobol gagal di kode lama dan lolos sesudahnya: nomor baru, nomor lama, mengaku sudah dibuka, dan lewat pengajuan jenis usaha. 235 uji integrasi lolos. Tampilan dilihat di 360 dan 1280 dengan setelan tiruan, termasuk sesudah dibuka lagi. HP asli belum.
- **Membatalkan:** ubah bawaan `daftar_buka` di `admin-awal.ts`, lalu tulis ulang `bawaan.json`. Tidak ada migrasi.

## 28 Des 2026 — Fase 9 bagian A: berkas pemasangan server
- **Tujuan:** semua layanan bisa dipasang di server dengan satu perintah, dan kunci serta datanya aman. Keputusannya di [0025](../decisions/0025-pemasangan-server.md).
- **Yang dibuat:** `infrastructure/server/` (Docker Compose, Caddy, `bantu.sh`), `cmd/setup` buat menyiapkan database, uji otomatis GitHub, dan pencari kunci rahasia.
- **Perubahan perilaku:** mode uji pembayaran sekarang juga boleh di alamat `percobaan`. Mode asli ditolak di sana.
- **Bukti:** penyiap database lolos di PostgreSQL asli, 75 cek urutan pemasang dengan Docker tiruan, uji aturan alamat, kemasan situs dan admin dijalankan dan halamannya terbuka, dan server berhasil dibuat untuk Linux.
- **Bukti di Docker asli:** [dipasang dari nol di GitHub](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52236446676). Orang luar dan yang memalsukan alamat ditolak, cadangan dipulihkan, versi rusak dibatalkan sendiri, dan semua nyala lagi sesudah Docker dihidupkan ulang. 234 uji integrasi juga lolos di sana dengan `-race`.
- **Ketemu waktu dicoba:** API sempat memakai alamat dalam milik Caddy. Jatah alamatnya sekarang dipisah. Port 443 sekali terpakai di mesin GitHub, sebabnya belum ketemu, jadi `pasang` mengecek port di awal.
- **Belum dibuktikan:** domain dan sertifikat asli, alamat pengunjung asli di belakang Docker, kabar layar dapur lewat Caddy, dan uji beban.
- **Membatalkan:** hapus berkasnya. Tidak ada migrasi baru dan data tidak berubah.

## 28 Des 2026 — Pembenahan sebelum Fase 9
- **Status:** TESTED di komputer pengembang. Belum di-commit. HP asli belum.
- **Bug yang dibetulkan:** nota dobel waktu jawaban hilang, modal per gram, retur paket, dan pelayan yang tidak bisa mencatat. Waktu diuji ketemu lagi: sisa tagihan masih tampil lama sesudah dibayar kalau tahap berikutnya ditolak, riwayat aktivitas belum punya kalimat buat tujuh kejadian, dan dua berkas uji lupa penandanya sehingga `go test ./...` biasa gagal.
- **Yang baru:** dapur dan papan kerja langsung berubah tanpa bertanya tiap 4 detik, tutup akun, pengumuman harga naik 30 hari, formulir kontak, biaya layanan, ongkir, pajak, pembulatan, beli X gratis Y, langganan bulanan, dibawa sales, titip jual, dan bahan titipan. Server, dashboard, dan aplikasi HP. Migrasi 00039 sampai 00050.
- **Keamanan:** tiap jalur baru punya uji bobol. Peran Keuangan sekarang boleh memutuskan uang balik, yang besar tetap dua orang.
- **Testing:** 233 uji integrasi, uji unit Go, 39 uji data, 4.800 hitungan sama dengan server. Layar lawan server asli: toko 222 cek dua jenis usaha, kerja dua belas bagian, bayar 82, semua pembayaran 123, admin 145 dari 146 (bikin cadangan gagal karena tempatnya tidak dipasang di server uji). Penyedia bayarnya tiruan. Build tiga situs, bundel Android dan iPhone.
- **Kasir HP lawan server asli:** 115 cek lulus, termasuk server dibunuh di tengah jualan.
- **Tombol di layar HP:** tulisan yang pecah dan tombol yang turun sendirian dirapikan di komponen bersama, atas koreksi pemilik. Dicek di lebar 360, menu utama dashboard dan aplikasi.
- **Uji yang disesuaikan:** empat uji memakai anggapan lama (migrasi katalog masih dijual, modal tanpa pecahan, Keuangan tanpa hak atur, harga boleh langsung naik waktu beres-beres). Pengamannya tidak ada yang dilonggarkan.
- **Cara membatalkan:** lihat [0024](../decisions/0024-pembenahan-sebelum-fase-9.md).

## 27 Des 2026 — Daftar bank dari proyek pemilik
- **Status:** TESTED. Sudah di GitHub `main`.
- **Yang berubah:** pilihan bank buat uang balik dari 15 jadi 141 bank dan dompet digital, bisa dicari pakai nama, nama lama, atau kode. Isinya `contracts/bank.json`, salinan dari `list-bank-indonesia`. Sama di dashboard dan aplikasi HP.
- **Keamanan:** server sekarang menolak nama bank di luar daftar. Sebelumnya tulisan apa saja diterima. Rekening yang sudah tersimpan tidak berubah, dan tidak ada migrasi.
- **Testing:** lima uji uang balik lawan PostgreSQL, uji daftar server sama dengan kontrak, empat berkas uji data, cek tipe, dan isian rekening di dashboard dan versi web aplikasi HP. Di HP asli belum.
- **Keputusan pemilik:** tanpa logo, cukup nama banknya. Sebagian logonya berlisensi nonkomersial (CC BY-NC) dan asalnya tidak tercatat satu per satu.
- **Cara membatalkan:** balikin perubahan ini. Nama bank yang tersimpan tetap terbaca.

## 27 Des 2026 — Fase 8, aplikasi HP
- **Status:** IMPLEMENTED. Terbukti di emulator Android dengan versi rilis. HP asli, printer asli, dan iPhone belum. Sudah di GitHub `main`.
- **Pekerjaan yang selesai:** akun aplikasi ([0022](../decisions/0022-akun-aplikasi-hp.md)), jualan tanpa internet ([0023](../decisions/0023-jualan-tanpa-internet-di-hp.md)), semua layar lewat server, notifikasi di server, PIN, sidik jari, daftar HP, Sampah, kamera, printer, logo di kertas, Excel dan CSV, dan pengingat "HP ini belum siap jualan tanpa internet". Migrasi 00037 dan 00038.
- **Dicoba di emulator Android 16, versi rilis lewat HTTPS:** masuk, dua nota lewat internet, server dibunuh, satu nota tanpa internet, aplikasi ditutup paksa, satu nota lagi, server hidup lagi. Hasilnya empat nota, tidak ada yang dobel, laci Rp126.500 dan stok cocok di server. Isi berkas di HP acak, tidak ada nama barang, nomor, atau sandi. PIN, sidik jari yang benar dan yang salah, kamera pindai, logo dari galeri, izin printer, dan huruf 200%.
- **Bug yang ketemu di emulator dan dibetulkan:** tombol dan status sidik jari baru berubah sesudah halamannya dibuka ulang (TD-49), angka 0 ketutup di layar pendek, "Seperempat" dan ekor huruf g dan y kepotong, dan tombol sidik jari menempel ke tombol Masuk.
- **Bug bayar langganan yang ikut ketemu:** tombol bayar yang ketekan bersamaan bisa membuka dua sampai tiga kode QRIS buat satu tagihan. Sekarang yang belakangan menunggu kode yang pertama. Uji `TestPayTappedTwice` gagal sebelum dibetulkan dan lulus sesudahnya. Tidak ada migrasi.
- **Bug sebelum emulator:** versi aplikasi 0.1.0 ditolak server, aplikasi yang dibuka tanpa internet tidak pulih sesudah nyambung, judul nabrak lonceng di HP kecil, dan tombol Bagikan keluar layar di tablet.
- **Testing:** 205 uji integrasi server lulus (`TestFloodStaysWithItsSender` dijalankan sendirian), uji unit Go dan vet, 33 berkas uji data, cek tipe enam paket. Layar lawan server asli: toko 222 cek, kerja sepuluh jenis usaha dan alurnya, paket 82, admin 148, semua pembayaran 129, kasir HP 114 sampai 115 cek diulang lima kali. Yang dipakai penyedia bayar tiruan, bukan sandbox asli. Tiga situs dan aplikasi versi web (server dan contoh) berhasil dibangun.
- **Dashboard di browser, port 3001 dengan data contoh:** notifikasi, laporan dan menu unduhnya, bantuan, dan menu akun sudah dilihat, tidak ada yang kepotong. Daftar HP yang masuk cuma tampil di mode server, jadi belum dilihat.
- **Belum bisa dibuktikan di sini:** kode Swift (butuh Mac), printer dan kamera absen asli, kabar yang sampai ke layar HP (Firebase, Fase 9), dan `go test -race`.
- **Perlu keputusan pemilik:** bon pelanggan belum punya tanggal jatuh tempo, jadi kabar "Bon jatuh tempo" belum bisa jalan.
- **Rollback:** kembalikan commit Fase 8. Migrasi 00037 dan 00038 punya jalan mundur, tapi semua HP harus masuk ulang dan riwayat notifikasinya hilang. Catatan uang tidak tersentuh. Nota yang masih menunggu di HP harus dikirim dulu.

## 27 Des 2026 — Tambahan yang bisa diatur, uang balik, alat kasir, dan Paket Khusus
- **Status:** TESTED di server, data contoh, dan browser. Aplikasi HP masih data contoh sampai Fase 8. Belum di-commit.
- **Pekerjaan yang selesai:** Semua isi [rencana uang, alat, dan Khusus](../rancangan/rencana-uang-alat-khusus.md): Tambahan 1 cabang, isi dan batas tiap tambahan dari admin, Paket kunjungan di semua paket, pengajuan uang balik sampai terkirim, rekening, Saldo (mati), pencairan, beli alat ke pemasok, daftar tes, lacak, lapor rusak, titipan Paket Khusus, ringkasan AI, dan 14 bab Syarat.
- **Perubahan database/API:** Migrasi 00033 sampai 00036. Jalur barunya di `contracts/openapi.yaml`. Mundurnya lewat bagian Down, ditolak kalau sudah ada catatan uang.
- **Keamanan:** [0021](../decisions/0021-uang-balik-dicek-tim.md). Server pelanggan tidak bisa menulis persetujuan atau jumlah. Memutuskan dan mengirim butuh hak atur dan kode, jadi **peran Keuangan bawaan sekarang tidak bisa mengirim uang balik**. Rekening terkunci dan tidak dikirim ke AI.
- **Testing:** 184 uji integrasi, uji unit Go, AI asli buat ringkasan 6 dari 6, 31 uji data contoh, cek tipe enam paket, dan penerjemah layar ke server: bayar 82, semua pembayaran 129 dengan penyedia tiruan, toko 222, makanan 40, admin 145 dari 146.
- **Yang ketemu dan dibetulkan waktu membuka layar:** usulan jumlah masih tampil sesudah disetujui, baris kosong ikut tersimpan di "Nggak termasuk", tagihan tidak bisa dibuat buat tawaran yang nunggu dibayar, dan pilihan bank di aplikasi HP langsung terisi BCA.
- **Kendala tersisa:** sandbox SumoPod dan Midtrans asli belum diulang karena kuncinya tidak ada di `.env`. Foto laporan nunggu tempat simpan berkas. `-race`, HP asli, dan printer belum dicoba.

## 26 Des 2026 — Sebelas fitur sebelum Fase 8, dan biaya QRIS ditanggung BantuUMKM
- **Status:** TESTED di server, data contoh, dan browser. Aplikasi HP masih data contoh sampai Fase 8.
- **Pekerjaan yang selesai:** Poin yang bebas diatur, biaya QRIS dan untung bersih di admin, Komisi, Cetak label, Layar dapur, Dokumen usaha, Rencana beli, Slip gaji, Pesan dari meja, Booking online, dan sesi Bantuan atur usaha. Rencananya ditulis dulu di [rencana fitur](../rancangan/rencana-fitur-sebelum-fase-8.md).
- **Perubahan database/API:** Migrasi 00022 sampai 00032. Jalur barunya ada di `contracts/openapi.yaml`. Mundurnya lewat bagian Down, dan ditolak kalau sudah ada catatan uang.
- **Keamanan:** Empat halaman dibuka tanpa akun, aturannya di [0020](../decisions/0020-halaman-tanpa-akun.md). Tiap jalur baru masuk `TestEveryRouteIsClosed`, dan tiap fitur punya uji yang mencoba membobolnya.
- **Testing:** 173 uji integrasi, uji unit Go, vet, gofmt, 30 uji data contoh, cek tipe enam paket, uji AI asli, dan penerjemah layar ke server sungguhan: toko 222 cek tiap jenis, sebelas alur kerja, bayar 82, admin 146 (satu yang gagal cuma karena tempat cadangan tidak dipasang di server uji). Layar yang berubah dibuka di 375 dan 1280.
- **Yang ketemu dan dibetulkan waktu membuka layar:** proyek yang masih nego tidak bisa dibuka, jadi penawarannya tidak bisa dibuat. Tab Untung menulis "Rugi bersih" padahal modalnya belum diisi. Tombol di Stok dan tab di Karyawan bertumpuk di HP.
- **Kendala tersisa:** SumoPod dan Midtrans asli tidak dicoba lagi karena kuncinya tidak ada di `.env`, bentuk kabar SumoPod dengan setelan biaya mati belum dicocokkan, `-race` butuh gcc, HP asli dan printer belum dicoba, dan harga Tambahan 1 cabang menunggu pemilik.

## 26 Des 2026 — Poin pelanggan di semua paket
- **Status:** TESTED di server dan data contoh. Tampilannya dicek manual oleh pemilik.
- **Pekerjaan yang selesai:** Dapat, pakai, retur, hangus, dan riwayat poin di kasir, nota, Pelanggan, dan Pengaturan, web dan aplikasi. Delapan fitur yang masuk paket tidak ditawarkan terpisah lagi. Riset harga aplikasi lain dan pemilahan fitur ada di [rencana-bisnis](../rancangan/rencana-bisnis.md) bagian 5.
- **Perubahan database/API:** Migrasi 00022. Jalur baru `PUT /points` dan `GET /customers/{id}/points`, isian `points` di jual, nota, dan pelanggan. Mundurnya lewat bagian Down, tapi catatan poinnya ikut hilang.
- **Keamanan:** Jumlah, saldo, dan totalnya dihitung server. Uji mencoba usaha lain, kasir mengatur poin, dua cabang memakai poin yang sama bersamaan, tekan berkali-kali, angka minus, dan total palsu.
- **Testing:** 154 uji integrasi, uji unit Go, 37 cek poin dan semua uji data contoh, cek tipe lima aplikasi, dan uji AI asli karena daftar fitur di cerita daftar berubah. `-race`, build versi jadi, `uji-server-*.mjs`, dan browser belum dijalankan.
- **Kendala tersisa:** Kerjaan dan pesanan bayar belakangan belum dapat poin.

## 26 Des 2026 — Jatah AI tidak kepotong waktu gagal
- **Status:** TESTED di server dengan model AI tiruan.
- **Pekerjaan yang selesai:** Tempat AI diambil sebelum jatah dihitung, dan jatah dikembalikan kalau AI-nya gagal. Berlaku buat tanya AI dan isi otomatis. Empat celah lama fitur tambahan dicek ulang dan ternyata sudah beres.
- **Perubahan database/API:** Migrasi 00021, hitungan jatah sehari boleh balik ke nol. API tidak berubah. Mundurnya lewat bagian Down.
- **Keamanan:** Pengembalian dibatasi sekitar 20 kali sehari per usaha, hitungannya di memori server.
- **Testing:** Uji baru gagal di kode lama dan lolos di kode baru. 22 uji integrasi yang berhubungan, semua uji unit Go, gofmt, dan vet lolos. Uji integrasi lengkap tidak diulang.
- **Kendala tersisa:** Brainstorming fitur tambahan di [rencana-bisnis](../rancangan/rencana-bisnis.md) bagian 5 sampai 7. Biaya QRIS ke pelanggan perlu diputuskan.

## 26 Des 2026 — Halaman notifikasi dan AI asli di port 3001
- **Status:** Tampilan dengan data contoh. Server dan FCM belum dibuat
- **Pekerjaan yang selesai:** Halaman riwayat, lonceng, dan ajakan nyalain notifikasi di web dan aplikasi. Usaha contoh di port 3001 memakai AI asli lewat `cmd/ai-lokal`.
- **Testing:** 26 pemeriksaan notifikasi per peran, tanya AI dan cerita daftar ke model asli, asal lain ditolak 403, cek tipe dashboard dan aplikasi.
- **Kendala tersisa:** Tampilan belum dilihat. Rencana FCM di [notifikasi](../rancangan/notifikasi.md), ada tujuh hal yang perlu diputuskan pemilik.

## 26 Des 2026 — AI asli, tanya AI jadi tombol, dan contoh fitur terkunci
- **Status:** TESTED di server dengan NVIDIA asli. Tampilannya dicek manual oleh pemilik.
- **Pekerjaan yang selesai:** Tanya AI jadi tombol dan panel di web dan aplikasi, cerita daftar lewat AI asli, contoh tampilan fitur paket dan fitur tambahan sebelum dibeli.
- **Perubahan database/API:** Jalur terbuka baru `POST /v1/onboarding/assist`, setelan admin `ai_daftar_batas`. Migrasi 00020 untuk isi paket.
- **Testing:** 148 uji integrasi, 24 cerita dan 11 pertanyaan ke model asli, daftar sampai tanya AI dari ujung ke ujung, AI mati, asal salah, dan cek tipe.
- **Kendala tersisa:** Kunci NVIDIA wajib diganti sebelum rilis. Bandingin cabang sudah pindah ke Tumbuh lewat migrasi 00020. Nasib `reports_plus` dan `ai_summary` belum diputuskan.

## 26 Des 2026 — Laporan detail, Excel, dan tanya AI di paket Maju
- **Status:** TESTED di server dengan model AI tiruan. Model asli belum pernah dicoba, tampilannya dicek manual oleh pemilik.
- **Pekerjaan yang selesai:** Laporan biasa atau detail di web dan aplikasi, Excel rapi untuk laporan dan absensi (tabel berfilter, warna, grafik, jumlah ikut filter), tanya AI soal usaha, tabel isi tiga paket yang kebuka dan terkunci, batang melengkung di dua ujung.
- **Perubahan database/API:** Migrasi 00019. Jalur baru `GET /report/detail` dan `POST /report/ask`. Setelan admin baru `ai_tanya_batas`, awalnya 20 per usaha per hari. Lingkungan baru `AI_BASE_URL` dan `AI_API_KEY`.
- **Keamanan:** Paket dan izin diputuskan server. Pertanyaan dikirim sebagai data, data usahanya disusun server tanpa nama pelanggan dan karyawan, kalimat yang angkanya tidak ada di laporan dibuang, dan tim BantuUMKM tidak bisa memakai AI atas nama usaha.
- **Testing:** 148 uji integrasi, uji unit Go, `uji-laporan-detail.mjs` 310 pemeriksaan, delapan uji data lain, dan cek tipe empat aplikasi lolos. Excel dibuka dengan Microsoft Excel. Tiap uji yang membuka laporan juga mencocokkan laporan detailnya.
- **Kendala tersisa:** Unduh Excel di aplikasi HP menunggu Fase 8 karena butuh perangkat tambahan. Kualitas jawaban AI menunggu `NVIDIA_API_KEY`.

## 26 Des 2026 — UI — Perbaikan tampilan dari catatan pemilik
- **Status:** Kode selesai, tampilannya dicek manual oleh pemilik.
- **Pekerjaan yang selesai:** Pilihan detail atau ringkas dipisah dari saringan, kartu Pengaturan, tinggi grafik beranda, daftar fitur tambahan, 17 gambar 3D alat kasir, tabel di Tulisan dan Catatan admin, tanda Mendesak di tiket bantuan, input suara dicoba ulang sekali dan pesannya lebih jelas.
- **Perubahan database/API:** Tanpa migrasi. `SendTicketRequest.urgent` (opsional) dan `Ticket.urgent`, disimpan di `support_tickets.important`.
- **Testing:** Cek tipe web, dashboard, admin, aplikasi, dan build Go. Uji integrasi dan browser belum dijalankan.
- **Kendala tersisa:** Input suara bergantung layanan suara browser, belum dibuktikan jalan di perangkat pemilik.

## 25 Des 2026 — Bayar, untung, dan masuk tanpa autentikator
- **Status:** TESTED di mode uji. Webhook dari luar menunggu alamat server
- **Pekerjaan yang selesai:** SumoPod dan Midtrans dipilih dari admin, halaman bayar sendiri, uang balik, modal dan untung tiap jualan, biaya per penyedia, celah 1 sampai 4, autentikator UMKM dihapus.
- **Perubahan database/API:** Migrasi sampai 00018, jalur `/v1/auth/mfa/*` hilang, `/v1/admin/caraBayar` baru.
- **Keputusan teknis:** [0015](../decisions/0015-dua-penyedia-bayar.md), [0016](../decisions/0016-umkm-tanpa-autentikator.md).
- **Testing:** 147 uji integrasi, simulasi bayar 12 jenis jualan (Midtrans 164, SumoPod 152 cek), admin 150, toko 222, sepuluh jalur usaha, semua uji data, tsc lima paket, govulncheck. Satu tagihan dibayar di simulator Midtrans dengan halaman ditutup: server menemukannya sendiri dalam 35 detik.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: kode QR Midtrans terlalu panjang sehingga kotaknya kosong.
- **Kendala tersisa:** Tampilan sesudah autentikator dihapus baru dilihat sebagian, sisanya dicek pemilik. Aplikasi HP perlu penjaga harga naik dan QR panjang di Fase 8.
- **Cara mundur:** Lihat 0015 dan 0016.

## 25 Des 2026 — ADM-01, Fase 7 — Admin tersambung penuh dan artikel
- **Status:** TESTED di server, admin, situs, dan dashboard. Cadangan ke Cloudflare R2 di Fase 9
- **Tujuan:** Laporan pelanggan soal data, tagihan, dan transaksi bisa dibereskan dari admin, tanpa membuka database atau kode.
- **Pekerjaan yang selesai:** Server admin sendiri, akun tim lewat undangan dan autentikator, peran termasuk Penulis, semua menu lewat server, data usaha yang bisa dibetulkan untuk semua kategori, Sampah admin, pantauan server, cadangan terkunci yang bisa dipulihkan, perawatan terjadwal per hari dan jam, artikel dengan editor sendiri, halaman artikel di situs, dan tombol bagikan. Situs dan dashboard membaca harga, tulisan, dan jenis usaha dari admin.
- **File/modul utama:** `apps/api/cmd/admin`, `cmd/backup`, `internal/backoffice`, `internal/settings`, `internal/api/assist.go`, `internal/platform/vault`, `packages/data/src/layanan-admin-server.ts`, `apps/admin`, `apps/web/app/artikel`, `komponen/bagikan.tsx`.
- **Perubahan database/API:** Migrasi inti 00015, `contracts/openapi-admin.yaml`, akun database `bantu_admin` dan `bantu_backup`. Jalankan ulang `infrastructure/db/roles.sql` sebelum migrasi.
- **Keputusan teknis:** [0014](../decisions/0014-server-admin.md), TD-47, TD-48.
- **Testing:** 140 uji integrasi, 149 cek semua fungsi admin lewat server, 10 pengaman sengaja dirusak, semua uji data, toko, tagihan, dan sepuluh jalur usaha lewat server, tsc lima paket, govulncheck, dan layar yang baru.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: layar admin macet kalau permintaan bantuan ditolak, harga di situs tidak ikut berubah karena tersimpan waktu dibangun, dan tiga pengaman belum punya uji.
- **Kendala tersisa:** Email undangan, tiket, dan tagihan belum terkirim ke luar. Cadangan masih satu tempat dengan server. Pembatasan jaringan admin belum dipasang.
- **Cara mundur:** Lihat 0014.
- **Langkah berikutnya:** Fase 8, menunggu aba-aba pemilik.

## 25 Des 2026 — T06-N — Nota digital dan desain nota
- **Status:** TESTED di server dan web. Aplikasi HP jalan dengan data contoh, disambungkan di Fase 8
- **Tujuan:** Nota bisa dicetak atau dikirim ke WA pelanggan, dengan identitas usahanya sendiri.
- **Pekerjaan yang selesai:** Tombol Cetak nota dan Kirim nota di web dan aplikasi, isi nota pelanggan yang lengkap, layar Atur nota dengan contoh yang langsung berubah, logo, tagline, sosmed, serta bentuk halus dan bergerigi. Yang custom ikut Desain nota premium. Garis kotak di nota dibuang, gaya Lembut ditambahkan, dan Bingkai tinggal jadi pilihan.
- **File/modul utama:** `apps/api/internal/tenant/receipt.go`, `internal/sales/refund.go`, `internal/platform/picture`, `packages/data/src/nota.ts`, `packages/ui/src/components/struk.tsx`, `apps/dashboard/komponen/atur-nota.tsx`, `komponen/kirim-nota.tsx`, `apps/mobile/src/komponen/atur-nota.tsx`.
- **Perubahan database/API:** Migrasi inti 00014, jalur logo, dan isian baru di nota publik. Isian baru semuanya boleh kosong, jadi aplikasi lama tetap jalan.
- **Keputusan teknis:** [0013](../decisions/0013-nota-digital.md), TD-46.
- **Testing:** 131 uji integrasi, uji unit, 7 pengaman sengaja dirusak, migrasi mundur dan naik lagi, semua uji data, toko, tagihan, dan sepuluh jalur usaha lewat server, tsc lima paket, govulncheck, dan layar yang berubah.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: pesan foto absen yang rusak berubah jadi "Server lagi sibuk" sesudah pemeriksa gambarnya dipakai bareng logo, dan ganti logo belum punya kalimat di Aktivitas.
- **Kendala tersisa:** Logo belum dicoba di printer thermal asli. Tautan baru bisa dibuka dari HP pelanggan setelah server dipasang.
- **Cara mundur:** Lihat 0013.
- **Langkah berikutnya:** Fase 7, menunggu aba-aba pemilik.

## 25 Des 2026 — T06, Fase 6 — Paket, tagihan, dan fitur tambahan
- **Status:** TESTED di server dan web, dengan penyedia bayar tiruan. Aplikasi HP masih data contoh, Midtrans asli di Fase 9
- **Tujuan:** Yang berbayar baru jalan setelah lunas, dan tidak ada yang terbayar dua kali atau aktif tanpa bayar.
- **Pekerjaan yang selesai:** Paket naik, turun, dan perpanjang, tagihan, penerima kabar bayar, 5 fitur tambahan yang dijual, kuota, paket Khusus, alat kasir, bantuan, kabar tim, dan empat gaya nota. Karyawan dan cabang yang kelebihan jatah berhenti sementara, datanya utuh. Fitur yang bisa dibeli tampil di atas yang masih "Segera".
- **File/modul utama:** `apps/api/internal/billing`, `internal/plan`, `internal/support`, `internal/hardware`, `cmd/pay`, `packages/data/src/layanan-server-bayar.ts`, `apps/dashboard/halaman/paket.tsx`, `halaman/tambahan.tsx`, `komponen/gaya-nota.tsx`.
- **Perubahan database/API:** Migrasi inti 00013 dan akun database `bantu_billing`. Jalankan ulang `infrastructure/db/roles.sql` sebelum migrasi.
- **Keputusan teknis:** [0012](../decisions/0012-paket-dan-tagihan.md), TD-44, TD-45.
- **Testing:** 130 uji integrasi, 14 pengaman sengaja dirusak di salinan, migrasi mundur dan naik lagi, 79 cek lewat penerjemah layar, sepuluh jalur kategori lama, tsc lima paket, govulncheck, dan layar yang berubah di 360 dan 1280.
- **Hasil testing:** Lulus. Di putaran penuh terakhir 129 dari 130, karena uji banjir permintaan kalah cepat waktu laptop sibuk. Ujinya dibetulkan supaya menghitung waktu, lalu lulus. Batasnya sendiri tidak berubah.
- **Kendala tersisa:** Uang yang ditahan, tiket, tawaran Khusus, dan alat kasir belum punya layar tim. Itu bagian Fase 7.
- **Cara mundur:** Lihat 0012.
- **Langkah berikutnya:** Fase 7, menunggu aba-aba pemilik.

## 25 Des 2026 — T07-M langkah 3 — Alur usaha di server, web, dan aplikasi
- **Status:** TESTED di server dan web. Aplikasi HP jalan dengan data contoh, disambungkan di Fase 8
- **Tujuan:** Alur yang dipilih pemilik benar-benar dijaga server, dan semua layar mengikutinya.
- **Pekerjaan yang selesai:** Alur per usaha dan per cabang, dicatat di tiap kerjaan. Makanan dibuat dan diuji dulu, baru delapan kategori lain. Paket beberapa kali datang (J6) dan rencana produksi dari pesanan (P2). Aplikasi HP: pilihan waktu daftar, kartu di pengaturan, dan layar kerja semua kategori.
- **File/modul utama:** `apps/api/internal/catalog/flow.go`, `cara-usaha.json`, `internal/orders/way.go`, `internal/workspace/place.go`, `apps/dashboard/halaman/kerja/paket.tsx`, `apps/mobile/src/komponen/pilih-alur.tsx`, `apps/mobile/src/halaman/kerja/paket.tsx`.
- **Perubahan database/API:** Migrasi inti 00012 dan migrasi booking 00003. Kontrak bertambah jalur alur dan rencana produksi.
- **Keputusan teknis:** [0011](../decisions/0011-alur-usaha.md), TD-43.
- **Testing:** 118 uji integrasi, gofmt, vet, govulncheck, semua uji data termasuk 1.177 cek alur, sepuluh jalur lewat server, tsc enam paket, dan layar HP yang baru di browser.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: keranjang di aplikasi mati waktu dibuka, kolom nomor pulsa hilang di usaha lama tanpa alur, kartu barang kepotong di tablet, pesan tolak yang masih berupa kode, dan harga paket yang bisa disangka harga sekali datang.
- **Kendala tersisa:** J6 tertutup di server asli sampai fitur tambahan bisa dibeli di Fase 6. HP asli belum dicoba.
- **Cara mundur:** Lihat 0011.
- **Langkah berikutnya:** Fase 6, menunggu aba-aba pemilik.

## 25 Des 2026 — T07-M langkah 2 — Alur usaha bisa dipilih, data contoh
- **Status:** PARTIAL. Layar web jalan dengan data contoh. Server dan aplikasi HP belum
- **Tujuan:** Satu subkategori bisa punya beberapa cara kerja, dipilih waktu daftar dan bisa diganti di pengaturan.
- **Pekerjaan yang selesai:** Tabel 49 alur (43 ditawarkan), pilihan waktu daftar, pengaturan per usaha dan per cabang, dan layar kerja sembilan kategori ikut alurnya. Kotak centang didesain ulang jadi satu komponen di web dan aplikasi.
- **File/modul utama:** `packages/data/src/alur.ts`, `uji-alur.mjs`, `apps/dashboard/komponen/pilih-alur.tsx`, `atur-alur.tsx`, `packages/ui/src/components/checkbox.tsx`.
- **Perubahan database/API:** Belum ada. Kebutuhannya dicatat di [alur usaha](../rancangan/alur-usaha.md).
- **Testing:** 1.126 pemeriksaan alur (uang, stok, laporan, laci, ganti alur di tengah jalan, izin), semua uji data lain, tsc enam paket, dan layar yang berubah dilihat di ukuran HP dan laptop.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: kolom uang muka terisi harga penuh, harga servis jadi nol waktu dibuka lagi, dan centang di aplikasi tertutup warnanya di browser.
- **Kendala tersisa:** Animasi centang di aplikasi baru dilihat lewat browser, belum di HP asli.
- **Langkah berikutnya:** T07-M langkah 3.

## 25 Des 2026 — T07-L dan pilihan tampilan — Isi pakai AI, detail atau ringkas
- **Status:** IMPLEMENTED. AI teruji dengan model tiruan, model asli belum pernah dipanggil
- **Tujuan:** Mengisi form yang panjang cukup dengan menulis atau bicara, dan orang bisa memilih daftar yang lengkap atau yang rapat.
- **Pekerjaan yang selesai:** AI di tambah barang (banyak barang sekaligus), catat belanja, dan atur meja. Denah meja, barang, stok, transaksi, dan pelanggan punya tampilan detail (bawaan) dan ringkas. Pilihannya diingat di perangkat itu.
- **File/modul utama:** `apps/api/internal/ai`, `packages/data/src/isi-ai.ts`, `apps/dashboard/komponen/isi-ai.tsx`, `barang-ai.tsx`, `packages/ui/src/components/tampilan.tsx`, `apps/mobile/src/ui/tampilan.tsx`.
- **Perubahan database/API:** Migrasi inti 00011 (`ai_usage`). Kontrak bertambah jalur `assist`.
- **Keputusan teknis:** [0010](../decisions/0010-isi-otomatis-pakai-ai.md), TD-41, TD-42.
- **Testing:** 100 uji integrasi, 5 pengaman AI sengaja dirusak, govulncheck, 17 berkas uji data, tiga jenis toko dan sembilan alur lewat server.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: jalur AI belum ikut uji jalur tertutup, dan nama pelanggan kejepit di tampilan ringkas.
- **Kendala tersisa:** Ketepatan dan lamanya model asli belum diketahui. Suara belum dicoba dengan mikrofon asli. AI belum ada di aplikasi HP, menyusul di Fase 8.
- **Cara mundur:** Kosongkan `NVIDIA_API_KEY`. Lihat 0010.
- **Langkah berikutnya:** T07-M.

## 25 Des 2026 — T07-A sampai T07-K, T07-N — Sembilan kategori lewat server
- **Status:** TESTED di server dan penerjemah layar. Dashboard versi server belum dicoba lagi di browser
- **Tujuan:** Tiap jenis usaha punya alur kerja sendiri, dan uang, stok, serta laporannya tetap cocok.
- **Pekerjaan yang selesai:** Kerjaan sembilan kategori, uangnya di laporan, harga bertingkat, pindai barcode, klaim garansi, nomor pesanan aplikasi, dan area meja. Denah meja dirapatkan, Bungkus pindah ke atas. Panel pendek jadi modal di tengah. Absensi menanyakan foto atau PIN di awal, dan animasi kameranya dibuat tegak.
- **File/modul utama:** `apps/api/internal/orders`, `internal/modules/industry/*`, `packages/data/src/layanan-server-kerja.ts`, `meja.ts`, `apps/dashboard/halaman/kerja`, `apps/mobile/src/halaman/kerja`.
- **Perubahan database/API:** Migrasi inti 00007 sampai 00010 dan migrasi 00002 di sembilan kategori. Kontrak bertambah jalur pesanan, dapur, papan, dan kelas.
- **Keputusan teknis:** [0009](../decisions/0009-kerjaan-sembilan-kategori.md), TD-36 sampai TD-40.
- **Testing:** 98 uji di PostgreSQL 18.3 waktu itu, 39 pengaman sengaja dirusak, govulncheck, semua uji data, dan sembilan alur lewat server.
- **Hasil testing:** Lulus. Yang ditemukan dan dibenahi: pagar mundur migrasi buta karena RLS, pesanan aplikasi bisa tercatat dua kali, tiga pengaman belum punya uji, dan total contoh grosir tidak cocok dengan isinya.
- **Kendala tersisa:** Aplikasi HP masih data contoh sampai Fase 8. Scanner, HP asli, `-race`, dan uji beban belum. Belum ditinjau pihak luar.
- **Cara mundur:** Lihat 0009. Belum ada data nyata.
- **Langkah berikutnya:** T07-L, lalu T07-M.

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
