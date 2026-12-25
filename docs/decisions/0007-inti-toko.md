# 0007 · Barang, stok, kasir, dan uang lewat server
Tanggal: 24 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3 dan di browser lewat server lokal.

## Konteks
Fase 3 di [PETA_SERVER](../project/PETA_SERVER.md). Hitungannya mengikuti [kasir dan untung](../rancangan/kasir-dan-untung.md).

## Pilihan
- **Server menghitung ulang semuanya.** Layar cuma mengirim barang, jumlah, dan pilihan diskon. Total yang dilihat kasir ikut dikirim sebagai pembanding, dan ditolak kalau harganya sudah berubah.
- **Satu penjualan satu transaksi database.** Nota, uang, isi laci, stok, dan utang masuk bersama atau batal bersama.
- **Perubahan di satu cabang antre.** Dua kasir tidak bisa menjual stok terakhir yang sama. Utang pelanggan dan nomor seri dikunci satu usaha, karena bisa disentuh dua cabang.
- **Harga dan modal dibekukan di nota.** Mengubah barang tidak mengubah nota lama.
- **Persetujuan terikat ke isi keranjang.** Barang, jumlah, atau potongan berubah berarti minta lagi. Tidak ada yang bisa menyetujui permintaannya sendiri.
- **Modal hanya dikirim ke yang berhak.** Kasir tidak menerimanya di jawaban mana pun, termasuk di pesan penolakan.
- **Riwayat uang dan stok tidak bisa diubah atau dihapus** oleh akun aplikasi. Betulannya selalu catatan baru.
- **Barang, pelanggan, pemasok, biaya rutin, dan keranjang masuk Sampah.** Membukanya tidak minta kode keamanan, supaya kasir dan pemilik tidak direpotkan. Sampah karyawan, peran, dan cabang tetap minta. Hapus permanen cuma pemilik.
- **Tautan nota publik** cuma memuat isi nota tanpa nama pelanggan, kodenya disimpan sebagai sidik, dan bisa dimatikan kapan saja.

## Yang belum dijamin
- Modal disimpan rupiah bulat per satuan dasar. Barang murah yang satuan dasarnya gram bisa meleset, jadi pakai kg.
- QRIS dan transfer masih dicek manual oleh kasir.
- Beranda dan laporan menyusul di [0008](0008-laporan-absensi-tanpa-internet.md).
- Belum ada uji beban.

## Cara membatalkan
Belum ada data nyata. Mundurkan migrasi 00004. Migrasinya menolak mundur kalau sudah ada barang, pelanggan, atau kas.
