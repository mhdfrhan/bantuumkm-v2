# Persiapan layanan luar
Diperbarui 24 Des 2026. **Belum ada satu pun yang didaftarkan atau diaktifkan.** Yang mendaftar, membayar, dan menyetujui syarat adalah pemilik. Jangan kirim kunci lewat chat. Isi sendiri di `.env` lokal atau pengelola rahasia server. Contoh namanya ada di [.env.example](../../.env.example).

Tanda `–` berarti langkah itu tidak berlaku.

**Urutan yang disarankan:** domain dan server (D13), email (D04), Midtrans (D05), cadangan (D14), penyimpanan berkas (D10), pemantauan (D12), lalu sisanya kalau fiturnya mau dibuka. Akun Midtrans bisa didaftarkan dari sekarang karena mode percobaannya tidak menunggu yang lain.

## A. Authentication

### OTP (D01)
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- [ ] Sandbox
- [ ] API
- [ ] Variabel lingkungan: `OTP_PROVIDER`
- [ ] Webhook
- [ ] Uji sukses: kode terkirim
- [ ] Uji gagal: kode salah, kedaluwarsa, dikirim berulang
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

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
- [ ] Pilih pengelola rahasia di server
- [ ] Buat 32 byte acak dalam base64, sekali saja, lalu simpan salinannya terpisah dari cadangan database
- [ ] Variabel lingkungan: `SECRET_KEY`
- [x] Uji sukses: autentikator dan email terkunci bisa dibuka lagi (sementara, lokal)
- [ ] Uji gagal: kunci salah membuat server menolak, bukan melewati
- [ ] Produksi. Kalau kuncinya hilang, semua orang harus memasang ulang autentikatornya

## B. Payment

### Langganan BantuUMKM, Midtrans (D05)
- [ ] Daftar akun di Midtrans atas nama usaha BantuUMKM
- [x] Pilih layanan: Midtrans, tampilan bayarnya Snap (24 Des 2026)
- [ ] Verifikasi akun: siapkan data usaha, rekening penerima, dan alamat situs. Syarat pastinya cek di Midtrans waktu mendaftar
- [ ] Sandbox: ambil kunci mode percobaan dulu
- [ ] Nyalakan cara bayar yang dipakai: QRIS, transfer bank, GoPay, kartu
- [ ] API
- [ ] Variabel lingkungan: `MIDTRANS_MERCHANT_ID`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_PRODUCTION`. Server Key cuma boleh ada di server
- [ ] Webhook: isi alamat pemberitahuan pembayaran di pengaturan Midtrans. Alamatnya diberikan setelah server jadi
- [ ] Keputusan: biaya transaksi ditanggung siapa, pajak, dan aturan uang balik
- [ ] Uji sukses: invoice jadi lunas dari webhook
- [ ] Uji gagal: tanda tangan salah, nominal beda, dobel, terlambat
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

### QRIS pedagang (D06)
- [ ] Daftar akun
- [ ] Pilih layanan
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
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- – Sandbox
- [ ] API
- [ ] Variabel lingkungan: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`
- [ ] Pasang pengirim yang mengosongkan `mail_outbox`. Kode cek email, kode lupa sandi, dan kabar perubahan akun sudah menunggu di sana sejak Fase 2
- [ ] Webhook
- [ ] Uji sukses: kode lupa sandi sampai
- [ ] Uji gagal: alamat salah, penyedia mati
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

### WhatsApp (D03)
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

### Notifikasi HP (D15)
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- – Sandbox
- [ ] API
- [ ] Variabel lingkungan: `PUSH_CREDENTIALS_FILE`
- – Webhook
- [ ] Uji sukses: notifikasi sampai
- [ ] Uji gagal: token dicabut
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

## D. AI Services

### NVIDIA NIM (D08)
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- [ ] Sandbox
- [ ] API
- [ ] Variabel lingkungan: `NVIDIA_API_KEY`, `NVIDIA_BASE_URL`
- – Webhook
- [ ] Uji sukses: 16 contoh cerita tepat
- [ ] Uji gagal: lambat, jawaban tak sah, perintah tersembunyi
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

## E. Logistics

### Kurir (D09)
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- [ ] Sandbox
- [ ] API
- [ ] Variabel lingkungan: `SHIPPING_API_KEY`, `SHIPPING_WEBHOOK_SECRET`
- [ ] Webhook
- [ ] Uji sukses: tarif, pesan, lacak
- [ ] Uji gagal: berat berubah, tidak menjawab, dipesan dua kali
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

## F. Infrastructure

### PostgreSQL (T01-A)
- – Daftar akun
- [ ] Pilih layanan PostgreSQL 16 ke atas. Harus boleh membuat akun database dan mencabut hak fungsi `set_config`
- – Verifikasi akun
- – Sandbox
- [ ] API
- [ ] Jalankan `infrastructure/db/roles.sql` sebagai admin sebelum migrasi, dan ulangi tiap ada kategori baru
- [ ] Variabel lingkungan: `DATABASE_URL`, `MIGRATE_DATABASE_URL`
- – Webhook
- [x] Uji sukses: migrasi dan tes isolasi lulus (sementara, lokal)
- [x] Uji gagal: role runtime mencoba menembus RLS (sementara, lokal)
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

### Penyimpanan berkas (D10)
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- – Sandbox
- [ ] API
- [ ] Variabel lingkungan: `STORAGE_ENDPOINT`, `STORAGE_KEY`, `STORAGE_SECRET`, `STORAGE_BUCKET`
- – Webhook
- [ ] Uji sukses: unggah dan unduh berizin
- [ ] Uji gagal: tautan kedaluwarsa, usaha lain
- [ ] Uji keamanan
- [ ] Produksi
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
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- – Sandbox
- – API
- [ ] Variabel lingkungan: `BACKUP_BUCKET`, `BACKUP_ENCRYPTION_KEY`
- – Webhook
- [ ] Uji sukses: pulih di tempat kosong
- [ ] Uji gagal: cadangan rusak
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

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

### Domain, HTTPS, server (D13)
- [ ] Daftar akun
- [ ] Pilih layanan
- [ ] Verifikasi akun
- – Sandbox
- – API
- [ ] Variabel lingkungan: `PUBLIC_WEB_URL`, `PUBLIC_DASHBOARD_URL`, `PUBLIC_API_URL`
- – Webhook
- [ ] Uji sukses: staging lalu produksi
- [ ] Uji gagal: kembali ke versi lama
- [ ] Uji keamanan
- [ ] Produksi
- [ ] Pemantauan

## Alat di komputer pengembang
| Alat | Status | Untuk |
|---|---|---|
| Go 1.27.5 | Ada | Server |
| Node 26, Python 3 | Ada | Tampilan, pemeriksa |
| PostgreSQL 18.3 sementara | Ada, khusus uji. Database tetap belum ada | Membuktikan isolasi data |
| gcc 64-bit | Belum ada | `go test -race`, bisa lewat CI |
| Docker | Belum ada | Menjalankan paket lengkap, belum wajib |
