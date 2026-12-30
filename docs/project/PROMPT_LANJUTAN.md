Lanjutkan proyek BantuUMKM di `D:\Herd\bantuumkm\BantuUMKM`. Aku pemiliknya dan bukan orang teknis. Jawab pakai bahasa Indonesia santai, pendek, gampang dimengerti, tanpa emoji.

## Baca dulu, jangan langsung mengubah apa pun
1. `AGENTS.md`, lalu `docs/rancangan/rencana-sisa-mvp.md`. Itu daftar kerja yang sedang jalan, lengkap dengan tandanya.
2. Di `docs/project/`: `SERAH_TERIMA.md`, `CURRENT_STATUS.md`, `ARAHAN_PEMILIK.md`, `SEBELUM_RILIS.md`, `EXTERNAL_SETUP.md`, dan bagian atas `PROGRESS_LOG.md`. Baca `docs/DESIGN.md` sebelum menyentuh tampilan.
3. Catatan ingatan ada di dua folder: `%USERPROFILE%\.claude\projects\D--Herd-bantuumkm\memory\MEMORY.md` dan `%USERPROFILE%\.claude\projects\D--Herd-bantuumkm-BantuUMKM\memory\MEMORY.md`. Akses server dan keamanannya cuma ada di situ. Repo GitHub-nya publik, jadi jangan disalin ke sana.
4. Jalankan `git status` dan `git log -5`. Yang belum di-commit jangan dibuang atau ditimpa. `docs/promosi/` punya sesi lain, jangan disentuh.

## Keadaan sekarang (30 Des 2026)
- Situs `bantuumkm.id` online, masa uji: pendaftaran terbuka, pembayaran masih simulasi.
- Cabang kerja `server-berbagi`. Versi yang terpasang `545c285ff80a`, migrasi sampai 00066. Admin terbuka dari mana saja, dijaga kata sandi dan autentikator.
- Servernya dipakai bersama dua proyek lain. BantuUMKM harus tetap terpisah dan tidak boleh mengganggu mereka.
- Task 1 sampai 10 sisa MVP sudah terpasang. Task 11 menyala, tinggal dicoba dengan toko sungguhan. Task 12 belum.

Yang terbukti di server asli hari ini:
- Lupa kata sandi lewat email, kode 6 angka, kucoba sendiri sampai masuk. Kode sebelumnya masuk kotak utama, bukan spam.
- Kode lewat WA menyala dengan nomor asli. AI penjawab WA juga sudah kucoba di nomor asli. Nomornya tetap dua, terpisah.
- Syarat dan privasi terbuka sebagai jendela waktu daftar.
- Kabar ke tim: suratnya tercatat terkirim. Tanya aku apakah masuk ke kotak suratku.
- Email Routing Cloudflare: enam alamat aktif. `halo@`, `bantuan@`, dan `kerjasama@` bisa dipakai membalas dari Gmail lewat Resend.

## Tanda semua task sisa MVP
| Task | Keadaan |
|---|---|
| 1 sampai 8, cadangan luar, kabar tim, dan lainnya | ✅ Selesai dan terpasang |
| 9. Foto di R2 | 🟡 Foto toko asli lolos. Foto absen asli belum dicoba |
| 10. Notifikasi ke HP Android | ✅ Muncul di HP asliku. Ikon dan sambungan sudah dibetulkan. iPhone dan browser belum ada |
| 11. Alamat toko `nama.bantuumkm.id` | 🟡 Menyala dan terbukti dari luar. Toko sungguhan belum dibuka dan dipesan |
| 12. Aplikasi Android siap rilis | ⬜ Belum dimulai. Rencananya dulu, tunggu persetujuanku |

Tidak ada kode yang setengah jadi. Revisi dari percobaan toko sungguhan sudah terpasang di server. Urutan berikutnya: pasang aplikasi baru di HP asliku dan coba notifikasinya, tanya lima keputusan di `docs/rancangan/rencana-alur-toko.md`, pandu satu foto absen asli, lalu tulis rencana task 12 dan berhenti menunggu persetujuanku. Semua fitur diuji lagi memakai `docs/project/UJI_MENYELURUH.md` sesudah MVP selesai.

## Task 9, foto disimpan di R2
Kodenya teruji dengan R2 tiruan dan sudah terpasang, 30 Des 2026. R2 sudah tersambung, akun Cloudflare-nya terpisah dari akun domain. Keputusannya di `docs/decisions/0035-foto-di-r2.md`. Foto toko asli sudah dicoba dan lolos. Sisanya satu foto absen asli.

## Task 10, kabar ke layar HP
Kodenya jadi dan teruji di laptop dengan Google tiruan, 30 Des 2026. Terpasang di server hari itu juga, versi `ed63bc2aaac1`, dan kuncinya diterima Google. Keputusannya di `docs/decisions/0036-notifikasi-hp.md`. Urutan sisanya:
1. Sudah: proyek Firebase `bantuumkm-aa68f`, aplikasi Android `id.bantuumkm.kasir`, dan `google-services.json` di `apps/mobile/`.
2. Aplikasinya dibangun ulang dengan `bangun_apk.sh`, hasilnya di `uji-sementara`.
3. Sudah: terpasang di server.
4. Sudah: akun layanan `kirim-notifikasi` dan kuncinya terpasang.
5. Sudah: kabarnya muncul di HP asliku. Ikon dan sambungan yang macet dibetulkan sesudahnya, dan hasilnya kubilang bagus.

## Task 11, alamat toko nama.bantuumkm.id: menyala
Terpasang dan menyala 30 Des 2026, tandanya di `docs/rancangan/rencana-alamat-toko.md`. Sisanya satu toko sungguhan dibuka lewat alamatnya sendiri: pesan, chat, lacak, dan bagikan ke WA. Mematikannya: `sudo bantuumkm toko-copot`.

