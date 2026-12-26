# 0018 Biaya QRIS langganan ditanggung BantuUMKM
Tanggal: 26 Des 2026. Status: berlaku, mode uji. Menggantikan bagian "biaya ditanggung pelanggan" di [0015](0015-dua-penyedia-bayar.md).

**Konteks.** Aturan BI (PBI 23/6/2021 pasal 52) melarang pedagang membebankan biaya penyedia bayar ke pembeli. Pemilik memutuskan BantuUMKM yang menanggung dan ingin angkanya terlihat di admin.

**Pilihan.**
- Pelanggan membayar persis harga tagihannya. Potongan dicatat di tiap uang masuk, termasuk yang terbayar dobel.
- Potongan SumoPod diambil dari kabar bayarnya, jadi angka asli. Midtrans tidak menyebut potongan, jadi dihitung 0,7% dan ditandai perkiraan.
- Admin, Tagihan, tab Untung menampilkan omset, modal, biaya QRIS, dan untung bersih tiap bulan dan tiap penyedia. Kalau modalnya belum diisi, untungnya ditulis "Belum bisa dihitung", bukan angka minus.
- Tagihan lama yang biayanya dibayar pelanggan tidak diubah.

**Konsekuensi.** Migrasi 00023. "Charge fee to customer" di akun SumoPod harus mati. Selama menyala, server menolak membuka QRIS SumoPod daripada menagih lebih. Uang balik tidak mengembalikan potongannya, jadi tetap dihitung keluar, termasuk di pembayaran dobel.

**Membatalkan.** Bagian Down 00023 menolak jalan kalau sudah ada biaya yang tercatat.
