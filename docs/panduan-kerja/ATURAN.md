# Peta kerja panduan usaha
Buat agen yang mengisi panduan. Desain, halaman, dan alatnya **sudah jadi**. Tugasmu cuma menulis isi dan mengambil gambar. Rencana besarnya di [rencana panduan dan tur](../rancangan/rencana-panduan-dan-tur.md).

## 1. Batas kerja
| Boleh diubah | Isinya |
|---|---|
| `packages/data/src/panduan-isi.ts` | Semua tulisan |
| `packages/ui/pembuat-panduan/adegan.py` | Urutan mengambil gambar |
| `apps/web/public/panduan/` | Hasil gambar, **cuma lewat `potret.py`** |
| `docs/panduan-kerja/LAPORAN.md` | Laporanmu |

Selain itu dilarang, termasuk:
- Mengubah halaman, komponen, warna, CSS, `cek.mjs`, `potret.py`, `kunci.json`, dan contoh yang sudah jadi.
- Menjalankan `cek.mjs --kunci`.
- Commit, push, pindah cabang, `git checkout`, `git restore`, `git stash`, `git clean`, deploy, atau membuka server asli.
- Membaca `.env`, memasang paket, atau memakai data dan akun asli.
- Mematikan program di port 3000, 3001, dan 3002.
- Menggambar, menyunting, atau membuat gambar pakai AI.

Merasa ada yang harus diubah di luar batas? Tulis di laporan, jangan dikerjakan.

## 2. Contoh jadi
Sebelum menulis, baca `panduan-isi.ts` dan buka tiga halaman ini. **Hasilmu harus terasa ditulis orang yang sama.**
- `http://localhost:3103/panduan/kelontong`
- `http://localhost:3103/panduan/tambahan/toko-online`
- `http://localhost:3103/panduan`

## 3. Menyalakan alatnya
Dari folder utama proyek, masing-masing di terminal sendiri:
```powershell
node apps/dashboard/node_modules/next/dist/bin/next dev apps/dashboard -p 3104
```
```powershell
node apps/web/node_modules/next/dist/bin/next dev apps/web -p 3103
```
Port 3104 berisi usaha contoh dengan data rekaan. Masuknya cukup menekan nama usahanya di `/masuk`. Kalau kedua port itu sudah menyala, pakai yang ada.

## 4. Pembagian panduan
Kuncinya harus persis. Judulnya kamu tulis sendiri.

| Pola | Kunci | Usaha contoh | Yang diajarkan | Dipakai jenis usaha |
|---|---|---|---|---|
| fnb | `bayar-dulu` | `jenis:kafe` | Pesan, bayar, nomor meja, pesanan masuk ke dapur | kafe |
| fnb | `makan-dulu` | Kopi Pojok | Pilih meja, pesan, dapur, bayar di akhir | restoran |
| fnb | `langsung` | `jenis:gerobak` | Pilih, bayar, dibawa | gerobak, bakery, depot |
| fnb | `tanggal` | `jenis:katering` | Pesanan buat tanggal tertentu, uang muka, lunasi | katering |
| fnb | `aplikasi` | `jenis:cloud_kitchen` | Catat nomor pesanan aplikasi, dibikin, diambil kurir | cloud_kitchen |
| work | `titip` | Laundry Bersih | Terima, hitung biaya, kerjakan, siap diambil, bayar | laundry, laundry_item, shoes, tailor |
| work | `tunggu` | `jenis:print` | Masuk antrean, dikerjakan, bayar | print, wash |
| booking | `antre` | Pangkas Rapi | Datang, dapat nomor, dilayani, bayar | barber |
| booking | `janji` | Pangkas Rapi | Catat janji, datang, dilayani, bayar | salon |
| booking | `bayar-awal` | `jenis:sport` | Catat jam, bayar, datang, selesai. Dibuat Claude waktu memeriksa | studio, sport |
| booking | `dititip` | `jenis:groom` | Catat janji, dititip, siap, dijemput, bayar. Dibuat Claude waktu memeriksa | groom |
| booking | `kelas` | `jenis:course` | Bikin kelas, daftarkan peserta, catat hadir | course |
| repair | `cepat` | Bengkel Maju Jaya | Servis ditunggu | moto |
| repair | `cek` | Bengkel Maju Jaya | Dicek, biaya disetujui, dikerjakan, bayar | car, phone, computer |
| repair | `datang` | `jenis:appliance` | Jadwal teknisi ke rumah sampai dibayar | appliance |
| rental | `sewa` | Lensa Sewa | Pesan tanggal, bayar dan jaminan, dibawa, balik | vehicle, camera, camp, costume |
| rental | `acara` | `jenis:event` | Tanggal acara, uang muka, pasang, bongkar, lunasi | event |
| wholesale | `kirim` | Grosir Sumber Jaya | Pesanan, siapkan, kirim, tagih | grocery_wh, drink, b2b, distributor |
| production | `stok` | Dapur Roti Hana | Rencana, bahan, dibikin, hasil masuk stok | bread, craft, bottle |
| production | `pesanan` | `jenis:garment` | Pesanan, uang muka, dibikin, lunasi | garment |
| project | `penawaran` | Studio Garis | Penawaran, sepakat, uang muka, kerjakan, tagih sisa | design, webdev |
| project | `acara` | `jenis:photo` | Tanggal acara, uang muka, hasil, lunasi | photo |
| project | `datang` | `jenis:clean` | Jadwal dan alamat, dikerjakan, bayar | clean |
| project | `sesi` | `jenis:consult` | Janji, sesi, ringkasan, bayar | consult |
| digital | `isi` | Konter Jempol | Cek nomor, bayar, proses, cek hasil | pulsa |
| digital | `voucher` | `jenis:voucher` | Pilih voucher, bayar, kasih kode | voucher |
| retail | `pesanan` | `jenis:online` | Catat pesanan marketplace, kemas, kirim, uang cair | online |

