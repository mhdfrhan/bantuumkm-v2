# Template toko yang lebih modern, harga, dan catatan untung
Diminta pemilik 29 Des 2026. Melanjutkan [rencana toko online](rencana-toko-online.md) dan [alur fitur tambahan](alur-fitur-tambahan.md).

## 1. Template toko
**Yang salah.** Cuma satu dari lima huruf yang benar-benar dibawa halamannya, sisanya memakai huruf bawaan HP atau laptop pembeli. Foto dibiarkan selebar layar. Bentuk bagiannya terlalu mirip antar template.

**Aturan barunya**
- Semua huruf dibawa sendiri, dan cuma diunduh kalau tokonya memakainya. Judul memakai huruf biasa, bukan huruf besar semua.
- Isi paling lebar 78rem. Satu barang tidak pernah selebar layar.
- Gambar 3D contoh selalu utuh di atas alas warna, tidak dipotong. Foto asli tetap memenuhi bingkainya.
- Nama dan harga di atas foto memakai kartu kecil, bukan bayangan hitam.
- Warnanya tetap dekat dengan BantuUMKM: hijau, mint, krem, peach, dan sudut membulat.

| Template | Pembuka | Barang | Huruf |
|---|---|---|---|
| Segar | Panggung hijau, tiga kartu barang dengan harga | Petak warna bergantian | Plus Jakarta Sans |
| Bersih | Tulisan kiri, satu barang di panel lembut | Petak polos | Onest |
| Hangat | Lengkung besar dan jam buka | Daftar menu | Plus Jakarta Sans |
| Berani | Judul besar dengan foto di sela kata | Bento | Bricolage Grotesque |
| Butik | Majalah: judul dan foto tinggi berdampingan | Tiga kolom berundak | Fraunces |
| Pasar | Bento: panel judul dan empat barang | Petak rapat | Onest |
| Malam | Panggung hijau terang, barang di depan judul raksasa | Kartu besar yang bertumpuk, lalu petak terang | Plus Jakarta Sans |
| Ceria | Kolase bentuk warna-warni | Bento | Plus Jakarta Sans |
| Studio | Judul lebar dan tiga karya sejajar | Daftar bernomor | Funnel Display |
| Rumah | Tiga lengkung berjejer | Geser | Fraunces |

**Mode gelap.** Latarnya hampir hitam yang netral, bukan hijau tua. Kartu dan alas fotonya terang supaya barangnya menonjol, dan tombolnya hijau menyala.

**Gerakan dan sentuhan**
- Judul masuk kata demi kata. Bagian muncul bergantian waktu digulir, dan tulisan cerita menyala mengikuti gulir.
- Tombol memberi riak dari titik yang ditekan. Panahnya bergeser waktu disentuh kursor.
- Menu laptop punya turunan kelompok barang dengan foto. Menu HP jadi panel samping, garisnya berubah jadi silang.
- Saringan barang, tanya jawab, dan keranjang bergerak halus.
- Semua gerakan mati kalau HP-nya diatur mengurangi gerakan. Tidak ada pustaka gerak tambahan.

Pilihan lama tetap dikenal, jadi toko yang sudah dibuat tidak rusak.

## 2. Harga fitur tambahan
**Rumusnya:** (modal + cadangan bantuan + Rp300) / (1 - untung paling sedikit - 0,7%). Rp300 dan 0,7% biaya QRIS yang [kita tanggung](../decisions/0018-biaya-qris-ditanggung-sendiri.md). Harga jual harus di atas angka itu.

**Untung paling sedikit:** langganan dan AI 50%, jasa 40%, titipan dari Meta 15%. Titipan paling kecil karena usahanya bisa membeli sendiri ke Meta.

