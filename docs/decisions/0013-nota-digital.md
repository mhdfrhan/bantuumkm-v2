# 0013 · Nota digital dan desain nota
Tanggal: 25 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3 dan lewat penerjemah layar.

## Aturan intinya
**Pelanggan cukup menekan tautan. Yang ditulis di sana bisa dijumlah sendiri dan tidak pernah membawa data orang.**

## Pilihan
- **Dua tombol sesudah bayar:** Cetak nota dan Kirim nota. Kirim nota menyiapkan tautannya dulu, jadi WA terbuka tanpa dianggap iklan oleh browser. Nomornya boleh kosong, nanti kontaknya dipilih di WA.
- **Nomor WA yang diketik tidak disimpan.** Kalau pembelinya pelanggan tercatat, nomornya terisi sendiri buat yang boleh melihat menu Pelanggan. Nama kembar tidak ditebak.
- **Pesannya dikirim orangnya sendiri.** Server tidak mengirim WA. Itu tetap D03.
- **Isi tautan:** harga satuan, nilai sebelum diskon, diskon, biaya lain, cara bayar, dan sisa. Nama kasir, nama dan nomor pelanggan, modal, dan alasan tawar tidak ikut. Harga yang dinaikkan waktu tawar-menawar tidak menyebut harga aslinya.
- **Uang diterima dan kembalian** cuma ada di nota waktu baru dibayar, karena server memang tidak menyimpannya.
- **Gratis buat semua:** nama usaha, alamat, nomor, dan ucapan. **Ikut Desain nota premium:** logo, tagline, sosmed, bentuk halus atau bergerigi, dan gaya nota. Diputuskan pemilik 25 Des 2026.
- **Lima gaya:** Biasa, Lembut, Tebal, Rapi, dan Bingkai. Pemilik tidak suka garis kotak di nota, jadi garis tebal dan kotak dibuang dari semua gaya. Kotak cuma ada di Bingkai, sebagai pilihan. Gaya bawaannya Biasa.
- **Boleh dicoba dulu.** Yang belum beli bisa melihat hasilnya di contoh, tapi server menolak menyimpannya. Waktu masa paket habis notanya kembali polos, isinya tetap tersimpan dan balik sendiri.
- **Logo disimpan di database**, paling besar 400 titik dan sekitar 45 KB. Jadi belum butuh penyimpanan berkas (D10). Cuma JPEG yang diterima, dan server menggambar ulang supaya isi tempelan di berkasnya terbuang. SVG ditolak karena bisa membawa skrip.
- **Yang bisa ditekan cuma Instagram dan TikTok**, tautannya disusun dari nama akun yang sudah diperiksa. Web dan Facebook cuma ditulis, supaya halaman nota tidak bisa dipakai menyebar alamat penipuan.

## Yang belum dijamin
- Tautan baru bisa dibuka dari HP pelanggan setelah domain dan server dipasang. Sekarang cuma di komputer pengembang.
- Mencetak logo belum dicoba di printer thermal asli. Di web lewat jendela cetak browser. Di aplikasi HP, logo di kertas dan pasang logo menyusul di Fase 8.

## Cara mundur
Migrasi 00014 menolak mundur kalau sudah ada logo yang tersimpan.
