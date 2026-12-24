# 09 · Kasir saat internet putus
Pilot hanya mengizinkan transaksi tunai, penelusuran katalog tersimpan dan cetak ulang lokal. Perlu perangkat terdaftar, kasir aktif, shift yang dibuka online serta izin offline bertanda tangan dengan masa berlaku terbatas. Usulan batas awal 8 jam sejak validasi terakhir atau akhir shift, mana lebih dulu. Batas nilai dan jumlah perlu disetujui sebelum pilot.

## Simpan dan kirim
1. Pisahkan database lokal per ruang/outlet, enkripsi dengan dukungan native teruji. Simpan kunci di penyimpanan aman OS. Matikan backup tidak terlindungi. SQLite standar saja tidak membuktikan enkripsi.
2. Satu transaksi SQLite menyimpan sale_id, operation_id, device_id, nomor urut lokal, waktu, versi skema/harga, detail, bukti hak offline dan antrean kirim. Jika ruang penyimpanan habis, tolak sebelum menerima uang. Nota sementara diberi ID unik.
3. Saat online kirim batch terbatas berurutan per perangkat melalui jalur sinkronisasi. Periksa kredensial perangkat, konteks, integritas, replay dan hak. Gunakan aturan transaksi yang sama dengan 08. Satu respons per item. Hapus antrean hanya setelah hasil final tersimpan lokal.
4. Status lokal queued → sending → confirmed atau needs_review. Timeout kembali queued dengan ID sama dan backoff berjeda acak. Pulihkan sending yang tertinggal setelah crash. Batasi percobaan cepat. Tampilkan tombol coba lagi dan jumlah tertunda.
5. Ambil perubahan server menggunakan cursor buram per lingkup, termasuk penanda penghapusan. Simpan cursor setelah data tersimpan. Cursor kedaluwarsa memicu unduh snapshot baru tanpa menyentuh antrean jual.

## Kebijakan konflik
| Kejadian | Tindakan |
|---|---|
| Dua kasir menjual stok terakhir | Satu lolos, transaksi tunai kedua masuk pemeriksaan. Simpan bukti uang, beri tahu pemilik, selesaikan dengan koreksi stok atau refund terlacak |
| Harga berubah | Verifikasi versi dan masa izin. Pertahankan nilai yang ditagih jika sah. Selisih yang tidak sah masuk pemeriksaan |
| Akun dicabut / paket habis | Blok transaksi baru setelah diketahui. Jangan posting otomatis. Pulihkan antrean melalui prosedur terpisah berizin pemilik |
| Jam perangkat mundur atau izin kedaluwarsa | Hentikan penjualan offline sampai validasi ulang. Jangan percaya waktu perangkat saja |
| Perangkat hilang | Cabut identitas server, batalkan sesi dan lakukan penghapusan jarak jauh bila tersedia dan terhubung. Data yang belum terkirim bisa hilang |

Tidak ada jaminan pencabutan hak seketika atau stok global akurat saat offline. Jangan mengizinkan refund, ganti harga, transfer stok, pembayaran digital terkonfirmasi atau perubahan hak secara offline. Larang reset lokal bila masih ada antrean tanpa prosedur penyelamatan.
