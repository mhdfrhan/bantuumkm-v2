# Kasir, diskon, HPP, dan untung
> Bahan pelengkap. Acuan utama tetap [Blueprint v2](../blueprint-v2/README.md). Kalau berbeda, ikuti v2 dan [arahan pemilik](../project/ARAHAN_PEMILIK.md).

Status: rancangan 22 Des 2026 atas arahan pemilik. Melengkapi [08](../blueprint-v2/docs/08-transaksi.md). Cara tiap usaha berbeda ada di [23](alur-bisnis.md), lengkap dengan contoh hitungan.

## Prinsip
Jualan biasa tetap tiga langkah: pilih barang, terima uang, selesai. Diskon, ganti harga, dan rincian untung baru terlihat saat barang di keranjang diketuk.

## Istilah harga
| Istilah di layar | Arti |
|---|---|
| Modal | Biaya untuk mendapatkan atau membuat satu barang. Untuk menu dan produksi disebut HPP |
| Harga jual | Harga normal di daftar barang |
| Harga promo | Harga jual sementara, punya tanggal mulai dan selesai |
| Harga kelompok | Harga untuk grosir, member, reseller, atau aplikasi pesan antar |
| Harga jadi | Harga yang benar-benar dibayar pembeli |
| Diskon | Harga jual dikurangi harga jadi, kalau lebih murah |
| Tambahan harga | Harga jadi dikurangi harga jual, kalau lebih mahal |
| Untung kotor | Harga jadi dikurangi modal, sebelum sewa, gaji, dan biaya lain |

Pemilik bisa mengisi harga dengan tiga cara: langsung harga jual, modal ditambah nominal, atau modal ditambah persen. Tampilkan dua angka yang sering tertukar: **naik dari modal** = untung dibagi modal, **bagian untung** = untung dibagi harga jual.

## Di layar kasir
| Kebutuhan | Cara pakai |
|---|---|
| Jual sebagian | Tombol cepat ¼, ½, 1 kg, isi angka sendiri, atau isi rupiahnya |
| Satuan lain | Pilih pcs, pak, dus, meter, atau satuan yang dibuat pemilik |
| Ukuran dan tambahan | Pilih saat barang ditekan. HPP ikut berubah |
| Diskon barang | Nominal atau persen pada satu barang |
| Diskon nota | Nominal atau persen pada semuanya |
| Ganti harga jadi | Isi harga hasil tawar. Sistem menulisnya sebagai diskon atau tambahan harga |
| Simpan dulu | Pembeli lain dilayani, keranjang tidak hilang |
| Bayar campur | Sebagian tunai, sebagian QRIS atau transfer |

### Siapa melihat apa
Ini akses awal. Pemilik bebas mengubahnya di menu Karyawan, bagian Peran dan akses.

| Peran | Modal dan untung | Diskon | Ganti harga jadi |
|---|---|---|---|
| Pemilik | Lihat di kasir dan laporan | Bebas, tercatat | Bebas, tercatat |
| Manajer | Kalau diberi izin | Sampai batas pemilik | Sampai batas pemilik |
| Kasir | Mati dari awal, bisa dinyalakan pemilik | Sampai batasnya | Mati dari awal |
| Keuangan | Lihat di laporan | · | · |
| Penerima pesanan atau sales | Tidak terlihat | Ajukan | Sesuai batas kalau dinyalakan |

Lewat batas berarti minta persetujuan dengan alasan. Untuk kasir, pesannya cukup "Harga ini perlu persetujuan". Jangan bilang "di bawah modal", karena itu membocorkan modal.

**Diputuskan pemilik 22 Des 2026:** pemilik bebas menentukan siapa yang melihat modal dan untung, termasuk kasir. Selama belum dinyalakan, server tidak mengirim modal ke kasir. Lihat [03](../project/ARAHAN_PEMILIK.md).

## Urutan hitungan
1. Pilih harga dasar. Dari harga yang berlaku (jual, jumlah, kelompok, promo), pakai satu yang paling murah untuk pembeli. Kecuali harga aplikasi pesan antar, yang selalu mengikuti asal pesanannya.
2. Kalikan jumlah, lalu kurangi diskon barang.
3. Pakai promo bersyarat, misalnya beli dua gratis satu. Promo tidak digabung kecuali pemilik mengizinkan.
4. Bagi diskon nota ke tiap barang sesuai nilainya.
5. Bulatkan tiap barang ke rupiah sesuai [08](../blueprint-v2/docs/08-transaksi.md). Tambahkan biaya layanan, ongkir, dan pajak kalau aktif.
6. Pembulatan uang tunai dicatat di baris sendiri, bukan sebagai diskon.

Hasil akhir tidak boleh kurang dari nol. Server menghitung ulang semuanya dan tidak percaya pada total dari layar.

## HPP yang bisa dirinci
Satu produk bisa punya banyak baris: bahan, kemasan, upah, pihak lain, dan biaya lain. Tiap baris berisi nama, jumlah, satuan, dan biaya.

- Bahan yang ada di stok mengikuti harga beli rata-rata. Biaya lain diisi sendiri.
- Ada susut dalam persen dan jumlah hasil. Contoh: satu adonan jadi 24 donat, lalu biaya dibagi 24.
- Ukuran dan tambahan punya rincian sendiri. Kopi besar tidak memakai HPP kopi kecil.
- Produk setengah jadi boleh dipakai di produk lain. Rincian yang memutar ke dirinya sendiri ditolak.
- **HPP bahan** dan **perkiraan upah atau gas** ditampilkan terpisah. Kalau upah sudah masuk HPP, jangan dihitung lagi sebagai pengeluaran di laba bersih.
- Kalau harga susu naik, tampilkan menu yang untungnya ikut turun. Harga jual tidak diganti sendiri.
- Modal kosong ditulis "Modal belum diisi", bukan nol. Barang itu tidak masuk angka untung sampai modalnya lengkap.

## Yang disimpan di nota
Nama, satuan, isi satuan, harga jual saat itu, harga jadi, jenis harga, diskon barang, bagian diskon nota, modal saat itu, versi HPP, siapa yang mengubah, siapa yang menyetujui, dan alasannya. Perubahan harga besok tidak mengubah nota hari ini. Nota pembeli tidak memuat modal atau untung.

## Harga dari sales
Pemilik memilih salah satu untuk selisih di atas harga toko: semua milik usaha, semua hak sales, atau dibagi persen. Hak sales dihitung setelah pembayaran diterima dan dikurangi lagi saat barang diretur.

## Paket, retur, dan barang gratis
- Paket menghitung modal dari isinya, lalu stok isinya berkurang.
- Barang gratis tetap punya modal. Biayanya terlihat sebagai biaya promo.
- Retur mengembalikan harga jadi, bukan harga jual, dan memakai modal saat barang itu terjual.
- Uang muka, jaminan, titipan, COD, pajak, dan tip tidak dihitung sebagai penjualan.

## Tes wajib nanti
Diskon melewati harga, diskon lewat batas peran, modal tidak muncul di jawaban API untuk kasir, sisa pembulatan diskon, jumlah pecahan, modal kosong, HPP berubah setelah nota dibuat, retur sebagian dari nota berdiskon, HPP yang memutar, dan dua kasir menjual stok terakhir bersamaan.
