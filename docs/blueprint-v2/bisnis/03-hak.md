# Mesin hak fitur, pembelian dan masa aktif
Rujukan normatif untuk add-on. Gunakan kode pada [katalog](01-addon.md). Hak komersial, kesiapan integrasi, pilihan tampilan dan hak petugas merupakan empat hal berbeda.

## Lingkup hak
- ruang → berlaku untuk tenant tersebut, misalnya reports_plus. usaha → seluruh outlet bisnis itu, misalnya pay_auto. Tetap petakan rekening dan metode pembayaran yang diperbolehkan untuk tiap outlet.
- outlet → hanya ID cabang yang dibeli. Membuka outlet baru tidak menyalin kds atau scale_link. Lisensi sekali beli melekat pada target, tidak dikali jumlah HP.
- kredit → satu dompet per (tenant, bisnis, SKU). Tidak lintas usaha, tidak diuangkan. Usulan v2 tanpa kedaluwarsa saldo. Bekukan saat paket dasar tidak aktif. Jangan isi ulang otomatis tanpa persetujuan baru.
- jasa → satu tiket pemenuhan ber-ID unik, tidak mengaktifkan hak permanen.
- Perangkat → kontrak nomor seri sendiri. Bukan izin akses staf.

## Tiga pintu masuk pemilik
1. Lainnya → Fitur usaha → Tersedia di paket. Sakelar hanya mengubah konfigurasi. Contoh “Jual per dus”. Tanpa checkout.
2. Lainnya → Fitur tambahan → berdasarkan kebutuhan. Maksimal tiga rekomendasi. Buka detail untuk melihat fitur, persyaratan, contoh kerja, siapa yang bisa memakai, harga, sasaran, dampak bila berhenti dan biaya eksternal.
3. Lainnya → Paket & tagihan → Aktif / Perlu disiapkan / Riwayat. Tombol Atur, Isi kuota, Ubah perpanjangan, Batalkan. Staf tidak melihat iklan atau harga paket.

## Pembelian dari awal ke akhir
1. Pemilik memilih target. Server memastikan membership, MFA baru, scope, versi katalog yang dijual, ketergantungan, kompatibilitas perangkat serta kontrak provider. Jika merchant belum lolos onboarding, tampilkan “Hubungkan akun dulu” sebelum menagih integrasi.
2. Server membuat quote berlaku 15 menit berisi harga, pajak bila disetujui, diskon, total, biaya lain, tanggal mulai/akhir, keputusan perpanjangan dan versi ketentuan. Harga klien tidak digunakan. Hitung ulang setelah perubahan target.
3. Tampilkan “Bayar hari ini”, “Tagihan berikutnya”, dan tanggal lokal. Perpanjangan otomatis default mati. Jika diaktifkan, simpan bukti izin dan mandat pembayaran valid. Tanpa mandat gunakan faktur manual.
4. POST checkout dengan kunci unik. Kunci quote dan tolak penggunaan kedua. Tulis invoice + invoice_lines dan payment_attempt. Inisiasi provider di luar transaksi DB. Bila timeout cari attempt lama. Jangan terbitkan invoice kedua untuk checkout sama.
5. Webhook valid atau hasil cek balik terverifikasi → satu transaksi DB mengubah invoice, menulis grant atau kredit atau tiket, audit dan outbox. Transaksi gagal → tidak ada hak parsial. Halaman sukses atau redirect tidak memberikan izin.
6. Setelah commit, cabut cache, naikkan entitlement_version, klien muat ulang. Bila perlu pairing atau memilih staf, tampilkan “Sudah dibayar · Selesaikan pengaturan”. Pemilik dapat mencoba lagi tanpa bayar ulang.
7. Tampilkan aksi di layar yang terkait setelah pengaturan selesai. Status provider putus → fitur sementara tidak siap, hak yang sudah dibeli tetap tercatat. Tawarkan alternatif manual.

## Siklus dan tanggal usulan
| Peristiwa | Aturan |
|---|---|
| Uji coba | 14 hari paket dasar. Tidak otomatis mengaktifkan biaya pihak ketiga. Pembelian berbayar perlu paket aktif |
| Bulanan | Mulai saat aktivasi, berakhir pada tanggal jangkar bulan berikutnya, batas waktu eksklusif. Untuk 31 Januari → hari terakhir Februari → 31 Maret. Simpan zona billing dan anchor asli |
| Beli saat paket tahunan | Siklus bulanan add-on mandiri. Jika akhir paket dasar lebih awal dari periode add-on, minta perpanjangan dasar dulu atau tolak quote. Jangan menagih periode yang tak bisa digunakan |
| Upgrade paket | Untuk pilot, perubahan periode berikutnya. Bila perlu segera, minta quote pengganti dengan kredit sisa waktu eksplisit, jangan lakukan otomatis |
| Hentikan perpanjangan | Masih aktif sampai paid_until. Pembatalan permintaan sebelum tanggal akhir tidak membuat grant baru |
| Gagal bayar | Beri pengingat, jangan bebani ulang tanpa izin. Usulan paket dasar tenggang 3 hari hanya untuk menyelesaikan kewajiban lama, lalu baca/ekspor. Add-on berakhir pada paid_until |
| Sekali beli | Tidak punya invoice berulang. Saat paket dasar habis hak disimpan dan tidak bisa dipakai. Aktif lagi pada bisnis sama saat paket kembali. Tidak menjamin pembelian perangkat atau layanan eksternal |
| Refund / sengketa | Catat koreksi ke invoice_line asal, kunci saldo, evaluasi manfaat yang sudah dipakai. Jangan membatalkan tagihan merchant. Perselisihan masuk tinjauan manual |
| Ganti kategori | Pratinjau ketergantungan, pekerjaan aktif, tagihan dan menu yang hilang. Minta keputusan sebelum perubahan. Jangan memperpanjang otomatis fitur yang tak lagi bisa dipakai |

## Pengambilan keputusan server
Periksa konteks dan izin tindakan dulu. Jika ditolak, jangan mengungkap kepemilikan add-on. Pisahkan akses histori, penyelesaian kewajiban lama dan pembuatan baru. Untuk aksi baru wajib lolos seluruh kondisi berikut.
- Fitur dirilis, konfigurasi bisnis kompatibel dan aktif, paket dasar berlaku, role dan objek benar.
- Hak ada melalui paket **atau** grant SKU yang relevan, tepat lingkup dan waktu. Fitur dasar tidak membutuhkan grant tambahan.
- Semua ketergantungan aktif. Integrasi siap, kondisi online terpenuhi dan kuota masih bisa dipesan.
- Saat menulis, cek ulang dengan waktu server di dalam transaksi. Cache dan visibilitas menu tidak dapat memberi izin.
- Fitur berhenti tidak menghalangi callback sah, pelacakan lama, akses nota, retur, sengketa dan ekspor dasar yang berizin. Tidak ada penjualan add-on untuk kontrol keamanan.
