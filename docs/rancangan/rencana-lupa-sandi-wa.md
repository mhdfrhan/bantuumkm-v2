# Lupa kata sandi lewat WA
Diminta pemilik 29 Des 2026: sementara memakai [GOWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice), pindah ke WhatsApp resmi begitu usahanya puluhan atau ratusan.

> Status: **langkah 1 dan 2 selesai 29 Des 2026,** diuji dengan GOWA tiruan. Langkah 3 menunggu nomor WA dan izin memasang GOWA. Keputusannya di [0029](../decisions/0029-kode-lewat-wa.md).

## Kenyataannya
- GOWA bukan aplikasi resmi. WhatsApp menulis pemakainya bisa [diblokir sementara atau permanen](https://faq.whatsapp.com/1217634902127718). Tidak ada cara yang menjamin aman, cuma cara yang memperkecil risikonya.
- Yang paling gampang dianggap spam: mengirim pesan duluan ke banyak nomor yang belum pernah mengobrol. OTP biasa persis seperti itu.
- Jadi kita **tidak pernah mengirim duluan**. Pelanggan yang mengirim, kita cuma membalas.

## Alurnya
| Langkah | Yang dilihat pelanggan | Yang dikerjakan server |
|---|---|---|
| 1 | Tulis nomor WA di Lupa kata sandi | Mencatat permintaan, berlaku 10 menit. Jawabannya sama, terdaftar atau tidak |
| 2 | Tekan "Minta kode lewat WA". WhatsApp kebuka, tulisannya udah siap | Menunggu |
| 3 | Tekan kirim | GOWA meneruskan pesannya. Tanda tangan dan waktunya dicek |
| 4 | Dapat balasan berisi kode | Dibalas cuma kalau nomor pengirimnya sama dengan akun dan permintaannya masih berlaku |
| 5 | Ketik kode dan kata sandi baru | Kode dicek, semua sesi lama dimatikan |

**Kenapa kodenya tetap diketik.** Kalau kiriman pelanggan langsung membuka halamannya, penipu bisa membuat permintaan lalu membujuk korban mengirim pesan itu.

## Supaya risikonya kecil
- Balasan cuma buat yang mengirim duluan dan punya permintaan. Pesan lain didiamkan. Tidak ada promo, nota, atau pengingat dari nomor ini.
- Paling banyak 3 balasan tiap nomor per jam dan 50 sehari buat semuanya. Dikirim satu-satu.
- Begitu ada kabar dibatasi, diblokir, atau keluar, pengiriman **berhenti sendiri**, admin dikabari, dan halamannya mengarahkan ke jalan lain. Rinciannya di [rencana email dan daftar](rencana-email-dan-daftar.md#1-kalau-wa-berhenti).
- Kalau diblokir, tidak ganti nomor lalu mengulang. Langsung pindah ke yang resmi.

## Nomor dan pemasangannya
- **Nomor khusus.** Bukan nomor pribadi, bukan nomor bantuan pelanggan, dan bukan nomor usaha lain. Kalau diblokir, yang hilang cuma nomor ini.
- **GOWA sendiri buat BantuUMKM**, terpisah dari proyek lain di server. Tidak dibuka ke internet, versinya dikunci, dan memorinya dibatasi.
- Panggilan, grup, kirim massal, dan simpan media dimatikan. Isi chat tidak disimpan.

## Pengaturan di admin
Pengaturan sistem, bagian **Nomor WA**. Yang mengubah harus punya izin mengatur sistem. Menyambungkan, melepas, dan menyalakan juga minta kode keamanan.
- Keadaan nomornya: belum dipasang, belum ada nomor, nyambung, putus, atau berhenti beserta sebab dan batas waktunya.
- Sambungkan lewat QR, atau lewat kode kalau adminnya dibuka di HP yang sama.
- Coba nomornya dengan mengirim satu pesan dari WA sendiri.
- Nyalakan atau matikan kode lewat WA, lepas nomor, dan ganti nomor.
- Pemakaian sehari dan jatahnya, petunjuk menyiapkan nomor, dan cara supaya awet.

## Keamanan
- **Nomor harus pernah dibuktikan.** Waktu daftar nomornya tidak dicek, jadi bisa saja salah ketik. Kalau langsung dipakai memulihkan akun, pemilik nomor yang salah itu bisa masuk ke usaha orang.
- Membuktikannya sekali saja dari dashboard, dengan alur kirim pesan yang sama. Daftar tetap tanpa kode. Yang belum sempat, dibantu tim atau lewat email.
- Pengirim yang nomornya tidak bisa dipastikan ditolak.
- Kode disimpan sebagai sidik, berlaku sebentar, sekali pakai, dan percobaannya dibatasi. Sama dengan kode email sekarang.
- Uji bobol: tanda tangan palsu, pesan lama dikirim ulang, nomor lain, kode orang lain, membanjiri permintaan, dan menebak nomor terdaftar.

## Pindah ke yang resmi
Penyedianya dibuat bisa diganti dari pengaturan server, jadi alur dan layarnya tetap.

**Pindah kalau salah satu terjadi:** usaha aktif sampai 50, ada peringatan pertama dari WhatsApp, atau WA mau dipakai buat nota dan pengingat.

**Biayanya kecil.** Sekitar Rp396 tiap kode termasuk pajak, dengan tarif Rp356,65 yang [sudah dihitung sebelumnya](rencana-template-dan-harga.md#2-harga-fitur-tambahan). Seratus orang lupa kata sandi sebulan sekitar Rp39.588. [SleekFlow](https://sleekflow.io/blog/whatsapp-business-price) menulis tarif kode sama dengan tarif pemberitahuan di Indonesia. Rp356,65 belum dicocokkan ke kartu harga resmi Meta.

**Pelanggan chat duluan tidak membuat kodenya gratis.** Dicek ke [halaman tarif Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) 29 Des 2026:
- Balasan biasa dalam 24 jam gratis cuma 1.000 pertama tiap nomor per bulan, sejak 1 Okt 2026. Sesudahnya kena tarif.
- Kode buat membuktikan orangnya [wajib memakai templat autentikasi](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization). Templat itu tidak ada di daftar yang gratis, kecuali obrolannya datang dari iklan atau tombol Halaman Facebook. Jadi hitung kena tarif tiap kode.

Yang lama itu pendaftarannya, jadi sebaiknya dimulai dari sekarang.

## Urutan kerja
1. Server: permintaan, pencocokan, balasan, batas, berhenti otomatis, dan uji bobol dengan GOWA tiruan.
2. Layar: Lupa kata sandi di web dan aplikasi HP, buktikan nomor di Akun, dan keadaan sambungan WA di admin.
3. Pasang GOWA di server, pemilik memindai QR, lalu dicoba dengan nomor asli.

## Yang dibutuhkan dari pemilik
- Satu nomor WA khusus yang HP-nya tetap aktif.
- Izin memasang GOWA di server.
- Setuju aturan lama diubah: nomor WA yang **sudah dibuktikan** boleh dipakai memulihkan akun.
