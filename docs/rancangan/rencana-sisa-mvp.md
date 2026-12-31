# Rencana sisa MVP
30 Desember 2026. Diminta pemilik: semua yang belum selesai dibagi jadi task, dan task berikutnya tidak dimulai sebelum yang sekarang teruji.

## Aturan tiap task
1. Tulis dulu siapa yang bisa dirugikan: BantuUMKM, pemilik usaha, atau pembelinya.
2. Tiap jalur baru punya uji yang mencoba membobolnya. Uji itu harus gagal kalau pengamannya sengaja dirusak.
3. Uang bilangan bulat, dihitung server, dan tidak ada yang dihapus.
4. Dilihat di layar 360 dan 1280 kalau tampilannya berubah. Aplikasi HP ikut.
5. Baru ditandai selesai kalau semuanya lolos. Yang tidak bisa dibuktikan di komputer ditulis "belum terbukti", bukan selesai.
6. Commit, push, dan pasang menunggu izin pemilik. Yang menyentuh Caddy, Docker, atau server bersama minta izin sendiri.

"Tanpa bug" tidak bisa dijanjikan siapa pun. Yang dijanjikan: tiap kerugian di tabel bawah punya uji yang menjaganya.

## Dikerjakan tanpa menunggu siapa pun
| No | Task | Kerugian yang dicegah | Selesai bila | Keadaan |
|---|---|---|---|---|
| 1 | Cadangan data ke luar server (R2) | Server rusak atau dibobol, data semua usaha hilang | Terkirim, dibaca ulang dan sama, gagal kirim ketahuan, bisa diambil lagi lalu dipulihkan ke database kosong | ✅ Terpasang. Kiriman terjadwal ke R2 berhasil 31 Des 2026. Belum: dipulihkan ke database kosong di server asli |
| 2 | Tim dikabari kalau server bermasalah | Gangguan baru ketahuan sesudah pelanggan rugi | Kabar terkirim sekali per masalah, tidak membanjiri, tanpa data pelanggan | ✅ Terpasang. Suratnya terkirim dari server asli 30 Des 2026, menunggu pemilik memastikan masuk |
| 3 | Hitungan yang masih bolong: poin untuk yang dibayar belakangan, retur paket yang isinya sudah diubah, nota dobel kalau jawaban server hilang | Stok, poin, atau uang usaha salah | Tiap kasus punya uji, termasuk diulang dan bersamaan | ✅ Terpasang |
| 4 | Halaman yang belum lengkap: masa simpan cadangan di Privasi, lisensi OpenCV | Janji ke pelanggan tidak sesuai kenyataan | Isinya cocok dengan kode | ✅ Terpasang di situs. Aplikasi HP belum menampilkan lisensi |
| 5 | Pelayan mencatat pesanan tanpa hak menerima uang | Pelayan terpaksa diberi hak kasir | Pelayan tidak bisa menyentuh uang lewat jalan mana pun | ✅ Terpasang. Ternyata sudah jalan sebelumnya |
| 6 | Pengaman halaman lebih ketat (CSP dengan nonce) | Kode jahat jalan di dashboard | Tidak ada skrip liar yang boleh jalan, semua halaman tetap tampil | ✅ Terpasang |
| 7 | Uji beban dan cek keamanan menyeluruh | Server jatuh di jam ramai | Batas kemampuannya terukur dan ditulis | ✅ Diukur di laptop. Belum terbukti: server asli dan membuka laporan |
| 8 | Alat menutup masa uji: menghapus data percobaan dengan aman | Data asli ikut terhapus | Bawaannya cuma menghitung, dan menolak kalau ada uang sungguhan | ✅ Terpasang. Belum pernah dijalankan di server asli |

**Keadaan 30 Des 2026:** task 1 sampai 8 sudah terpasang di server. Yang belum terbukti: batas kemampuan server asli.

