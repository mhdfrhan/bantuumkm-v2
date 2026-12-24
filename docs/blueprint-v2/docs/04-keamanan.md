# 04 · Keamanan sebagai syarat rilis
Target verifikasi web/API mengacu OWASP ASVS level 2, tambah kontrol untuk uang dan administrasi berisiko tinggi. Petakan aplikasi ke MASVS. Catat kontrol, pemilik, bukti, versi acuan dan pengecualian. Rancangan ini belum diaudit.

## Identitas dan sesi
- TLS di seluruh jalur. Gunakan penyedia identitas teruji atau hash sandi Argon2id dengan salt unik dan biaya yang diuji pada server. Batasi percobaan menurut akun, IP dan perangkat. Pesan kegagalan generik. MFA wajib bagi pemilik, admin dan peran yang menyetujui uang. Utamakan passkey.
- Pemulihan lewat token acak, disimpan sebagai hash, sekali pakai, umur pendek. Cabut sesi setelah reset dan beri tahu kontak lama saat identitas berubah. Support tidak boleh meminta OTP.
- Web memakai cookie sesi host-only Secure, HttpOnly, SameSite, rotasi saat login/perubahan hak. Validasi Origin dan token CSRF pada perubahan. CORS izinkan origin spesifik. Terapkan CSP berbasis nonce/hash, cegah framing dan lakukan encoding keluaran.
- Mobile memakai token akses pendek dan refresh token berotasi di penyimpanan aman OS. Deteksi pemakaian ulang token dan cabut keluarga sesi. PIN lokal hanya membuka sesi perangkat yang sudah diotorisasi. Kunci otomatis saat tidak aktif.

## Isolasi tenant berlapis
1. Perlakukan semua ID dari klien sebagai pilihan yang belum dipercaya. Cocokkan subjek sesi dengan membership aktif, bisnis, outlet, perangkat dan objek tujuan di server.
2. Awali transaksi DB. Pasang konteks tenant lokal transaksi dengan set_config terparameterisasi. Semua query terkait memakai transaksi yang sama. Tanpa konteks, tolak. Jangan simpan konteks sesi permanen pada pool.
3. Gunakan filter eksplisit, FK gabungan dan RLS pada tabel tenant. Terapkan USING dan WITH CHECK serta FORCE ROW LEVEL SECURITY. Role runtime bukan owner, superuser atau BYPASSRLS. Pisahkan role migrasi. Batasi fungsi berhak tinggi. RLS tenant tetap memerlukan pemeriksaan outlet.
4. Terapkan batas yang sama pada antrean, URL bertanda tangan, cache, statistik dan ekspor. Worker memeriksa ulang izin sebelum menyerahkan hasil. Uji pergantian tenant pada satu koneksi.
5. Pisahkan jalur bootstrap identitas untuk membaca keanggotaan milik subjek saja. Jangan membuka semua tabel tenant untuk login.

## Pertahanan per fitur
| Permukaan | Kontrol minimum |
|---|---|
| API dan pencarian | DTO dengan daftar field yang diizinkan, SQL parameter, whitelist sort, batas body/halaman/waktu/biaya, kuota per tenant dan batas global |
| Harga, diskon, retur | Hitung ulang di server, cek batas staf, ikat persetujuan ke nilai dan objek, kunci transaksi asal, cegah retur kumulatif berlebih |
| Pembayaran | Verifikasi signature dari body asli sesuai provider, aturan replay, event unik, merchant/order/nominal/mata uang/status. Konfirmasi ke provider saat meragukan. Jangan simpan PIN, CVV atau nomor kartu mentah |
| Impor dan media | Batasi ukuran, jumlah baris dan hasil dekompresi. Cek tipe dari isi, karantina, pindai, enkode ulang gambar, hapus metadata. Tolak HTML/SVG unggahan aktif. Nama objek acak, bucket privat |
| Ekspor dan nota | Otorisasi ulang, tautan singkat kedaluwarsa, audit unduhan, cegah formula injection di CSV, samarkan kontak. Nota publik opsional memakai token acak yang bisa dicabut |
| Integrasi eksternal | Tujuan jaringan terdaftar, blok akses jaringan privat/metadata dan redirect tak tervalidasi, timeout, minimalkan data WhatsApp/email |
| Admin dan langganan | Periksa hak di server, perubahan paket dari pembayaran terverifikasi, pisahkan admin, catat perubahan nilai sebelum/sesudah secara tersamarkan |

## Data dan operasi
- Minimalkan data pelanggan. Nomor HP opsional untuk transaksi biasa. Pisahkan kontak dari data keuangan. Tentukan alasan pemrosesan, retensi, ekspor, koreksi dan penghapusan termasuk siklus backup sebelum rilis. Tinjau kewajiban privasi Indonesia dengan pihak kompeten.
- Enkripsi penyimpanan, cadangan dan kolom sensitif sesuai risiko. Simpan kunci di pengelola rahasia terpisah, rotasi dan uji pemulihan. Tidak ada secret server di bundle.
- Audit append-only dengan aktor, waktu server, tenant, outlet, objek, hasil, alasan dan request ID. Kirim salinan ke penyimpanan terbatas yang tahan perubahan. Jangan merekam token, body penuh, kontak atau data kartu.
- Peringatan untuk penolakan lintas tenant, kenaikan izin, ekspor massal, login anomali, refund melonjak dan callback gagal. Ikuti [prosedur insiden](16-operasi.md).