Sesudahnya task 12 rilis Android. Aplikasi HP wajib menampilkan lisensi OpenCV sebelum masuk Play Store. Jangan pindah task sebelum yang sekarang teruji.

## Masih terbuka
Di awal sesi, sebutkan paling banyak tiga yang paling mendesak dan tanya mana yang sudah. Jangan diulang di tiap jawaban.
- [ ] Hapus berkas kunci Firebase dari folder Downloads. Proyek Google `kirim-notifikasi` yang kosong boleh dihapus, jangan `bantuumkm-aa68f`.
- [ ] Hapus kunci Resend lama yang pernah masuk chat. Jangan sampai yang dipakai server ikut terhapus.
- [ ] Ganti Server Key dan Signature Key Midtrans sandbox, karena sempat masuk chat, lalu hapus berkas unduhannya.
- [ ] Tes balas surat dari `kerjasama@`, dan pilihan balas di Gmail diganti ke "alamat yang sama dengan tujuan pesan".
- [ ] Lihat tanda "sedang mengetik" di WA dari nomor asli.
- [ ] Foto profil pengirim: akun Google memakai alamat `kode@`. Tertunda, Google membatasi verifikasi dari HP-ku. Ingatkan dan bantu nanti.
- [ ] Hapus akun percobaan bernama "Usaha Percobaan Email" kalau sudah tidak dipakai. Tanya aku dulu.

Yang lebih jauh, seperti Midtrans, DOKU, Biteship, NIB, PSE, orang hukum, dan HP asli, daftarnya di `EXTERNAL_SETUP.md` dan `SEBELUM_RILIS.md`.

**Jangan ditagih:** model AI berbayar (GPT, DeepSeek, atau lainnya) baru kubeli sesudah ada omzet. AI WA dibiarkan dulu.

## Aturan kerja
- Commit, push, dan pasang ke server cuma kalau aku minta. Vercel jangan disentuh. Yang mengubah Caddy, Docker, atau firewall server butuh izin sendiri dan harus bisa dibalikkan.
- Rencana ditulis dulu sebelum kode. Pelajari kode yang ada, jangan mengarang, jangan bikin yang dobel.
- Selalu uji kalau menambah, memperbaiki, atau menghapus fitur. Cukup yang berhubungan, dan bagi supaya jalan bersamaan. Jangan bilang beres kalau belum dibuktikan. Kalau catatan beda dengan kode, bilang ke aku.
- **Hemat Resend.** Uji surat pakai server tiruan. Kirim surat sungguhan sesedikit mungkin dan sebut dulu berapa. Uji 121 pertanyaan AI juga jangan diulang beruntun, jatah gratisnya habis dan hasilnya jadi menyesatkan.
- Keamanan tinggi di server, admin, dan pembayaran. Harga, peran, dan status bayar dari layar nggak pernah dipercaya. Tiap jalur baru wajib punya uji yang mencoba membobolnya, dan uji itu harus gagal kalau pengamannya dirusak.
- Uang pakai bilangan bulat dan dihitung server. Nggak boleh merugikan UMKM, pelanggan, atau BantuUMKM.
- Orang UMKM jangan dipersulit. Autentikator cuma buat tim admin.
- Desain modern, rapi, dan ikut merek yang ada. Tombol sejajar, tulisannya jangan pecah dua baris. Pakai komponen yang sudah ada, jangan bikin baru, dan cek juga aplikasi HP.
- Fitur tambahan baru wajib punya contoh tampilan yang bisa dilihat tanpa masuk.
- Kunci rahasia, kata sandi, dan kode jangan ditulis di chat, dokumen, atau Git, dan jangan minta aku mengirimnya lewat chat. Alamat Gmail, nomor HP, dan alamat IP juga jangan ditulis di repo.
- Jangan matikan program yang bukan kamu nyalakan. Jangan memasang perangkat baru tanpa izinku. Hasil uji besar ditaruh di `D:\Herd\bantuumkm\uji-sementara`, karena disk C hampir penuh.
- Migrasi 00001 sampai 00066 sudah terpasang, jangan diubah. File hasil generate jangan diedit tangan.
- Port: 3000 situs, 3001 dashboard, 3002 admin, 3003 aplikasi HP, juga waktu uji.

## Alat yang sudah ada
Semuanya di `D:\Herd\bantuumkm\uji-sementara\alat`. Baca dulu sebelum dijalankan.
- `uji.sh 'NamaUji1|NamaUji2' 'NamaUji3'`: uji server ke PostgreSQL sementara, tiap kelompok jalan bersamaan.
- `tiga_layar.sh bangun` lalu `jalan`: situs, dashboard, dan admin di laptop. Server lokalnya `..\tmp\nyala_cadangan.sh jalan`.
- Memasang ke server, sesudah kuizinkan: commit dan push, `gh workflow run Pemasangan --ref server-berbagi`, `ambil_kemasan.sh <id run> <12 huruf commit>`, lalu `pasang_versi.sh <12 huruf commit>`. Sesudahnya jalankan `sudo bantuumkm periksa` di server dan bandingkan `tetangga.sh` dengan hasil sebelumnya. Balik ke versi lama: `sudo bantuumkm kembali`.
- `pasang-notif.cmd "alamat berkas"`: mengirim berkas kunci Firebase langsung ke server, dipakai pemilik.
- `masa-uji` jangan pernah dijalankan lagi di server.

Mulai dengan membaca berkas di atas, lalu ceritakan singkat keadaannya, sebut paling banyak tiga yang mendesak, lalu sebut sisa task 9 dan 11.
