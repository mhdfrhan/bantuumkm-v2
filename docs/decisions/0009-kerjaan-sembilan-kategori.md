# 0009 · Kerjaan sembilan kategori
Tanggal: 25 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3 dan lewat penerjemah layar. Alur usahanya dilanjutkan di [0011](0011-alur-usaha.md).

## Konteks
Fase 5 di [PETA_SERVER](../project/PETA_SERVER.md). Contohnya dari `docs/blueprint-v2/usaha`.

## Susunannya
- **Uang, stok, dan harga dipegang inti** (`internal/orders`). Yang khas tiap kategori ada di kamarnya sendiri, dengan akun database sendiri. Kode kategori tidak bisa menyentuh kategori lain atau uang langsung.
- **Kategori yang rusak atau dijeda cuma menahan kerjaannya sendiri.** Nota kasir tetap jadi, dapurnya menyusul.
- **Maju beberapa tahap sekaligus tetap melewati pemeriksaan tiap tahap.**

## Uang
- **Uang muka masuk kas, tapi baru jadi hasil jualan waktu barang atau jasanya diserahkan.** Sewa dihitung selama masa sewanya. Uang batal yang ditahan jadi hasil pada hari dibatalkan.
- **Jaminan adalah titipan**, bukan hasil jualan. Harga beli unit sewa tidak dipotong tiap kali disewa.
- **Kerjaan yang uangnya sudah jadi hasil tidak bisa dihapus**, cuma bisa dikoreksi.
- **Harga yang sudah disepakati tidak berubah** selama isinya tidak diganti, termasuk waktu kiriman grosir datang kurang. Kelebihan bayarnya dikembalikan di langkah yang sama.
- **Batas utang dipakai bareng** oleh kasir dan pesanan grosir.
- **Satu barang boleh punya sampai lima tingkat harga.** Beli lebih banyak harus lebih murah, dijaga juga di database.

## Stok
- Bahan dapur keluar sekali, waktu masuk tahap Siapkan. Catatan "Tanpa X" membuat bahan itu tidak dipotong. Ukuran yang beda harga atau resep harus jadi varian sendiri.
- Pesanan dari kasir sudah dibayar di notanya, jadi tidak dihitung dua kali. Retur penuh menutup tiket dapurnya.

## Tiap kategori
- **Kafe:** meja dikelompokkan per area di tiap cabang. Nomor meja tidak bergeser waktu area lain ditambah, dan satu nomor cuma ada di satu area. Area di pesanan dicatat server.
- **Pesanan aplikasi dan marketplace:** nomor yang sama ditolak selama pesanan lamanya masih jalan atau masuk dalam 24 jam terakhir, karena nomor GoFood dan sejenisnya dipakai lagi di hari lain.
- **Jadwal:** slot ditahan 15 menit sebelum dikonfirmasi, lalu diperiksa lagi.
- **Servis:** biaya yang berubah harus disetujui lagi. Klaim garansi boleh gratis dan harus merujuk ke servis lama di cabang itu.
- **Sewa:** tidak bisa dibatalkan setelah barangnya keluar.
- **Diambil sebagian** harus lunas dulu.
- **Digital:** tidak bisa mundur setelah Proses. Kode vouchernya tidak pernah disimpan.

## Layar
- Scanner barcode jalan tanpa menekan kolom, cuma di usaha yang barangnya punya barcode. Kodenya tidak pernah masuk ke kolom uang, dan pindai ditahan waktu bayar.
- Perubahan pesanan tidak diantrekan, jadi tekan dua kali tidak membayar dua kali.

## Yang belum dijamin
- Contoh yang belum ada fiturnya: foto barang laundry sepatu, biaya kunjungan yang terpisah, dan tarif cuci bertingkat.
- Nota yang dibayar langsung di kasir menyimpan nomor meja. Areanya cuma ada di tiket dapurnya.
- Scanner asli, HP asli, `-race`, uji beban, dan tinjauan pihak luar belum.

## Cara membatalkan
Belum ada data nyata. Migrasi mundur menolak selama masih ada satu catatan pun, di inti maupun di tiap kategori. Kalau sudah ada data, pulihkan dari cadangan.
