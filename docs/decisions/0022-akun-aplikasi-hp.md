# 0022 · Akun di aplikasi HP
**Tanggal:** 27 Des 2026. **Status:** dipakai.

## Konteks
Dashboard memakai cookie. Aplikasi HP tidak punya browser, satu HP sering dipakai bergantian, dan kasirnya tidak boleh keluar sendiri waktu internetnya jelek.

## Pilihan
- **Dua token.** Token akses berlaku 15 menit dan cuma ada di memori. Token penyegar disimpan di Keystore atau Keychain dan diganti tiap dipakai. Yang lama masih diterima sampai penggantinya terbukti sampai, jadi jawaban yang hilang di jalan tidak mengeluarkan kasir. Kalau yang lama dipakai lagi sesudah itu, sesinya dimatikan karena berarti ada yang mencuri.
- **Pintunya dipisah.** Token aplikasi ditolak kalau datang dari browser, dan cookie ditolak di jalur aplikasi.
- **PIN 6 angka tiap orang, diperiksa server.** Yang ditinggal waktu ganti petugas dikunci di server, jadi memegang HP-nya saja tidak cukup buat balik jadi dia. Salah lima kali ditahan 15 menit. Sidik PIN juga disimpan di penyimpanan aman HP, cuma buat membuka kunci layar sendiri waktu internetnya mati.
- **Sidik jari atau wajah memakai kunci Ed25519.** Kunci pribadinya tidak pernah keluar dari HP. Server cuma memegang kunci publik dan memberi tantangan sekali pakai.
- **HP yang hilang** dikeluarkan dari daftar HP di akun. Sesi, sidik jari, dan pendaftaran notifikasinya mati bersamaan.

## Konsekuensi
- Ganti petugas butuh internet.
- Salinan sidik PIN di HP cuma 6 angka. Orang yang berhasil membongkar penyimpanan aman HP bisa menebaknya, tapi yang kebuka cuma layar HP itu. Server tetap memeriksa sendiri.
- Aplikasi yang lebih tua dari `aplikasi_min` di admin ditolak server. Nota yang belum terkirim tetap aman di HP sampai aplikasinya diperbarui.

## Membatalkan
Migrasi 00037 cuma menambah tabel. Jalur `/v1/auth/refresh`, `lock`, `pin`, dan `key` bisa dimatikan tanpa mengganggu dashboard.
