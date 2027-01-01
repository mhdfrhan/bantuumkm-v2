# Persiapan layanan luar
Diperbarui 30 Des 2026. Sudah menyala: server dan domain, email, kode WA, R2, Firebase, dan NVIDIA. **Belum ada mitra bayar, kurir, atau pesan antar.** Yang mendaftar, membayar, dan menyetujui syarat adalah pemilik. Jangan kirim kunci lewat chat. Isi sendiri di `.env` lokal atau pengelola rahasia server. Contoh namanya ada di [.env.example](../../.env.example).

Tanda `–` berarti langkah itu tidak berlaku.

## Langkah pemilik berikutnya
Fitur di bawah ini tidak bisa jalan tanpa pihak luar. Kerjakan dari atas. Naskahnya tinggal disalin, tapi nama, nomor, persetujuan syarat, dan tombol kirim tetap di tangan pemilik.

| No | Langkah pemilik | Fitur yang terbuka | Yang kukerjakan sesudahnya |
|---|---|---|---|
| 1 | Putuskan daftar sebagai perorangan atau badan usaha. Boleh bertanya ke mitra sebagai perorangan dulu | Semua di bawah | Menyesuaikan naskahnya |
| 2 | **Dibalas Midtrans, minta data usaha (31 Des 2026). Jawaban pemilik belum dikirim.** [Naskah Midtrans](../rancangan/draf-pesan-partner.md#midtrans) | QRIS otomatis atas nama usaha, dan bayar di toko online | Mencocokkan jawabannya dengan syarat kita |
| 3 | **Terkirim, tunggu balasan.** Merchant DOKU dan [formulir sales](../rancangan/draf-pesan-partner.md#doku) | Sama, jadi pembanding | Sama |
| 4 | **Terkirim, tunggu balasan.** [Naskah GoFood](../rancangan/draf-pesan-partner.md#gofood) dan [naskah Grab](../rancangan/draf-pesan-partner.md#grab) | Pesanan GoFood dan GrabFood masuk ke kasir | Rencana sambungan dan usulan harga fitur tambahannya |
| 5 | Hubungi Biteship lewat [tim sales](https://biteship.com/id/hubungi-sales), pertanyaannya di [rencana partnership](../rancangan/rencana-partnership.md#yang-ditanyakan-ke-gelombang-1) | Ongkir, kurir, dan resi otomatis | Mencoba sambungan yang sudah ada dengan akun asli |
| 6 | Urus NIB, lalu PSE lewat OSS | Syarat Meta dan mitra lain | Menyiapkan jawaban isiannya |
| 7 | Buat akun Play Store, lihat [rencana rilis](../rancangan/rencana-rilis-android.md) | Aplikasi bisa diunduh umum | Kemasan dan isian toko |
| 8 | Verifikasi bisnis di Meta | WA dari nomor tiap usaha, pengingat booking | Menyambungkan sesudah disetujui |
| 9 | Buka "Charge fee to customer" di SumoPod, matikan, lalu isi alamat kabar bayarnya | Bayar langganan sungguhan | Uji satu pembayaran kecil bersama |

Marketplace (Shopee, Tokopedia, TikTok Shop) dan ShopeeFood tetap ditahan, alasannya di [rencana partnership](../rancangan/rencana-partnership.md).

## Alamat situs dan proxy
- [x] Alamat situs, dashboard, dan server sudah jalan di `bantuumkm.id`. Formulir kontak belum dites dari situs asli
- [ ] Layar dapur dicoba di server asli: pesanan harus muncul sendiri tanpa dimuat ulang. Setelan Caddy-nya sudah ada, hasilnya belum dilihat.

## A. Authentication

### Kode lewat WA (D01)
Alur dan alasannya di [rencana lupa sandi WA](../rancangan/rencana-lupa-sandi-wa.md).
- [x] Pilih layanan: GOWA dulu, pindah ke WhatsApp resmi nanti
- [x] Uji gagal dengan GOWA tiruan: kode salah, kedaluwarsa, dikirim berulang, nomor lain, tanda tangan palsu, dan nomor diblokir
- [x] Nomor khusus kode sudah ada, 30 Des 2026. HP-nya harus selalu aktif
- [x] Nomor kedua buat WhatsApp Business siap, kata pemilik 31 Des 2026. Dipisah, supaya obrolan pelanggan tetap jalan kalau nomor kode diblokir
- [x] GOWA dipasang sendiri buat BantuUMKM dengan `sudo bantuumkm wa-pasang`, 30 Des 2026, isian `GOWA_*` dan kabarnya terisi sendiri
- [x] Variabel lingkungan: `GOWA_URL`, `GOWA_USER`, `GOWA_PASSWORD`, `GOWA_WEBHOOK_SECRET`. Rahasia webhook di GOWA sama dengan yang terakhir
- [x] GOWA mengirim kabar `message`, `device.temporary_ban`, `device.reachout_timelock`, `device.logged_out`, `device.disconnected`, dan `device.connected` ke `/v1/webhooks/whatsapp`
- [x] Nomor disambungkan dari admin, 30 Des 2026
- [x] Kode lewat WA menyala dengan nomor asli, 30 Des 2026
- [x] Kode dites ke nomor yang belum pernah mengobrol, kata pemilik 31 Des 2026
- [ ] Nomor WhatsApp Business dan jam balasnya diisi di admin, Pengaturan. Halaman Kontak masih kosong, 31 Des 2026
- [ ] Mulai daftar WhatsApp resmi

### Google (D07)
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- [ ] Sandbox
- [ ] API
- [ ] Variabel lingkungan: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- – Webhook
- [ ] Uji sukses: akun lama tersambung
- [ ] Uji gagal: email belum terbukti, state salah
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

### Kunci server (T01-C)
- – Daftar akun
- [x] Pilih pengelola rahasia di server Berkas rahasia di server, diurus perintah `bantuumkm`
- [x] Buat 32 byte acak dalam base64, sekali saja, lalu simpan salinannya terpisah dari cadangan database Dibuat waktu memasang, salinannya di dua tempat kata pemilik 30 Des 2026
- [x] Variabel lingkungan: `SECRET_KEY`
- [x] Uji sukses: autentikator dan email terkunci bisa dibuka lagi (sementara, lokal)
- [ ] Uji gagal: kunci salah membuat server menolak, bukan melewati
- [x] Produksi. Kalau kuncinya hilang, semua orang harus memasang ulang autentikatornya

## B. Payment

### Langganan BantuUMKM, SumoPod dan Midtrans (D05)
Dua-duanya sudah jalan di mode uji, dipilih di admin. Yang tersisa di akhir:
- [ ] SumoPod: webhook ke alamat server ditambah `/v1/webhooks/payments/sumopod`. **Wajib**, karena SumoPod tidak bisa ditanya
- [ ] SumoPod: "Charge fee to customer" di akunnya **dimatikan**, karena biayanya ditanggung BantuUMKM ([0018](../decisions/0018-biaya-qris-ditanggung-sendiri.md)). Selama masih nyala, server menolak membuka QRIS SumoPod
- [ ] SumoPod: cocokkan bentuk kabar bayar aslinya sesudah setelan itu mati. Yang diuji sekarang baru kabar tiruan
- [ ] SumoPod: pasang `SUMOPOD_API_KEY`, `SUMOPOD_SIGNATURE_KEY`, `SUMOPOD_MODE=live` di server
- [ ] Midtrans: pakai akun BantuUMKM sendiri. Kunci uji yang lama milik proyek lain dan sudah diganti, kata pemilik 31 Des 2026
- [ ] Satu pembayaran kecil sungguhan per penyedia, browser ditutup sebelum lunas, lalu cocokkan tab Untung dengan laporan penyedianya
- [ ] Daftar akun di Midtrans atas nama usaha BantuUMKM
- [x] Pilih layanan: Midtrans, tampilan bayarnya Snap (24 Des 2026)
- [ ] Verifikasi akun: siapkan data usaha, rekening penerima, dan alamat situs. Syarat pastinya cek di Midtrans waktu mendaftar
- [ ] Sandbox: ambil kunci mode percobaan dulu
- [ ] Nyalakan cara bayar yang dipakai: QRIS, transfer bank, GoPay, kartu
- [ ] API
- [ ] Variabel lingkungan: `MIDTRANS_SERVER_KEY`, `MIDTRANS_SIGNATURE_KEY`, `MIDTRANS_MODE=live`. Cuma boleh ada di server
- [ ] Ambil Signature Secret Key di pengaturan Midtrans. Sejak 28 Okt 2026 kunci tanda tangan ini terpisah dari Server Key. Dipasang di `MIDTRANS_SIGNATURE_KEY`
- [ ] Webhook: isi alamat pemberitahuan pembayaran di pengaturan Midtrans, yaitu alamat server ditambah `/v1/webhooks/payments/midtrans`. Penerimanya sudah jadi, nama `midtrans` baru dinyalakan di Fase 9
- [x] Keputusan: biaya transaksi ditanggung BantuUMKM (26 Des 2026)
- [ ] Keputusan: pajak dan aturan uang balik
- [ ] Uji sukses: invoice jadi lunas dari webhook
- [ ] Uji gagal: tanda tangan salah, nominal beda, dobel, terlambat
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

### QRIS pedagang (D06)
Calonnya **DOKU dan Midtrans**, dua-duanya didaftarkan. Pertanyaan yang harus dijawab mereka dulu ada di [rencana bisnis](../rancangan/rencana-bisnis.md).
- [x] DOKU: akun merchant didaftarkan, data dikirim 30 Des 2026. Sedang diperiksa DOKU, katanya paling lama 2 hari kerja
- [x] DOKU: formulir sales dikirim pemilik 30 Des 2026, pilihan Platform / Aggregator. Menunggu dihubungi
- [x] Midtrans: pesan dikirim, menanyakan syarat jadi Partner dan nama yang tampil di QRIS (kata pemilik 31 Des 2026). Menunggu dijawab
- [ ] Daftar akun
- [x] Pilih layanan: DOKU dan Midtrans (26 Des 2026)
- [ ] Verifikasi akun
- [ ] Sandbox
- [ ] API
- [ ] Variabel lingkungan: `MERCHANT_PAY_KEY`, `MERCHANT_PAY_WEBHOOK_SECRET`
- [ ] Webhook
- [ ] Uji sukses: satu pesanan lunas sekali
- [ ] Uji gagal: webhook masuk jalur platform, akun pedagang lain
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

## C. Communication

### Email (D04)
**Menerima dulu, gratis, lewat Cloudflare Email Routing.** Dikerjakan pemilik, diminta diingatkan 29 Des 2026. Semuanya diteruskan ke kotak surat pemilik. Alamat kotak suratnya jangan ditulis di repo.
- [x] `halo@bantuumkm.id` buat umum dan kontak di situs
- [x] `bantuan@bantuumkm.id` buat pelanggan yang butuh ditolong
- [x] `tagihan@bantuumkm.id` buat pembayaran dan uang balik
- [x] `kerjasama@bantuumkm.id` buat mendaftar ke Midtrans, DOKU, Meta, dan lainnya
- [x] `privasi@bantuumkm.id` buat permintaan soal data pribadi
- [ ] Kirim surat percobaan ke `tagihan@` dan `privasi@`, lalu isi kontaknya di admin, Pengaturan. `halo@`, `bantuan@`, dan `kerjasama@` sudah terbukti menerima, 30 Des 2026

Email Routing cuma menerima. Membalas atas nama alamat itu, dan mengirim kode, butuh pengirim di bawah.

- [x] Domain dan akun Resend, 30 Des 2026
- [x] Pilih layanan: Resend, paket gratis, 30 Des 2026
- [x] Resend: tambah domain `bantuumkm.id`. Penerimaan surat (receiving), pelacak buka, dan pelacak klik dibiarkan mati
- [x] DNS jenis TXT bernama `_dmarc`, terlihat 30 Des 2026
- [x] Alamat `kode@` di Email Routing, supaya balasan orang ke surat kode tidak mental 30 Des 2026
- [x] Halaman Privasi menyebut Resend, sebelum dinyalakan
- [x] Kunci API diketik sendiri lewat `sudo bantuumkm email-pasang`, 30 Des 2026. Kunci lama yang pernah masuk chat sudah dihapus, kata pemilik 31 Des 2026
- – Sandbox
- [x] Variabel lingkungan: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, terisi sendiri oleh `email-pasang`
- [x] Kirim ke Gmail sungguhan masuk kotak utama, 30 Des 2026. Tulisan SPF, DKIM, dan DMARC lolos belum dilihat
- [x] Pengirim yang mengosongkan `mail_outbox`, dibuat 30 Des 2026. Kode cek email, kode lupa sandi, dan kabar perubahan akun sudah menunggu di sana sejak Fase 2
- [ ] Webhook
- [x] Uji sukses: kode lupa sandi sampai dan pemilik berhasil masuk, 30 Des 2026
- [ ] Uji gagal: alamat salah, penyedia mati
- [ ] Uji keamanan
- [x] Produksi
- [ ] Pemantauan

### WhatsApp (D03)
Tiap usaha memakai nomornya sendiri dan membayar langsung ke Meta. BantuUMKM jadi Tech Provider.
- [ ] Verifikasi bisnis BantuUMKM di Meta, lalu daftar Tech Provider
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- [ ] Sandbox
- [ ] API
- [ ] Variabel lingkungan: `WA_ACCESS_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_APP_SECRET`
- [ ] Webhook
- [ ] Uji sukses: pesan dengan izin terkirim
- [ ] Uji gagal: izin ditarik, kuota habis, templat ditolak
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

### Notifikasi HP dan web (D15)
Rencananya di [notifikasi](../rancangan/notifikasi.md), keputusannya [0036](../decisions/0036-notifikasi-hp.md). Yang dikerjakan sekarang cuma Android.
- [x] Setujui syarat Firebase dengan akun BantuUMKM, 30 Des 2026
- [x] Proyek Firebase `bantuumkm-aa68f` dan aplikasi Android `id.bantuumkm.kasir` di dalamnya, 30 Des 2026
- [x] `google-services.json` ditaruh di `apps/mobile/`. Tidak masuk Git
- [x] Akun layanan khusus, perannya cuma Firebase Cloud Messaging API Admin
- [x] Berkas kuncinya dialirkan ke `notif-pasang`, 30 Des 2026
- [x] Berkas kunci di komputer pemilik dihapus Kata pemilik 31 Des 2026, dan tidak ditemukan di Downloads atau Desktop
- [ ] Menyusul buat web: kunci VAPID
- [ ] iPhone, kalau jadi: akun Apple Developer dan kunci APNs
- [x] Pilih layanan Firebase Cloud Messaging
- [x] Verifikasi akun
- – Sandbox
- [x] API
- [x] Variabel lingkungan: `PUSH_ACCOUNT`
- – Webhook
- [x] Uji sukses: notifikasi sampai ke HP asli, 30 Des 2026
- [ ] Uji gagal: aplikasinya dihapus dari HP, lalu pendaftarannya hilang. Dengan Google tiruan sudah lolos
- [ ] Uji keamanan
- [x] Produksi Android. Notifikasi toko di aplikasi terbaru belum dicoba
- [ ] Pemantauan

## D. AI Services

### NVIDIA NIM (D08)
- [x] Daftar akun
- [x] Pilih layanan
- [ ] Verifikasi akun
- [ ] Sandbox
- [x] API
- [x] Variabel lingkungan: `NVIDIA_API_KEY` terisi di server. Kuncinya masih kunci uji, ganti sebelum rilis
- [ ] Kalau pindah penyedia (misalnya OpenAI): isi `AI_BASE_URL` dan `AI_API_KEY`, lalu nama modelnya di admin bagian Sistem. Harus dicoba dulu, karena belum pernah diuji dengan penyedia selain NVIDIA
- – Webhook
- [ ] Uji isi otomatis dengan model asli: barang, belanja, meja
- [ ] Uji sukses: 16 contoh cerita tepat
- [ ] Uji gagal: lambat, jawaban tak sah, perintah tersembunyi
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

## E. Logistics

### Kurir (D09)
Calonnya **Biteship**.
- [ ] Tanya apakah tiap usaha boleh memakai akunnya sendiri lewat BantuUMKM
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- [ ] Sandbox
- [ ] API
- [x] Variabel lingkungan: `TOKO_KURIR=biteship`. Kuncinya milik tiap usaha
- [ ] Webhook
- [ ] Uji sukses: tarif, pesan, lacak
- [ ] Uji gagal: berat berubah, tidak menjawab, dipesan dua kali
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

### Pesan antar, GoFood dan GrabFood
Alasannya di [rencana partnership](../rancangan/rencana-partnership.md#5-gofood-grabfood-shopeefood). Kodenya belum dibuat, menunggu jawaban mereka.
- [x] GoFood: formulir dikirim pemilik 30 Des 2026, minta jadi GoBiz Partner. Menunggu dihubungi
- [x] Grab: formulir dikirim, minta jadi mitra kasir GrabFood (kata pemilik 31 Des 2026). Menunggu dihubungi
- [ ] Biaya dan syarat keduanya jelas, lalu harga fitur tambahannya diputuskan pemilik

## F. Infrastructure

### PostgreSQL (T01-A)
- – Daftar akun
- [x] Pilih layanan: PostgreSQL 18.7 di server sendiri
- – Verifikasi akun
- – Sandbox
- [x] API
- [x] Jalankan `infrastructure/db/roles.sql` sebagai admin sebelum migrasi, dan ulangi tiap ada kategori baru. Database yang dibuat sebelum 25 Des 2026 juga perlu diulangi, karena ada akun `bantu_billing`, `bantu_admin`, dan `bantu_backup` Dijalankan sendiri waktu memasang
- [x] Variabel lingkungan: `DATABASE_URL`, `MIGRATE_DATABASE_URL`
- – Webhook
- [x] Uji sukses: migrasi dan tes isolasi lulus (sementara, lokal)
- [x] Uji gagal: role runtime mencoba menembus RLS (sementara, lokal)
- [ ] Uji keamanan
- [x] Produksi Sejak 28 Des 2026, migrasi sampai 00066
- [ ] Pemantauan

### Penyimpanan berkas (D10)
Programnya sudah dibuat dan diuji dengan R2 tiruan, 30 Des 2026 ([0035](../decisions/0035-foto-di-r2.md)). Sudah terpasang di server.
- [x] Daftar akun Cloudflare
- [x] Pilih layanan: Cloudflare R2
- [x] Verifikasi akun
- – Sandbox
- [x] API
- [x] Buat ember khusus foto, tertutup, terpisah dari ember cadangan, tanpa aturan kunci (bucket lock)
- [x] Di ember itu pasang aturan buang 31 hari (Object lifecycle rules) untuk awalan `absen/`
- [x] Buat kunci API R2 jenis "Object Read & Write" khusus ember itu, bukan yang dipakai cadangan
- [x] Di server: `sudo bantuumkm foto-pasang`, lalu ketik sendiri. Jangan lewat chat
- [x] Variabel lingkungan: `FOTO_R2_URL`, `FOTO_R2_BUCKET`, `FOTO_R2_ID`, `FOTO_R2_SECRET`, terisi sendiri oleh perintahnya
- – Webhook
- [x] Uji sukses: foto toko diunggah, pindah ke R2, dan tampil di toko percobaan, 30 Des 2026
- [ ] Uji sukses: satu foto absen asli. Belum ada absen sama sekali di server, 31 Des 2026
- [ ] Uji gagal: tautan kedaluwarsa, usaha lain
- [ ] Uji keamanan
- [x] Produksi
- [ ] Pemantauan

### Redis (D11)
- [ ] Daftar akun
- [ ] Pilih layanan
- – Verifikasi akun
- – Sandbox
- [ ] API
- [ ] Variabel lingkungan: `REDIS_URL`
- – Webhook
- [ ] Uji sukses: hanya bila perlu
- [ ] Uji gagal: Redis mati, sistem tetap jalan
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

### Cadangan (D14)
Tombol dan jadwalnya sudah jalan dari admin, menu Server. Tersambung ke R2 asli 30 Des 2026.
- [x] Daftar akun Cloudflare
- [x] Pilih layanan: Cloudflare R2 (pemilik, 25 Des 2026)
- [x] Verifikasi akun
- – Sandbox
- [x] Buat bucket privat
- [x] Di bucket itu pasang aturan kunci 30 hari (Bucket lock rules) dan aturan buang 90 hari (Object lifecycle rules)
- [x] Buat kunci API R2 jenis "Object Read & Write" khusus bucket itu, bukan yang Admin
- [x] Di server: `sudo bantuumkm cadangan-pasang`, lalu ketik alamat S3, nama bucket, dan kuncinya sendiri. Jangan lewat chat
- [x] Variabel lingkungan yang sudah dipakai: `BACKUP_DATABASE_URL`, `BACKUP_KEY`, `BACKUP_DIR`. Untuk R2: `BACKUP_R2_URL`, `BACKUP_R2_BUCKET`, `BACKUP_R2_ID`, `BACKUP_R2_SECRET`
- [x] `BACKUP_KEY` beda dari `SECRET_KEY`. Simpan salinan keduanya di luar server, terpisah dari cadangannya. Tanpa `BACKUP_KEY` cadangan tidak bisa dibuka, dan tanpa `SECRET_KEY` autentikator semua orang harus dipasang ulang
- – Webhook
- [x] Uji sukses: pulih di tempat kosong (sementara, lokal)
- [x] Uji gagal: cadangan rusak dan kunci salah (sementara, lokal)
- [ ] Uji keamanan
- [x] Produksi Kiriman terjadwal pertama berhasil 31 Des 2026 jam 02.00 WIB
- [x] Pemantauan Cadangan yang gagal atau telat dikabarkan ke tim

### Server admin (ADM-01)
- – Daftar akun
- [x] Beri kata sandi sendiri untuk akun database `bantu_admin` dan `bantu_backup` Dibuat acak waktu memasang
- [x] Alamat sendiri untuk admin dan server admin, terpisah dari dashboard
- [x] Variabel lingkungan: `ADMIN_DATABASE_URL`, `ADMIN_LISTEN_ADDR`, `ADMIN_ORIGINS`, `NEXT_PUBLIC_ALAMAT_API_ADMIN`
- – Batasi jaringannya. Dibatalkan pemilik, lihat [0033](../decisions/0033-admin-dari-mana-saja.md)
- [x] Buat Admin Utama pertama dengan `cmd/admin buat <email> <nama>` Baru satu orang, sebaiknya dua
- [x] Produksi
- [x] Pemantauan Menu Server, dan kabar ke tim lewat email. Suratnya belum dilihat pemilik

## G. Monitoring

### Error dan peringatan (D12)
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- – Sandbox
- [ ] API
- [ ] Variabel lingkungan: `ERROR_MONITOR_DSN`
- – Webhook
- [ ] Uji sukses: error uji muncul
- [ ] Uji gagal: data pribadi tidak ikut terkirim
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

## H. Hardware

### Printer, scanner, laci, timbangan (D16)
- – Daftar akun
- [ ] Pilih layanan
- – Verifikasi akun
- – Sandbox
- [ ] API
- – Variabel lingkungan
- – Webhook
- [ ] Uji sukses: cetak dan pindai di alat asli
- [ ] Uji gagal: kertas habis, koneksi putus, cetak ulang
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

## I. Production Deployment
Berkas dan langkah memasangnya ada di [infrastructure/server](../../infrastructure/server/README.md). Alamat dan akun database di bagian F diisi sendiri oleh perintahnya.

### Domain, HTTPS, server (D13)
- [x] Daftar akun
- [x] Pilih layanan
- [x] Verifikasi akun
- – Sandbox
- – API
- [x] Variabel lingkungan: alamatnya disusun sendiri dari `DOMAIN` di berkas rahasia server
- – Webhook
- [ ] Uji sukses: staging lalu produksi
- [x] Uji gagal: kembali ke versi lama. Dicoba di uji pemasangan, belum pernah di server asli
- [ ] Uji keamanan
- [x] Produksi 28 Des 2026
- [x] Pemantauan Menu Server dan kabar ke tim, dari dalam server sendiri. Kalau servernya mati total, belum ada yang mengabari dari luar

## Alat di komputer pengembang
| Alat | Status | Untuk |
|---|---|---|
| Go 1.27.5 | Ada | Server |
| Node 26, Python 3 | Ada | Tampilan, pemeriksa |
| PostgreSQL 18.3 sementara | Ada, khusus uji. Database tetap belum ada | Membuktikan isolasi data |
| gcc 64-bit | Belum ada | `go test -race`, bisa lewat CI |
| Docker | Belum ada | Menjalankan paket lengkap, belum wajib |
