# 0032 · Pengirim kode lewat email
**Tanggal:** 30 Des 2026. Terpasang di server, tapi masih mati sampai kuncinya ada. Rencana lengkapnya di [email dan daftar](../rancangan/rencana-email-dan-daftar.md).

## Pilihan
- **Resend, paket gratis,** diminta pemilik: [3.000 surat sebulan, 100 sehari](https://resend.com/pricing). Catatan DNS-nya di `send.`, jadi [tidak bentrok](https://resend.com/docs/knowledge-base/how-do-I-avoid-conflicting-with-my-MX-records) dengan Email Routing. Isi surat [disimpan Resend 30 hari](https://resend.com/pricing) di Amerika. Cloudflare Email Sending mulai US$5 sebulan jadi pilihan kalau jatahnya kurang.
- **SMTP biasa, bukan SDK satu penyedia.** Pindah penyedia cukup mengganti isian server. Sambungannya selalu terkunci sejak awal, port 25 dan 587 ditolak.
- **Alamat pengirim `kode@bantuumkm.id`,** bukan subdomain. Email Routing cuma bisa menerima di domain utama, jadi balasan dan foto pengirimnya bisa diurus. Yang dipisah pengumumannya nanti, di `kabar.bantuumkm.id`.
- **Server pelanggan tidak bisa membaca antrean surat.** Yang bisa diambil cuma surat yang sudah gilirannya, lewat dua fungsi database. Isinya dibuang begitu selesai.
- **Surat yang kodenya sudah mati tidak dikirim.** Kabar tanpa kode berlaku sehari.
- **Email ditawarkan cuma kalau pengirimnya menjawab.** Kunci salah, penyedia mati, atau jatah habis langsung menutup pilihannya, lalu dibuka lagi sendiri.
- **Logonya ditempel di dalam surat,** tidak diambil dari internet. Tautannya cuma satu, tombol ke halaman Kontak, diminta pemilik 30 Des 2026. Kodenya tetap diketik, nggak pernah berupa tautan. Nama orangnya nggak disebut, karena surat kode bisa dikirim ke alamat siapa saja dan namanya bisa dipakai menitip pesan tipuan.

- **Email pertama tanpa kata sandi, cuma sejam sesudah mendaftar.** Lebih dari itu, orang yang memegang HP pemiliknya bisa memasang emailnya sendiri lalu mengambil akunnya. Satu kotak surat paling banyak lima kode sejam.

## Logo bulat di samping nama pengirim
Itu diatur Google, bukan surat kita. Yang resmi butuh [sertifikat logo](https://knowledge.workspace.google.com/admin/security/set-up-bimi) berbayar tiap tahun, dan yang tanpa merek terdaftar minta [logonya sudah dipakai 12 bulan](https://www.ssl.com/certificates/cmc/). Jalan gratisnya membuat akun Google dengan alamat pengirim itu lalu memasang fotonya, [tanpa jaminan tampil](https://agentmail.to/docs/knowledge-base/inbox-profile-pictures).

## Membatalkan
`bantu.sh email-copot`, lalu cabut kuncinya di Resend.
