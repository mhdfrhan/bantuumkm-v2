# 0014. Server admin terpisah

Tanggal: 25 Desember 2026. Status: dipakai.

## Yang diputuskan
1. **Program dan akun database sendiri.** Admin jalan sebagai `cmd/admin` dengan akun `bantu_admin`, alamat, cookie, dan batas percobaannya sendiri. Server pelanggan (`bantu_app`) tidak punya hak membaca akun tim, sesi, catatan, atau antrean admin.
2. **Bentuk datanya langsung dari `contracts/data-admin.ts`.** Alamatnya ada di `contracts/openapi-admin.yaml` dan dijaga sama oleh uji. Aturan isinya ditulis ulang di Go. Pemeriksaan di layar cuma membantu.
3. **Yang disimpan cuma yang diubah.** Isi awal katalog, tulisan, dan pengaturan dibuat dari `packages/data` ke `internal/settings/bawaan.json` lewat `contracts/bawaan-admin.mjs`. Database menyimpan suntingannya di `backoffice.documents`, jadi pembaruan aplikasi tetap terbawa.
4. **Harga jadi versi baru.** Mengubah paket atau fitur tambahan menulis baris baru di `plan_versions` dan `addon_versions`. Yang sudah dibayar tidak berubah.
5. **Pemberian tim adalah tagihan Rp0.** Tambah hari, pindah paket, dan fitur gratis memakai jalur pemasangan yang sama dengan uang sungguhan, jadi penjaganya, pencabutannya, dan riwayatnya sama. Kabar bayar dengan penyedia `manual` cuma diterima database dari akun `bantu_admin`.
6. **Memperbaiki data pelanggan memakai jalur yang sama dengan pemiliknya.** Admin meneruskan permintaan ke server usaha yang sama, jadi semua kategori dan alur ikut tersambung tanpa kode kedua. Cuma jalur yang didaftarkan yang boleh. Tercatat di catatan admin dan di aktivitas usahanya atas nama orang timnya.
7. **Uang tidak pernah dihapus.** Pembatalan yang sudah dibayar jadi catatan pengembalian.
8. **Cadangan data dikunci sebelum ditulis ke disk.** Isinya disalin dari satu keadaan yang sama, dikunci AES-256, dan bisa dipulihkan ke database kosong lewat `cmd/backup`. Tidak ada tombol pulihkan seluruh database di admin, karena itu menimpa semua usaha.
9. **Artikel disimpan sebagai susunan, bukan HTML.** Server cuma menerima bagian yang dikenal, jadi tidak ada kode yang bisa diselipkan. Gambarnya digambar ulang di server.

10. **Kunci cadangan dipisah dari kunci server.** `BACKUP_KEY` harus beda dari `SECRET_KEY`, dan server menolak menyala kalau sama. Sesi, kode, dan tautan masuk tidak ikut dicadangkan. Akun `bantu_backup` cuma bisa membaca.
11. **Penyalin cadangan boleh menulis SQL sendiri.** `internal/platform/vault` menyalin tabel apa pun yang ada, jadi tidak bisa memakai sqlc. Ini satu-satunya pengecualian dari penjaga SQL di `internal/modules/industry/all/all_test.go`.
12. **Editor artikel dibuat sendiri tanpa paket baru.** Yang ditempel dari Word atau Google Docs dibersihkan jadi bagian yang dikenal.
13. **Penolakan di jalur bantuan memakai bentuk galat server pelanggan,** karena layar usahanya sama.
14. **Situs dan dashboard membaca pengaturan admin tiap 30 detik.** Kalau server tidak menjawab, dipakai isi bawaannya.

## Cara mundur
Matikan program admin. Server pelanggan tetap jalan dengan pengaturan terakhir. Migrasi 00015 tidak bisa mundur selama sudah ada catatan tim, sama seperti migrasi lain.

## Yang tetap lewat kode
Menambah kategori atau jenis usaha, mengubah langkah kerja, menambah alur, dan memasang layanan luar yang baru.
