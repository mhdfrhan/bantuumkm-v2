# 16 · Operasi, insiden dan pemulihan
## Rilis aman
- CI menjalankan lint, unit, integrasi, uji isolasi, kontrak, scan rahasia/dependensi dan image. Build sekali, promosikan artefak yang sama. Jalankan container non-root, jaringan privat, kredensial berumur pendek dan hak minimum.
- Pisahkan staging dan produksi. Uji migrasi pada sampel berukuran realistis. Gunakan expand → backfill bertahap → alihkan pembaca → hapus kolom lama setelah seluruh klien kompatibel. Batasi waktu tunggu lock.
- Canary pada tenant pilot yang disetujui. Bila kesalahan uang, isolasi atau kehilangan data muncul, hentikan rollout, matikan fitur, kembalikan versi kompatibel lalu rekonsiliasi. Jangan rollback data dengan menghapus transaksi.
- Endpoint liveness untuk proses, readiness untuk layanan siap melayani. Endpoint publik tidak memuat konfigurasi atau rincian basis data.

## Apa yang dipantau
Dashboard mengukur p95/p99, 5xx, timeout, koneksi DB, lock, kapasitas disk, umur antrean tertua, retry gagal, transaksi menunggu konfirmasi dan selisih kas. Trace dengan request_id. Hindari label metrik per pelanggan yang tidak terbatas. Alarm langsung untuk dugaan akses lintas tenant, transaksi ganda atau cadangan gagal. Tetapkan penanggung jawab dan jalur eskalasi.

## Cadangan dan pemulihan
Target awal yang perlu diuji untuk data server: RPO ≤15 menit (kehilangan maksimum yang ditargetkan) dan RTO ≤2 jam (waktu pemulihan). Data lokal belum terkirim tidak tercakup.
1. Backup dasar PostgreSQL terjadwal + arsip WAL kontinu untuk PITR. Simpan terenkripsi di akun/lokasi terpisah dengan perlindungan penghapusan. Aktifkan versi file bisnis dan simpan konfigurasi pemulihan serta kunci secara terpisah.
2. Pantau usia backup dan keberhasilan arsip. Setiap bulan pulihkan ke lingkungan terisolasi tanpa koneksi pembayaran atau notifikasi keluar. Bandingkan jumlah nota, total dan saldo sampel, cek RLS serta file, catat RPO/RTO aktual.
3. Pemulihan satu merchant memakai salinan terisolasi dan ekstraksi terotorisasi khusus tenant. Jangan timpa tenant lain. Sebelum buka layanan, cocokkan transaksi provider sejak titik pulih dan cegah pengiriman ulang efek eksternal.

## Insiden kritis
Penanggung jawab mencatat waktu dan cakupan, membatasi akses terdampak, mencabut sesi/kunci yang berisiko, menyimpan bukti tersamarkan dan menghentikan pekerjaan berbahaya. Periksa tenant terdampak, libatkan penanggung jawab privasi untuk kewajiban pemberitahuan, perbaiki dan uji regresi sebelum buka kembali. Dokumentasikan dampak, akar masalah, pemilik tindakan dan tenggat. Jangan menghapus bukti atau mengirim detail tenant lain.