## Sebelum task 9 sampai 12
Urutan dari pemilik, 30 Des 2026.
- [x] WA: bahasa lebih hangat, terima kasih dibalas benar, tanda mengetik, dan jam menjawab diatur dari admin. Terpasang 30 Des 2026, versi 98211d370cb9. Tanda mengetik di nomor asli belum dilihat
- [x] WA: nomor kode dan nomor AI tetap dua, diputuskan pemilik 30 Des 2026
- – WA: model AI berbayar (misalnya GPT atau DeepSeek), ditunda pemilik sampai ada omzet. Jatah gratisnya bisa habis, lalu dijawab model cadangan yang lebih sering bilang belum tahu
- [x] Email: catatan domain buat Resend sudah muncul di internet, dan server bisa tersambung ke Resend
- [ ] Email: `bantuumkm.id` berstatus Verified di Resend, dilihat pemilik. Surat sungguhan sudah terkirim dari alamat ini
- [x] Email: kunci diketik pemilik di server lewat `sudo bantuumkm email-pasang`, diterima Resend 30 Des 2026
- [x] Email: kunci lama yang pernah masuk chat sudah dihapus di Resend, kata pemilik 31 Des 2026
- [x] Email: kode sungguhan masuk ke kotak surat pemilik, bukan ke spam, 30 Des 2026
- [x] Email: isi surat lebih lengkap dengan tombol ke tim, terpasang 30 Des 2026
- [x] Email: `kode@` ditambahkan di Email Routing
- [x] Email: `halo@`, `bantuan@`, dan `kerjasama@` terpasang di Send mail as Gmail lewat SMTP Resend, 30 Des 2026. Konfirmasinya masuk, jadi jalur Email Routing ketiganya terbukti
- [ ] Email: balasan sungguhan dites sampai terbaca dari alamat domain. `tagihan@` dan `privasi@` menyusul, belum perlu sekarang
- [ ] Email: akun Google memakai alamat `kode@` dengan foto logo. Tertunda, Google membatasi verifikasi dari HP pemilik
- [x] Daftar: syarat dan privasi terbuka di `Panel`. Terpasang dan dicek di situs asli 30 Des 2026. Di aplikasi baru dicoba lewat browser
- [x] Kode email dan WA jadi 6 angka, terpasang 30 Des 2026
- [x] Email: lupa kata sandi lewat email dicoba pemilik di server asli sampai berhasil masuk, 30 Des 2026
- [ ] Email Routing Cloudflare: kelima alamatnya dites satu per satu sampai masuk ke Gmail pemilik, dan tetap jalan sesudah Resend menyala
- [x] Email: kabar ke tim menyala dan suratnya terkirim dari server asli, 30 Des 2026. Belum dilihat pemilik di kotak suratnya

## Kodenya bisa disiapkan, menyalanya menunggu pemilik
| No | Task | Yang ditunggu | Keadaan |
|---|---|---|---|
| 9 | Foto disimpan di R2 | Akun R2 | 🟡 Terpasang dan R2 tersambung 30 Des 2026. Foto toko asli lolos, foto absen asli belum dicoba |
| 10 | Notifikasi ke layar HP | Proyek Firebase, HP asli | ✅ Terpasang versi `ed63bc2aaac1`, 30 Des 2026, teruji dengan Google tiruan. Kabarnya sampai di HP asli pemilik hari itu juga |
| 11 | Alamat toko `nama.bantuumkm.id` | Izin mengubah Caddy, DNS, dan sertifikat | ✅ [Rencananya](rencana-alamat-toko.md) selesai dipasang dan menyala 30 Des 2026. Dicoba dengan `kopi-percobaan`: pesan, chat, status, dan bagikan ke WA |
| 12 | Aplikasi Android siap rilis | HP asli, printer asli, akun Play Store | 🟡 [Rencananya](rencana-rilis-android.md) ditulis 30 Des 2026, menunggu persetujuan |

