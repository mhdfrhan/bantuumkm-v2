# 11 · Aplikasi kasir Android dahulu
Rancang untuk layar kecil, satu tangan dan kondisi antrean. Kasir langsung ke tugas utama setelah memilih shift. Pemilik dapat berganti ke ringkasan. Gunakan komponen aksesibel, safe area dan ukuran teks sistem.

## Navigasi
| Area | Isi |
|---|---|
| Jual | Cari, pindai, favorit, tambah jumlah, ubah satuan, keranjang |
| Riwayat | Filter shift, status kirim/bayar, cetak ulang, ajukan retur |
| Kas | Buka/tutup shift, kas awal, hitung fisik, selisih |
| Lainnya | Printer, sinkronisasi, bantuan, kunci layar, ganti petugas |

Template jasa mengganti Jual dengan Pesanan atau Jadwal. Sembunyikan tab yang tidak relevan. Beri nama petugas dan outlet aktif di bagian atas. Tampilkan jumlah belum terkirim walau tanpa jaringan.

## Contoh layar HP
~~~text
Toko Sinar · Cabang Pasar        Rani
Offline · 2 transaksi belum terkirim
[ Cari barang atau pindai kode      ]
[ Favorit ] [ Semua ] [ Sembako ]
Beras             Rp16.000/kg     [+]
Gula              Rp18.000/kg     [+]
--------------------------------------
[ Lihat keranjang · 1 jenis   Rp4.000 ]
Jual       Riwayat       Kas      Lainnya
~~~

- HP menampilkan keranjang sebagai halaman atau panel bawah. Tablet lanskap memakai katalog kiri 60% dan keranjang kanan 40%. Pertahankan draf saat rotasi. Periksa saat keyboard angka terbuka.
- Penjualan timbang: pilih Beras → ketik 250 → pilih gram → tampilkan “250 g × Rp16.000/kg = Rp4.000”. Terima koma desimal. Tolak pecahan untuk barang satuan utuh.
- Pembayaran: pilih tunai → uang diterima → kembalian besar dan jelas → “Simpan pembayaran” → nota. Kunci tombol saat proses. Timeout menawarkan “Cek transaksi”. Cegah ketukan ganda juga di server.
- Minta izin kamera/Bluetooth saat dipakai. Sediakan input manual. Uji printer 58/80 mm dan kode karakter. Kegagalan cetak tidak membatalkan transaksi.
- Mode petugas bersama mengunci layar setelah tidak aktif. Ganti petugas meminta autentikasi sendiri dan menyembunyikan draf pengguna lain. Pisahkan antrean sesuai pemilik operasi.
