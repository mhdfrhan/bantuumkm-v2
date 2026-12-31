# 0039. Pembeli ikut menyelesaikan pesanan, uang muka, blokir, jatuh tempo bon, dan catatan 60 hari

Tanggal: 31 Desember 2026. Status: terpasang di server 31 Des 2026, versi `4182a0bffd9c`. Pemilik menyerahkan lima pertanyaan di [rencana alur toko](../rancangan/rencana-alur-toko.md) ke saran, dan menyetujui tanggal jatuh tempo bon.

## Keputusan
- **Pembeli menekan "Udah aku terima"**, cuma dari Dikirim. Yang lunas langsung Selesai, yang belum berhenti di Diterima.
- **Dianggap sampai sendiri** kalau pembelinya diam: makanan 3 jam, kurir toko 2 hari, ekspedisi 7 hari. Ambil sendiri tidak pernah otomatis. "Ada masalah" menghentikan hitungannya, dan hitungannya diulang sesudah ditandai beres.
- **Yang belum lunas tidak pernah selesai sendiri, dan tidak pernah dibatalkan sendiri.** Masuk "Perlu dicek", tinggal diingatkan lewat WA.
- **Minta batal** cuma sebelum Dikemas, dengan alasan, sekali. Selama belum dijawab barangnya tidak bisa disiapkan. Kalau uangnya sudah masuk, penjual memilih dibalikin lewat apa.
- **Orang iseng:** blokir nomor, tanda "Baru pertama pesan" dan "Pernah batal", dan uang muka. Tidak wajib daftar. Semuanya cuma dari catatan toko itu dan cuma berlaku di toko itu. Yang disimpan sidik nomornya, bukan nomornya.
- **Uang muka** diatur di Info toko (mulai harga berapa, berapa persen), dibulatkan naik ke ribuan, dan dikunci waktu dipesan. Barangnya tidak bisa disiapkan sebelum uangnya dicatat.
- **Jatuh tempo bon** pilihan, 7, 14, 30 hari atau tanggal lain sampai setahun. Dikabari sekali di harinya, jam 07 sampai 21.
- **Aktivitas biasa dibuang sesudah 60 hari.** Daftarnya tertulis satu per satu di `forget_activity`. Yang tidak ada di daftar, termasuk semua yang soal uang, stok, harga, dan akses, tidak pernah dibuang.
- **Tujuh jenis usaha lain** tetap katalog dan WA. Dikerjakan sesudah MVP.

## Batasnya, ditulis jujur
- Nomor bisa diganti, jadi blokir mengurangi, bukan menghentikan. Chat punya blokirnya sendiri karena tidak membawa nomor.
- Uang tidak pernah lewat BantuUMKM. Tombol "Udah aku terima" cuma penanda, bukan pelepas uang.
- Tanggal bon belum bisa diubah sesudah notanya jadi.

## Di kode
- Migrasi `00067_debt_due.sql` dan `00068_store_flow.sql`. View `store_open_orders` satu-satunya tempat yang menentukan apa yang perlu dicek, jadi angka di menu dan daftarnya selalu sama.
- `internal/storefront/arrive.go`, `internal/orders/online.go`, uji di `store_done_test.go` dan `debt_due_test.go`.
- Enam pengamannya dirusak satu per satu, dan keenamnya tertangkap uji.

## Membatalkan
Migrasi mundurnya ada. Tahap yang dimajukan pembeli atau petugas otomatis hilang dari riwayat tahapnya, pesanannya sendiri tetap.