**Dasar angkanya**
- WA: Rp356,65 per pesan pemberitahuan, ditambah PPN 11%, jadi Rp39.588 per 100 pesan. [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) menulis tarif rupiah buat Indonesia tidak berubah 1 Jan 2027. Angkanya dari [YCloud](https://www.ycloud.com/id/blog/whatsapp-api-message-pricing-update-effective-january-1-2027.md) dan [Tempo](https://en.tempo.co/read/2120492/5-facts-on-whatsapp-business-rate-updates-october-1). Berkas tarif resminya belum dibuka.
- AI: harga pasar model setara paling mahal [$0,35 dan $0,75 per sejuta token](https://openrouter.ai/openai/gpt-oss-120b). Hitungannya sekitar Rp30 per hasil sesudah dua kali percobaan, dipakai Rp50 supaya aman. Penyedia finalnya belum dipilih.
- Waktu tim: **perkiraan** Rp35.000 per jam. Pemilik yang menentukan angka aslinya.
- Server dan bantuan bulanan: **perkiraan**, belum diukur.

| Fitur | Modal | Cadangan bantuan | Paling murah | Dulu | Sekarang | Untung sesudah QRIS |
|---|---:|---:|---:|---:|---:|---:|
| Pembayaran otomatis | 1.000 | 6.000 | 15.000 | 39.000 | 39.000 | 31.427 (81%) |
| Kurir terhubung | 1.000 | 6.000 | 15.000 | 29.000 | 29.000 | 21.497 (74%) |
| Asisten kirim AI, 100 | 5.000 | 0 | 11.000 | 25.000 | **15.000** | 9.595 (64%) |
| Katalog dan pesanan online | 2.000 | 9.000 | 23.000 | 39.000 | 39.000 | 27.427 (70%) |
| Sinkron toko online | 3.000 | 18.000 | 43.500 | 59.000 | 59.000 | 37.287 (63%) |
| Asisten pesan AI, 100 | 5.000 | 0 | 11.000 | 19.000 | **15.000** | 9.595 (64%) |
| Pesan WhatsApp otomatis | 1.000 | 9.000 | 21.000 | 25.000 | 25.000 | 14.525 (58%) |
| Kuota pesan, 100 | 39.588 | 0 | 47.500 | 35.000 | **49.000** | 8.769 (18%) |
| Koneksi timbangan | 45.000 | 0 | 92.000 | 119.000 | 119.000 | 72.867 (61%) |
| Tambahan 5 staf | 1.000 | 3.000 | 9.000 | 19.000 | 19.000 | 14.567 (77%) |
| Tambahan 1 cabang | 3.000 | 9.000 | 25.000 | 59.000 | 59.000 | 46.287 (78%) |
| Desain nota premium | 1.000 | 9.000 | 21.000 | 49.000 | 49.000 | 38.357 (78%) |
| Bantuan atur usaha | 70.000 | 0 | 119.000 | 149.000 | 149.000 | 77.657 (52%) |
| Migrasi katalog, 1.000 | 70.000 | 0 | 119.000 | 99.000 | **129.000** | 57.797 (45%) |

**Dibanding yang lain, 29 Des 2026:** [Moka](https://www.mokapos.com/harga) Rp10.000 tiap karyawan lebih, kita Rp3.800. [Jubelio](https://jubelio.com/pricing/) mulai Rp150 per pesanan, jadi Sinkron toko online Rp59.000 kalah murah buat toko kecil dan tetap ditahan. [Biteship](https://biteship.com/id/harga) Rp5 sekali cek ongkir dan Rp10 sekali lacak, dibayar dari akun usahanya.

Yang sudah masuk paket tidak dihitung, karena tidak dijual terpisah.

## 3. Catatan untung di admin
- Modal di tabel tadi jadi modal awal dan ditandai **perkiraan** sampai tim mengisi angka aslinya.
- Server menolak menjual fitur tambahan di bawah modalnya.
- Pengeluaran rutin yang bukan modal satu barang dicatat sendiri: server, gaji, promosi, pajak. Bisa sekali atau tiap bulan. Tidak bisa dihapus, cuma dibatalkan dengan alasan.
- Untung bersih = omset - modal - biaya QRIS - pengeluaran.
- Pengisian modal tidak dihitung dua kali: tagihan Meta, AI, pemasok, dan bayaran jasa sudah masuk modal.
- Layarnya di admin: Tagihan, lalu Pengeluaran dan Untung.
