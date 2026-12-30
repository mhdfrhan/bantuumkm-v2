# Fitur yang ditunda
Diperbarui 24 Des 2026. Status: PLANNED, DEFERRED, MOCK_ONLY, SANDBOX_READY, WAITING_CREDENTIALS, WAITING_PROVIDER, READY_FOR_ACTIVATION, PRODUCTION_READY.

**Aturan agent:** baca kolom “Ingatkan saat” di awal sesi. Kalau kondisinya terpenuhi, ingatkan pemilik dengan format di bagian bawah. Biaya belum diriset, jadi jangan menyebut angka.

| ID | Fitur | Status | Target | Menghambat produksi |
|---|---|---|---|---|
| D01 | Kode lewat WA buat lupa kata sandi. Daftar tetap tanpa kode | WAITING_CREDENTIALS, kodenya jadi | P5 | Ya, selama email (D04) juga belum ada |
| D02 | MFA pemilik dan passkey | DIBATALKAN untuk UMKM, lihat 0016 | - | Tidak |
| D03 | WhatsApp API | DEFERRED | P4 | Tidak |
| D04 | Email (SMTP) | MOCK_ONLY | P5 | Ya |
| D05 | Payment gateway langganan (SumoPod dan Midtrans) | PARTIAL, mode uji | P4 | Ya, untuk rilis berbayar |
| D06 | QRIS dinamis pedagang, termasuk bayar di toko online | WAITING_PROVIDER | P4 | Tidak |
| D07 | Masuk dengan Google | PLANNED | P4 | Tidak |
| D08 | AI pendaftaran dan ringkasan | PARTIAL, sudah dicoba dengan NVIDIA asli | P4 | Tidak, ada formulir biasa |
| D09 | Kurir (Biteship) | WAITING_CREDENTIALS | P4 | Tidak |
| D10 | Penyimpanan berkas | DEFERRED | P2 | Ya, kalau ada unggahan |
| D11 | Redis produksi | DEFERRED | P5 | Tidak |
| D12 | Pemantauan error | DEFERRED | P5 | Ya |
| D13 | Domain dan deployment | DEFERRED | P5 | Ya |
| D14 | Cadangan produksi | DEFERRED | P2 | Ya |
| D15 | Notifikasi HP | DEFERRED | P4 | Tidak |
| D16 | Printer, scanner, laci, timbangan | DEFERRED | P2 | Printer: ya untuk pilot kasir |
| D17 | Alur bulanan, sales keliling, titip jual, bahan pelanggan | TESTED, 28 Des 2026 | Sesudah T07-M | Tidak |
| D18 | AI penjawab WA dengan nomor asli | DEFERRED, kodenya terpasang dan saklarnya mati | Paling akhir, bukan MVP | Tidak |

## D01 · Kode lewat WA
- **Alasan ditunda:** Menunggu nomor WA khusus dari pemilik
- **Status:** WAITING_CREDENTIALS
- **Sudah siap:** Server, layar web dan aplikasi HP, pengaturan admin, dan uji bobol dengan GOWA tiruan
- **Belum tersedia:** Nomor khususnya. GOWA terpasang di server 30 Des 2026. Percobaan dengan nomor asli sudah di komputer, 29 Des 2026
- **Bergantung pada:** T01-D
- **Penyedia:** GOWA dulu, lalu WhatsApp resmi. Lihat [0029](../decisions/0029-kode-lewat-wa.md)
- **Variabel lingkungan:** `GOWA_URL`, `GOWA_USER`, `GOWA_PASSWORD`, `GOWA_WEBHOOK_SECRET`
- **Biaya:** GOWA tidak menagih per pesan. Yang resmi dihitung di [rencananya](../rancangan/rencana-lupa-sandi-wa.md)
- **Risiko:** GOWA bukan aplikasi resmi, nomornya bisa diblokir
- **Target fase:** P5
- **Ingatkan saat:** Usaha aktif sampai 50, ada peringatan pertama dari WhatsApp, atau WA mau dipakai buat nota
- **Menghambat produksi:** Ya, selama email (D04) juga belum ada. Yang lupa kata sandi tidak punya jalan lain

