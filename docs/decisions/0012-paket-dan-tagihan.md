# 0012 · Paket, tagihan, dan fitur tambahan
Tanggal: 25 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3 dan lewat penerjemah layar. Penyedia bayarnya masih tiruan, belum ada uang sungguhan.

## Aturan intinya
**Yang dibeli baru jalan setelah kabar lunas yang sah dari penyedia bayar, dan satu kabar cuma dipasang sekali.** Layar, pemilik, dan tombol "Cek status" tidak bisa membuat tagihan jadi lunas.

## Pilihan
- **Satu tagihan, satu percobaan bayar.** Nomor pesanan di Midtrans dipakai ulang selama halaman bayarnya sama. Kalau gagal atau kedaluwarsa, pemilik membuat tagihan baru. Tagihan sejenis yang menunggu cuma boleh satu.
- **Harga dihitung server** dari katalog berversi. Layar mengirim angka yang dilihat orangnya, dan ditolak kalau sudah beda.
- **Kabar bayar diperiksa berlapis:** tanda tangan, mata uang, nominal, nomor tagihan, dan keadaan tagihannya. Kabar yang dikirim ulang atau datang terbalik tidak mengubah apa-apa.
- **Uang yang janggal ditahan, bukan dibuang.** Bayar sesudah dibatalkan, uang yang sudah dikembalikan, atau potongan yang dasarnya berubah dicatat dan menunggu tim. Pemilik melihatnya sebagai "lagi dicek".
- **Akun database sendiri.** Cuma `bantu_billing` yang bisa menulis tagihan, masa paket, dan hak. Dipakai sebentar di dalam transaksi. Database juga menolak masa paket yang tagihannya belum lunas.
- **Naik paket memotong sisa yang sudah dibayar.** Turun paket mulai setelah masa sekarang habis. Tanggal jatuh tempo ikut tanggal awalnya, jadi 31 Januari tidak bergeser selamanya ke 28.
- **Kelebihan jatah ditahan, tidak dihapus.** Waktu paket turun, karyawan dan cabang yang paling baru berhenti dulu. Datanya utuh dan jalan lagi setelah naik paket.
- **Kuota pesan dan AI** dicatat di dompet yang dikunci saat dipakai. Tidak bisa minus, dan membeku selama paketnya habis, bukan hangus.
- **Membayar butuh kode keamanan.** Mematikan pengingat perpanjang tidak, karena tidak ada uang yang pindah.
- **Tidak ada tagihan otomatis.** Yang ada cuma pengingat, dan layar menyebutnya begitu.
- **Yang dijual cuma yang sudah jadi:** Paket kunjungan, Tambahan 5 staf, Desain nota premium, Bantuan atur usaha, dan Migrasi katalog. Sembilan belas lainnya tampil sebagai "Segera" dan server menolak pembeliannya.
- **Desain nota premium** berisi logo, tagline, sosmed, bentuk nota, dan empat gaya nota. Rinciannya di [0013](0013-nota-digital.md).

## Penyedia tiruan
`PAYMENT_PROVIDER=fake` membuat `cmd/pay` bisa mengirim kabar bertanda tangan seperti Midtrans. Server menolak menyala kalau alamatnya bukan komputer sendiri, ada proxy, atau asal layarnya bukan localhost. Kosong berarti pembayaran ditutup dan tagihan tidak bisa dibuat.

## Yang belum dijamin
- Midtrans asli belum tersambung. Halaman bayar, cek status ke penyedia, dan uji mode percobaannya di Fase 9.
- Layar tim untuk memeriksa uang yang ditahan, menjawab tiket, membuat tawaran Khusus, dan mengirim alat ada di Fase 7. Sampai itu jadi, semuanya menunggu.
- Aplikasi HP masih memakai data contoh. Gaya nota di printer HP menyusul di Fase 8.
- `-race`, uji beban, dan tinjauan pihak luar belum.

## Cara mundur
Kosongkan `PAYMENT_PROVIDER`, pembayaran langsung tertutup dan hak yang sudah dibeli tetap jalan. Migrasi 00013 menolak mundur selama ada tagihan, tiket, atau pesanan alat. Di database kosong, mundur lalu naik lagi menghasilkan susunan yang sama persis.
