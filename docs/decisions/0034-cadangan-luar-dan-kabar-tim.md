# 0034. Cadangan di luar server, kabar ke tim, dan menutup masa uji

Tanggal: 30 Desember 2026. Status: dibuat atas perintah pemilik, terpasang di server.

## Cadangan di luar server
- Tempatnya Cloudflare R2, dipilih pemilik 25 Des 2026. Berkasnya sudah terkunci sebelum dikirim, dan kuncinya tidak ikut.
- Ditulis "ada di luar server" cuma sesudah dibaca lagi dari sana dan isinya sama.
- Program kita tidak punya perintah hapus di R2. Yang lama dibuang aturan umur ember, 90 hari.
- Halaman Privasi menjanjikan cadangan dibuang paling lama 90 hari, jadi batas simpan di admin diturunkan dari 365 ke 90.

## Kabar ke tim
- Server admin memeriksa tiap menit dan mengirim email ke Admin Utama, paling banyak tiga orang. Dikirim langsung, tidak lewat server aplikasi, supaya tetap sampai kalau server aplikasinya mati.
- Masalah dikabarkan sesudah lima menit, diingatkan sekali sehari, dan dikabari lagi waktu beres. Paling banyak sepuluh surat sehari, karena jatah Resend dipakai bareng kode pelanggan.
- Isinya tidak pernah memuat nama usaha atau pelanggan.
- **Tidak bisa dijaga:** seluruh server mati. Itu butuh pemantau di luar server.

## Menutup masa uji
- `bantuumkm masa-uji-tutup` cuma menghitung. `masa-uji-tutup HAPUS` mematikan layanan, mencadangkan, membaca ulang cadangannya, lalu minta jumlah usahanya diketik.
- Ditolak kalau ada pembayaran di luar simulasi, uang yang sudah dikirim, akun kurir asli, atau isi yang berubah sejak dihitung.
- Tabel baru yang belum diputuskan boleh dikosongkan atau tidak juga membuatnya menolak. Daftarnya di `internal/trial`.

## Pengaman halaman
- Dashboard dan admin memakai kunci acak tiap buka halaman, jadi skrip yang disisipkan tidak jalan. Akibatnya halamannya dibuat ulang tiap dibuka.
- Situs publik tetap disimpan jadi supaya cepat, dengan aturan alamat yang ketat tapi tanpa kunci acak. Di sana tidak ada yang masuk akun.
