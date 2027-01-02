# Alur usaha tiap kategori dan subkategori
Dibuat 25 Des 2026 untuk T07-M, langkah pertama. **Status: disetujui pemilik 25 Des 2026.** Sudah dibuat di server, web, dan aplikasi HP. Aplikasi HP masih memakai data contoh sampai Fase 8. Keputusan teknisnya di [0011](../decisions/0011-alur-usaha.md).

Acuannya [Blueprint v2 usaha](../blueprint-v2/usaha/) dan cerita pemilik. Isinya 10 kategori, 57 subkategori, dan 49 alur.

## Cara bacanya
- Alur berbeda kalau **urutan kerja atau waktu bayarnya** berbeda. Kalau cuma beda isian, misalnya ukuran atau nomor seri, itu tetap satu alur.
- Waktu daftar: pilih kategori, pilih subkategori, lalu pilih alurnya. Di tabel subkategori, **yang tebal jadi saran pertama** dan bisa diganti.
- Kolom asal: **Dari kamu** berarti dari cerita pemilik, **Planning** berarti sudah ada di Blueprint v2, **Usulanku** berarti belum ada di planning dan perlu diputuskan.
- Subkategori yang cuma punya satu alur langsung memakainya, jadi nggak ditanya.

## 1. Toko & perdagangan eceran
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| T1 | **Pilih, bayar, bawa** | Pembeli pilih barang → kasir hitung → bayar → nota dan barang dibawa | Langsung di kasir | Planning |
| T2 | **Dilayani dulu, bayar di kasir** | Pelayan bantu pilih dan buat catatan → pembeli ke kasir → bayar → barang diambil atau diantar ke kendaraan | Di kasir, sebelum barang keluar | **Usulanku** |
| T3 | **Pesan dulu, diambil atau diantar** | Pesanan masuk → pilih ambil atau antar, ongkir terpisah → disiapkan → diambil atau diantar → selesai | Lunas di awal, uang muka, atau waktu barang sampai | Planning |
| T4 | **Pesanan marketplace** | Nomor pesanan dicatat → barang dikemas → resi diisi → dikirim → selesai atau retur | Lewat marketplace | Planning |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Kelontong & sembako | **T1 Pilih, bayar, bawa**, T3 Pesan dulu, diambil atau diantar | Satuan campur: dus, pak, bungkus, dan timbangan dalam satu nota |
| Minimarket | **T1 Pilih, bayar, bawa**, T3 Pesan dulu, diambil atau diantar | Pindai barcode, keranjang bisa ditahan dulu |
| Buah dan sayur | **T1 Pilih, bayar, bawa**, T3 Pesan dulu, diambil atau diantar | Berat wadah dipotong, yang busuk dicatat |
| Kain dan tekstil | **T1 Pilih, bayar, bawa**, T2 Dilayani dulu, bayar di kasir | Dipotong per meter, sisa gulungan dihitung |
| Bahan bangunan | **T1 Pilih, bayar, bawa**, T2 Dilayani dulu, bayar di kasir, T3 Pesan dulu, diambil atau diantar | Satuan beda tiap barang, ongkir terpisah |
| Pakaian dan sepatu | **T1 Pilih, bayar, bawa**, T3 Pesan dulu, diambil atau diantar | Stok per ukuran dan warna, bisa tukar barang |
| Kosmetik | **T1 Pilih, bayar, bawa**, T3 Pesan dulu, diambil atau diantar | Yang lewat tanggal nggak bisa dijual |
| Elektronik & aksesori HP | **T1 Pilih, bayar, bawa**, T2 Dilayani dulu, bayar di kasir, T3 Pesan dulu, diambil atau diantar | Nomor seri dan garansi tiap unit |
| Frozen food | **T1 Pilih, bayar, bawa**, T3 Pesan dulu, diambil atau diantar | Tanggal habis dan barang rusak dicatat |
| Parfum isi ulang | **T1 Pilih, bayar, bawa** | Isi dan botol dihitung terpisah |
| Pet shop | **T1 Pilih, bayar, bawa**, T3 Pesan dulu, diambil atau diantar | Grooming bisa dinyalakan, memakai alur J5 |
| Toko pertanian | **T1 Pilih, bayar, bawa**, T3 Pesan dulu, diambil atau diantar | Nomor batch dan isi sak tiap produk |
| Toko online barang fisik | **T4 Pesanan marketplace**, T3 Pesan dulu, diambil atau diantar | Pesanan yang sama nggak tercatat dua kali |