## D18 · AI penjawab WA
- **Alasan ditunda:** Keputusan pemilik 30 Des 2026: bukan MVP, disetel paling akhir. Yang penting lupa kata sandi
- **Status:** DEFERRED
- **Sudah siap:** Server, layar admin, halaman Privasi, dan uji bobol dengan nomor tiruan. Terpasang dengan saklar mati, jadi tidak mengganggu apa pun
- **Belum tersedia:** Nomor obrolan, dan percobaan dengan nomor asli
- **Bergantung pada:** GOWA milik BantuUMKM di server, sama dengan D01
- **Penyedia:** GOWA dulu, layanan AI. Lihat [0031](../decisions/0031-obrolan-wa-ai.md)
- **Risiko:** Nomornya bisa diblokir WhatsApp
- **Target fase:** Paling akhir
- **Ingatkan saat:** Yang lain sudah selesai, atau pemilik menanyakannya. Jangan ditagih tiap sesi
- **Menghambat produksi:** Tidak

**Yang disiapkan pemilik**
1. Satu nomor WA khusus obrolan, beda dari nomor kode dan nomor pribadi.
2. HP yang selalu nyala dan nyambung internet.
3. WhatsApp Business di HP itu, isi nama, foto, dan keterangan. Pakai chat biasa dulu beberapa hari.
4. Orang yang membalas kalau ada yang menulis "tim".
5. Bahan jawaban dibaca ulang di Tulisan, Jawaban AI.
6. Admin bisa dibuka dari internetnya pemilik.

**Langkah setup**
1. Pastikan GOWA jalan dan kunci AI terpasang.
2. Pengaturan sistem, WA obrolan: kecilkan jatah jadi 10 sehari, sambungkan lewat QR, tekan Coba nomornya, baru nyalakan.
3. Coba dari WA pribadi: tanya harga, tulis "tim", balas sendiri dari HP, matikan saklar, putuskan internet HP sebentar.
4. Buka ke sedikit orang sekitar seminggu. Lengkapi bahan dari daftar Belum terjawab.
5. Pindah ke layanan AI berbayar, naikkan jatah pelan-pelan, baru pajang nomornya di situs.

## D02 · MFA pemilik dan passkey
- **Alasan ditunda:** TOTP tidak butuh penyedia, passkey menyusul
- **Status:** PLANNED
- **Sudah siap:** Layar pasang MFA
- **Belum tersedia:** Server TOTP, passkey
- **Bergantung pada:** T01-C
- **Penyedia:** Tidak perlu untuk TOTP
- **Variabel lingkungan:** `MFA_ENCRYPTION_KEY`
- **Biaya:** Gratis
- **Risiko:** Tindakan sensitif tanpa pengaman kedua
- **Target fase:** P0 (TOTP), P5 (passkey)
- **Ingatkan saat:** Sebelum karyawan, ekspor, atau paket memakai data nyata
- **Menghambat produksi:** Ya

## D03 · WhatsApp API
- **Alasan ditunda:** Butuh akun usaha resmi dan biaya
- **Status:** DEFERRED
- **Sudah siap:** Rancangan izin dan kuota di v2
- **Belum tersedia:** Adapter, templat pesan, webhook
- **Bergantung pada:** T10
- **Penyedia:** WhatsApp Business Platform, langsung atau lewat mitra
- **Variabel lingkungan:** `WA_ACCESS_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_APP_SECRET`
- **Biaya:** Per pesan. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Nomor diblokir, pesan tanpa izin
- **Target fase:** P4
- **Ingatkan saat:** T06 selesai
- **Menghambat produksi:** Tidak

## D04 · Email (SMTP)
- **Alasan ditunda:** Dipakai untuk lupa sandi, ditunda ke akhir
- **Status:** MOCK_ONLY
- **Sudah siap:** Layar dan server lupa sandi, cek email, dan kabar perubahan akun. Suratnya menunggu terkunci di `mail_outbox`. Selama `EMAIL_PROVIDER` kosong, jalan email tidak ditawarkan. [Rencananya](../rancangan/rencana-email-dan-daftar.md)
- **Belum tersedia:** Akun pengirimnya. Programnya jadi 30 Des 2026, [keputusannya](../decisions/0032-pengirim-email.md)
- **Bergantung pada:** T01-D
- **Penyedia:** Belum dipilih
- **Variabel lingkungan:** `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`
- **Biaya:** Biasanya ada jatah gratis. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Akun tidak bisa dipulihkan
- **Target fase:** P5
- **Ingatkan saat:** T01-D selesai atau pilot dekat
- **Menghambat produksi:** Ya

