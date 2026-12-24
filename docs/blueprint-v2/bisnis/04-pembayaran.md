# Pembayaran otomatis · dua alur terpisah
## A. Pelanggan SaaS membayar BantuUMKM
Gunakan rekening platform, prefix referensi platform, webhook dan kredensial terpisah. Tagihan dasar dan pembelian add-on masuk invoice platform. Hanya jalur ini yang boleh menambah kuota atau memperpanjang hak. Ikuti 03-hak. Pelanggan tidak perlu membeli pay_auto untuk membayar langganan.

## B. Pembeli membayar UMKM
Tanpa add-on, kasir dapat mencatat tunai dan pembayaran luar sistem yang benar-benar diperiksa petugas secara online. Tampilkan “Dicatat manual”, sumber, waktu dan petugas. Tidak mengaku mendapat konfirmasi provider. Jangan izinkan override manual pada tagihan provider yang masih berjalan.

Dengan pay_auto, merchant menghubungkan akun yang diverifikasi provider. Dana transaksi diarahkan melalui perjanjian merchant dengan penyedia. Gunakan adapter provider, hindari penampungan dana. Perlu validasi komersial dan kepatuhan sebelum aktif. Tidak semua kanal pasti tersedia.

## Skenario satu tagihan Rp42.000
1. Kasir memilih “Bayar otomatis” → backend hitung ulang pesanan aktif, kunci versi nilai, buat intent dan tahan stok untuk barang. Jasa menggunakan saldo tagihan. Jangan kurangi bahan dapur dua kali.
2. Buat tagihan provider melalui referensi unik milik rekening merchant. Kirim jumlah dan masa berlaku. Simpan referensi provider. Tampilkan QR dinamis atau tautan beserta sisa waktu.
3. Layar kasir “Menunggu pembayaran” menyediakan “Cek status” dengan rate limit dan “Batalkan tagihan” bila kanal mendukung. Screenshot bukan bukti. Jangan menandai lunas ketika browser kembali.
4. Terima event. Validasi dengan metode resmi adapter, rekening merchant, nominal, mata uang, order dan status. Tolak event salah. Simpan inbox durable, deduplikasi, baru berikan respons sesuai provider. Pekerja mengunci intent dan menerapkan transisi. Bila status tidak pasti lakukan cek server ke server.
5. Sukses → catat alokasi pembayaran Rp42.000 satu kali, finalisasi penjualan sesuai aturan modul, konsumsi reservasi, tulis audit dan outbox. Layar “Pembayaran diterima”. Laci tunai tidak bertambah. Cetak cukup sekali atau cetak ulang dari riwayat.
6. Cocokkan harian nilai kotor, biaya aktual, pengembalian, dana disalurkan dan selisih menurut laporan provider. Pisahkan tanggal bayar dari tanggal dana masuk rekening.

| Kasus | Tindakan yang benar |
|---|---|
| Jaringan putus setelah membayar | Cek intent yang sama saat kembali. Tahan pembayaran pengganti sampai hasil jelas |
| Callback duplikat atau pending terlambat | Jangan gandakan penjualan atau turunkan status sukses |
| Kedaluwarsa | Cek status terakhir, lepaskan reservasi jika pasti gagal. Bila uang masuk terlambat, masuk antrean pemeriksaan |
| Order berubah setelah QR muncul | Batalkan intent lama secara sah, tunggu kepastian lalu buat versi baru |
| Dua pembayaran sukses untuk satu order | Catat keduanya, batasi alokasi sesuai sisa, selisih masuk tinjauan pengembalian |
| Reversal atau chargeback sah | Tambah kejadian koreksi, buka kasus dan beri tahu pemilik. Jangan hapus nota atau otomatis menambah stok |
| Add-on dihentikan | Larang intent baru, selesaikan intent dan refund lama dengan izin yang sesuai |

## Implementasi adapter
Antarmuka minimum createIntent, fetchStatus, verifyEvent, cancel bila tersedia, refund, listSettlements bila tersedia. Pisahkan kredensial sandbox dan produksi. Simpan status asli di samping status internal. Jangan menyimpan rahasia dalam log. Deduplikasi berdasarkan ID event unik terpercaya atau kombinasi identitas transaksi, status dan ID operasi semantik. Jangan memakai order_id saja karena satu order memiliki banyak perubahan.

Midtrans sudah dipilih untuk langganan (24 Des 2026), pembayaran pedagang belum. Bacaan: [notifikasi Midtrans](https://docs.midtrans.com/docs/https-notification-webhooks) dan [siklus transaksi](https://docs.midtrans.com/docs/transaction-status-cycle). Buat matriks pemetaan per kanal di sandbox sebelum produksi, termasuk status tertunda, indikasi fraud dan pembalikan.