## 2. Makanan & minuman
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| M1 | **Bayar dulu, diantar ke meja** | Pesan di kasir → bayar → nomor mejanya dicatat, boleh kosong → dibikin → diantar ke meja → selesai | Di awal | Dari kamu |
| M2 | **Bayar dulu, ambil sendiri** | Pesan di kasir → bayar → dapat nomor antrean → dibikin → nomornya dipanggil → diambil | Di awal | Dari kamu |
| M3 | **Makan dulu, bayar di akhir** | Pilih meja atau menunya dulu, mejanya boleh kosong → pesan → dimasak → diantar → boleh nambah → bayar, boleh dibagi → meja kosong lagi | Di akhir | Dari kamu |
| M4 | **Pilih, bayar, langsung dibawa** | Pembeli sebut atau ambil pilihannya → dihitung → bayar → diserahkan. Tanpa meja dan tanpa layar dapur | Langsung | Planning |
| M5 | **Pesan buat tanggal tertentu** | Pesan jumlah, tanggal, dan alamat → uang muka → batas ubah pesanan → belanja dan masak → diantar atau diambil → lunas | Uang muka, lalu dilunasi | Planning |
| M6 | **Pesanan aplikasi** | Pesanan masuk dari aplikasi atau chat → nomornya dicatat → dibikin → kurir ambil → selesai | Lewat aplikasi, atau langsung kalau dari chat | Planning |
| M7 | **Isi atau tukar galon di tempat** | Galon kosong diterima → diisi atau ditukar → bayar → dibawa | Langsung | Planning |
| M8 | **Galon diantar** | Pesan → diantar → galon kosong diambil balik → bayar | Waktu diantar | Planning |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Kafe & kedai kopi | **M1 Bayar dulu, diantar ke meja**, M2 Bayar dulu, ambil sendiri, M3 Makan dulu, bayar di akhir | Ukuran, gula, es, dan topping |
| Restoran & rumah makan | **M3 Makan dulu, bayar di akhir**, M1 Bayar dulu, diantar ke meja, M4 Pilih, bayar, langsung dibawa | Pindah meja, nambah pesanan, bagi tagihan. M4 cocok buat warung yang lauknya dipilih di depan |
| Gerobak & jajanan | **M4 Pilih, bayar, langsung dibawa**, M2 Bayar dulu, ambil sendiri | Menu favorit dan jumlah cepat, nama pembeli nggak ditanya |
| Toko roti | **M4 Pilih, bayar, langsung dibawa**, M5 Pesan buat tanggal tertentu | Jual roti jadi, atau terima pesanan kue |
| Katering | **M5 Pesan buat tanggal tertentu** | Jumlah porsi, tanggal acara, batas ubah pesanan |
| Dapur pesanan online | **M6 Pesanan aplikasi** | Pesanan dari banyak aplikasi jadi satu antrean |
| Depot air minum | **M7 Isi atau tukar galon di tempat**, M8 Galon diantar | Galon yang dibawa pelanggan dan jaminannya |

