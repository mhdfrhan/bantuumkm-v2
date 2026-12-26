# 0015 · SumoPod dan Midtrans, dipilih dari admin
Status: berlaku, mode uji, kecuali bagian biaya yang diganti [0018](0018-biaya-qris-ditanggung-sendiri.md). Tanggal: 25 Des 2026. Melanjutkan [0012](0012-paket-dan-tagihan.md).

## Pilihan
- **Dua penyedia, satu tombol di admin** (Tagihan, Cara bayar). Tiap nomor bayar mengingat penyedianya, jadi QRIS yang sudah terbuka tetap selesai di tempat asalnya.
- **Biaya ditanggung pelanggan, sesuai permintaan pemilik.** SumoPod menambahkan sendiri 0,7% + Rp300. Untuk Midtrans kita yang menambahkan 0,7%. Harga, biaya, dan total tampil sebelum QRIS dibuat. Kalau totalnya naik di antaranya, layar menunjukkan angka baru dulu.
- **Halaman bayarnya milik sendiri.** Kalau kode QR-nya terlalu panjang untuk digambar, pindah ke halaman penyedia.
- **Browser boleh ditutup.** Kabar resmi datang lewat webhook. Untuk Midtrans server juga bertanya sendiri. SumoPod tidak punya cara bertanya, jadi webhook-nya wajib hidup.
- **Bayar dobel** tidak menambah masa. Uang keduanya ditandai, dibuatkan tiket, dan dibalikin tim dari admin.
- **Untung** dihitung dari modal bertanggal. Biaya dipisah per penyedia dan tidak dihitung sebagai omset.

## Risiko
- PBI 23/6/2021 pasal 52 melarang pedagang membebankan biaya penyedia bayar ke pelanggan. Harus diputuskan sebelum uang sungguhan, lihat SEBELUM_RILIS.
- Kalau bayar dobel, yang bisa dibalikin dari admin sebesar tagihannya. Biaya penyedia di pembayaran kedua belum diputuskan siapa yang menanggung.
- Pengembalian uang masih transfer manual dengan bukti.

## Cara mundur
Matikan satu penyedia dari `PAYMENT_PROVIDER`. Tagihan lama tetap tersimpan. Migrasi 00018 bisa diturunkan selama belum dipakai.
