Lanjutkan proyek BantuUMKM di `D:\Herd\bantuumkm\BantuUMKM`. Aku pemiliknya dan bukan orang teknis. Jawab pakai bahasa Indonesia santai, pendek, gampang dimengerti, tanpa emoji.

## Baca dulu, jangan langsung mengubah apa pun
1. `AGENTS.md`, `docs/project/SERAH_TERIMA.md`, `CURRENT_STATUS.md`, `ARAHAN_PEMILIK.md`, `SEBELUM_RILIS.md`, `EXTERNAL_SETUP.md` (semuanya di `docs/project/`), dan `docs/DESIGN.md` kalau menyentuh tampilan.
2. Catatan ingatan di `%USERPROFILE%\.claude\projects\D--Herd-bantuumkm-BantuUMKM\memory\MEMORY.md`. Akses server dan keamanannya cuma ada di situ. Repo GitHub-nya publik, jadi jangan disalin ke sana.
3. Jalankan `git status` dan `git log -5`. Yang belum di-commit jangan dibuang atau ditimpa. `docs/promosi/` punya sesi lain, jangan disentuh.

## Keadaan sekarang (29 Des 2026)
- Situs `bantuumkm.id` online, masa uji: pendaftaran terbuka, pembayaran masih simulasi.
- Cabang kerja `server-berbagi`. Yang terpasang di server sampai versi `e7b2e509d7ad`, migrasi 00061. Admin terbuka dari mana saja. Sisa MVP dan urutannya di [rencana ini](../rancangan/rencana-sisa-mvp.md).
- Server itu dipakai bersama dua proyek lain. BantuUMKM harus tetap terpisah dan jangan mengganggu mereka.

## Yang selesai hari ini
Sudah di GitHub dan terpasang:
- Toko online tiap usaha: 10 template, 13 modul, pesanan, kurir manual, chat, dan pengecekan toko di admin. Penjualannya masih ditutup.
- Template toko yang lebih modern, dengan mode gelap, menu, dan gerakan baru.
- Harga fitur tambahan yang nggak rugi, catatan pengeluaran, dan untung bersih di admin.
- Contoh tampilan semua fitur tambahan, penjelasan semua fitur di `docs/FITUR.md`, dan tulisan situs yang salah.

Sudah terpasang, **tapi belum bisa mengirim kode** sampai nomornya ada (migrasi 00055, keputusan 0029):
- Lupa kata sandi lewat WA memakai GoWA. Pelanggan yang mengirim pesan duluan, kita cuma membalas kode, supaya risiko diblokir kecil.
- Cek nomor WA di Akunku, dan bagian Nomor WA di admin, Pengaturan sistem.
- Cadangan yang jelas kalau WA mati, dan kode lewat email nggak ditawarkan selama pengirimnya belum ada.
- Bukti: 252 uji server lolos, dan dicoba di browser dengan GoWA tiruan. GoWA asli, nomor asli, dan HP asli belum.

## Yang dikerjakan berikutnya
Tanya aku dulu mau yang mana. Aku belum memilih dan belum menyetujui rencana email.
1. **Email, lalu daftar dan masuk lewat email atau WA.** Rencananya di `docs/rancangan/rencana-email-dan-daftar.md`. Daftar pakai email wajib mengisi nomor WA. Daftar pakai WA nggak wajib mengisi email, cukup diajak. Format 08, 62, dan +62 dirapikan otomatis. Kode jangan sampai gampang masuk spam.
2. **Alamat toko `nama.bantuumkm.id`.** Kodenya siap, tapi satu blok Caddy, DNS, dan sertifikatnya belum. Langkahnya di `infrastructure/server/README.md`. Jangan isi `TOKO_DOMAIN` sebelum tiga-tiganya siap.
3. **Lupa kata sandi lewat WA di server, ini yang didahulukan.** Email menyusul. Penghubungnya terpasang 30 Des 2026, dicopot dengan `sudo bantuumkm wa-copot`. Tinggal aku menyambungkan nomor khusus kode dari admin, lalu dicoba dan dinyalakan.
4. **AI penjawab WA: disetel paling akhir, bukan MVP.** Kodenya sudah terpasang dan saklarnya mati. Yang disiapkan dan langkah setup-nya di `DEFERRED_FEATURES.md`, D18. Jangan ditagih tiap sesi.

Terpasang 29 Des 2026, migrasi 00056 dan 00057: bantuan masuk dari tim, langsung masuk sesudah ganti sandi dan daftar, aplikasi HP tetap masuk, dan halaman Notifikasi yang dibetulkan. Kode lewat WA sudah dicoba dengan nomor asli.