`jual` di retail sudah jadi, dan dipakai semua jenis toko lain. Satu usaha memakai satu panduan pola. Kalau polanya punya lebih dari satu, `KHAS` wajib diisi `pakai: ['kuncinya']`.

**Panduan umum**, semuanya memakai Toko Bu Sari: `barang` (sudah jadi), `tutup-kasir`, `pengeluaran`, `karyawan`, `laporan`, `bantuan`.

**Fitur tambahan**: Toko online (sudah jadi), `staff5` Tambahan staf, `outlet1` Tambahan cabang, `brand_receipt` Desain nota premium, `setup` Bantuan atur usaha. Yang lain belum dijual, jadi tidak ditulis.

### Tahap kerja
| Tahap | Isinya |
|---|---|
| 1 | fnb, lima panduan, dan `KHAS` tujuh usahanya |
| 2 | work dan booking, dan `KHAS` dua belas usahanya |
| 3 | repair dan rental, dan `KHAS` sepuluh usahanya |
| 4 | wholesale dan production, dan `KHAS` delapan usahanya |
| 5 | project dan digital, dan `KHAS` tujuh usahanya |
| 6 | retail `pesanan`, dan `KHAS` dua belas usaha toko yang tersisa |
| 7 | Lima panduan umum |
| 8 | Empat fitur tambahan, lalu `cek.mjs --lengkap` |

Kerjakan **satu tahap**, lalu berhenti dan lapor.

## 5. Cara mengerjakan satu panduan
1. Buka usaha contohnya di 3104 dan kerjakan alurnya sendiri sampai selesai, di lebar 390 dan 1280. Catat nama menu dan tombol yang benar-benar tampil.
2. Cocokkan urutannya dengan `packages/data/src/alur.ts`. Cari jenis usahanya di `COCOK`, dan pakai alur pertamanya.
3. Tulis panduannya di `panduan-isi.ts`.
4. Tulis adegannya di `adegan.py`. Cara menulisnya ada di awal berkas itu.
5. Ambil gambarnya: `python -X utf8 packages/ui/pembuat-panduan/potret.py fnb/makan-dulu`
6. **Lihat semua gambarnya satu per satu**, HP dan laptop.
7. Periksa: `node packages/ui/pembuat-panduan/cek.mjs`
8. Buka halamannya di 3103, di lebar 360 dan 1280.

