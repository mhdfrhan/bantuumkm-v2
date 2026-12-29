# Rencana toko online
> 29 Des 2026, permintaan pemilik. **Status: disetujui 29 Des 2026, semua tahap dikerjakan sekaligus.** Bagian 12 berisi tambahan dari pemilik dan menang kalau beda dengan bagian lain. Melengkapi nomor 2, 3, dan 5 di [alur fitur tambahan](alur-fitur-tambahan.md). Kalau beda, yang di sini lebih baru. Contoh tampilannya: [contoh-toko-online.html](contoh-toko-online.html).

## 1. Intinya
Tiap usaha punya halaman jualan sendiri. Pembeli lihat barangnya di situ, lalu belinya lewat jalur yang dipilih pemilik: pesan di halaman itu, WA, Instagram, atau marketplace. Boleh satu, boleh beberapa, boleh beda tiap barang.

**Keadaan 29 Des 2026**

| Bagian | Keadaan |
|---|---|
| Toko, pesanan, chat, kurir manual | Selesai di laptop, belum dipasang di server. Keputusannya di [0027](../decisions/0027-toko-online.md) |
| Bayar di sini | Alurnya jadi, tersembunyi sampai penyedia bayarnya ada |
| Biteship | Sambungannya jadi, tersembunyi. **Belum pernah dicoba ke Biteship asli** |
| Sinkron marketplace | Belum dibuat. Tautannya sudah |
| Alamat sendiri (`nama.bantuumkm.id`) | Kodenya siap, menunggu DNS dan sertifikat |

## 2. Alamat toko
**Saran: `farhanstore.bantuumkm.id`.**

| | `farhanstore.bantuumkm.id` | `bantuumkm.id/farhanstore` |
|---|---|---|
| Kesan | Seperti punya toko sendiri | Seperti halaman di dalam BantuUMKM |
| Gampang disebut dan dicetak | Ya | Ya, sedikit lebih panjang diucapkan |
| Bentrok dengan halaman kita | Cukup daftar nama terlarang yang pendek | Bentrok dengan `/harga`, `/kontak`, dan tiap halaman baru |
| Pemisahan di browser | Terpisah dari situs utama, tiap toko sendiri-sendiri | Satu ruang dengan situs utama |
| Nanti pakai domain sendiri | Gampang dipindah | Lebih repot |
| Pemasangan | Sekali di awal, sesudah itu toko baru langsung hidup | Hampir tidak ada |