## D05 · Payment gateway langganan
- **Alasan ditunda:** Menunggu server
- **Status:** MOCK_ONLY
- **Sudah siap:** Tagihan, hitungan harga, penerima kabar bayar, dan pemasangan hak di server, teruji dengan penyedia tiruan. Layarnya di dashboard sudah lewat server
- **Belum tersedia:** Kunci asli, webhook dari internet, dan tagihan otomatis. Mode uji SumoPod dan Midtrans sudah jalan, lihat 0015
- **Bergantung pada:** T06
- **Penyedia:** Midtrans, dipilih pemilik 24 Des 2026
- **Variabel lingkungan:** `MIDTRANS_MERCHANT_ID`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_PRODUCTION`, `PAYMENT_PROVIDER`, `PAYMENT_SIGNATURE_KEY`
- **Biaya:** Per transaksi. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Hak aktif tanpa bayar
- **Target fase:** P4
- **Ingatkan saat:** T06 selesai
- **Menghambat produksi:** Ya, untuk rilis berbayar

## D06 · QRIS dinamis pedagang
- **Alasan ditunda:** Uang pembeli harus masuk akun pedagang
- **Status:** WAITING_PROVIDER
- **Sudah siap:** Catat QRIS manual di layar kasir. Alur "Bayar di sini" di toko online, diuji dengan penyedia tiruan dan tersembunyi
- **Belum tersedia:** Intent, webhook merchant, pencocokan
- **Bergantung pada:** T03, T08
- **Penyedia:** Belum dipilih. Akunnya harus terpisah dari D05
- **Variabel lingkungan:** `MERCHANT_PAY_KEY`, `MERCHANT_PAY_WEBHOOK_SECRET`
- **Biaya:** Per transaksi. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Lunas palsu
- **Target fase:** P4
- **Ingatkan saat:** T03 dan T06 selesai
- **Menghambat produksi:** Tidak

## D07 · Masuk dengan Google
- **Alasan ditunda:** Bukan kebutuhan awal
- **Status:** PLANNED
- **Sudah siap:** ·
- **Belum tersedia:** Alur OAuth, penyatuan akun
- **Bergantung pada:** T01-B
- **Penyedia:** Google Identity
- **Variabel lingkungan:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **Biaya:** Gratis
- **Risiko:** Akun ganda atau tertukar
- **Target fase:** P4
- **Ingatkan saat:** Pemilik meminta atau banyak yang lupa sandi
- **Menghambat produksi:** Tidak

## D08 · AI pendaftaran dan ringkasan
- **Alasan ditunda:** Kunci lama harus diganti
- **Status:** MOCK_ONLY
- **Sudah siap:** Alur cerita, 16 contoh uji, urutan model. Penghubung server, model cadangan, dan batas pakai sudah ada lewat T07-L
- **Belum tersedia:** Kunci produksi, cek biaya dan ketentuan
- **Bergantung pada:** T02
- **Penyedia:** NVIDIA NIM
- **Variabel lingkungan:** `NVIDIA_API_KEY`, `NVIDIA_BASE_URL`
- **Biaya:** Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Biaya membengkak, data pribadi terkirim
- **Target fase:** P4
- **Ingatkan saat:** T02 selesai
- **Menghambat produksi:** Tidak, ada formulir biasa

## D09 · Kurir
- **Alasan ditunda:** Butuh akun, dan izin memakai akun milik banyak usaha
- **Status:** WAITING_CREDENTIALS
- **Sudah siap:** Sambungan Biteship buat ongkir dan pesan kurir di toko online, tersembunyi. Ditulis dari dokumentasinya, belum pernah dicoba ke layanan asli
- **Belum tersedia:** Bukti dari Biteship asli. Kabar statusnya sudah ada, dan selalu ditanya balik ke Biteship sebelum dipercaya
- **Bergantung pada:** T09
- **Penyedia:** Biteship
- **Variabel lingkungan:** `TOKO_KURIR=biteship`. Kuncinya diisi tiap usaha dan disimpan terkunci
- **Biaya:** Per kiriman. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Kurir dipesan dua kali
- **Target fase:** P4
- **Ingatkan saat:** T07 selesai
- **Menghambat produksi:** Tidak

## D10 · Penyimpanan berkas
- **Alasan ditunda:** Menunggu akun R2
- **Status:** DEFERRED
- **Sudah siap:** Foto absen dan foto besar toko, 30 Des 2026 ([0035](../decisions/0035-foto-di-r2.md))
- **Belum tersedia:** Bucket privat, tautan singkat, pindai berkas
- **Bergantung pada:** T03-A
- **Penyedia:** Penyimpanan yang cocok dengan S3
- **Variabel lingkungan:** `FOTO_R2_URL`, `FOTO_R2_BUCKET`, `FOTO_R2_ID`, `FOTO_R2_SECRET`
- **Biaya:** Per GB. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Berkas usaha bocor
- **Target fase:** P2
- **Ingatkan saat:** Foto barang atau ekspor dibuat
- **Menghambat produksi:** Ya, kalau ada unggahan

## D11 · Redis produksi
- **Alasan ditunda:** PostgreSQL cukup untuk awal
- **Status:** DEFERRED
- **Sudah siap:** Batas percobaan lewat PostgreSQL
- **Belum tersedia:** Cache atau antrean
- **Bergantung pada:** T11
- **Penyedia:** Redis atau yang cocok
- **Variabel lingkungan:** `REDIS_URL`
- **Biaya:** Per bulan
- **Risiko:** Rumit tanpa manfaat
- **Target fase:** P5
- **Ingatkan saat:** Uji beban menunjukkan perlu
- **Menghambat produksi:** Tidak

## D12 · Pemantauan error
- **Alasan ditunda:** Belum ada lingkungan daring
- **Status:** DEFERRED
- **Sudah siap:** Log terstruktur dan request ID
- **Belum tersedia:** Kirim error, peringatan
- **Bergantung pada:** T11
- **Penyedia:** Belum dipilih
- **Variabel lingkungan:** `ERROR_MONITOR_DSN`
- **Biaya:** Biasanya ada jatah gratis. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Gangguan tidak ketahuan
- **Target fase:** P5
- **Ingatkan saat:** Sebelum pilot
- **Menghambat produksi:** Ya

## D13 · Domain dan deployment
- **Alasan ditunda:** Belum siap dirilis
- **Status:** DEFERRED
- **Sudah siap:** Rancangan alamat terpisah
- **Belum tersedia:** Server, HTTPS, rahasia, staging
- **Bergantung pada:** OPS-01, T11
- **Penyedia:** Belum dipilih
- **Variabel lingkungan:** `PUBLIC_WEB_URL`, `PUBLIC_DASHBOARD_URL`, `PUBLIC_API_URL`
- **Biaya:** Domain per tahun, server per bulan. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Salah pasang rahasia
- **Target fase:** P5
- **Ingatkan saat:** P2 selesai
- **Menghambat produksi:** Ya

## D14 · Cadangan produksi
- **Alasan ditunda:** Belum ada data nyata
- **Status:** DEFERRED
- **Sudah siap:** Target di v2 docs/16
- **Belum tersedia:** Jadwal, lokasi terpisah, uji pulih
- **Bergantung pada:** OPS-04
- **Penyedia:** Ikut D10 atau D13
- **Variabel lingkungan:** `BACKUP_BUCKET`, `BACKUP_ENCRYPTION_KEY`
- **Biaya:** Per GB
- **Risiko:** Data pedagang hilang
- **Target fase:** P2
- **Ingatkan saat:** Sebelum satu pun data pelanggan nyata
- **Menghambat produksi:** Ya

## D15 · Notifikasi HP dan web
- **Alasan ditunda:** Menunggu dipasang, kunci akun layanan, dan HP asli
- **Status:** Kode buat aplikasi Android jadi dan teruji dengan Google tiruan, 30 Des 2026 ([0036](../decisions/0036-notifikasi-hp.md)). Belum terpasang di server
- **Sudah siap:** Riwayat, lonceng, pilihan per jenis, antrean kirim, pendaftaran dan pencabutan HP, dan pengirim FCM buat Android
- **Belum tersedia:** Kunci akun layanan di server, service worker dan PWA buat browser, APNs buat iPhone
- **Bergantung pada:** T05
- **Penyedia:** Firebase (FCM), pilihan pemilik 26 Des 2026
- **Variabel lingkungan:** `PUSH_ACCOUNT`, diisi `notif-pasang`
- **Biaya:** Gratis, dicek 30 Des 2026 di [halaman harga Firebase](https://firebase.google.com/pricing)
- **Risiko:** Data tampil di layar terkunci
- **Target fase:** P4
- **Ingatkan saat:** T05 selesai
- **Menghambat produksi:** Tidak

## D16 · Printer, scanner, laci, timbangan
- **Alasan ditunda:** Harus diuji di alat asli
- **Status:** DEFERRED
- **Sudah siap:** Daftar 16 perangkat dan 8 set, dan cetak ke printer Bluetooth dari aplikasi HP
- **Belum tersedia:** Uji di printer asli, laci dan timbangan, pemasok
- **Bergantung pada:** T05
- **Penyedia:** Belum dipilih
- **Variabel lingkungan:** ·
- **Biaya:** Beli alat uji. Belum dicek. Riset ke sumber resmi saat waktunya
- **Risiko:** Nota tidak tercetak
- **Target fase:** P2
- **Ingatkan saat:** T05 dimulai
- **Menghambat produksi:** Printer: ya untuk pilot kasir

## D17 · Alur usaha yang butuh bagian baru
**Selesai 28 Des 2026**, lihat [0024](../decisions/0024-pembenahan-sebelum-fase-9.md). Pengingat langganan ke luar aplikasi ikut Fase 9.
- **J8 dan R6:** tagihan tiap bulan, pengingat, dan berhenti langganan.
- **G5 dan P4:** stok yang dibawa sales atau dititip di warung, setoran, dan sisa yang balik.
- **P3:** bahan milik pelanggan yang tidak boleh terhitung sebagai stok sendiri.
- **J6** (paket beberapa kali) bukan bagian ini. Sudah jadi di T07-M, dan sejak 27 Des 2026 masuk semua paket sebagai Paket kunjungan.

## Ditunda dari FE-04
Biaya layanan, ongkir, pajak, pembulatan tunai, dan promo beli dua gratis satu selesai 28 Des 2026. Sisanya: foto barang dan foto bukti, penagihan paket nyata. Tidak menghambat uji coba tampilan, perlu diputuskan sebelum production.

## Ditunda dari Fase 6
- ~~Logo usaha di nota.~~ Selesai 25 Des 2026 tanpa D10, disimpan kecil di database. Lihat [0013](../decisions/0013-nota-digital.md).
- ~~Logo di kertas dan pasang logo dari aplikasi HP.~~ Selesai 27 Des 2026, belum dicoba di printer asli.
- **Tagihan otomatis:** Fase 9, bareng Midtrans asli. Sekarang cuma pengingat.

## Ditunda dari T06-Q (27 Des 2026)
- **Foto laporan alat rusak dan foto paket:** Fase 9, nunggu tempat simpan berkas (R2). Sementara diminta lewat obrolan Bantuan.
- **Uang balik otomatis lewat penyedia bayar:** Fase 9, nunggu akun asli. Sementara dikirim manual dan nomor buktinya dicatat.
- **Kabar uang balik, alat, dan Khusus ke WA, email, dan HP:** Fase 8 dan 9. Sekarang kelihatan di layarnya masing-masing.
- **Saldo:** kodenya jadi, bawaannya mati sampai dicek orang hukum. Menghambat produksi: tidak, uang balik tetap bisa ke rekening.

## Format pengingat
~~~text
FITUR YANG PERLU DISIAPKAN
Nama fitur:
Status saat ini:
Alasan perlu disiapkan:
Apa yang perlu saya lakukan:
Estimasi biaya:
Dampak apabila ditunda:
Prioritas:
Apakah menghambat production:
~~~