Tidak pernah menulis nama tombol dari tebakan. `potret.py` menolak tombol yang tidak ada di layar. Kalau ditolak, betulkan tulisannya, bukan alatnya.

## 6. Aturan tulisan
Pembacanya pemilik warung yang mungkin baru pertama kali memakai aplikasi. Baca keras-keras. Kalau tidak terdengar seperti teman yang mengajari, tulis ulang.

- 3 atau 4 langkah, paling banyak 5. Satu langkah satu tindakan, paling banyak 18 kata.
- Mulai dengan kata kerja: Buka, Pilih, Tekan, Isi, Cek, Tunggu.
- Nama tombol dan menu diapit `**`, sama persis dengan di layar. Paling banyak dua dalam satu langkah.
- `laptop` diisi cuma kalau letaknya beda, misalnya menu kiri.
- Pakai: kamu, nggak, udah, terus, aja, tekan, barang, pembeli, uang masuk.
- Jangan: Anda, tidak, klik, silakan, input, produk, transaksi, dashboard, fitur unggulan, mudah, praktis, solusi.
- Tanpa tanda seru, emoji, garis panjang, titik koma, harga, janji, dan pujian ke aplikasi.
- `ringkas` satu kalimat pendek: dari mana sampai mana.
- `tahu` cuma kalau ada satu hal yang sering bikin bingung, dan sudah kamu coba sendiri. Kalau tidak ada, hapus.

| Salah | Benar |
|---|---|
| Silakan klik tombol Bayar untuk menyelesaikan transaksi Anda! | Tekan **Bayar**, terus pilih cara bayarnya. |
| Fitur ini memudahkan Anda mengelola meja secara praktis. | Pilih mejanya, terus tekan makanan yang dipesan. |
| Pada halaman ini terdapat berbagai menu yang bisa digunakan. | (hapus, tidak ada gunanya) |

### `KHAS`
- `buka`: dua kalimat, 12 sampai 28 kata. Sebut masalah sehari-hari usaha itu, lalu apa yang dicatat di sini. Bahannya di kolom "Yang khas" pada [alur-usaha](../rancangan/alur-usaha.md).
- Jangan memakai satu pola kalimat buat semua usaha. Kalau nama usahanya diganti dan kalimatnya masih cocok, berarti terlalu umum.
- `mulai`: tiga contoh jualan usaha itu yang wajar, misalnya `Cuci kering setrika 1 kg`. Tanpa harga.
- Cuma tulis kemampuan yang sudah kamu lihat sendiri di usaha contohnya.

### Fitur tambahan
Isi `sesudah` dan `habis` dari panel fiturnya di menu Fitur tambahan ("Yang kamu dapat" dan "Kalau berhenti"). Jangan mengarang. Jangan menyebut tombol "Anggap udah dibayar", karena itu cuma ada di masa percobaan.

## 7. Aturan gambar
- Gambar menunjukkan layar **waktu tombolnya mau ditekan**, dan tombol itu yang dilingkari. Satu lingkaran saja.
- Yang disebut di langkahnya harus terlihat di gambar, tidak kepotong dan tidak ketutup kabar yang muncul di atas. Pakai `("tunggu", 4)` supaya kabarnya hilang dulu.
- Data yang diketik harus wajar: "Bu Ratna", "Nasi goreng". Bukan "tes" atau "asdf".
- Nomor WA contoh cuma `0812 0000 01xx`.
- Usaha `jenis:` mulai dari kosong. Isi dua atau tiga barang dan buka kasirnya dulu, di langkah gambar pertama.

## 8. Baru boleh bilang selesai kalau
- [ ] `potret.py` buat semua panduan di tahap itu mencetak `beres`, HP dan laptop.
- [ ] `cek.mjs` mencetak `LOLOS`.
- [ ] Semua gambar sudah kamu lihat, dan cocok dengan kalimatnya.
- [ ] Halamannya sudah dibuka di lebar 360 dan 1280.
- [ ] `LAPORAN.md` ditambah: tahap, panduan yang jadi, hasil dua perintah tadi, dan yang masih ragu.

Kalau ada yang mentok, tulis apa adanya di laporan. Jangan mengaku selesai, jangan melonggarkan aturan, dan jangan menulis panduan buat layar yang belum berhasil kamu buka.