## Menunggu pihak lain, jangan dibuat tebakan
Pembayaran asli (Midtrans atau SumoPod), uang pembeli langsung ke usaha (Midtrans dan DOKU), kurir (Biteship), iPhone (Mac dan akun Apple), WA resmi, NIB, PSE, dan orang hukum.

AI penjawab WA dinyalakan dan dicoba pemilik di nomor asli, 30 Des 2026. Bahasanya, tanda mengetik, dan pengaturan jamnya sudah dibetulkan dan terpasang.

## Task 1. Cadangan di luar server
**Alurnya:** cadangan dibuat dan dikunci di server seperti sekarang, dikirim ke R2, lalu dibaca lagi dari sana dan dicocokkan. Baru sesudah cocok ditulis "ada di luar server".

| Ancaman | Penjaganya |
|---|---|
| Server dibobol, cadangannya ikut dihapus | Kunci R2 cuma boleh membaca dan menulis isi satu ember. [Pengunci ember](https://developers.cloudflare.com/r2/buckets/bucket-locks/) menolak hapus dan timpa, dan [kunci jenis itu](https://developers.cloudflare.com/r2/api/tokens/#permissions) tidak bisa mengubah pengaturannya. Program kita tidak punya perintah hapus |
| Isi R2 bocor | Berkasnya sudah dikunci sebelum menyentuh disk. Kuncinya tidak pernah ikut dikirim |
| Kelihatannya terkirim, padahal rusak | Dibaca ulang dari R2 dan sidiknya dicocokkan |
| Kiriman gagal diam-diam | Dicoba lagi, tampil di admin, dan masuk Beranda |
| Kunci R2 terkirim ke alamat lain | Cuma alamat resmi R2 yang diterima, dan pengalihan ditolak |
| Kunci pembukanya ikut hilang bersama server | Tidak bisa dijaga program. Pemilik menyimpan `BACKUP_KEY` di dua tempat di luar server |
| Disk R2 penuh | R2 membuang yang lama lewat aturan umur, bukan lewat server |

**Yang diisi pemilik:** ember R2, aturan kunci 30 hari, aturan buang 90 hari, dan kunci "Object Read & Write" khusus ember itu, lewat `sudo bantuumkm cadangan-pasang`.

## Task 9. Foto disimpan di R2
Disetujui pemilik 30 Desember 2026, dibuat dan diuji di laptop dulu. Server belum disentuh.

| Foto | Tempatnya nanti |
|---|---|
| Foto muka absen | R2 |
| Foto toko online | Yang besar di R2, yang kecil tetap di database |
| Logo nota | Tetap di database, supaya nota tidak bergantung ke R2 |
| Gambar artikel dan poster | Tetap di database, cuma tim yang mengisi |

**Alurnya:** foto disimpan di database seperti sekarang, lalu dipindah di belakang layar satu per satu. Isinya dikunci, dikirim, dibaca lagi, dan dicocokkan. Baru sesudah cocok salinan di database dibuang. Foto lama lewat jalan yang sama. Layar tidak pernah mendapat alamat R2, fotonya tetap lewat server.

| Ancaman | Penjaganya |
|---|---|
| Foto usaha lain dibuka orang | Embernya tertutup, izinnya diperiksa server tiap kali dibuka, dan tiap foto dikunci memakai nama usaha dan nomornya sendiri, jadi yang tertukar tidak bisa dibuka |
| Isi R2 bocor | Semua foto dikunci sebelum dikirim. Kuncinya tidak pernah ikut, dan nama berkasnya acak |
| Foto absen lewat 30 hari | Server menolak membukanya tepat waktu dan membuangnya paling lama beberapa menit kemudian. Aturan umur di R2 jadi penjaga kedua |
| Foto lama hilang waktu dipindah | Salinan lama dibuang di langkah yang sama dengan pencatatan tempat barunya, sesudah isinya terbukti sama |
| Server mati di tengah pemindahan | Nama berkasnya dicatat sebelum dikirim. Yang tidak jadi dipakai dihapus sendiri |
| R2 mati atau lambat | Absen, unggah foto, dan kasir tidak menunggu R2. Foto toko turun ke yang kecil, foto absen bilang coba lagi |
| Hapus di R2 gagal | Antreannya tetap ada, diulang, dan tampil di admin |
| Usaha ditutup permanen | Semua fotonya di R2 ikut dihapus |
| Foto toko terhapus, lalu cadangan lama dipulihkan | Foto besar yang dihapus biasa ditahan 30 hari |
| Kunci foto dipakai merusak cadangan | Ember dan kunci cadangan harus beda, server menolak menyala kalau sama |
| Masa uji ditutup | Foto percobaan di R2 ikut dihapus |

**Tidak bisa dijaga penuh:** server yang dibobol bisa menghapus foto besar toko. Yang kecil masih ada di cadangan. Foto yang dipindah sesudah sebuah cadangan dibuat, lalu cadangan itu dipulihkan, meninggalkan berkas terkunci yang tidak terpakai di R2.

**Yang diisi pemilik nanti:** ember khusus foto, aturan buang 31 hari untuk awalan `absen/`, dan kunci "Object Read & Write" khusus ember itu, lewat `sudo bantuumkm foto-pasang`.

## Task 10. Notifikasi ke layar HP
Disuruh pemilik 30 Desember 2026, dibuat dan diuji di laptop dulu. Lanjutan N3 di [notifikasi](notifikasi.md). Riwayat, penerima, antrean, jam tenang, dan pendaftaran HP sudah ada sejak 27 Des 2026. Yang kurang pengirimnya.

**Dikerjakan:** aplikasi Android. **Tidak dikerjakan di sini:** browser dan PWA, karena butuh pustaka baru, dan iPhone, karena butuh akun Apple.

**Alurnya:** server menukar kunci akun layanan dengan izin sementara dari Google, lalu mengantar antreannya ke FCM HTTP v1. Yang dikirim cuma kalimat umum, jenis kabar, dan nomor acak. Rinciannya tetap diambil dari server sesudah aplikasinya dibuka.

| Ancaman | Penjaganya |
|---|---|
| Nominal, nama, atau nomor orang tampil di layar terkunci atau dibaca Google | Kalimatnya dari daftar tetap di server. Layar terkunci yang bersandi menyembunyikan isinya |
| Kabar sampai ke orang yang sudah dikeluarkan, atau ke pemilik HP yang baru | Izin dan pemegang HP diperiksa lagi tepat sebelum dikirim |
| Kunci akun layanan bocor | Akunnya cuma boleh mengirim notifikasi. Kuncinya tidak lewat chat, tidak di Git, dan tidak ditulis di log |
| Berkas kunci palsu mengarahkan kunci kita ke server orang | Alamat Google ditulis tetap di program. Alamat di dalam berkasnya tidak dipakai |
| Google mati atau lambat | Antreannya terpisah dari jualan. Sesudah satu kegagalan berhenti 30 detik, lalu dicoba lagi sampai basi: satu jam, atau enam jam buat perangkat baru |
| HP yang aplikasinya sudah dihapus | Google bilang tidak terdaftar, lalu pendaftarannya dibuang |
| Pesan kita yang salah bentuk membuat semua HP terbuang | Cuma jawaban "tidak terdaftar" dan "milik proyek lain" yang membuang pendaftaran |
| Kabar basi muncul waktu HP baru nyala | Google ikut diberi umur kabarnya, jadi yang lewat dibuang |
| Terkirim dua kali | Nomornya sama, jadi yang kedua menimpa yang pertama di layar |
| Orang diminta izin padahal alatnya belum bisa menerima | Server bilang bisa cuma ke aplikasi Android, dan cuma kalau pengirimnya terpasang |

**Yang diisi pemilik:** persetujuan syarat Firebase, akun layanan yang cuma punya izin kirim, dan HP Android asli untuk mencoba.