## 3. Jasa pengerjaan
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| K1 | **Tinggal dulu, bayar waktu ambil** | Barang diterima → dihitung biayanya → dikerjakan → dicek → siap diambil → bayar → diserahkan | Waktu ambil, boleh uang muka dulu | Planning |
| K2 | **Tinggal dulu, bayar di awal** | Barang diterima → dihitung → lunas → dikerjakan → dicek → siap diambil → diserahkan | Di awal | Planning |
| K3 | **Ditunggu sampai jadi** | Datang → masuk antrean → dikerjakan → bayar → selesai | Di akhir, bisa diganti jadi di awal | **Usulanku** |
| K4 | **Dijemput dan diantar** | Minta dijemput → barang diambil → dihitung → dikerjakan → diantar balik → bayar → selesai | Waktu diantar, boleh di awal | Planning |
| K5 | **Disetujui dulu baru dikerjakan** | Pesan → diukur atau dibuatkan desain → pelanggan setuju → uang muka → dikerjakan → dicoba atau dicek → lunas → diserahkan | Uang muka, lalu lunas waktu ambil | Planning |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Laundry kiloan | **K1 Tinggal dulu, bayar waktu ambil**, K2 Tinggal dulu, bayar di awal, K4 Dijemput dan diantar | Berat minimum, lalu cuci, kering, setrika, kemas |
| Laundry satuan | **K1 Tinggal dulu, bayar waktu ambil**, K2 Tinggal dulu, bayar di awal, K4 Dijemput dan diantar | Label tiap potong, nggak boleh ada yang ketinggalan |
| Cuci sepatu dan tas | **K1 Tinggal dulu, bayar waktu ambil**, K2 Tinggal dulu, bayar di awal, K4 Dijemput dan diantar | Bahan dan kerusakan awal dicatat |
| Percetakan dan fotokopi | **K3 Ditunggu sampai jadi**, K5 Disetujui dulu baru dikerjakan | Fotokopi ditunggu. Banner dan undangan disetujui desainnya dulu |
| Penjahit dan permak | **K1 Tinggal dulu, bayar waktu ambil**, K3 Ditunggu sampai jadi, K5 Disetujui dulu baru dikerjakan | Permak ditinggal atau ditunggu. Jahit baru diukur dan dicoba dulu |
| Cuci kendaraan | **K3 Ditunggu sampai jadi**, K1 Tinggal dulu, bayar waktu ambil | Tarif beda tiap kelas kendaraan, ada antrean |

## 4. Jasa reservasi
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| J1 | **Datang langsung, antre** | Datang → dapat nomor → dipanggil → dilayani → bayar | Di akhir | Planning |
| J2 | **Janji dulu, bayar setelah selesai** | Pilih layanan dan jam → dikonfirmasi → datang → dilayani → bayar | Di akhir | Planning |
| J3 | **Janji pakai uang muka** | Pilih jam → bayar uang muka → jamnya terkunci → datang → dilayani → lunasi sisanya | Uang muka, lalu di akhir | Planning |
| J4 | **Bayar lunas dulu, baru pakai** | Pilih jam → lunas → jamnya terkunci → datang dan pakai → selesai, tambah jam ditagih lagi | Di awal | **Usulanku** |
| J5 | **Dititip, lalu dijemput** | Janji atau datang langsung → dititip → dikerjakan → siap dijemput → bayar → diserahkan | Waktu dijemput | Planning |
| J6 | **Paket beberapa kali datang** | Beli paket → tiap datang jatahnya berkurang satu → habis → beli lagi | Di awal | Planning |
| J7 | **Kelas dengan jadwal tetap** | Daftar ke kelas → bayar → kursinya terkunci → dicatat hadir tiap pertemuan → selesai | Di awal | Planning |
| J8 | **Iuran tiap bulan** | Daftar → bayar bulan pertama → masuk kelas → bulan depan ditagih lagi | Tiap bulan | **Usulanku** |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Barbershop | **J1 Datang langsung, antre**, J2 Janji dulu, bayar setelah selesai, J3 Janji pakai uang muka | Bisa pilih pegawai, satu pegawai satu pelanggan |
| Salon & spa | **J2 Janji dulu, bayar setelah selesai**, J1 Datang langsung, antre, J3 Janji pakai uang muka, J6 Paket beberapa kali datang | Pegawai dan ruangan sama-sama harus kosong. J6 di planning termasuk fitur tambahan berbayar |
| Studio foto atau musik | **J3 Janji pakai uang muka**, J4 Bayar lunas dulu, baru pakai | Ruangan, alat tambahan, dan jeda persiapan |
| Lapangan olahraga | **J4 Bayar lunas dulu, baru pakai**, J3 Janji pakai uang muka | Harga beda di jam ramai |
| Grooming hewan | **J5 Dititip, lalu dijemput** | Ukuran hewan dan jam jemput |
| Kursus dan kelas | **J7 Kelas dengan jadwal tetap**, J6 Paket beberapa kali datang, J8 Iuran tiap bulan | Jumlah kursi dan kehadiran |