## Ingatkan aku, ini harus kusetel atau kuurus sendiri
Di awal sesi, sebutkan paling banyak tiga yang paling mendesak dan tanya mana yang sudah. Jangan diulang di tiap jawaban.

**Cloudflare**
- [ ] DNS jenis A bernama `*` dan sertifikat asal `*.bantuumkm.id`, buat alamat toko. Tunggu blok Caddy-nya dibuat dulu.
- [x] Email Routing: `halo@`, `bantuan@`, `tagihan@`, `kerjasama@`, `privasi@` aktif sejak 30 Des 2026.
- [ ] Resend buat mengirim email, paket gratis dulu. Programnya sudah jadi, tinggal akun, DNS, dan kuncinya.
- [ ] R2 buat menyimpan foto.

**Nomor, kunci, dan admin**
- [ ] **Beli nomor khusus kode.** HP-nya harus selalu nyala, lalu disambungkan dari admin. Aku minta diingatkan.
- [ ] **Buat WhatsApp Business** di nomor lain, buat mengobrol dengan pelanggan. Aku minta diingatkan.
- [ ] Ganti kunci NVIDIA.
- [ ] Sisa pekerjaan keamanan server dan Cloudflare. Daftarnya cuma ada di catatan ingatan, jangan ditulis di repo.
- [ ] Isi kontak asli, modal asli, dan pengeluaran asli di admin.
- [ ] Buka penjualan "Katalog dan pesanan online" di admin, dan tentukan siapa yang mengecek toko baru.

**Kerja sama dan pendaftaran** (rinciannya di `docs/rancangan/rencana-partnership.md`)
- [ ] Midtrans dan DOKU, supaya uang pembeli langsung ke usaha. Drafnya di `docs/rancangan/draf-pesan-partner.md`. Tanya aku sudah dikirim atau belum.
- [ ] Biteship buat kurir otomatis.
- [ ] WhatsApp resmi dari Meta. Pindah dari GoWA waktu usaha aktif 50, ada peringatan pertama, atau WA mau dipakai buat nota.
- [ ] NIB, lalu tanda daftar PSE Komdigi (gratis).
- [ ] Orang hukum buat Syarat, privasi, toko online, dan Saldo.
- [ ] SumoPod: matikan "Charge fee to customer".
- [ ] Firebase buat notifikasi HP, dan akun Play Store serta App Store.
- [ ] Pemasok alat kasir, minimal tiga buat dibandingkan.

**Perlu dicoba dengan barang asli**
- [ ] HP Android, iPhone, dan printer struk. Aplikasi HP juga harus dibangun ulang.

## Aturan kerja
- Commit, push, dan pasang ke server cuma kalau aku minta. Vercel jangan disentuh.
- Rencana ditulis dulu sebelum kode. Satu tahap sampai selesai dan teruji, lalu berhenti. Pelajari kode yang ada, jangan mengarang, jangan bikin yang dobel.
- Keamanan tinggi di server, admin, dan pembayaran. Harga, peran, dan status bayar dari layar nggak pernah dipercaya. Tiap jalur baru wajib punya uji yang mencoba membobolnya.
- Uang pakai bilangan bulat dan dihitung server. Nggak boleh merugikan UMKM, pelanggan, atau BantuUMKM. Harga jangan mahal, dan jangan memaksa orang membeli semua fitur.
- Orang UMKM jangan dipersulit. Autentikator cuma buat tim admin.
- Desain modern, rapi, dan ikut merek yang ada. Tombol sejajar, tulisannya jangan pecah dua baris. Pakai komponen yang sudah ada, dan cek juga aplikasi HP.
- Fitur tambahan baru wajib punya contoh tampilan yang bisa dilihat tanpa masuk.
- Kunci rahasia jangan ditulis di chat, dokumen, atau Git, dan jangan minta aku mengirimnya lewat chat.
- Uji cukup yang berhubungan, dan bagi supaya jalan bersamaan. Jangan bilang beres kalau belum dibuktikan. Kalau catatan beda dengan kode, bilang ke aku.
- Jangan matikan program yang bukan kamu nyalakan. Jangan memasang perangkat baru tanpa izinku. Hasil uji besar ditaruh di `D:\Herd\bantuumkm\uji-sementara`, karena disk C hampir penuh.
- Migrasi 00001 sampai 00058 sudah terpasang, jangan diubah. File hasil generate jangan diedit tangan.

Alat bantu uji dan pemasangan dari sesi lama ada di `D:\Herd\bantuumkm\uji-sementara\alat`. Beberapa masih menunjuk folder lama, jadi baca dulu sebelum dijalankan.

Mulai dengan membaca berkas di atas, lalu ceritakan singkat keadaannya, ingatkan yang paling mendesak, dan tanya aku mau lanjut yang mana.
