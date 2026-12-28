# 0024 · Pembenahan sebelum Fase 9
**Tanggal:** 28 Des 2026. **Status:** dipakai. Rencananya di [rencana sebelum Fase 9](../rancangan/rencana-sebelum-fase-9.md).

## Kabar langsung, bukan bertanya terus
- Database memberi tahu lewat `NOTIFY` waktu ada yang berubah. Server mendengar lewat satu sambungan, lalu meneruskannya ke layar lewat SSE. Isinya cuma nama bagian dan cabang, tidak ada data. Layarnya lalu mengambil sendiri lewat izin biasa.
- PostgreSQL mengunci sebentar waktu `NOTIFY` di-commit. Itu biaya yang diterima, karena kabarnya digabung per bagian.
- **Produksi:** proxy wajib HTTP/2 dan tidak menahan (buffer) SSE. Kalau kabarnya putus, layar bilang "Terputus" dan mengambil sekali semenit.

## Layar dapur ikut paket, bukan add-on
Menu Dapur yang langsung berubah ada di semua paket. Tablet layar dapur tanpa akun ada di Tumbuh ke atas, paling banyak lima layar tiap cabang. Alasannya: Loyverse memberi gratis, Accurate POS gratis selama beta, dan Majoo cuma di paket Rp999.000 per outlet per bulan (dicek 27 Des 2026).

## Uang dan stok
- Modal disimpan sampai seperseribu rupiah (`unit_cost`). Dibulatkan ke rupiah satu kali per baris.
- Tiap baris nota mencatat stok yang benar-benar keluar. Retur memakai catatan itu, bukan resep hari ini.
- Biaya layanan, ongkir, pajak, dan pembulatan disimpan di notanya bersama persennya. Database menghitung ulang jumlahnya. Retur mengembalikannya sebanding, termasuk pembulatannya. Ongkir balik kalau semuanya balik.
- Biaya layanan cuma buat pesanan makan. Kerjaan lain memakai pajak dan ongkir.
- Poin juga didapat dari kerjaan yang dibayar belakangan, waktu lunas.

## Akun dan harga
- Tutup akun ada masa tunggunya dan bisa dibatalkan. Sesudahnya datanya dihapus, catatan tagihan BantuUMKM tetap ada tanpa identitas. **Cadangan masih memuat data itu sampai masa simpan cadangannya habis.**
- Harga yang sudah dijual cuma bisa naik sesudah diumumkan 30 hari, juga buat tambahan yang sudah ditarik tapi masih dipakai.
- Peran Keuangan bawaan punya hak atur di Tagihan. Uang balik besar tetap butuh orang kedua.

## Langganan, barang dibawa, dan bahan titipan
- Tagihan bulanan adalah kerjaan biasa di tahap terakhir, jadi bayar, laporan, dan utangnya lewat jalur yang sama. Uang tidak pernah dipotong sendiri. Bulan yang lewat selagi dijeda dilewati. Kalau servernya mati atau paketnya habis, yang tertinggal disusul.
- Barang yang dibawa sales atau dititip mengurangi stok, tapi bukan penjualan. Waktu dicek, barangnya dihitung balik dulu ke stok, baru yang laku jadi nota. Yang hilang dicatat rusak.
- Bahan pelanggan disimpan di pesanannya. Tidak pernah masuk stok atau modal. Pesanan tidak bisa selesai sebelum dipakai, sisa, dan rusaknya pas.
- Cara kerja yang masih punya langganan atau barang di luar tidak bisa dilepas.

## Membatalkan
Migrasi 00039 sampai 00050 punya jalan mundur, dan menolak mundur kalau sudah ada catatan yang bakal hilang.
