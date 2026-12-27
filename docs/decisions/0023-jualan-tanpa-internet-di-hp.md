# 0023 · Jualan tanpa internet di aplikasi HP
**Tanggal:** 27 Des 2026. **Status:** dipakai.

## Konteks
Kasir harus tetap jalan waktu internet atau server mati, tanpa nota dobel dan tanpa uang yang hilang dari catatan.

## Pilihan
- **Satu nota satu nomor, lewat jalur mana pun.** Nomornya dibuat waktu layar bayar dibuka. Dikirim lewat internet dulu. Kalau jawabannya tidak datang, nota yang sama dicatat di HP dengan nomor yang sama, dan server mengenali dobelnya.
- **Ditulis dulu, baru dibilang beres.** Kalau memori HP penuh, layarnya bilang belum tercatat dan barangnya jangan diserahkan.
- **Nota cuma dihapus dari HP sesudah jawaban akhir server tersimpan.**
- **Antreannya di SQLite yang dikunci SQLCipher**, satu berkas tiap cabang, kuncinya di penyimpanan aman OS. Tidak ikut cadangan Google atau iCloud. Kalau SQLCipher tidak ada, mode tanpa internet tidak dibuka.
- **Nota yang dikirim tapi belum jelas nasibnya** dicatat terpisah sebelum dikirim. Kasir diminta tidak mencatat ulang, dan aplikasinya mengecek sendiri waktu nyambung lagi.
- **HP harus terdaftar sebagai perangkat cabang.** Kalau belum, layar Jual memberi tahu selagi internetnya masih ada, dan pemilik cukup menekan sekali.

## Batas
Tunai saja, tanpa diskon, pelanggan, poin, harga aplikasi pesan antar, atau sales. Paling lama 8 jam, 100 nota, dan Rp5.000.000 sekali izin. Keluar akun dan tutup kasir ditahan sampai semua notanya terkirim.

## Bukti
`packages/data/src/uji-putus.mjs` memakai SQLite asli. `apps/mobile/uji/uji-server-hp.mjs` menjalankan kode kasir yang asli lawan server Go yang dibunuh paksa di tengah jualan, lalu mencocokkan jumlah nota, uang, stok, dan laci.

## Membatalkan
Mode tanpa internetnya bisa dimatikan dengan tidak memberi izin (`offline-permits`). Nota yang sudah di HP tetap bisa dikirim.
