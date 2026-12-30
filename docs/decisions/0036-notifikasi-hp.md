# 0036. Kabar ke layar HP lewat Firebase

Tanggal: 30 Desember 2026. Status: dibuat atas permintaan pemilik, teruji di laptop dengan Google tiruan. Terpasang di server dan sampai ke HP asli pemilik 30 Des 2026.

## Keputusan
- Yang dibuat cuma aplikasi Android. Browser dan PWA butuh pustaka baru, iPhone butuh akun Apple. Layar yang belum bisa menerima tidak menawarkan izinnya.
- Server mengirim langsung ke FCM HTTP v1 tanpa pustaka baru (`internal/platform/fcm`).
- (Dilanjutkan di [0037](0037-isi-notifikasi-terkunci.md): isinya sekarang ikut, tapi terkunci.) Google cuma melihat kalimat umum, jenis kabar, dan nomor acak. Nominal, nama, dan nomor orang tidak pernah ikut. Rinciannya diambil dari server sesudah aplikasinya dibuka.
- Alamat Google ditulis tetap di program. Alamat di dalam berkas kuncinya diabaikan.
- Pendaftaran HP dibuang cuma kalau Google bilang tidak terdaftar atau milik proyek lain. Pesan yang ditolak karena bentuknya tidak membuang apa pun.
- Kiriman yang gagal dicoba lagi sampai basi: satu jam, atau enam jam buat perangkat baru. Sebelumnya menyerah sesudah enam kali, sekitar 15 menit.
- Kuncinya satu setelan, `PUSH_ACCOUNT`, dipasang lewat `notif-pasang`. Kunci diperiksa ke Google dulu, dan dibalikkan kalau ditolak.
- Admin cuma melihat jumlah yang menunggu, macet, dan terkirim. Tim dikabari kalau lima kabar atau lebih macet.

## Akibatnya
- Aplikasinya harus dibangun ulang dengan `google-services.json`. Berkas itu tidak masuk Git, dan yang dibangun tanpa berkas itu tetap jalan tanpa kabar ke layar HP.
- Yang memegang kunci akun layanan bisa mengirim notifikasi atas nama aplikasi. Karena itu akunnya cuma diberi peran Firebase Cloud Messaging API Admin.
- Google tahu HP mana yang menerima dan kapan. Itu ditulis di halaman Privasi.
- HP yang dibatasi hemat baterainya bisa menerima terlambat. Riwayat di aplikasi tetap lengkap.

## Membatalkan
`sudo bantuumkm notif-copot` membuang kuncinya dari server. Riwayat di aplikasi tetap jalan. Kunci di Google dihapus sendiri oleh pemilik. Migrasi 00063 cuma memberi izin baca jumlah, jadi bisa mundur kapan saja.
