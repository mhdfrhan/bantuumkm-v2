# 0037. Notifikasi menampilkan nama dan isinya

Tanggal: 30 Desember 2026. Status: diminta pemilik, terpasang di server versi `545c285ff80a`. Tampilannya terbukti di HP tiruan, belum di HP asli. Melanjutkan [0036](0036-notifikasi-hp.md).

## Keputusan
- Semua notifikasi HP langsung menampilkan nama, isi, dan rinciannya, seperti WA. Riwayat di aplikasi juga.
- Google tetap tidak bisa membacanya. Tiap HP punya kunci sendiri, dibuat di HP, dan disimpan lewat Android Keystore. Server menyimpannya terkunci, lalu mengunci isi tiap kabar dengan kunci itu (AES-256-GCM, terikat ke nomor kabarnya).
- Yang masih bisa dilihat Google: kalimat umum, jenis kabar, nomor acak, HP mana, dan jamnya.
- Isi yang gagal dibuka, atau HP yang belum punya kunci, menampilkan kalimat umum. Kabarnya tidak pernah hilang.
- Waktu aplikasinya terbuka, `KabarService` menampilkannya sendiri, karena expo-notifications mendiamkan kiriman yang cuma berisi data.
- Pesanan dan chat toko online tidak ikut jam tenang 21.00 sampai 07.00 dan tidak dihitung ke batas 20 sehari. Kabar lain tetap.
- Yang mengirim chat terlalu cepat disuruh menunggu, pembeli maupun penjual: lewat 12 pesan semenit menunggu 15 detik, lalu 1, 5, 15, dan 60 menit kalau diulang. Sesudah pernah dihukum batasnya 6 semenit. Tenang satu jam, hitungannya mulai dari awal.

## Akibatnya
- Butuh migrasi 00066 dan aplikasi yang dipasang ulang. Sebelum dipasang ulang, HP tetap menerima kalimat umum.
- Isinya kelihatan juga di layar terkunci. Yang tidak mau mengaturnya dari setelan notifikasi HP. Itu ditulis di halaman Privasi.
- HP pemilik toko yang ramai bisa bunyi terus malam hari. Itu disengaja.

## Membatalkan
Kosongkan `sealed_key` di `identity.push_devices` dan berhenti menyimpannya di `notify.Register`. Kalau cuma dikosongkan, aplikasinya mengirim kunci lagi waktu dibuka. Sesudah itu semua HP kembali ke kalimat umum tanpa memasang ulang aplikasi.
