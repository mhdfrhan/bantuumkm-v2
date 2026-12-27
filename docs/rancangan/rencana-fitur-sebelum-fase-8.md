# Rencana fitur tambahan sebelum Fase 8
Ditulis 26 Des 2026 atas permintaan pemilik: semua fitur yang bisa dibuat tanpa layanan luar dikerjakan dulu, dan **yang dibuat cuma yang tertulis di sini**. Kalau di tengah jalan perlu sesuatu di luar ini, berkas ini diubah dulu dan pemilik dikabari.

Sumbernya: [alur 24 fitur](alur-fitur-tambahan.md), [mesin hak](../blueprint-v2/bisnis/03-hak.md), [akses](../blueprint-v2/docs/03-akses.md), [keamanan](../blueprint-v2/docs/04-keamanan.md), [uji](../blueprint-v2/docs/17-uji.md), [desain](../DESIGN.md).

## 1. Keputusan pemilik yang dipakai
| Hal | Keputusan 26 Des 2026 |
|---|---|
| Absensi | **Tetap di Tumbuh** |
| Biaya QRIS langganan | **Ditanggung BantuUMKM**, tercatat di admin dan kelihatan oleh Admin Utama dan Keuangan |
| Poin | Bisa diatur bebas: belanja berapa dapat berapa poin |
| Layanan luar | Disambungkan paling akhir, sesudah semuanya jadi. Tempatnya disiapkan dan didaftar dari sekarang |
| Bayar di lokal | SumoPod dan Midtrans mode uji |
| Tampilan | Yang diuji cuma yang ditambah, diperbaiki, atau dihapus |

