# Naskah isian Play Store
Tinggal disalin waktu akunnya jadi. Urutannya ikut Play Console. Panduan menekannya di [PANDUAN_PLAY_STORE](../project/PANDUAN_PLAY_STORE.md).
Tidak ada harga paket atau ajakan beli di web di naskah ini, karena aplikasinya memang tidak menjual itu ([0040](../decisions/0040-rilis-android.md)).

## Halaman toko
| Isian | Isinya | Batas |
|---|---|---|
| Nama aplikasi | BantuUMKM: Kasir dan Stok | 30 |
| Keterangan singkat | Catat jualan, stok, uang masuk, dan bon. Menunya ikut jenis usahamu. | 80 |
| Kategori | Bisnis | |
| Email | alamat yang memang dibaca tiap hari, akan tampil ke umum | |
| Situs | https://bantuumkm.id | |
| Kebijakan privasi | https://bantuumkm.id/privasi | |

### Keterangan lengkap
```
BantuUMKM bantu kamu nyatet jualan, ngurus stok, dan lihat uang usahamu dari HP.

Tiap usaha jalannya beda. Waktu daftar kamu pilih jenis usahamu, terus menunya ikut menyesuaikan. Warung, kafe, laundry, bengkel, barbershop, sewa alat, grosir, sampai jasa punya urutan kerja sendiri.

YANG BISA KAMU LAKUIN
• Nyatet jualan tunai, QRIS, transfer, atau bayar nanti
• Tetap jualan waktu internetnya mati, nanti kekirim sendiri
• Lihat stok yang mau habis
• Nyatet pengeluaran dan uang di laci
• Ngurus pesanan dari masuk sampai selesai
• Nyatet bon pelanggan dan kapan janji bayarnya
• Bikin toko online sederhana buat dibagikan ke pembeli
• Lihat laporan jualan dan untung

BUAT YANG PUNYA KARYAWAN
• Kasih akses sesuai tugasnya
• Absen pakai foto
• Buka tutup kasir per orang

ALAT KASIR
• Cetak nota ke printer Bluetooth 58 mm dan 80 mm
• Pindai kode barang pakai kamera

Catatanmu punya kamu. Bisa diunduh, dan akunmu bisa kamu tutup sendiri dari aplikasi.

Butuh bantuan? Tulis dari menu Bantuan di aplikasi.
```

## Gambar
Ada di `uji-sementara/rilis/play/`, dibuat dari data karangan lewat `alat/play_layar.py` dan `alat/play_utama.py`.
| Gambar | Ukuran |
|---|---|
| Ikon | 512 x 512, PNG |
| Gambar utama | 1024 x 500, tanpa latar tembus pandang |
| Gambar layar HP | 6 buah, 1080 x 2106 |

## Isi aplikasi
| Pertanyaan | Jawaban | Alasannya |
|---|---|---|
| Ada iklan? | Tidak | Tidak ada pemasang iklan di aplikasinya |
| Butuh masuk? | Ya, semua atau sebagian fungsinya dibatasi | Akun uji harus diisi, lihat di bawah |
| Umur pemakai | 18 ke atas | Buat pemilik usaha dan karyawannya. Tidak dirancang buat anak |
| Peringkat isi | Alat bantu, bisnis. Tidak ada kekerasan, judi, atau isi dewasa | Jawab "ya" di pertanyaan soal pemakai yang saling kirim tulisan, karena ada chat toko dan bantuan |
| Aplikasi berita, kesehatan, pemerintah | Bukan | |
| Fitur keuangan | Tidak menyediakan layanan keuangan | Cuma mencatat. Tidak meminjamkan uang, tidak menyimpan uang pembeli, tidak mengirim uang. Baca lagi pilihannya waktu mengisi |
| Tautan hapus akun | https://bantuumkm.id/tutup-akun | Bisa juga dari dalam aplikasi |

### Akun uji buat pemeriksa
Dibuat pemilik di server asli sesudah akun Play jadi: satu usaha kelontong berisi beberapa barang dan nota karangan. **Sandinya diketik langsung di Play Console, tidak ditulis di sini.** Masuknya tidak boleh butuh kode WA, jadi pakai nomor dan kata sandi.
```
Masuk pakai nomor WA dan kata sandi di atas. Tidak ada kode tambahan.
Semua isinya karangan. Menu Jual buat mencatat jualan, Kas buat uang di laci.
Cetak nota butuh printer Bluetooth. Fitur lain bisa dicoba tanpa alat.
```

## Keamanan data
Dicocokkan dengan [kebijakan privasi](https://bantuumkm.id/privasi) dan izin yang memang diminta kemasannya. Kalau salah satunya berubah, bagian ini ikut diperbarui.

| Pertanyaan umum | Jawaban |
|---|---|
| Mengumpulkan data? | Ya |
| Dikirim lewat sambungan terkunci? | Ya, semuanya https |
| Pemakai bisa minta dihapus? | Ya, dari aplikasi dan lewat tautan di atas |
| Dibagikan ke pihak lain? | Tidak. Yang dipakai cuma penyedia yang bekerja buat kita: server, Cloudflare, Resend, Firebase, dan layanan AI. Menurut Google itu bukan "dibagikan" |

| Jenis data di Play Console | Dikumpulkan | Wajib? | Buat apa |
|---|---|---|---|
| Nama | Ya | Wajib | Fungsi aplikasi, akun |
| Email | Ya | Pilihan | Akun, kabar penting |
| Nomor telepon | Ya | Wajib | Akun |
| Alamat | Ya | Pilihan | Alamat usaha di nota, alamat antar pesanan |
| ID pemakai | Ya | Wajib | Akun |
| Info keuangan lain | Ya | Wajib | Catatan jualan dan kas yang ditulis pemakai, rekening buat uang balik |
| Riwayat pembelian | Ya | Pilihan | Pembayaran ke BantuUMKM, misalnya alat kasir |
| Foto | Ya | Pilihan | Foto absen (dihapus sesudah 30 hari), foto barang, logo |
| Pesan lain di aplikasi | Ya | Pilihan | Chat bantuan dan chat toko |
| Isi lain buatan pemakai | Ya | Wajib | Barang, pelanggan, pesanan, catatan |
| ID perangkat | Ya | Pilihan | Notifikasi, dan daftar perangkat yang lagi masuk |

**Tidak dikumpulkan:** lokasi, kontak HP, kalender, SMS, daftar aplikasi, rekaman suara, video, kesehatan, riwayat jelajah, dan catatan kerusakan aplikasi.

Pencarian wajah waktu absen berjalan di HP. Yang dikirim satu foto kecil, bukan pola wajahnya.

## Izin yang diminta
| Izin | Dipakai buat |
|---|---|
| Kamera | Foto absen dan pindai kode barang |
| Bluetooth | Printer nota |
| Notifikasi | Kabar pesanan, chat, dan stok |
| Sidik jari | Masuk tanpa mengetik sandi, kalau dinyalakan |

Rekam suara, lokasi, dan baca berkas tidak diminta.

## Catatan versi pertama
```
Versi pertama BantuUMKM di Play Store. Makasih udah nyoba. Kalau ada yang aneh, tulis dari menu Bantuan.
```
