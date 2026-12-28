# Rencana sebelum Fase 9
Tanggal: 27 Des 2026. Diminta pemilik sesudah [cek besar](../project/PROGRESS_LOG.md): bug, celah, dan fitur yang belum ada dibereskan dulu. Dikerjakan urut dari atas, satu bagian selesai dan teruji baru lanjut. Fase 9 tetap menunggu aba-aba.

**Yang berlaku di semua bagian**
- Server yang menghitung dan memutuskan. Uang tetap bilangan bulat. Tiap jalur baru punya uji yang mencoba membobolnya.
- Sekali jadi di server, web, dan aplikasi HP. Data contoh ikut, supaya bisa dicoba tanpa server.
- Fitur baru bawaannya mati atau kosong, jadi usaha yang sudah jalan tidak berubah sendiri.
- Tidak ada paket baru. Migrasi baru mulai 00039, yang lama tidak disentuh.

| # | Bagian | Status |
|---|---|---|
| A1 | [Nota dobel di dashboard](#a1-nota-dobel-di-dashboard) | Selesai |
| A2 | [Modal per gram](#a2-modal-per-gram) | Selesai |
| A3 | [Retur paket](#a3-retur-paket) | Selesai |
| A4 | [Pelayan mencatat pesanan](#a4-pelayan-mencatat-pesanan) | Selesai |
| B | [Dapur langsung berubah dan perannya](#b-dapur-langsung-berubah-dan-perannya) | Selesai |
| C1 | [Migrasi katalog berhenti dijual dulu](#c-celah) | Selesai |
| C2 | [Poin buat yang bayar belakangan](#c-celah) | Selesai |
| C3 | [Peran Keuangan admin](#c-celah) | Selesai |
| C4 | [Formulir kontak](#c-celah) | Selesai |
| C5 | [Kebijakan privasi](#c-celah) | Selesai |
| C6 | [Data lama dibersihkan](#c-celah) | Selesai |
| C7 | [Peringatan salah sandi berkali-kali](#c-celah) | Selesai |
| D1 | [Tutup akun](#d1-tutup-akun) | Selesai |
| D2 | [Kabar harga naik](#d2-kabar-harga-naik) | Selesai |
| E | [Yang belum ada di HP](#e-yang-belum-ada-di-hp) | Selesai |
| F | [Ongkir, pajak, layanan, pembulatan, promo](#f-tambahan-di-nota) | Selesai |
| G1 | [Tagihan tiap bulan, J8 dan R6](#g1-tagihan-tiap-bulan-j8-dan-r6) | Selesai |
| G2 | [Barang dibawa atau dititip, G5 dan P4](#g2-barang-dibawa-atau-dititip-g5-dan-p4) | Selesai |
| G3 | [Bahan milik pelanggan, P3](#g3-bahan-milik-pelanggan-p3) | Selesai |

## A1 Nota dobel di dashboard
**Sebab:** nomor kirim dibuat tiap panel bayar dibuka. Jawaban hilang, panel ditutup, dibuka lagi, nomornya baru.
**Perbaikan:** nomornya milik keranjang, bukan milik panel. Baru ganti kalau notanya jadi atau keranjangnya dikosongkan. Kalau jawabannya hilang lalu isi keranjangnya diubah, dashboard menanyakan dulu nasib nomor lama ke server sebelum memakai nomor baru.
**Uji:** jawaban hilang lalu bayar lagi, isi keranjang diubah sesudah jawaban hilang, dua keranjang berurutan yang isinya sama.

## A2 Modal per gram
**Sebab:** modal disimpan rupiah bulat per satuan dasar. Rp12.500 per kg jadi Rp13 per gram.
**Perbaikan:** modal disimpan sampai seperseribu rupiah per satuan dasar, tetap bilangan bulat di dalam. Hasil akhirnya baru dibulatkan ke rupiah satu kali per baris. Berlaku di barang, resep, isi paket, belanja, kirim antar cabang, barang rusak, nota, kerjaan, dan laporan. Angka lama tetap sama nilainya. Harga jual tetap rupiah bulat.
**Tampilan:** modal boleh ditulis pakai koma, misalnya Rp12,5 per gram.
**Uji:** belanja 1 kg Rp12.500 dijual per gram modalnya pas Rp12.500, belanja Rp400 per kg tetap punya modal, resep kopi 18 gram, web dan server menghitung sama.

## A3 Retur paket
**Sebab:** yang balik dihitung dari isi paket hari ini.
**Perbaikan:** waktu dijual, server mencatat barang apa saja yang keluar buat tiap baris nota. Retur mengembalikan catatan itu sebanding jumlahnya, dihitung menumpuk supaya retur sedikit-sedikit tetap pas. Berlaku juga buat menu yang punya resep. Nota lama yang belum punya catatan memakai cara lama.
**Uji:** isi paket diganti, dikurangi, barang di dalamnya dihapus, retur setengah lalu setengah.

## A4 Pelayan mencatat pesanan
**Sebab:** peran Penerima pesanan cuma boleh melihat Dapur, dan layar mejanya nempel di menu Kasir.
**Perbaikan:** Penerima pesanan dapat hak **catat** di Dapur. Dia membuka menu **Pesanan** berisi denah meja, membuat pesanan, dan menambah pesanan di meja yang sama. Terima uang, diskon, dan ubah harga tetap ditolak. Usaha yang sudah ada ikut berubah kalau peran bawaannya belum pernah diubah pemilik.
**Uji:** pelayan membuat dan menambah pesanan, ditolak waktu mencoba bayar, diskon, ganti harga, jual lewat kasir, dan cabang lain.

## B Dapur langsung berubah dan perannya
**Kondisi sekarang:** tablet layar dapur bertanya tiap 4 detik. Menu Dapur yang dibuka koki pakai akunnya tidak berubah sendiri. Permintaan dari meja dan booking juga bertanya terus.

### Listener, bukan tanya terus
1. Pesanan masuk atau berubah. Database memberi tanda **sesudah** datanya tersimpan.
2. Tiap server punya **satu** sambungan pendengar ke database, berapa pun layarnya.
3. Layar yang terbuka memegang satu sambungan diam. Server mengirim sinyal pendek berisi bagian mana yang berubah, **tanpa isi pesanan**. Layar lalu mengambil datanya satu kali lewat jalur biasa, jadi izinnya tetap diperiksa.
4. Banyak perubahan berdekatan digabung jadi satu pengambilan.
5. Sambungan putus: dicoba lagi dengan jeda yang makin panjang dan diacak, lalu mengambil sekali. Selama putus layarnya bilang "Terputus".

**Beban:** layar yang diam tidak menyentuh database. Tidak ada koneksi database yang ditahan per layar. Paling banyak 6 sambungan per orang dan 2.000 per server, lewat itu ditolak dengan sopan dan layarnya memakai cadangan sekali semenit. Sambungan diganti tiap 30 menit supaya izin yang dicabut ikut berhenti.
**Dipakai di:** layar dapur, menu Dapur, denah meja, semua papan kerja, permintaan meja, dan booking. Di web dan HP.

### Peran di usaha yang punya dapur
| Peran | Di Dapur |
|---|---|
| Pemilik, Manajer | Semua, termasuk memasang layar |
| Koki atau barista | Lihat semua tiket, mulai masak, centang, tandai siap. Layarnya tanpa harga |
| Pelayan | Catat pesanan, lihat yang siap, tandai sudah diantar |
| Kasir | Lihat, dan pesanannya otomatis masuk dapur |
| Tablet layar dapur | Tanpa akun, cuma tahap masak di satu cabang |

### Masuk paket atau dijual terpisah
**Tetap masuk paket, tidak dijual terpisah.**
- **Semua paket:** menu Dapur yang langsung berubah, dibuka pakai akun koki.
- **Tumbuh ke atas:** tablet layar dapur tanpa akun, dibagi per bagian, sampai 5 layar per cabang.

| Aplikasi | Layar dapur |
|---|---|
| [Majoo](https://majoo.id/majoo-kds) | Cuma di paket Prime, Rp999.000 per cabang per bulan |
| [Loyverse](https://loyverse.com/pricing) | Gratis |
| [Olsera](https://olsera.com/en/pos/restoran) | Bisa tampil di layar dapur, letak paketnya tidak ditulis |
| Moka, Qasir, Pawoon | Halaman resminya tidak menyebut harga layar dapur |

Alasannya: sudah ada yang gratis, jadi dijual terpisah bakal kelihatan mahal. Bebannya di server juga kecil. Tumbuh sudah jauh di bawah Majoo Prime.
**Uji:** pesanan kasir muncul di layar lain di bawah 2 detik, transaksi yang batal tidak mengirim sinyal, cabang dan usaha lain tidak dapat sinyal, izin dicabut, banyak layar bersamaan, sambungan pendengar diputus lalu pulih.

## C Celah
- **C1 Migrasi katalog:** statusnya dikembalikan ke draf sampai tempat simpan berkas ada (Fase 9). Impor sendiri dari Excel tetap gratis.
- **C2 Poin:** kerjaan dan pesanan dapat poin waktu selesai **dan** lunas, dari uang yang benar-benar dibayar. Aturan poinnya dikunci waktu kerjaannya dibuat. Uang balik menarik poinnya. Jaminan dan denda tidak dapat poin. Nota pelunasannya tidak dihitung lagi.
- **C3 Keuangan admin:** hak Tagihan jadi **atur**, supaya bisa menyetujui dan mengirim uang balik. Persetujuan dua orang buat jumlah besar tetap berlaku.
- **C4 Kontak:** formulir di situs masuk ke admin, menu Tiket, bagian **Dari situs**, termasuk pengajuan modul khusus. Dibatasi per alamat internet, tanpa tautan yang bisa ditekan, dan terhapus 180 hari sesudah selesai. Nomor WA, email, jam balas, dan alamat usaha diisi dari admin. Yang kosong tidak ditampilkan.
- **C5 Privasi:** menyebut AI, foto absen, suara, bantuan tim, dan berapa lama disimpan.
- **C6 Data lama:** nomor kirim lewat 60 hari dan surat yang sudah terkirim 30 hari lewat dibuang perawatan. Surat yang belum terkirim dan sudah lewat 7 hari ikut dibuang karena kodenya pasti sudah mati.
- **C7 Salah sandi:** lima kali salah berturut-turut memberi kabar ke pemilik akunnya, paling sering sekali sehari.
- **Paket npm:** `css-what`, `domutils`, dan `minimatch` ikut paket lain dan belum ada versi aman yang cocok. Tidak dipaksa. Dicek lagi sebelum rilis.

## D1 Tutup akun
**Letak:** Akunku, Tutup akun. Penjelasan umumnya di situs, `/tutup-akun`, karena toko aplikasi memintanya.
**Karyawan:** masukkan kata sandi, akunnya langsung mati dan nomornya lepas. Catatan kerja di usaha tetap ada karena itu milik usahanya.
**Pemilik:**
1. Diperlihatkan yang harus beres dulu: kasir masih buka, uang balik yang jalan, dan saldo yang belum dicairkan.
2. Diajak unduh data.
3. Ketik nama usaha dan kata sandi.
4. Usahanya langsung berhenti. Karyawan keluar, tautan nota, meja, booking, dan layar dapur mati, tagihan yang menunggu dibatalkan.
5. Ada **30 hari** buat berubah pikiran. Pemilik masih bisa masuk, unduh, dan menekan Batal tutup.
6. Lewat 30 hari: nama, nomor, alamat, foto, dan logo dihapus. Catatan uangnya tinggal angka tanpa nama, sesuai aturan catatan uang tidak pernah dihapus.
**Uang:** sisa paket tidak otomatis balik. Aturan uang balik yang biasa tetap berlaku dan ditulis sebelum menekan.
**Uji:** karyawan menutup usaha, kata sandi salah, nama tidak cocok, kasir masih buka, batal di hari ke-29, sesudah lewat datanya benar-benar hilang, usaha lain tidak tersentuh.

## D2 Kabar harga naik
Harga paket atau fitur yang sudah dijual cuma bisa **naik** paling cepat 30 hari sesudah diterbitkan. Turun boleh langsung. Begitu dijadwalkan, pemilik yang memakainya dapat kabar, dan halaman Paket menampilkan harga lama, harga baru, dan tanggalnya.
**Uji:** admin mencoba menaikkan besok, jadwal dibatalkan, pemilik yang tidak memakai tidak dikabari.

## E Yang belum ada di HP
| Fitur | Yang dibuat |
|---|---|
| Foto absen | Dilihat yang boleh mengatur absensi. Tidak disimpan di HP |
| Matikan tautan nota | Di rincian nota |
| QR meja | Lihat, ganti, dan bagikan tautan tiap meja |
| Impor barang | Pilih berkas CSV lewat pemilih berkas HP, cek dulu, baru simpan |
| Isi otomatis AI | Ketik, hasilnya dicek dulu. Suara lewat papan ketik HP |

## F Tambahan di nota
Semua diatur di Pengaturan, Nota dan biaya. Bawaannya mati.

**Urutan hitungan:** harga barang → promo → diskon baris → diskon nota → poin → **biaya layanan** → **ongkir** → **pajak** → **pembulatan tunai**.

| Bagian | Aturan |
|---|---|
| Promo beli X gratis Y | Per barang, satuan yang sama, ada tanggalnya. Tidak digabung dengan harga promo atau grosir, dipilih yang paling murah buat pembeli. Tidak dihitung sebagai diskon kasir |
| Biaya layanan | Persen, 0 sampai 20. Pendapatan usaha |
| Ongkir | Diketik kasir, rupiah bulat. Ditulis terpisah di laporan |
| Pajak | Nama dan persen diisi pemilik, 0 sampai 15. Dihitung dari barang dan layanan, bukan ongkir. **Titipan**, jadi tidak masuk hasil jualan atau untung |
| Pembulatan tunai | Ke Rp100, Rp500, atau Rp1.000, turun atau terdekat. Cuma kalau seluruhnya tunai. Baris sendiri, bukan diskon |

- Tiap tambahan disimpan di baris sendiri bersama persennya, jadi mengganti aturan tidak mengubah nota lama.
- Retur mengembalikan pajak dan layanan sebanding barangnya. Pembulatannya ikut sebanding. Ongkir balik cuma kalau semua barangnya balik.
- Komisi dan poin dihitung dari barangnya saja.
- Berlaku di kasir, pesanan meja, nota tanpa internet, struk, tautan nota, laporan, dan unduhan. Kerjaan lain memakai pajak dan ongkir.
**Uji:** jumlah baris ditambah tambahan selalu sama dengan totalnya, retur sedikit-sedikit habis pas, web dan server sama di ribuan contoh, laci cocok.

## G1 Tagihan tiap bulan, J8 dan R6
**Letak:** papan kerja usaha itu, tab Langganan.
**Alur:** pilih pelanggan, isi, harga, dan tanggal tagih → bulan pertama langsung jadi tagihan → bulan berikutnya server membuat tagihannya sendiri → dibayar lewat Terima bayaran biasa → bisa dijeda atau berhenti kapan saja.
**Aturan:** satu langganan satu tagihan per bulan, dijaga database. Tanggal 31 jatuh di hari terakhir bulan pendek. Harga baru berlaku bulan depan. Berhenti tidak menghapus tagihan yang sudah ada. Tidak pernah memotong uang sendiri.

## G2 Barang dibawa atau dititip, G5 dan P4
**Alur:** pilih sales atau warung, isi barang → stok cabang berkurang dan pindah jadi "lagi dibawa" → waktu balik isi jumlah yang laku dan yang balik → yang laku jadi nota, yang balik masuk stok, yang hilang dicatat rusak.
**Aturan:** barang yang dibawa bukan penjualan. Laku + balik + hilang harus sama dengan yang dibawa. Harga dikunci waktu dibawa. Warung boleh dicek berkali-kali, sisanya tetap di sana. Uangnya lewat bayar biasa, jadi masuk laci atau bon.

## G3 Bahan milik pelanggan, P3
**Alur:** catat bahan titipan dan jumlahnya → dikerjakan → isi yang terpakai dan sisanya → upah dibayar → hasil dan sisa bahan diserahkan.
**Aturan:** bahannya tidak pernah masuk stok, modal, atau nilai barang usaha. Terpakai + sisa + rusak harus sama dengan yang diterima. Pesanan tidak bisa ditutup sebelum sisanya dicatat.

## Urutan dan cara mundur
A → B → C → D → E → F → G. F paling akhir di antara yang menyangkut nota karena paling banyak menyentuh hitungan uang, dan butuh A2 selesai dulu. Tiap migrasi punya jalan mundur dan menolak mundur kalau sudah ada catatan uangnya.