## 2. Urutan
| # | Fitur | Paket | Keadaan |
|---|---|---|---|
| 1 | [Poin yang bisa diatur](#poin-yang-bisa-diatur) | Semua | Jalan |
| 2 | [Biaya QRIS ditanggung BantuUMKM](#biaya-qris) | Admin | Jalan |
| 3 | [Komisi](#komisi) | Tumbuh | Jalan |
| 4 | [Cetak label](#cetak-label) | Semua | Jalan |
| 5 | [Layar dapur](#layar-dapur) | Tumbuh | Jalan |
| 6 | [Dokumen usaha](#dokumen-usaha) | Tumbuh | Jalan |
| 7 | [Stok lanjutan](#stok-lanjutan) | Maju | Jalan |
| 8 | [Slip gaji](#slip-gaji) | Tumbuh | Jalan |
| 9 | [Pesan dari meja](#pesan-dari-meja) | Tumbuh | Jalan |
| 10 | [Booking online](#booking-online) | Tumbuh | Jalan |
| 11 | [Bantuan atur usaha](#bantuan-atur-usaha) | Dijual per sesi | Jalan |
| 12 | [Tambahan 1 cabang](#tambahan-1-cabang) | Rp59.000 per bulan, bisa diatur | Jalan, 27 Des 2026 |

**Udah jadi, nggak dibuat lagi:** Paket kunjungan, Tambahan 5 karyawan, Nota premium. Laporan lanjutan dan Ringkasan AI isinya udah ada di Maju.
**Nunggu tempat simpan berkas (Fase 9):** Pindah data, Toko online. **Nunggu alat:** Timbangan. **Ditahan:** Kuota WA, Sinkron marketplace, Asisten kirim AI.

## 3. Alur yang sama buat semuanya
### Fitur yang masuk paket
| Tahap | Yang terjadi |
|---|---|
| Lihat | Muncul di Fitur. Kalau paketnya belum cukup, ada tanda paketnya dan contoh tampilannya. Karyawan nggak lihat harga |
| Nyalain | Pemilik menyalakan. Bawaannya mati, jadi menu orang lain nggak penuh |
| Atur | Ada aturan awal yang masuk akal dan contoh hitungannya |
| Pakai | Dari menu yang biasa dibuka, bukan menu baru kalau nggak perlu |
| Turun paket | Nggak bisa bikin baru. Yang lama tetap kelihatan, dan yang jadi hak orang tetap bisa diselesaikan |

### Fitur yang dibeli
Mesinnya udah ada dan diuji, jadi semua fitur memakai yang sama: pilih → rincian dari server, berlaku 15 menit → tagihan → QRIS SumoPod atau Midtrans → kabar lunas yang sah → fiturnya nyala.

| Kalau | Yang terjadi |
|---|---|
| Tombol bayar ketekan dua kali | Tetap satu tagihan |
| Browser ditutup sesudah bayar | Tetap lunas, karena kabarnya ke server |
| Penyedia bayar mati waktu bikin QRIS | Tagihannya kesimpan, tinggal tekan lagi |
| QRIS habis waktunya | Bikin kode baru di tagihan yang sama |
| Kebayar dua kali | Yang kedua ditandai dan dibalikin, fiturnya nggak dobel |
| Uang masuk tapi nominalnya beda atau tagihannya udah tutup | Ditahan buat dicek tim. Nggak ada yang ditebak |
| Udah dibayar tapi gagal dipasang | Tim menekan "Hitung ulang dan pasang", atau uangnya dibalikin |
| Berhenti | Jalan sampai masanya habis, lalu cuma bisa dilihat |

### Kalau ada yang rusak
- Satu tindakan satu transaksi database. Gagal di tengah berarti nggak ada yang tersimpan setengah.
- Pesannya bilang apa yang terjadi, data aman atau nggak, dan langkah berikutnya. Rincian teknisnya cuma di catatan server.
- Kasir nggak boleh ikut berhenti karena fitur tambahan. Yang nggak bisa dihitung ditandai, bukan menahan jualan, kecuali menyangkut uang nota itu sendiri.

## 4. Keamanan yang wajib di tiap fitur
1. Izin, cabang, dan paket diperiksa server di dalam transaksi yang sama dengan penyimpanannya.
2. Angka uang, poin, komisi, dan gaji dihitung server. Yang dikirim layar cuma dicocokkan.
3. Tabel baru memakai RLS paksa dan kunci gabungan ke usahanya. Catatan uang cuma bisa ditambah.
4. Tiap jalur baru masuk `TestEveryRouteIsClosed`: orang luar, usaha lain, dan kasir dicoba semua.
5. Halaman yang terbuka buat umum (meja, booking) memakai kode acak yang bisa diganti, batas per alamat, batas per cabang, isian yang dibatasi, dan nggak pernah menampilkan data pelanggan lain.
6. Tulisan dari pembeli nggak pernah dianggap perintah, juga oleh AI.
7. Perubahan aturan dan uang tercatat di Aktivitas: siapa, kapan, dari berapa jadi berapa.
8. Bilangan bulat buat uang. Pembulatan selalu ditulis arahnya.

Yang selalu dicoba dibobol: angka minus, pecahan, kebesaran, orang usaha lain, peran yang nggak boleh, tekan berkali-kali, dua orang bersamaan, versi lama menimpa yang baru, dan paket yang udah turun.

**Nggak ada sistem yang bisa dijamin nggak bisa ditembus.** Tujuannya berlapis: satu lapis jebol, yang lain masih menahan, dan ketahuan. Pemeriksaan pihak luar tetap wajib sebelum uang sungguhan.

## 5. Tiap fitur
### Poin yang bisa diatur
**Aturan pemilik:** tiap belanja Rp *kelipatan* dapat *jumlah* poin, 1 poin bernilai Rp *nilai*, paling sedikit dipakai *minimal* poin, hangus sesudah *bulan* tanpa belanja.

| Aturan | Awalnya | Batas |
|---|---|---|
| Kelipatan belanja | Rp10.000 | Rp1.000 sampai Rp10.000.000 |
| Poin tiap kelipatan | 100 | 1 sampai 100.000 |
| Nilai 1 poin | Rp1 | Rp1 sampai Rp10.000 |
| Paling sedikit dipakai | 1.000 poin | 1 sampai 1.000.000 |
| Hangus | 12 bulan | 0 (nggak pernah) sampai 60 |

- Belanja Rp25.000 dengan kelipatan Rp10.000 dihitung dua kali. Sisanya nggak dihitung, dan layarnya memberi contoh.
- Hadiahnya paling besar **50% dari belanja**, supaya salah ketik nggak bikin usaha rugi. Di atas 10% layarnya mengingatkan.
- Aturan dikunci di nota waktu dibuat. **Nilai poin nggak bisa diturunin selama masih ada pelanggan yang megang poin**, karena itu janji ke pembeli. Naik boleh.
- Pemilik lihat total poin yang masih dipegang pelanggan dan nilainya dalam rupiah.
- Sisa poin yang nggak pas dengan total nota nggak dipakai. Total Rp5.000 dengan nilai Rp300 berarti paling banyak 16 poin.
- **Uji:** retur sebagian dan semua balik persis, ganti aturan di tengah utang, nilai diturunin waktu ada saldo, hadiah lewat batas.

### Biaya QRIS
**Pelanggan bayar persis harganya.** Penyedia memotong dari uang yang masuk ke BantuUMKM.

| Penyedia | Biaya | Asal angkanya |
|---|---|---|
| SumoPod | 0,7% + Rp300 | Kabar bayarnya sendiri, jadi angka asli |
| Midtrans | 0,7% | Dihitung dari tarif, ditandai "perkiraan" karena kabarnya nggak menyebut potongan |

- Biaya dicatat di tiap uang masuk, termasuk yang kebayar dobel. Uang balik nggak mengembalikan biayanya, jadi tetap dihitung keluar.
- Tagihan lama yang biayanya dibayar pelanggan tetap ditulis begitu. Nggak diubah.
- **Admin, Tagihan, tab Untung:** Omset, Modal, Biaya QRIS yang kita tanggung, lalu **Untung bersih**, tiap bulan dan tiap penyedia. Rincian tiap tagihan menampilkan biaya dan yang benar-benar masuk. Bisa diunduh.
- **Yang bisa lihat:** Admin Utama dan Keuangan. Peran lain cuma kalau dikasih menu Tagihan.
- **Setelan SumoPod:** "Charge fee to customer" di akun SumoPod harus dimatikan. Selama masih nyala, server menolak membuka QRIS SumoPod daripada menagih pelanggan lebih.
- **Uji:** nominal pas, kabar lama yang masih memakai biaya pelanggan, bayar dobel, uang balik, kabar palsu, dan jumlah laporan sama dengan jumlah catatannya.

### Komisi
**Letak:** menu Komisi sendiri, di sebelah Absensi. Diubah dari "di dalam Karyawan", karena manajer memang nggak boleh membuka menu Karyawan. Aturannya ada di menu yang sama, cuma pemilik yang bisa mengubah.

**Aturan:** siapa (satu orang atau semua) · buat apa (yang **ngerjain** kerjaan, atau yang **jualan** di kasir) · barang atau layanan (satu atau semua) · persen atau rupiah per satuan. Kalau beberapa aturan kena, dipakai **satu yang paling khusus**: orang dan barangnya, lalu barangnya, lalu orangnya, lalu yang buat semua. Komisi nggak pernah menumpuk.

| Kejadian | Hitungannya |
|---|---|
| Kerjaan selesai **dan** lunas, atau nota kasir lunas | Komisinya masuk. Dari uang yang benar-benar dibayar: sesudah diskon dan sesudah poin, dibulatkan ke bawah |
| Komisi rupiah lebih besar dari harga barangnya | Paling banyak sebesar harga barangnya |
| Yang ngerjain atau jualan pemiliknya sendiri | Nggak dihitung |
| Masih utang | Belum masuk. Aturannya dikunci waktu nota dibuat atau kerjaan pertama kali selesai |
| Biaya tambahan dan ongkir | Nggak dihitung. Kerjaan yang cuma diisi totalnya tanpa barang dihitung dari totalnya |
| Pesanan dapur yang dibayar di kasir | Dihitung sebagai jualan kasir, bukan kerjaan |
| Barang diretur atau kerjaan dibatalin | Turun sesuai yang balik. Kalau udah dibayar, jadi minus dan dipotong dari berikutnya |
| Dua orang ngerjain | Yang mengatur membaginya dalam persen, jumlahnya harus 100. Tiap orang memakai aturannya sendiri |
| Aturan diganti | Cuma buat yang berikutnya |

**Alur bayar:** komisi terkumpul → manajer cek rinciannya dan menandai "udah dicek" → pemilik tekan Bayar, pilih tunai, transfer, atau QRIS → jadi pengeluaran kelompok Gaji di cabang itu. Tunai mengurangi laci yang lagi dibuka. Pengeluarannya dibatalin berarti komisinya balik jadi belum dibayar, dan cuma pemilik yang bisa membatalkannya.

| Siapa | Boleh |
|---|---|
| Pemilik | Semuanya |
| Manajer | Lihat, bagi, dan tandai dicek di cabangnya. Nggak bisa mengatur aturan, membayar, atau menyentuh komisinya sendiri |
| Keuangan | Lihat aja |
| Karyawan lain | Lihat punya sendiri |

**Turun dari Tumbuh:** nggak ada komisi baru. Yang udah didapat tetap kelihatan, tetap ikut retur, dan tetap bisa dibayar.
**Uji:** retur sesudah dibayar, dua orang menekan Bayar bersamaan, jumlah bayar beda dari yang dilihat, kasir mengintip komisi orang, manajer cabang lain, aturan ke orang usaha lain, persen di atas 100, dan jumlah catatan selalu sama dengan saldonya.

### Cetak label
**Letak:** Stok, Cetak label. Buat stiker A4 biasa dari browser. Printer label nunggu alat.
**Alur:** pilih barang dan jumlahnya → pilih ukuran stiker (3x8, 4x10, 5x13) → pilih isi: nama, harga, barcode, kedaluwarsa → geser halus kalau miring → cetak satu lembar coba → cetak semua.
**Aturan:** kode memakai kode barangnya. Kalau belum punya, dibuatkan kode dalam yang unik per cabang. Paling banyak 1.000 label sekali cetak. Harga di label mengikuti harga waktu dicetak dan tanggalnya bisa ditulis.
**Boleh:** pemilik, manajer, pengurus stok. **Uji:** kode kembar, kode dibaca ulang oleh pemindai kita, posisi di ketiga ukuran.

### Layar dapur
**Letak:** Dapur, Pasang layar. Daftar dapur biasa tetap ada di semua paket.
**Alur:** tablet membuka alamat `/layar` dan menampilkan 6 angka (10 menit, sekali pakai) → pemilik memasukkannya di HP → pilih bagian dari kelompok barang → pesanan urut waktu → Mulai → Selesai → kelihatan "siap diantar".
Arahnya dibalik dari rancangan awal (kodenya dibuat pemilik lalu diketik di tablet). Dengan begini kode yang ditebak orang cuma memasang tablet itu ke dapur si penebak sendiri, bukan ke dapur orang lain.
**Aturan:** layarnya cuma bisa lihat dan memindah tahap dapur di cabang itu. Nggak kelihatan harga, nomor pelanggan, atau menu lain. Paling banyak 5 layar per cabang. Putus berarti tulisan besar "Terputus". Pemilik bisa mencabut layar kapan aja, langsung berhenti.
**Uji:** kode ditebak, kode dipakai dua kali, layar yang dicabut, layar meminta data cabang lain.

### Dokumen usaha
**Letak:** kartu pesanan, Bikin dokumen. Kop dan syaratnya di Pengaturan, Dokumen.
**Alur:** pilih penawaran, surat kerja, atau serah terima → isinya dari pesanan → lengkapi → cetak atau kirim tautan.
**Aturan:** sesudah dikirim isinya **terkunci**. Mengubah berarti versi baru, versi lama tetap bisa dibuka. Tautan bisa dicabut. Nomornya urut per usaha. Penawaran punya tanggal berlaku dan tombol setuju dari pembeli yang mencatat waktu dan versinya.
**Tambahan waktu dibuat:** kartu proyek yang masih nego juga bisa dibuka, supaya penawarannya bisa dibikin sebelum klien setuju. Tiap simpan langsung terkunci jadi satu versi, nggak ada draf. Di aplikasi HP cetaknya lewat tautan webnya. Serah terima nggak menampilkan harga.
**Uji:** mengubah yang terkunci, tautan yang dicabut, menyetujui versi lama, isian HTML.

### Stok lanjutan
**Letak:** Stok, Rencana beli.
**Alur:** isi batas dan lama kirim pemasok → saran beli muncul beserta alasannya → pengurus stok mengajukan → pemilik menyetujui → jadi belanjaan biasa. Kelebihan di cabang lain ditawarkan pindah.
**Rumus:** jual rata-rata per hari 30 hari terakhir × (lama kirim + 7 hari) + batas menipis − stok − yang lagi dipesan, dibulatkan ke atas ke satuan beli. Barang yang belum 7 hari dijual nggak disarankan.
**Kapan muncul:** kalau stok + yang lagi dipesan udah nggak lebih dari batas menipis + jual per hari × lama kirim. Kiriman antar cabang yang masih di jalan ikut dihitung sebagai "lagi dipesan". Bahan yang kepakai produksi juga dihitung terpakai.
**Yang diatur per barang:** batas menipis, satuan beli, dan lama kirim (0 sampai 60 hari). Kalau belum diatur: satuan dasar dan 2 hari.
**Aturan:** nggak pernah belanja sendiri. Yang mengajukan nggak bisa menyetujui, kecuali pemilik. Penyetuju boleh mengubah jumlah dan harga, tapi barangnya cuma yang diajukan. Paling banyak 20 pengajuan menunggu. Kelebihan cabang lain cuma ditampilkan ke yang boleh mengatur stok cabang itu. Turun paket: pengajuan lama masih bisa ditolak. **Uji:** barang baru, stok minus, dua orang menyetujui bersamaan, barang selundupan, cabang lain.

### Slip gaji
**Letak:** Karyawan, tab Gaji (cuma pemilik). Karyawan melihat slipnya sendiri di Akunku, karena menu Karyawan nggak dibuka buat mereka. Datanya dari Absensi dan Komisi.
**Alur:** isi gaji pokok dan jenisnya (bulanan atau harian) → pilih bulan → server menghitung: pokok atau hari masuk × upah, ditambah komisi yang belum dibayar, tambahan, dikurangi potongan → pemilik cek → Bayar → slipnya terkunci dan karyawan bisa melihat miliknya.
**Aturan:** pajak dan BPJS **nggak dihitung**, dan itu ditulis di slipnya. Satu orang satu slip per bulan. Bayar lewat slip melunasi komisinya sekalian, jadi nggak dobel.
**Rincian aturannya:**
- Harian: hari masuk diambil dari absen yang sah. Pemilik boleh membetulkan jumlah harinya (0 sampai 31), misalnya karena lupa absen, dan slipnya mencatat dua-duanya. Absen yang belum disetujui diberi tahu dulu.
- Komisi yang ikut cuma komisi di cabang yang lagi dibuka, karena uangnya keluar dari cabang itu. Komisi yang minus nggak memotong gaji, tetap dipotong dari komisi berikutnya.
- Tambahan dan potongan paling banyak 10 baris, masing-masing punya nama. Jumlah akhirnya harus lebih dari nol.
- Bulan yang bisa dibayar: bulan ini sampai 12 bulan ke belakang.
- Masuk pengeluaran kelompok Gaji **tanpa nama orangnya**, supaya yang cuma boleh melihat pengeluaran nggak tahu gaji siapa.
- Salah bayar: pemilik membatalkan pengeluarannya. Slipnya jadi batal tapi tetap kelihatan, komisinya balik jadi belum dibayar, dan bulan itu bisa dibayar lagi.
- Turun paket: nggak bisa bikin slip baru. Slip lama tetap bisa dibaca pemilik dan orangnya.

**Uji:** komisi dibayar dua jalan, bulan yang sama dua kali, karyawan mengintip gaji orang.

### Pesan dari meja
**Letak:** Pesanan, Permintaan meja. QR dicetak dari Atur meja.
**Alur:** pembeli memindai → pilih menu → kirim → staf menyetujui → masuk dapur → bayar ikut alur kafenya.
**Aturan:** nggak masuk dapur sebelum disetujui. Harga dihitung ulang server waktu disetujui. Menu habis langsung hilang. Paling banyak 30 baris, 5 permintaan menunggu per meja. Kode meja bisa diganti sekali tekan. Nggak minta nama atau nomor.
**Rincian aturannya:**
- Sesudah disetujui: kalau cabangnya memakai cara bayar belakangan, masuk dapur. Kalau mejanya masih punya pesanan yang belum dibayar, ditambahkan ke situ. Kalau cabangnya bayar dulu, masuk ke Keranjang tersimpan di Kasir dengan nama mejanya, jadi tinggal dibayar.
- Harga yang dilihat pembeli dihitung server. Kalau harganya berubah sebelum disetujui, staf melihat harga lama dan barunya, dan yang dipakai harga baru.
- Permintaan yang 2 jam nggak dijawab dianggap lewat. Paling banyak 100 permintaan menunggu per cabang.
- Ada saklar "Terima pesanan dari meja" yang bisa dimatikan staf waktu lagi rame. Bawaannya mati sampai kodenya dibuat.
- Kode per meja, bisa diganti satu meja atau semuanya. Yang membuat dan mengganti kode: yang boleh mengatur meja. Meja yang dibuang dari denah kodenya langsung mati.
- Pembeli bisa melihat keadaan pesanannya di halaman yang sama: menunggu, diterima, atau ditolak beserta alasannya.
- Paketnya **Tumbuh**, nggak dijual terpisah.

**Uji:** kode lama, harga dari pembeli, banjir pesanan, meja usaha lain.

### Booking online
**Letak:** Jadwal, Permintaan. Tautannya di Pengaturan.
**Alur:** pemilik membuka jam dan layanan → pelanggan memilih jam kosong → jadi permintaan yang menahan jamnya 2 jam → staf menyetujui → kerjaan biasa → datang atau nggak datang.
**Aturan:** yang duluan dapat, dijaga database. Halaman umum cuma menunjukkan kosong atau penuh, tanpa nama siapa pun. Nomor WA pembooking disimpan terkunci. "Tutup hari ini" membatalkan semua jam hari itu dan mendaftar siapa yang perlu dikabari. Pengingat otomatis nunggu WA.
**Rincian aturannya:**
- Paketnya **Tumbuh**, buat usaha jasa reservasi yang pakai janji. Kelas, antrean, dan paket kunjungan nggak lewat sini. Tautannya satu per cabang dan bisa diganti sekali tekan.
- Yang diatur per cabang: hari dan jam buka booking, berapa orang yang bisa dilayani bareng, paling mepet berapa jam sebelumnya, paling jauh berapa hari ke depan, layanan apa aja beserta lamanya, dan tulisan aturannya (misalnya soal uang muka) yang dibaca pelanggan sebelum kirim. Yang mengatur: yang boleh mengelola Jadwal. Bawaannya mati.
- Jam ditawarkan tiap 30 menit. Satu jam dianggap penuh kalau yang dilayani bareng udah sebanyak batasnya. Yang dihitung: permintaan yang masih menunggu, booking yang udah disetujui, dan jadwal yang dicatat sendiri oleh staf, ditambah jeda antar jadwal kalau dipasang.
- Pelanggan mengisi nama, nomor WA, dan catatan. Nggak perlu akun dan nggak ada pembayaran di halaman itu. Harganya dihitung server, termasuk tarif jam ramai.
- Batasnya: 2 permintaan menunggu per nomor WA, 40 per cabang, ditambah batas per alamat internet. Permintaan yang 2 jam nggak dijawab dianggap lewat dan jamnya kosong lagi.
- Waktu menyetujui, staf boleh sekalian memilih petugas dan tempatnya. Jam dan harganya dicek lagi. Sesudah itu jadi jadwal biasa dan mengikuti cara bayar cabangnya, misalnya nunggu uang muka.
- Nama pembooking nggak otomatis disambungkan ke pelanggan lama yang namanya sama, supaya harga khusus orang lain nggak kepakai.
- Nomor WA cuma kelihatan oleh yang boleh mengubah Jadwal, dan dihapus 30 hari sesudah harinya lewat.
- "Tutup hari ini" (bisa juga hari lain): permintaan yang menunggu ditolak dengan alasannya, jadwal yang belum dibayar dibatalkan. Yang udah bayar, udah datang, ikut kelas, atau pakai paket kunjungan **nggak** dibatalkan otomatis supaya uang dan jatahnya nggak salah, tapi tetap masuk daftar yang perlu dikabari. Membuka lagi harinya nggak menghidupkan yang udah batal.
- Turun paket: tautannya ketutup, jadwal yang udah disetujui tetap jalan.

**Uji:** dua orang satu jam, jam lampau, banjir booking, mengintip jadwal.

### Bantuan atur usaha
Yang kurang: pelanggan memilih tiga waktu → tim memilih satu atau menawarkan lain → sesi dengan daftar centang → pelanggan menekan "Udah beres" atau "Belum" → tiketnya ditutup. Ganti jadwal gratis sekali. Tim nggak datang berarti jadwal ulang atau uang balik.

**Rincian aturannya:**
- Sesinya dibuat server begitu tagihannya lunas, atau waktu tim kasih gratis. Beli dua berarti dua sesi di obrolan yang sama, dijalanin satu-satu.
- Waktunya Senin sampai Sabtu, mulai jam 09.00 sampai 17.00 WIB, tiap jam bulat, paling jauh 14 hari. Pelanggan memilih tepat tiga waktu yang beda, paling cepat 12 jam lagi. Tim boleh nawarin satu sampai tiga waktu lain. Di layar jamnya ngikut zona cabangnya.
- Satu orang tim nggak bisa pegang dua sesi di jam yang sama. Ini dijaga database, jadi dua klik barengan tetap aman.
- Ganti jadwal sebelum mulai: gratis sekali, langsung dari layarnya. Berikutnya lewat obrolan, tim yang bukain. Pelanggan nggak datang juga kehitung satu kali ganti. Sistem nggak pernah menghanguskan sesi sendiri.
- Lewat 15 menit dari jamnya dan timnya belum mulai, pelanggan bisa menekan "Pilih jadwal lagi" (nggak kehitung ganti) atau "Minta uang balik". Uangnya tetap dibalikin tim lewat halaman Tagihan yang udah ada, bukan otomatis. Yang gratis nggak punya tombol uang balik.
- Tim mencentang delapan hal: data usaha, barang dan harga, stok awal, cara bayar, karyawan, nota, coba satu penjualan, dan baca laporan. Kalau ada yang belum, wajib nulis alasannya.
- Pelanggan bilang "Belum": sesi lanjutannya gratis, sekali otomatis. Kalau masih belum juga, ditandai penting dan tim yang mutusin. Nggak dijawab 7 hari, tim boleh menutupnya.
- Obrolannya nggak bisa ditutup selama sesinya belum selesai, supaya yang udah dibayar nggak hilang.
- Uangnya dibalikin penuh berarti sesi yang belum selesai ikut batal. Kalau tim milih "yang udah didapat tetap dipakai", sesinya tetap ada.
- **Nggak ada langkah izin bantu.** Keputusan pemilik 23 Des 2026: tim yang berwenang boleh membuka data usaha tanpa persetujuan pelanggan, semuanya tercatat di Aktivitas usahanya. Layarnya bilang itu apa adanya.

**Uji:** pelanggan mengaku jadi tim, jam ngawur, jam yang udah diambil, dua klik barengan, karyawan, usaha lain, dan sesi yang uangnya udah balik.

### Tambahan 1 cabang
Disetujui 27 Des 2026. Sama seperti Tambahan 5 karyawan: beli → jatah cabang nambah → habis masanya, cabang yang paling baru ditahan dan datanya utuh. Paling banyak 2, karena tiga cabang lebih murah naik ke Tumbuh. Harga, isi, dan batasnya diatur dari admin, lihat [rencana uang, alat, dan Khusus](rencana-uang-alat-khusus.md).

## 6. Layanan luar, disiapkan dari sekarang
Semuanya punya tempat di Admin, Sambungan, dan statusnya **mati** sampai kuncinya dipasang dan uji cobanya lolos. Langkah daftarnya di [EXTERNAL_SETUP](../project/EXTERNAL_SETUP.md).

| Buat apa | Penyedia | Yang bisa pemilik mulai sekarang |
|---|---|---|
| Bayar langganan | SumoPod, Midtrans | Matikan "Charge fee to customer" di SumoPod. Daftar akun Midtrans atas nama BantuUMKM |
| Pembeli bayar ke usaha | DOKU, Midtrans | Hubungi DOKU soal Partner API |
| Kurir | Biteship | Tanya apakah tiap usaha boleh memakai akunnya sendiri lewat kita |
| WA otomatis | Meta | Daftar bisnis dan verifikasi jadi Tech Provider |
| Email | Belum dipilih | Siapkan domain |
| Simpan berkas | Cloudflare R2 | Daftar akun |

Penyimpanan berkas (R2) ditambahkan ke daftar Sambungan admin 26 Des 2026, sebelumnya kelewat.

Cara nyambungnya satu bentuk buat semua: alamatnya terdaftar, ada batas waktu, nggak mengikuti pengalihan, kabar masuk diperiksa tanda tangannya, kabar yang sama cuma diproses sekali, dan kuncinya cuma di server.

## 7. Selesai kalau
- Server: gofmt, vet, uji unit, uji integrasi, dan percobaan membobolnya lolos.
- Tampilan: cek tipe, uji data contoh, lalu layar yang berubah dibuka di 390 dan 1280.
- Web, aplikasi, admin, dan data contoh hitungannya sama.
- Catatan di `docs/project` diperbarui, termasuk yang belum dibuktikan.

Sebelas fitur di bagian 2 sudah melewati keempatnya, 26 Des 2026. Hasilnya di [CURRENT_STATUS](../project/CURRENT_STATUS.md).
