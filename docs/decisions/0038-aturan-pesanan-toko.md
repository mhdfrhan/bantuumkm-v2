# 0038. Pesanan toko lunas dulu, siap diambil, dan harga yang disetujui

Tanggal: 31 Desember 2026. Status: selesai di laptop, belum di-commit dan belum dipasang. Asalnya dari [uji menyeluruh](../project/UJI_MENYELURUH.md) yang diminta pemilik.

## Keputusan
- **Lunas dulu.** Pesanan di papan Pesanan tidak bisa Selesai sebelum lunas, dari toko maupun dicatat sendiri. Cara usaha yang memang menagih belakangan tidak berubah.
- **Siap diambil.** Pesanan ambil sendiri lewat Dikemas, Siap diambil, Selesai. Yang dikirim tetap Dikemas, Dikirim, Diterima, Selesai.
- **Harga yang disetujui pembeli dipakai.** Kalau harganya berubah sesudah dipesan, penjual menerima dengan harga lama. Hitungannya tetap di server.
- **Diingatkan.** Pesanan belum dijawab diingatkan sesudah 1 jam dan 12 jam. Chat diingatkan sampai dibalas, bukan sampai dibaca.
- **Batas pesan dan chat dihitung per toko**, jadi satu jaringan yang dipakai banyak orang tidak menutup toko lain.
- **Toko yang tutup tetap bisa ditanya.** Barangnya tidak bisa dipesan, chatnya tetap jalan.
- **Putusan tim dikabarkan** lewat notifikasi `toko_dicek`, dibaca dari catatan putusannya tiap 5 menit.
- **Fitur yang dibeli langsung menyala.** Membeli Toko online menyalakan menunya waktu tagihannya dibuat.
- **Masa coba** dibatasi juga per perangkat, 3 pendaftaran dalam 90 hari.
- **Nomor antrean** diberikan server dan tidak bisa kembar walau dicatat bersamaan.

## Akibatnya
- Tidak ada migrasi baru. Kontraknya bertambah: `addon_ended`, `cancelled_by`, dan `ingredients`. Isian lama tidak ada yang hilang.
- Aplikasi yang terpasang sebelum ini belum kenal tahap Siap diambil. Harus dipasang ulang.
- Perangkat yang dipakai mendaftarkan banyak orang, misalnya HP petugas lapangan, berhenti di pendaftaran keempat.

## Membatalkan
Kembalikan `contracts/peta-usaha.json` bagian pesanan dan `internal/catalog/flow.go`, lalu hasilkan ulang turunannya. Pesanan yang sedang di Siap diambil dimajukan dulu, karena tahapnya hilang.