## 5. Bengkel & perbaikan
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| B1 | **Dicek, disetujui, baru dikerjakan** | Barang diterima → dicek → biaya diajukan → pelanggan setuju → dikerjakan → dites → bayar → diserahkan | Waktu ambil, boleh uang muka buat suku cadang | Planning |
| B2 | **Servis cepat ditunggu** | Datang → harga disebut dan disetujui di tempat → dikerjakan → bayar → selesai | Di akhir | **Usulanku** |
| B3 | **Teknisi datang ke rumah** | Pesan jadwal → teknisi datang → dicek → biaya disetujui → diperbaiki → dites → bayar | Di tempat, biaya kunjungan terpisah | Planning |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Bengkel motor | **B2 Servis cepat ditunggu**, B1 Dicek, disetujui, baru dikerjakan | Kilometer dan suku cadang yang diganti |
| Bengkel mobil | **B1 Dicek, disetujui, baru dikerjakan**, B2 Servis cepat ditunggu | Pengecekan per bagian, tambahan biaya harus disetujui lagi |
| Servis HP | **B1 Dicek, disetujui, baru dikerjakan**, B2 Servis cepat ditunggu | Kondisi layar dan barang titipan, PIN nggak dicatat |
| Servis laptop dan komputer | **B1 Dicek, disetujui, baru dikerjakan** | Izin soal data, hasil tes dicatat |
| Servis elektronik rumah | **B3 Teknisi datang ke rumah**, B1 Dicek, disetujui, baru dikerjakan | B1 buat barang yang dibawa ke tempat servis |

## 6. Penyewaan aset
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| S1 | **Pesan tanggal, lalu ambil** | Cek yang kosong → pesan tanggal → bayar sewa dan jaminan → kondisi dicek → dibawa → dikembalikan → dicek lagi → jaminan balik | Sebelum dibawa, boleh uang muka waktu pesan | Planning |
| S2 | **Datang langsung sewa** | Datang → cek yang kosong → bayar sewa dan jaminan → dibawa → dikembalikan → dicek → jaminan balik | Di awal | **Usulanku** |
| S3 | **Diantar, dipasang, dibongkar** | Pesan tanggal acara → uang muka → diantar → dipasang → acara → dibongkar → dihitung lagi → lunas | Uang muka, lalu dilunasi | Planning |
| S4 | **Pakai sopir** | Pesan tanggal dan tujuan → uang muka → sopir jemput → dipakai → selesai → lunasi, termasuk kelebihan jam. Tanpa jaminan | Uang muka, lalu di akhir | **Usulanku** |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Rental motor & mobil | **S1 Pesan tanggal, lalu ambil**, S2 Datang langsung sewa, S4 Pakai sopir | Kilometer, bensin, jam kembali |
| Kamera & lensa | **S1 Pesan tanggal, lalu ambil**, S2 Datang langsung sewa | Nomor seri, baterai, dan perlengkapan |
| Alat camping | **S1 Pesan tanggal, lalu ambil**, S2 Datang langsung sewa | Tenda basah belum bisa disewa sampai kering |
| Alat pesta | **S3 Diantar, dipasang, dibongkar**, S1 Pesan tanggal, lalu ambil | Yang kurang waktu kembali tetap tercatat di luar |
| Kostum | **S1 Pesan tanggal, lalu ambil**, S2 Datang langsung sewa | Bisa coba dulu. Yang lagi dicuci nggak bisa disewa |

## 7. Grosir & distribusi
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| G1 | **Pesan, kirim, bayar tempo** | Pesanan → batas utang dicek → stok disiapkan → dikirim, boleh sebagian → diterima → ditagih → lunas | Setelah diterima, sesuai tempo | Planning |
| G2 | **Ambil di gudang, bayar langsung** | Pesan di tempat → barang disiapkan → bayar → dibawa | Langsung | **Usulanku** |
| G3 | **Kiriman rutin** | Jadwal tetap → jumlah dipastikan → ditimbang → dikirim → ditagih sesuai yang diterima | Sesuai tempo | Planning |
| G4 | **Sales ambil pesanan** | Sales datang ke toko → catat pesanan → gudang buat daftar muat → dikirim per area → ditagih per toko | Sesuai tempo, atau waktu dikirim | Planning |
| G5 | **Sales bawa barang keliling** | Barang dimuat ke mobil → dijual langsung di toko → sore hari uang disetor dan sisa barang dihitung | Langsung ke sales | **Usulanku** |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Grosir sembako | **G1 Pesan, kirim, bayar tempo**, G2 Ambil di gudang, bayar langsung | Harga turun kalau belinya banyak |
| Agen minuman | **G1 Pesan, kirim, bayar tempo**, G2 Ambil di gudang, bayar langsung | Krat dan botol kosong yang harus balik |
| Pemasok restoran | **G3 Kiriman rutin**, G1 Pesan, kirim, bayar tempo | Berat asli yang ditagih, ada barang pengganti |
| Distributor umum | **G4 Sales ambil pesanan**, G5 Sales bawa barang keliling, G1 Pesan, kirim, bayar tempo | Sales, area, dan tagihan per toko |

