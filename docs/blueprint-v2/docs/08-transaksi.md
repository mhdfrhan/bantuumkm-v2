# 08 · Aturan uang dan stok
## Penjualan tunai
1. Otorisasi ulang sebelum membaca hasil retry. Klaim kunci idempotensi secara atomik. Kunci sama dan isi sama mengembalikan hasil sebelumnya. Isi berbeda → 409. Kunci dan hash juga mengikat outlet. Pastikan ID penjualan unik walau catatan retry kedaluwarsa.
2. Validasi shift, perangkat, daftar harga, satuan, diskon dan kebijakan stok. Kunci baris saldo dalam urutan ID tetap atau gunakan update bersyarat. Kuantitas positif, satuan hitung harus utuh.
3. Hitung subtotal presisi tetap. Usulan awal pembulatan setengah naik ke rupiah sekali per baris setelah diskon. Alokasikan sisa diskon transaksi secara deterministik. Total adalah jumlah nilai akhir baris. Tentukan pajak bersama merchant sebelum fitur aktif.
4. Simpan penjualan, detail snapshot, pembayaran, perubahan kas, mutasi dan saldo stok, audit, hasil idempotensi serta outbox dalam satu transaksi DB. Gagal satu → rollback semuanya. Cetak sesudah commit.
5. Worker menangani event minimal sekali. Abaikan event yang sudah diproses. Saat efek eksternal tidak pasti, cek status provider sebelum kirim ulang.

## Contoh penerimaan
- Beras masuk 2 karung × 25.000 g = 50.000 g. Jual 0,250 kg seharga Rp16.000/kg → total Rp4.000. Dibayar Rp10.000, kembali Rp6.000, kas naik Rp4.000, stok 49.750 g. Pengiriman transaksi sama dua kali tidak mengubah hasil.
- Mi masuk 5 dus × 40 pcs. Jual 1 dus + 1 pak isi 5 + 2 pcs → sisa 153 pcs. Tiap satuan boleh memiliki harga sendiri. Simpan faktor saat transaksi agar perubahan kemasan tidak mengubah nota lama.
- Jasa tidak memotong stok kecuali ada komponen bahan. Kafe memotong bahan sesuai versi resep saat pesanan diproses. Bila bahan terlanjur terpakai saat batal, catat susut.

## Pembayaran dan retur
- Bedakan status pesanan, pembayaran dan sinkronisasi. Pembayaran digital pending → paid, failed atau expired dari provider terverifikasi. Peristiwa terlambat/bertentangan masuk rekonsiliasi. Jangan menimpa paid dengan pending. Pembuatan tagihan dan konfirmasi uang adalah transaksi DB terpisah.
- Retur menyimpan catatan lawan terhadap penjualan asli. Kunci baris sumber, jumlah kumulatif tidak melebihi yang terjual atau dibayar. Stok kembali hanya jika layak jual. Barang rusak masuk karantina. Refund digital baru selesai setelah konfirmasi. Penyesuaian tidak menghapus nota.
- Transfer stok memakai keluar → dalam perjalanan → terima. Selisih wajib dicatat. Hitung HPP awal dengan rata-rata tertimbang per varian per outlet. Retur memakai biaya asal.

## Definisi dashboard
Penjualan bersih = penjualan selesai setelah diskon dikurangi retur, tanpa titipan pajak. Uang masuk mengikuti pembayaran yang diterima. Kas akhir harapan = kas awal + penerimaan tunai − pengembalian tunai + setoran ke laci − pengambilan dari laci. QRIS tidak masuk laci. Laba kotor = penjualan bersih − HPP bersih. Jika biaya belum lengkap tampilkan “Modal barang belum lengkap”. Jangan menyebut omzet sebagai laba.
