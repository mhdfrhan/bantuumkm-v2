# Rencana masa uji dan poster
> 28 Des 2026, permintaan pemilik: pendaftaran dan semua fitur dibuka, pembayaran memakai simulasi, dan ada poster yang diatur dari admin. Sistemnya online tapi belum rilis.

## 1. Yang dibuka
| Hal | Sesudah ini |
|---|---|
| Pendaftaran | Dibuka. Bisa ditutup lagi dari admin, Pengaturan |
| AI | Nyala semua, tetap dengan jatah harian |
| Bayar paket, fitur tambahan, jasa, dan alat | Jalan sampai lunas atau gagal lewat tombol simulasi. Tidak ada uang yang pindah |
| Saldo | Dibuka selama masa uji. Ditutup lagi sebelum uang asli dipakai, karena menunggu dicek orang hukum |
| 21 fitur tambahan yang cara kerjanya belum ada | Tetap "Segera". Menjualnya berarti orang membeli yang tidak bisa dipakai |
| Email dan WA otomatis | Belum bisa dikirim, karena belum ada penyedianya |

## 2. Simulasi bayar
- Tombolnya: **Anggap udah dibayar** dan **Anggap gagal**, di dashboard dan aplikasi HP.
- Jalurnya sama dengan pembayaran asli: server membuat kabar bertanda tangan, lalu kabar itu diperiksa dan dipasang lewat pintu yang sama. Jumlahnya dari tagihan di server, bukan dari layar.
- Cuma pemilik usaha yang bisa menekannya, dan cuma buat tagihannya sendiri.
- Menyala hanya kalau `MASA_UJI=ya`. Tidak bisa digabung dengan penyedia asli, jadi begitu SumoPod, Midtrans, atau DOKU dipasang, tombol dan jalurnya hilang.
- **Bahaya yang dijaga:** paket yang "dibayar" di masa uji tidak boleh terbawa gratis ke masa rilis. Server menolak menyala dengan penyedia asli selama masih ada tagihan simulasi.

## 3. Poster
- Admin, menu Tulisan, bagian **Poster**. Isinya cuma gambar.
- Yang diatur: gambar, keterangan buat pembaca layar, tampil di situs, dashboard, atau dua-duanya, tanggal mulai dan selesai, tautan (boleh kosong), dan nyala atau mati.
- Di layar: gambar muncul di tengah, ditutup dengan tombol X, tekan luar gambar, atau Esc. Ada centang **Jangan tampilkan hari ini**, diingat per poster di perangkat itu sampai ganti hari.
- Kalau ada beberapa yang aktif, yang tampil yang terbaru. Tidak pernah menumpuk.
- Di situs muncul di halaman depan. Di dashboard muncul di halaman masuk, daftar, dan Beranda, supaya terbaca sebelum orang mendaftar.
- Keamanan: gambar digambar ulang server, tautan cuma `https`, poster yang mati atau belum waktunya tidak pernah keluar dari server, dan gambarnya juga tidak bisa dibuka lewat alamatnya.

## 4. Memasangnya
`sudo bantuumkm masa-uji` menyalakan simulasi, memasang poster pertama, dan membuka sakelarnya, dicatat di riwayat admin. Aman diulang, dan tidak menimpa yang sudah diubah tim.

## 5. Uji
Simulasi ditolak buat orang lain, karyawan, tagihan usaha lain, tagihan yang sudah lunas atau batal, dan waktu penyedia asli terpasang. Ditekan bersamaan tetap satu masa. Poster mati, lewat, dan belum mulai tidak bocor. Tautan `javascript:` dan `http:` ditolak.
