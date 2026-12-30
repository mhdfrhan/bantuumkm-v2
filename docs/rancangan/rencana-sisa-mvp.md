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
| 1 | Cadangan data ke luar server (R2) | Server rusak atau dibobol, data semua usaha hilang | Terkirim, dibaca ulang dan sama, gagal kirim ketahuan, bisa diambil lagi lalu dipulihkan ke database kosong | ✅ Terpasang. Belum terbukti: R2 sungguhan, menunggu akunnya |
| 2 | Tim dikabari kalau server bermasalah | Gangguan baru ketahuan sesudah pelanggan rugi | Kabar terkirim sekali per masalah, tidak membanjiri, tanpa data pelanggan | ✅ Terpasang. Belum terbukti: email sungguhan, menunggu kunci Resend |
| 3 | Hitungan yang masih bolong: poin untuk yang dibayar belakangan, retur paket yang isinya sudah diubah, nota dobel kalau jawaban server hilang | Stok, poin, atau uang usaha salah | Tiap kasus punya uji, termasuk diulang dan bersamaan | ✅ Terpasang |
| 4 | Halaman yang belum lengkap: masa simpan cadangan di Privasi, lisensi OpenCV | Janji ke pelanggan tidak sesuai kenyataan | Isinya cocok dengan kode | ✅ Terpasang di situs. Aplikasi HP belum menampilkan lisensi |
| 5 | Pelayan mencatat pesanan tanpa hak menerima uang | Pelayan terpaksa diberi hak kasir | Pelayan tidak bisa menyentuh uang lewat jalan mana pun | ✅ Terpasang. Ternyata sudah jalan sebelumnya |
| 6 | Pengaman halaman lebih ketat (CSP dengan nonce) | Kode jahat jalan di dashboard | Tidak ada skrip liar yang boleh jalan, semua halaman tetap tampil | ✅ Terpasang |
| 7 | Uji beban dan cek keamanan menyeluruh | Server jatuh di jam ramai | Batas kemampuannya terukur dan ditulis | ✅ Diukur di laptop. Belum terbukti: server asli dan membuka laporan |
| 8 | Alat menutup masa uji: menghapus data percobaan dengan aman | Data asli ikut terhapus | Bawaannya cuma menghitung, dan menolak kalau ada uang sungguhan | ✅ Terpasang. Belum pernah dijalankan di server asli |

**Keadaan 30 Des 2026:** task 1 sampai 8 sudah terpasang di server. Yang belum terbukti: kiriman ke R2 sungguhan, email kabar tim lewat Resend, dan batas kemampuan server asli.

## Sebelum task 9 sampai 12
Urutan dari pemilik, 30 Des 2026.
- [x] WA: bahasa lebih hangat, terima kasih dibalas benar, tanda mengetik, dan jam menjawab diatur dari admin. Terpasang 30 Des 2026, versi 98211d370cb9. Tanda mengetik di nomor asli belum dilihat
- [x] WA: nomor kode dan nomor AI tetap dua, diputuskan pemilik 30 Des 2026
- – WA: model AI berbayar (misalnya GPT atau DeepSeek), ditunda pemilik sampai ada omzet. Jatah gratisnya bisa habis, lalu dijawab model cadangan yang lebih sering bilang belum tahu
- [x] Email: catatan domain buat Resend sudah muncul di internet, dan server bisa tersambung ke Resend
- [ ] Email: `bantuumkm.id` berstatus Verified di Resend, dilihat pemilik. Surat sungguhan sudah terkirim dari alamat ini
- [x] Email: kunci diketik pemilik di server lewat `sudo bantuumkm email-pasang`, diterima Resend 30 Des 2026
- [ ] Email: kunci lama yang pernah masuk chat sudah dihapus di Resend
- [x] Email: kode sungguhan masuk ke kotak surat pemilik, bukan ke spam, 30 Des 2026
- [x] Email: isi surat lebih lengkap dengan tombol ke tim, terpasang 30 Des 2026
- [x] Email: `kode@` ditambahkan di Email Routing
- [x] Email: `halo@`, `bantuan@`, dan `kerjasama@` terpasang di Send mail as Gmail lewat SMTP Resend, 30 Des 2026. Konfirmasinya masuk, jadi jalur Email Routing ketiganya terbukti
- [ ] Email: balasan sungguhan dites sampai terbaca dari alamat domain. `tagihan@` dan `privasi@` menyusul, belum perlu sekarang
- [ ] Email: akun Google memakai alamat `kode@` dengan foto logo. Tertunda, Google membatasi verifikasi dari HP pemilik
- [x] Daftar: syarat dan privasi terbuka di `Panel`. Terpasang dan dicek di situs asli 30 Des 2026. Di aplikasi baru dicoba lewat browser
- [ ] Kode email dan WA jadi 6 angka. Dibuat dan lolos uji, belum dipasang
- [ ] Email: lupa kata sandi lewat email dicoba sampai berhasil masuk
- [ ] Email Routing Cloudflare: kelima alamatnya dites satu per satu sampai masuk ke Gmail pemilik, dan tetap jalan sesudah Resend menyala
- [ ] Email: kabar ke tim menyala di admin, menu Server

## Kodenya bisa disiapkan, menyalanya menunggu pemilik
| No | Task | Yang ditunggu | Keadaan |
|---|---|---|---|
| 9 | Foto disimpan di R2 | Akun R2 | ⬜ Belum |
| 10 | Notifikasi ke layar HP | Proyek Firebase, HP asli | ⬜ Belum |
| 11 | Alamat toko `nama.bantuumkm.id` | Izin mengubah Caddy, DNS, dan sertifikat | ⬜ Belum |
| 12 | Aplikasi Android siap rilis | HP asli, printer asli, akun Play Store | ⬜ Belum |

## Menunggu pihak lain, jangan dibuat tebakan
Kode email (kunci Resend), kode WA (nomor khusus), pembayaran asli (Midtrans atau SumoPod), uang pembeli langsung ke usaha (Midtrans dan DOKU), kurir (Biteship), iPhone (Mac dan akun Apple), WA resmi, NIB, PSE, dan orang hukum.

AI penjawab WA dinyalakan dan dicoba pemilik di nomor asli, 30 Des 2026. Bahasanya, tanda mengetik, dan pengaturan jamnya sedang dibetulkan.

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
