# 0027 · Toko online tiap usaha
**Tanggal:** 29 Des 2026. **Diminta pemilik.** Alur dan alasannya di [rencana toko online](../rancangan/rencana-toko-online.md).

## Pilihan
- **Toko disusun dari modul.** Daftar template, modul, gaya, tema, tautan, dan batasnya satu berkas: `contracts/toko.json`, salinannya di `apps/api/internal/storefront/toko.json`. Isinya cuma tulisan, pilihan, dan nomor foto. Tidak ada HTML, CSS, atau skrip dari pemilik.
- **Menambah modul:** satu isi di berkas itu, satu komponen di `packages/ui/src/toko/modul.tsx`. Layar lama melewati modul yang belum dikenalnya.
- **Rancangan dan yang tampil dipisah.** Terbit pertama dan ganti judul dicek tim dulu. Tim melihat barang yang dipajang, tanpa modal dan stoknya. Pembeli selalu melihat versi yang sudah disetujui.
- **Pesanan pembeli belum jadi pesanan** sampai staf menerima. Sesudah itu masuk papan Pesanan, memakai mesin uang dan stok yang sudah ada.
- **Harga, ongkir, dan total dihitung server.** Total dari layar cuma dibandingkan.
- **Pembeli tanpa akun.** Pesanan dan chatnya dibuka dengan kunci acak di HP-nya. Server cuma menyimpan sidiknya. Nama, nomor, alamat, dan isi chat disimpan terkunci.
- **Chat didorong server** lewat sambungan yang sama dengan layar dapur, tidak bertanya terus. Staf dikabari sekali tiap ada percakapan yang belum dibaca.
- **Bayar di sini dan kurir otomatis disembunyikan** selama penyedianya belum ada. Yang tiruan cuma bisa menyala di komputer sendiri, juga waktu `MASA_UJI`, karena pembeli bisa melunasi tanpa uang.
- **Satu harga, chat ikut di dalamnya.** Halaman, tema, dan tautan keluar masuk semua paket, sampai 30 barang. Pesanan tercatat, chat, dan 500 barang ada di fitur tambahan Rp39.000.
- **Fitur tambahannya tetap draf sesudah migrasi.** Tim yang membukanya dari admin.
- **Foto di database** sampai R2 dipasang, paling banyak 120 per usaha.

## Akibat
- Toko diurus dari satu cabang.
- Grosir, jasa, dan usaha selain toko, makanan, dan produksi cuma dapat katalog, WA, dan tautan. Pesanannya belum tercatat.
- BantuUMKM jadi penyedia tempat jualan online. Kewajibannya belum dicek ke orang hukum.

## Membatalkan
Matikan penjualannya di admin, lalu tutup tokonya satu-satu dari Usaha, Toko online. Migrasi 00052 bisa dimundurkan, tapi semua toko, foto, dan chatnya ikut hilang.
