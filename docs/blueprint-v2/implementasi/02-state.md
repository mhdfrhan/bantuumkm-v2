# Mesin status dan keputusan lintas modul
Teks tombol boleh berubah. ID status di bawah menjadi usulan kontrak. Setiap perintah memeriksa versi objek, status asal, aktor, lingkup, kunci idempotensi dan alasan jika koreksi. Transisi yang tidak diizinkan ditolak dengan kode konflik. Simpan riwayat status. Jangan gabungkan semua status menjadi satu kolom.

| Entitas | Jalur normal | Pengecualian dan kewajiban |
|---|---|---|
| invoice platform | draft → open → paid | open → expired/void. paid → partial_refund/refunded/disputed. Pembayaran terlambat masuk review |
| grant tambahan | pending → active → expired | active → suspended → active bila masih berlaku, revoked hanya dengan alasan. cancel_at_end berupa flag. Hak sekali beli tidak kedaluwarsa kalender |
| integrasi | disconnected → verifying → ready | rejected atau reconnect_required. Putus koneksi menahan aksi baru tanpa menghapus pesanan |
| kredit | reserved → consumed | reserved → released atau review. Koreksi berupa entri kompensasi |
| pesanan umum | draft → confirmed → processing → ready → fulfilled | cancelled sebelum dipenuhi dengan kompensasi stok dan refund bila perlu. Retail langsung boleh lewati processing dan ready |
| pembayaran merchant | pending → paid → partially_refunded → refunded | pending → failed/expired. paid → disputed/reversed sesuai verifikasi. Belum lunas dihitung dari alokasi |
| sinkronisasi | queued → sending → confirmed | needs_review bila konflik. Retry memakai ID semula |
| pengiriman | quoted → booked → picked_up → in_transit → delivered | quote baru jika berubah. failed, cancelled, returned terpisah sesuai bukti |

## Siapa yang dapat memindahkan status pekerjaan?
| Modul | Status dan aksi | Efek yang harus bisa dibuktikan |
|---|---|---|
| Retail | Kasir buat keranjang → bayar → serahkan | Harga snapshot. Jual tunai dan stok satu commit. Tahan keranjang tidak menjamin stok |
| F&B | Kasir buka → konfirmasi → dapur mulai → siap → kasir serahkan | Tandai waktu bahan terpakai. Pengurangan bahan hanya sekali. Tutup meja setelah seluruh tagihan sah |
| Pengerjaan | Penerima buat tiket → staf proses → pemeriksa siap → penerima serahkan | Langkah tambahan laundry berada di dalam processing. Jika saldo belum nol, minta pelunasan atau izin tempo |
| Booking | Resepsionis tahan slot → konfirmasi → hadir → selesai | Slot lewat TTL dilepas. no_show harus meninjau DP. Hindari tabrakan saat dua kasir memilih slot |
| Servis | Teknisi periksa → pelanggan setujui versi → teknisi pasang → uji → kasir serahkan | Status rejected melepas komponen yang belum dipakai. Biaya tambahan memicu persetujuan ulang |
| Sewa | Petugas alokasikan → keluar → kembali sebagian/semua → pemeriksaan → selesai | Aset dan deposit dilacak per unit. Tunda tutup bila ada kerusakan atau titipan belum diselesaikan |
| Grosir | Sales usulkan → manajer setujui → gudang kirim parsial → pelanggan terima → keuangan alokasikan | Jumlah terkirim bersih tidak melebihi pesanan. Sisa tagihan tetap terbuka hingga lunas |
| Produksi | Manajer rencanakan → staf keluarkan bahan → catat hasil → manajer sahkan | Satu sumber keluaran per batch dan varian. Bila hasil dibatalkan, koreksi mutasi terkait |
| Proyek | Penawaran → disetujui → dikerjakan → revisi → diterima | Termin unik per kontrak dan nomor tahap. Perubahan nilai mencatat versi baru |
| Digital | Kasir terima pembayaran → cek pemasok → kirim produk → konfirmasi hasil | Tidak mengeksekusi ulang saat status tidak pasti. Kegagalan final masuk penyelesaian refund |

## Layar dan tindakan ketika gagal
- Harga berubah sebelum pembayaran → tampilkan total baru dan minta persetujuan. Setelah uang diterima → review berizin. Jangan diam-diam ubah nota.
- Barang yang sama dipesan lewat dua kanal → satu reservasi berhasil, kanal lain ditawarkan pengganti tanpa mendebit. Jika terlanjur dibayar, tinjau pembayaran dan pengembalian.
- Dana pelanggan, pesanan dan kiriman berbeda status → tampilkan tiga label. Misalnya “Lunas · Sedang dikemas · Belum dijemput”. Tombol selanjutnya “Pesan kurir”, bukan “Bayar”.
- Aksi gagal setelah efek eksternal → simpan operation_id, tahan aksi baru dan cek penyedia. Efek yang telah terjadi perlu kompensasi yang dapat diaudit.