## 8. Produksi sederhana
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| P1 | **Bikin buat stok** | Rencana → bahan dihitung → bahan dikeluarkan → dibikin → hasil dicek → masuk stok → dijual | Waktu barang jadinya dijual | Planning |
| P2 | **Bikin sesuai pesanan** | Pesanan dan ukuran → uang muka → bahan dihitung → dibikin → dicek → lunas → diserahkan | Uang muka, lalu dilunasi | Planning |
| P3 | **Bahan dari pelanggan** | Bahan titipan diterima → dihitung → dikerjakan → hasil dan sisa bahan dicek → bayar upah → diserahkan | Upahnya saja | **Usulanku** |
| P4 | **Titip jual ke warung** | Barang jadi dititip → dicek berkala → yang laku ditagih → sisanya diambil atau ditambah | Setelah laku | **Usulanku** |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Produksi roti | **P1 Bikin buat stok**, P2 Bikin sesuai pesanan, P4 Titip jual ke warung | Adonan sampai kemas, nomor produksi |
| Konveksi | **P2 Bikin sesuai pesanan**, P1 Bikin buat stok, P3 Bahan dari pelanggan | Jumlah per ukuran dan sisa kain |
| Kerajinan | **P1 Bikin buat stok**, P2 Bikin sesuai pesanan | Jam kerja dan komponen |
| Minuman kemasan | **P1 Bikin buat stok**, P4 Titip jual ke warung | Dari liter jadi jumlah botol |

## 9. Jasa profesional & lapangan
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| R1 | **Penawaran, lalu bayar bertahap** | Permintaan → penawaran → disepakati → uang muka → dikerjakan → dicek dan direvisi → diserahkan → sisa ditagih | Bertahap | Planning |
| R2 | **Harga tetap, langsung dikerjakan** | Pilih layanan → uang muka atau lunas → dikerjakan → revisi sesuai jatah → diserahkan | Di awal, atau dibagi dua | **Usulanku** |
| R3 | **Paket buat tanggal acara** | Pilih paket → uang muka, tanggalnya terkunci → acara → pilih foto → diedit → lunas → hasil dikirim | Uang muka, lalu dilunasi | Planning |
| R4 | **Datang ke lokasi, sekali selesai** | Pesan jadwal dan alamat → tim datang → dikerjakan → dicek bareng → bayar | Setelah selesai | Planning |
| R5 | **Per sesi** | Janji → sesi berjalan → ringkasan ditulis → bayar | Di akhir, bisa diganti jadi di awal | Planning |
| R6 | **Langganan bulanan** | Sepakat isi dan harganya → dikerjakan tiap bulan → ditagih tiap bulan → berhenti kapan saja | Tiap bulan | **Usulanku** |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Desain grafis | **R1 Penawaran, lalu bayar bertahap**, R2 Harga tetap, langsung dikerjakan | Jumlah konsep dan jatah revisi |
| Pembuatan website | **R1 Penawaran, lalu bayar bertahap**, R6 Langganan bulanan | R6 buat perawatan setelah webnya jadi |
| Fotografi acara | **R3 Paket buat tanggal acara** | Tim, pemilihan foto, dan kirim hasil |
| Jasa kebersihan | **R4 Datang ke lokasi, sekali selesai**, R1 Penawaran, lalu bayar bertahap, R6 Langganan bulanan | Alamat cuma kelihatan ke petugasnya |
| Konsultasi | **R5 Per sesi**, R1 Penawaran, lalu bayar bertahap | Catatan sesi nggak ikut tercetak di nota |

## 10. Produk digital
| Kode | Alur | Urutannya | Bayarnya | Asal |
|---|---|---|---|---|
| D1 | **Bayar dulu, baru diproses** | Nomor dan nominal dicek → bayar → diproses → hasilnya dicek → selesai, atau uang balik kalau gagal | Di awal | Planning |
| D2 | **Bayar dulu, dapat kode** | Pilih voucher → bayar → satu kode diberikan → selesai | Di awal | Planning |