Cloudflare paket gratis mendukung [alamat bintang yang dilindungi](https://blog.cloudflare.com/wildcard-proxy-for-everyone/), dan [sertifikatnya mencakup subdomain satu tingkat](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/). Jadi tidak ada biaya per toko.

**Aturan namanya**
- 3 sampai 30 huruf kecil, angka, dan tanda hubung. Spasi dibuang: "Farhan Store" jadi `farhanstore`. Kalau sudah dipakai, ditawarkan tiga pilihan lain.
- Ditolak: nama milik sistem (`app`, `api`, `admin`, `www`, `mail`, dan sejenisnya), nama bank, dompet digital, marketplace, instansi, dan yang mirip BantuUMKM.
- Satu usaha satu alamat. Boleh diganti sekali dalam 30 hari. Alamat lama mengarah ke yang baru 90 hari, dan tidak diberikan ke orang lain selama setahun, supaya tautan lama tidak jatuh ke penipu.

## 3. Cara beli yang fleksibel
Pemilik mengatur satu bawaan buat seluruh toko. Tiap barang boleh memakai pilihan sendiri.

| Cara | Yang terjadi waktu ditekan | Masuk ke BantuUMKM | Stok ikut berkurang |
|---|---|---|---|
| **Pesan di sini** | Isi keranjang, nama, WA, cara terima, lalu kirim | Ya, ke Pesanan online | Ya, sesudah staf menerima |
| **WA, dicatat dulu** | Sama seperti di atas, lalu WA terbuka dengan pesan dan nomor pesanan siap kirim | Ya | Ya, sesudah staf menerima |
| **WA langsung** | WA terbuka dengan nama barang dan jumlahnya | Tidak | Tidak, dicatat kasir |
| **Instagram** | Profil atau chat Instagram usahanya terbuka. Pembeli mengetik sendiri | Tidak | Tidak, dicatat kasir |
| **Marketplace dan pesan antar** | Halaman barang atau toko di Shopee, Tokopedia, TikTok Shop, Lazada, Blibli, GoFood, GrabFood, atau ShopeeFood terbuka | Tidak, sampai sinkronnya ada | Tidak, sampai sinkronnya ada |

- Mengarahkan ke marketplace cuma butuh **tautan**. Tidak perlu jadi partner, jadi bisa ada sejak tahap pertama.
- Satu barang punya **satu tombol utama**. Yang lain masuk "Beli di tempat lain", supaya pembeli tidak bingung.
- Kalau harga di sana beda, pemilik boleh mengisinya. Kalau kosong, tertulis "Harga ikut di Shopee".
- Barang yang cuma dijual lewat tautan tidak bisa masuk keranjang.
- Pemilik melihat berapa kali tiap tombol ditekan. Itu jumlah tekan, bukan jumlah laku, dan ditulis begitu.
- Layar pengaturan mengingatkan bahwa penjualan dari luar harus dicatat sendiri supaya stoknya benar.

## 4. Alur
### Pemilik membuka toko
1. Menu **Toko online**, tekan **Buka toko**.
2. Alamat: diisi sendiri dari nama usaha, tinggal disetujui atau diganti.
3. Tampilan: logo, foto sampul, warna alas, satu kalimat perkenalan.
4. Barang: centang dari barang yang sudah ada. Nama, harga, dan stok ikut yang di kasir, jadi tidak diketik dua kali. Yang ditambah cuma foto dan cerita singkat.
5. Tempat jualan: nyalakan cara beli yang diinginkan, tempel tautannya.
6. Terima barang: ambil sendiri, kurir toko, atau kirim paket. Lalu cara bayar: QRIS, rekening, tunai waktu ambil.
7. Lihat dulu sebagai pembeli, lalu **Terbitkan**. Terbit pertama dicek tim BantuUMKM. Sesudah itu mengubah barang dan harga langsung tampil.
8. Dapat tautan, QR siap cetak, dan tombol bagikan ke WA.

Langkah 2 sampai 6 punya bawaan, jadi toko sederhana cukup: setujui alamat, centang barang, terbitkan.

### Pembeli memesan di halaman toko
1. Buka toko, pilih barang, ukuran, dan jumlah.
2. Isi nama, nomor WA, dan cara terima. Alamat cuma ditanya kalau dikirim. **Tidak perlu daftar akun.**
3. Lihat rincian: barang, ongkir, biaya, total. Kalau ongkirnya belum bisa dihitung, tertulis jelas "Ongkir dikabari toko" dan **belum bisa bayar** sebelum pasti.
4. Kirim. Dapat nomor pesanan dan tautan lacak.
5. Staf menerima. Baru di sini stok ditahan dan cara bayarnya tampil.
6. Pembeli bayar ke toko, staf memastikan uangnya masuk.
7. Disiapkan, lalu diambil atau dikirim, lalu selesai.

| Tahap di layar | Artinya |
|---|---|
| Nunggu diterima | Toko belum menjawab. Lewat 24 jam jam buka, otomatis batal |
| Nunggu dibayar | Barang sudah ditahan. Batas bayarnya kelihatan |
| Lagi disiapin | Uang sudah dipastikan masuk |
| Siap diambil / Lagi dikirim | Ada nomor resi atau nama kurirnya |
| Selesai | |
| Nggak bisa diterima / Batal | Alasannya ditulis |

### Staf menjawab
- Pesanan masuk ke **Pesanan online**, terpisah dari kasir, dengan notifikasi yang sudah ada. Notifikasi ke HP asli belum terbukti sampai, jadi angkanya juga selalu tampil di menu.
- Pilihannya: Terima, Tawarkan perubahan, atau Tolak dengan alasan.
- Sesudah diterima, jadi pesanan biasa. Uang, stok, nota, dan laporan memakai mesin yang sudah ada, bukan hitungan baru.

### Kalau terjadi begini
| Kejadian | Yang dilakukan |
|---|---|
| Dua orang memesan barang terakhir | Yang diterima lebih dulu dapat. Yang kedua tidak bisa diterima sebelum jumlahnya diubah |
| Harga berubah waktu pembeli mengisi | Server menolak total lama, pembeli melihat harga baru dulu |
| Harga berubah sesudah pesanan terkirim | Tetap memakai harga waktu dikirim |
| Tombol kirim ditekan dua kali atau sinyal putus | Tetap satu pesanan |
| Pembeli sudah bayar lalu menutup halaman | Tautan lacaknya tetap bisa dibuka, dan staf tetap melihat pesanannya |
| Bayar sesudah batasnya lewat | Masuk "Perlu dicek". Staf memilih lanjut atau uangnya dikembalikan toko |
| Tautan marketplace mati | Pembeli bisa melapor. Pemilik dikabari |
| Paket atau fiturnya habis | Halaman menulis "Tokonya lagi tutup". Pesanan yang berjalan tetap bisa diselesaikan |
| Toko tutup atau libur | Barang tetap kelihatan, tombolnya jadi "Buka lagi besok jam 08.00" |

## 5. Kurir
Alur rincinya sudah ada di [nomor 3](alur-fitur-tambahan.md). Urutannya:

1. **Manual, ikut tahap pertama.** Ambil sendiri, kurir toko dengan ongkir per wilayah, atau kirim paket dengan ongkir dan resi yang diisi staf. Tidak butuh akun apa pun.
2. **Biteship.** Pembeli melihat ongkir langsung, staf menekan "Pesan kurir", resi dan lacaknya masuk sendiri. Memakai akun dan saldo Biteship milik usahanya.

**Yang harus ditanyakan ke Biteship sebelum dibuat:** bolehkah satu aplikasi menyambungkan akun Biteship milik banyak usaha, dan bagaimana cara resminya. Kalau tidak boleh, pilihannya jadi satu akun BantuUMKM, dan itu berarti kita menalangi ongkir. Itu perlu diputuskan pemilik.

**Biteship tidak perlu disinkronkan ke marketplace.** Setahu kami, kurir pesanan Shopee, Tokopedia, dan Lazada diatur oleh marketplace-nya masing-masing. Biteship dipakai untuk pesanan dari halaman toko dan WA. Kurir dan marketplace jadi dua sambungan yang berdiri sendiri. Dicek lagi waktu izin mitranya diurus.

## 6. Sinkron marketplace
Beda dari tautan. Ini membuat stok dan pesanan berjalan dua arah, dan butuh izin tiap marketplace.

| Tempat | Yang diketahui |
|---|---|
| Shopee | Ada jalur untuk penyedia aplikasi. Syaratnya beda tiap negara, dan belum dicek di halaman resminya |
| Tokopedia | [Pintunya digabung dengan TikTok Shop Partner Center](https://developer.tokopedia.com/news/toko-ttspc0). Syarat terbarunya belum ketemu |
| Lazada | Ada Open Platform dengan akun pengembang terpisah dari akun penjual. Syarat untuk aplikasi yang melayani banyak toko belum ketemu |
| Instagram | Cukup tautan. Tidak ada rencana sinkron |

Dikerjakan satu marketplace dulu, yang paling banyak dipakai UMKM waktu uji coba. Wajib ada stok cadangan, dan sambungan yang putus harus kelihatan jelas.

## 7. Tampilan
Mengikuti [DESIGN.md](../DESIGN.md): hijau, mint, krem, sudut bulat, Plus Jakarta Sans, tanpa garis kotak dan tanpa bayangan tebal. Yang membuatnya terasa seperti toko adalah **foto barang yang besar**, bukan hiasan.

**Yang boleh diubah pemilik:** semuanya di [bagian 12](#12-tambahan-dari-pemilik-29-des-2026): template, warna, bentuk, huruf, dan susunan modul.

| Layar | Isinya |
|---|---|
| **Depan toko** | Sampul berwarna dengan nama besar, tanda buka atau tutup, kota, dan foto. Lalu cari, kelompok, dan barang: dua kolom di HP, empat di laptop. Barang unggulan boleh lebih besar |
| **Rincian barang** | Foto besar, geser untuk foto lain. Nama, harga, ukuran atau warna, sisa stok kalau pemilik mau menampilkan, cerita singkat. Satu tombol utama, lalu "Beli di tempat lain" |
| **Keranjang** | Panel yang naik dari bawah di HP dan dari samping di laptop. Barang, cara terima, isian pembeli, rincian total, satu tombol |
| **Lacak pesanan** | Status sekarang paling besar, langkah yang sudah lewat, cara bayar kalau waktunya, tombol chat toko |
| **Dashboard, Toko online** | Tiga bagian: Pesanan, Barang, Pengaturan. Pengaturannya di kiri, contoh toko yang langsung berubah di kanan |
| **Admin** | Toko yang menunggu dicek, laporan pembeli, tombol tutup dengan alasan |

- Komponen lama dipakai: `Button`, `Lencana`, `Panel`, `Isian`, `Pilihan`, `Cari`, `Keadaan`, `Memuat`, `DaftarTambahan`. Yang baru: `KartuJualan`, `TombolBeli`, `FotoBarang`, `Langkah`, lalu didaftarkan di DESIGN.md.
- Nama marketplace ditulis dengan kata dan ikon Lucide. Logo mereknya tidak dipakai sebelum aturannya dicek.
- Barang tanpa foto memakai alas berwarna dan gambar 3D sesuai jenisnya, jadi toko tidak kelihatan rusak.
- Keadaan yang wajib ada: memuat, toko kosong, barang habis, toko tutup, tidak ketemu, sinyal putus, dan tidak ada hasil cari.
- Dilihat di lebar 320, 360, 800, 1280, dan laptop. Tautan yang dibagikan ke WA menampilkan foto dan nama toko.
- Aplikasi HP: pemilik bisa menjawab pesanan, memilih barang, mengambil foto, dan membagikan tautan. Fiturnya wajib punya `ContohFitur` baru.

## 8. Keamanan
**Yang dijaga paling utama:** toko palsu untuk menipu, rekening toko diganti orang, data pembeli bocor, pesanan palsu, dan toko dipakai menembus akun usaha.

### Alamat dan pemisahan
- Halaman toko tidak pernah memakai atau menerima sesi dashboard dan admin. Kue sesi sekarang memakai awalan `__Host-`, jadi cuma terkirim ke alamatnya sendiri. Ini wajib tetap begitu dan diuji.
- Dari alamat toko, yang bisa dipanggil cuma jalur toko. Jalur dashboard dan admin dijawab tidak ada. Alamat toko **tidak** dimasukkan ke daftar asal yang dipercaya server.
- Pemilik tidak bisa memasukkan HTML, skrip, atau kode pelacak. Semua isian tampil sebagai tulisan biasa, ditambah aturan isi halaman (CSP) yang ketat.
- Toko dan dashboard ada di satu domain induk, jadi pemeriksaan asal permintaan tidak boleh cuma mengandalkan `SameSite`.
- `bantuumkm.id` **jangan** didaftarkan ke Public Suffix List. Dashboard dan server ada di subdomain berbeda, dan pendaftaran itu bisa memutus sesinya. Kalau nanti butuh pemisahan lebih kuat, toko dipindah ke domain khusus.

### Toko palsu dan tautan
- Terbit pertama, ganti nama, dan ganti alamat dicek tim. Alasannya: nomor WA pendaftar belum bisa dibuktikan karena penyedia WA belum ada.
- Tautan keluar cuma `https` dan cuma ke alamat resmi tempat yang didukung. Dicocokkan sebagai nama alamat utuh, jadi `shopee.co.id.penipu.com` ditolak. Tautan pendek ditolak karena tujuannya tidak kelihatan.
- Tujuannya disimpan server. Alamat toko tidak bisa dipakai untuk melempar orang ke alamat bebas.
- Tiap toko punya tombol **Laporkan toko**. Admin bisa menutup seketika, dan alasannya tercatat.
- Barang terlarang ditolak. Tim memegang daftarnya.

### Uang
- Harga, ongkir, biaya, dan total dihitung server dengan bilangan bulat. Total dari layar cuma dibandingkan, tidak dipakai.
- Rekening dan QRIS toko cuma bisa diubah **pemilik**, minta kata sandi lagi, tercatat, dan pemilik dikabari. Pesanan yang sudah menampilkan rekening lama diberi tanda.
- Pembeli menekan "Sudah bayar" **tidak** membuat pesanan lunas. Cuma staf yang memastikan, atau nanti kabar resmi dari penyedia bayar.
- Uang pembeli tidak pernah lewat BantuUMKM.

### Data pembeli
- Yang diminta cuma nama, WA, dan alamat kalau dikirim. Nomor dan alamat disimpan terkunci, dan dihapus 30 hari sesudah pesanannya selesai atau batal. Catatan uangnya tetap ada tanpa data itu.
- Tautan lacak memakai kode acak di belakang tanda `#`, jadi tidak tercatat di server web. Nomor WA dan alamat di sana disamarkan.
- Staf cuma melihat pesanan cabangnya. Admin melihat alamat pembeli cuma lewat sesi bantuan yang tercatat.
- Halaman toko tidak memuat pelacak pihak ketiga.

### Pesanan iseng dan beban server
- Pesanan belum menahan stok sebelum diterima.
- Batas per alamat internet, per nomor WA (3 yang menunggu), dan per toko (100 yang menunggu). Angkanya bisa diatur tim.
- Halaman toko disimpan sebentar supaya ramai pengunjung tidak membebani kasir. Kasir selalu didahulukan.
- Foto digambar ulang server, data lokasinya dibuang, ukurannya dibatasi, dan disimpan di R2. Nama berkasnya acak.

### Uji yang wajib lolos
| Dicoba | Harus |
|---|---|
| Mengubah harga, ongkir, total, atau status bayar dari layar | Ditolak |
| Membaca atau menjawab pesanan toko lain, cabang lain, atau dengan peran yang tidak berhak | Ditolak |
| Membuka jalur dashboard dan admin dari alamat toko | Ditolak |
| Menebak tautan lacak, dan memakai kode toko A di toko B | Ditolak |
| Nama toko terlarang, mirip, huruf asing, dan rebutan nama bersamaan | Ditolak, rebutan cuma satu yang dapat |
| Tautan `http`, `javascript`, alamat tiruan, dan tautan pendek | Ditolak |
| Skrip di nama toko, barang, catatan, dan nama pembeli | Tampil sebagai tulisan biasa |
| Menerima dua pesanan untuk stok terakhir bersamaan | Cuma satu yang berhasil |
| Kirim pesanan yang sama berkali-kali | Satu pesanan |
| Karyawan mengganti rekening toko | Ditolak |
| Barang yang tidak ditampilkan, modal, dan supplier | Tidak pernah keluar dari server |
| Foto palsu, terlalu besar, atau berisi lokasi | Ditolak atau dibersihkan |
| Toko ditutup admin atau paketnya habis | Pesanan baru ditolak, yang lama tetap bisa diselesaikan |

## 9. Di server
- Halaman toko ikut `apps/web`, dipilih dari alamat yang dibuka. Tidak menambah program baru, karena memori server terbatas.
- Browser pembeli memanggil jalur toko di alamat tokonya sendiri, lalu Caddy meneruskan jalur itu saja.
- Caddy bersama butuh satu blok baru untuk `*.bantuumkm.id` dengan sertifikat asal dari Cloudflare. Alamat yang sudah ada tetap ditulis satu-satu. Proyek lain di server itu tidak disentuh.
- Data baru: pengaturan toko, alamat toko, barang yang ditampilkan, foto barang, tempat jualan, permintaan pesanan beserta isinya, dan laporan pembeli. Semua dengan RLS seperti tabel lain.
- Membatalkan: matikan sakelar toko online di admin. Semua halaman tutup, data dan kasir tidak berubah.

## 10. Urutan mengerjakan
| Tahap | Isi | Butuh dari luar |
|---|---|---|
| **1** | Alamat toko, tampilan, foto barang, tombol WA, Instagram, dan tautan marketplace, pengecekan admin | R2 untuk foto, alamat bintang di Cloudflare |
| **2** | Pesan di sini, WA dicatat dulu, kurir manual, lacak pesanan, di web dan aplikasi HP | Tidak ada |
| **3** | Kurir lewat Biteship | Akun dan jawaban Biteship |
| **4** | Sinkron satu marketplace | Izin mitra |

Tahap 1 sudah berguna sendiri, jadi bisa dicoba UMKM tanpa menunggu yang lain. Tiap tahap berhenti dan menunggu aba-aba pemilik.

## 11. Yang diputuskan pemilik
Nomor 1 sampai 3 memakai kolom Saran, sesuai persetujuan 29 Des 2026. Nomor 4: dikerjakan sekarang.

| No | Pertanyaan | Saran |
|---|---|---|
| 1 | Bentuk alamat | `farhanstore.bantuumkm.id` |
| 2 | Terbit pertama dicek tim? | Ya, sampai nomor WA pendaftar bisa dibuktikan |
| 3 | Harga | Halaman dan tombol ke luar (tahap 1) masuk semua paket. "Pesan di sini" (tahap 2) memakai harga yang sudah ada, Rp39.000 per bulan |
| 4 | Kapan mulai | Sesudah alur daftar sampai tutup kasir dicoba di situs asli |

**Dicek ke orang hukum sebelum tahap 2:** kewajiban BantuUMKM sebagai penyedia tempat jualan online, dan syarat data pembeli. Belum dicek.

## 12. Tambahan dari pemilik, 29 Des 2026
### Tampilan bebas diatur
Toko disusun dari **modul**. Pemilik memilih template, lalu bebas menambah, menghapus, memindah, dan mengatur tiap modul. Yang diubah langsung kelihatan di contoh sebelahnya, dan baru tampil ke pembeli sesudah **Terbitkan**.

| Modul | Gaya |
|---|---|
| Banner | Panggung, Kolase, Huruf besar, Lengkung, Belah dua, Foto penuh, Besar, Geser |
| Kelompok barang | Pil, Bulatan, Petak |
| Semua barang | Petak, Bento, Daftar, Majalah, Geser |
| Barang pilihan | Geser, Sorotan, Bento, Petak |
| Foto | Mozaik, Berjalan, Petak, Geser |
| Cerita | Foto di samping, Kartu di atas foto, Tulisan besar |
| Pengumuman | Pita, Teks berjalan, Kartu |
| Keunggulan | Kartu, Baris |
| Cara pesan | Kartu, Berurutan |
| Tanya jawab | Lipat, Judul di samping |
| Jam dan alamat | Kartu, Baris, Huruf besar |
| Tempat belanja lain | Tombol, Petak, Daftar |
| Ajakan | Tengah, Menyamping |

- **Tema:** sepuluh template (Segar, Bersih, Hangat, Berani, Butik, Pasar, Malam, Ceria, Studio, Rumah). Warna utama, aksen, latar, kartu, bentuk sudut, huruf, dan kerapatan bisa diubah sendiri. Tiap modul bisa memakai warna alasnya sendiri.
- Warnanya bebas. Warna tulisan dipilih sistem dari kontrasnya, jadi tidak ada toko yang tidak terbaca.
- Menambah modul baru cukup satu isi di `contracts/toko.json` dan satu komponen di `packages/ui/src/toko`. Modul yang belum dikenal layar lama dilewati, bukan bikin rusak.
- Isinya cuma tulisan, pilihan, dan nomor foto. Tidak ada HTML, CSS, atau skrip dari pemilik.

### Membayar di halaman toko
- **Bayar di sini** butuh penyedia bayar. Selama belum ada, pilihannya **tidak ditampilkan sama sekali**, dan server menolaknya.
- Alurnya sudah dibuat dan diuji dengan penyedia tiruan yang cuma bisa menyala di komputer sendiri. Tidak ikut `MASA_UJI`, karena pembeli sungguhan bisa "melunasi" pesanan tanpa uang dan tokonya rugi.
- Yang jalan sekarang: **pesanan lewat WA yang tercatat**, WA langsung, Instagram, dan tautan marketplace.
- Aturan uangnya: jumlah dihitung server, kabar bayar harus sah dan jumlahnya pas, kabar dobel tidak menambah apa-apa, bayar telat atau sesudah batal masuk **Perlu dicek**, dan uangnya langsung ke akun usaha.

### Kurir
- Manual selalu ada: ambil sendiri, kurir toko dengan ongkir per wilayah, kirim paket dengan resi yang diisi staf.
- Biteship dibuat sebagai sambungan, disembunyikan sampai dinyalakan tim. Kuncinya milik usaha, disimpan terkunci, dan tidak pernah dikirim balik ke layar.
- Pesan kurir memakai nomor pesanan sebagai penanda, jadi jawaban yang hilang tidak membuat dua kiriman.

### Chat langsung
- Pembeli chat dari halaman toko tanpa akun. Pesannya didorong server ke dua sisi, tanpa halaman bertanya terus.
- Satu pembeli cuma bisa membuka percakapannya sendiri. Kuncinya acak, disimpan di HP-nya, dan yang disimpan server cuma sidiknya.
- Staf dikabari lewat notifikasi yang sudah ada, sekali tiap ada percakapan yang belum dibaca, bukan tiap pesan. Isi pesan dan nama orang tidak ikut ke layar kunci.
- Isi chat disimpan terkunci dan dihapus 90 hari sesudah pesan terakhir.
- **Masuk harga toko online, tidak dijual sendiri.** Biayanya kecil, dan toko tanpa chat terasa tanggung.

### Isi paket
| | Semua paket | Fitur tambahan Toko online, Rp39.000 per bulan |
|---|---|---|
| Halaman toko, tema, dan modul | Ya | Ya |
| WA langsung, Instagram, marketplace | Ya | Ya |
| Barang tampil | 30 | 500 |
| Pesanan tercatat dan lacak | | Ya |
| Chat langsung | | Ya |
| Kurir dan bayar di sini, kalau sudah dibuka | | Ya |

### Alamat
Sebelum alamat bintang di Cloudflare siap, toko dibuka di `bantuumkm.id/toko/farhanstore`. Begitu siap, `TOKO_DOMAIN` diisi dan alamatnya jadi `farhanstore.bantuumkm.id`. Yang lama diarahkan ke yang baru.

### Foto
Disimpan di database dulu, karena R2 belum dipasang: paling banyak 120 foto per usaha, digambar ulang server, dan disimpan browser pembeli supaya server tidak ditanya terus. Pindah ke R2 waktu tempatnya siap.
