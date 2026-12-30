# 0033. Admin bisa dibuka dari mana saja

Tanggal: 30 Desember 2026. Status: disetujui pemilik, menggantikan pagar alamat di 0025 untuk server produksi.

## Sebabnya
Admin dulu cuma terbuka dari alamat internet yang terdaftar. Alamat internet rumah berganti sendiri, jadi pemiliknya ikut terkunci. Pemilik juga bekerja dari kafe.

## Yang diputuskan
- `alamat-tim semua` melepas pagarnya di produksi. Server percobaan tetap berpagar, karena bayarnya tiruan.
- Bawaannya tetap berpagar. Alamat lebar lain masih ditolak, jadi pagarnya tidak bisa lepas karena salah ketik.

## Penjaga yang tersisa
- Kata sandi minimal 12 karakter, lalu kode autentikator yang tidak berlaku dua kali.
- Lima kali salah per akun dalam 15 menit, walau penebaknya berganti alamat. Kata sandi dan kode dihitung sendiri-sendiri.
- Layar terkunci sendiri, tindakan penting minta kode lagi, dan semuanya tercatat.
- `TestStrangerOpensNothing` mencoba semua jalur admin tanpa masuk. Jalur baru yang lupa memeriksa sesi akan menggagalkannya.

## Akibatnya
- Halaman masuk admin kelihatan siapa pun. Alamatnya tidak dicatat mesin pencari.
- Orang yang tahu email anggota tim bisa sengaja salah lima kali, jadi akun itu tertunda 15 menit. Datanya tetap aman. Emailnya jangan disebar.
- Kelemahan di program admin sekarang bisa dicoba dari luar, jadi pembaruan keamanan lebih mendesak.

## Cara mundur
`sudo bantuumkm alamat-tim <alamat>` memasang pagarnya lagi. Caddy BantuUMKM menyala ulang beberapa detik.