| Subkategori | Alur yang bisa dipilih | Yang khas |
|---|---|---|
| Pulsa dan kuota | **D1 Bayar dulu, baru diproses** | Yang belum pasti nggak dikirim ulang |
| Voucher digital | **D2 Bayar dulu, dapat kode** | Satu kode cuma buat satu pembeli |

## Yang sama di semua alur
- **Bayar nanti, uang muka, garansi, dan retur bukan alur sendiri.** Itu tambahan yang bisa dinyalakan kalau jenis usahanya memang cocok.
- **Aturan uang dan stok nggak ikut berubah** waktu alurnya beda. Uang muka bukan hasil jualan sampai barang atau jasanya diserahkan, jaminan tetap uang titipan, dan stok cuma keluar sekali. Lihat [0009](../decisions/0009-kerjaan-sembilan-kategori.md).
- **Ganti alur nggak mengganggu yang masih jalan.** Pesanan lama selesai pakai alur lamanya, pesanan baru pakai alur baru.
- **Tiap alur terpisah.** Kalau satu alur rusak, alur, kategori, dan fitur lain tetap jalan.

## Keputusan pemilik (25 Des 2026)
1. Satu usaha boleh memakai lebih dari satu alur. Satu jadi yang utama, sisanya tambahan.
2. Tiap cabang boleh punya alur sendiri. Kalau tidak diatur, ikut usahanya. Yang bisa mengubah cuma pemilik.
3. Alur yang butuh bagian baru sudah jadi 28 Des 2026: **J8 dan R6** (tab Langganan), **G5 dan P4** (tab Dibawa sales atau Titip jual), **P3** (bahan titipan di pesanannya). Aturannya di [rencana sebelum Fase 9](rencana-sebelum-fase-9.md) bagian G.

**J6 Paket beberapa kali** sudah jadi di langkah ketiga. Paketnya dibayar lunas dulu, jatahnya berkurang tiap datang, dan ada masa berlakunya. Harganya buat semua kedatangan. Ini fitur tambahan berbayar, jadi baru bisa dipakai lewat server setelah pembelian fitur tambahan ada di Fase 6.

## Rancangan
Tabel alurnya ada di satu tempat, `packages/data/src/alur.ts`, dan dipakai semua layar.
- Alur adalah **potongan urut dari tahap kategorinya**, jadi aturan stok, uang, dan laporannya tetap satu.
- Alur cuma boleh **menambah syarat bayar**. Syarat yang sudah ada tidak pernah dilonggarkan.
- Tiap pesanan **menyimpan alurnya sendiri**. Ganti alur cuma berlaku buat pesanan baru.
- Fitur yang dibutuhkan alur ikut nyala, dan tidak bisa dimatikan selama alurnya masih dipakai.

| Tempat | Yang terjadi |
|---|---|
| Daftar | Sesudah pilih subkategori, pilih cara kerjanya. Saran pertama sudah terpilih, boleh tambah yang lain. Kalau cuma ada satu, tidak ditanya |
| Pengaturan | Kartu cara kerja: ganti yang utama, tambah, lepas, dan atur per cabang |
| Form kerjaan | Muncul "Caranya gimana?" kalau alurnya lebih dari satu. Isiannya ikut alur yang dipilih |
| Papan kerja | Tahap yang tidak dipakai dilewati. Kalau belum dibayar atau belum ada harganya, layar bayar atau harganya langsung terbuka |
| Kasir makanan | Bayar dulu: nomor meja boleh kosong sejak 2 Jan 2027, tanpa meja dipanggil pakai nomor nota. Bayar di akhir: pakai denah meja |

### Yang dijaga server
- Alur usaha dan alur per cabang disimpan, dengan izin pemilik, dan dicatat siapa yang mengubah.
- Server yang menentukan tahap berikutnya dari alur pesanannya, bukan dari kiriman layar.
- Jawaban tolak yang jelas: `belum_lunas`, `belum_muka`, `belum_harga`.
- Pilihan alur ikut di pendaftaran dan diperiksa cocok dengan subkategorinya.
- Pesanan lama tanpa alur tetap jalan seperti sekarang.
- P2: rencana produksi dan tanda "sudah dibuatkan" disimpan sekaligus, supaya tidak dobel kalau dua orang menekan bersamaan.
- Aplikasi HP memakai data contoh yang sama. Layarnya ikut dibuat satu kategori demi satu kategori.
