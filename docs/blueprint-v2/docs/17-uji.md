# 17 · Kriteria penerimaan dan bukti
Data sintetis: tenant A dengan outlet A1 dan A2, tenant B dengan B1. Satu kasir hanya A1, satu manajer A2, pemilik A, pemilik B, support. Jalankan tes DB dengan role runtime dan pool minimal untuk memaksa pemakaian ulang koneksi.

| ID | Uji | Hasil wajib |
|---|---|---|
| SEC01 | Kasir A1 meminta detail, daftar, jumlah, file dan ekspor A2/B1 | Tidak ada data, indikasi keberadaan, atau perubahan objek asing |
| SEC02 | Jalankan transaksi A lalu B pada koneksi sama, coba query tanpa scope | RLS menolak data yang salah. Insert dan update lintas tenant gagal |
| SEC03 | Kasir mengirim harga, diskon, peran dan status bayar buatan | Ditolak atau dihitung ulang sesuai kontrak. Modal tersembunyi dari respons |
| SEC04 | Cabut akun saat ekspor diproses dan sinkronisasi tertunda | Hasil tidak bisa diunduh. Data tertunda dipisahkan untuk rekonsiliasi |
| SEC05 | Callback tanpa verifikasi, nominal salah, duplikat, urutan terbalik | Tidak ada konfirmasi palsu atau pembayaran ganda |
| SEC06 | File salah jenis, ekspor kontak tanpa izin, dukungan lewat batas waktu | Ditolak dan ada audit tanpa PII |
| SEC07 | Sesi web berubah hak, CSRF gagal, refresh token dipakai ulang | Sesi dirotasi/dicabut sesuai kejadian, tanpa perubahan ilegal |
| POS01 | 2 karung lalu jual 250 g dan ulangi request 10 kali paralel | Satu nota Rp4.000, kas +Rp4.000, stok 49.750 g |
| POS02 | Dua kasir online membeli satu barang terakhir bersamaan | Satu commit, satu konflik, stok nol |
| POS03 | Proses mati setelah commit sebelum respons, lalu printer gagal | Retry mengembalikan nota sama. Cetak ulang tidak menjual lagi |
| POS04 | Dua retur parsial bersamaan melebihi nilai awal | Batas kuantitas dan uang terjaga. Barang rusak tidak masuk stok layak jual |
| POS05 | Gagal saat menulis mutasi sebelum commit | Tidak ada penjualan, kas, saldo atau outbox sebagian |
| OFF01 | Mode pesawat, aplikasi ditutup paksa, dibuka dan disambungkan | Antrean bertahan, tiap operasi tercatat sekali |
| OFF02 | Dua perangkat offline menjual unit terakhir, izin kedaluwarsa | Bukti dua transaksi tersimpan, konflik ditinjau, operasi baru dibatasi |
| UX01 | Kasir baru mencari beras, membayar, cetak ulang tanpa arahan | Ukur waktu dan penyelesaian sesuai 01, tanpa menu tak relevan |
| UX02 | Font 200%, gerak dikurangi, keyboard terbuka dan tablet diputar | Tombol bayar terjangkau, keranjang tetap, fokus terbaca |
| BILL01 | Dua permintaan bersamaan mengambil satu kuota tersisa | Hanya satu berhasil. Downgrade tidak menghapus data |
| OPS01 | Uji kapasitas, restore, failover dan satu tenant sangat aktif | Catat hasil terhadap 15 dan 16, cek kebenaran data setelah pulih |

## Gerbang rilis
Terapkan kasus sesuai fitur yang aktif. Jangan rilis bila isolasi, otorisasi, integritas uang/stok atau pemulihan kritis gagal. Sebelum pilot berbayar lakukan review keamanan independen pada web, API dan mobile, termasuk verifikasi instalasi enkripsi lokal. Catat pengecualian nonkritis dengan batas waktu.

Format bukti: ID, commit, lingkungan, data uji, langkah, hasil aktual, hasil harapan, status LULUS/GAGAL/BELUM DIUJI, tautan bukti tersamarkan, penanggung jawab. Semua tes di dokumen ini berstatus BELUM DIUJI sampai dijalankan pada aplikasi.
