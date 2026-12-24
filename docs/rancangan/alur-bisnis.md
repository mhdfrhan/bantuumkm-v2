# Alur bisnis tiap jenis usaha
> Bahan pelengkap. Acuan utama tetap [Blueprint v2](../blueprint-v2/README.md). Kalau berbeda, ikuti v2 dan [arahan pemilik](../project/ARAHAN_PEMILIK.md).

Dibuat otomatis dari [alur-usaha.json](../../contracts/alur-usaha.json) oleh [tambahan.mjs](../../contracts/tambahan.mjs). Ubah JSON-nya, lalu jalankan ulang. Status: rancangan 2026-12-23, belum diuji ke pemilik usaha.

Menu dan modul ada di [peta usaha](peta-usaha.md), aturan kasir dan untung di [kasir dan untung](kasir-dan-untung.md).

## Dari mana modalnya
| Cara hitung | Isi modal | Stok berkurang | Dipakai |
|---|---|---|---|
| **Harga beli** | Rata-rata harga beli, ditambah ongkos belanja kalau dicatat. | Saat dibayar atau diserahkan | Toko & perdagangan eceran, Grosir & distribusi |
| **Resep** | Bahan sesuai takaran, kemasan, dan susut. Upah serta gas boleh ditambah sebagai perkiraan. | Saat pesanan mulai dibuat | Makanan & minuman |
| **Bahan dan upah jasa** | Bahan habis pakai, upah per pekerjaan, dan jasa pihak lain. | Saat pekerjaan dimulai | Jasa pengerjaan |
| **Suku cadang dan upah** | Harga beli suku cadang, upah mekanik, dan jasa pihak lain. | Saat suku cadang dipasang | Bengkel & perbaikan |
| **Biaya pakai** | Perawatan, pembersihan, dan perkiraan penyusutan tiap kali disewa. | Barang tidak berkurang, cuma keluar sementara | Penyewaan aset |
| **Biaya bikin** | Bahan, upah, kemasan, dan bagian yang gagal, dibagi jumlah barang jadi. | Bahan saat produksi dimulai, barang jadi saat dijual | Produksi sederhana |
| **Biaya proyek** | Bahan, upah, sewa alat, dan pihak lain yang dicatat ke proyek itu. | Saat bahan dikirim ke lokasi | Jasa profesional & lapangan |
| **Biaya melayani** | Upah atau komisi petugas dan biaya langsung lain. | Tidak ada stok yang dipotong | Jasa reservasi |
| **Harga dari penyedia** | Saldo yang terpotong, ditambah biaya penyedia. | Saldo turun saat transaksi berhasil | Produk digital |

Cara di tabel ini jadi pilihan awal. Tiap barang tetap boleh beda. Contoh: salon menghitung bahan dan upah untuk smoothing, tetapi harga beli untuk sampo yang dijual.

## Contoh hitungan
Semua angka rekaan. Hitungannya dijalankan ulang setiap kali dokumen dibuat.

### Beras di toko kelontong
- Modal Rp14.000/kg, jual Rp16.000/kg.
- Pembeli ambil ¼ kg: bayar Rp4.000, modal Rp3.500, untung Rp500.
- Kalau harga khusus ¼ kg dibuat Rp4.500, untungnya Rp1.000.
- Pembeli bilang "beras Rp10.000": sistem menghitung 625 gram.

### Mi beli sedus, jual satuan
- Sedus Rp112.000 isi 40, jadi modal Rp2.800 per bungkus.
- Jual satuan Rp3.500, untung Rp700 per bungkus.
- Jual sedus Rp128.000, untung Rp16.000.

### HPP kopi susu di kafe
- Kopi 18 g: Rp3.240
- Susu 120 ml: Rp2.400
- Gula aren 20 ml: Rp700
- Gelas, tutup, sedotan: Rp1.100
- Susut 5%: Rp372
- **HPP Rp7.812**. Jual Rp18.000, untung kotor Rp10.188 atau 56,6% dari harga jual.
- Diskon 10%: pembeli bayar Rp16.200, untung kotor jadi Rp8.388.

### Sales menjual di atas harga toko
- Modal Rp80.000, harga toko Rp100.000, sales menjual Rp115.000.
- Selisih di atas harga toko Rp15.000, untung kotor seluruhnya Rp35.000.
- Kalau selisih jadi hak sales: toko Rp20.000, sales Rp15.000.
- Kalau dijual Rp90.000, itu diskon Rp10.000 dan untung kotornya Rp10.000.

### Dua diskon dalam satu nota
- Barang A 2 x Rp20.000, diskon barang Rp5.000: Rp35.000. Barang B Rp15.000.
- Subtotal Rp50.000, diskon nota 10% Rp5.000.
- Diskon nota dibagi ke barang: A Rp3.500, B Rp1.500. Dengan begitu untung tiap barang tetap benar.
- Pembeli bayar Rp45.000.

### Laundry 3,5 kg
- Tarif Rp7.000/kg: Rp24.500.
- Sabun, listrik, dan plastik Rp3.150, upah borongan Rp5.250.
- Sisa Rp16.100 sebelum sewa tempat dan biaya lain.

### Bengkel, suku cadang dan jasa
- Kampas rem Rp60.000 dengan modal Rp42.000, ongkos pasang Rp35.000.
- Upah mekanik 40% dari ongkos: Rp14.000.
- Pelanggan bayar Rp95.000. Untung barang Rp18.000, untung jasa Rp21.000.

### Sewa kamera dengan jaminan
- Dua hari Rp300.000, jaminan Rp500.000. Jaminan bukan penjualan.
- Telat tiga jam, denda Rp75.000 diambil dari jaminan.
- Pendapatan Rp375.000, uang jaminan kembali Rp425.000.

### Agen transfer
- Pelanggan menyerahkan Rp505.000. Uang pokok Rp500.000 cuma lewat.
- Pendapatan Rp5.000, biaya penyedia Rp1.500, untung Rp3.500.

## Alur 10 pola kerja

### Toko & perdagangan eceran
- Tahap: Pilih barang → Tentukan satuan → Periksa total → Bayar → Serahkan nota
- Di layar kasir: Pindai atau pilih barang, isi jumlah atau rupiahnya, bayar.
- Uang: Lunas di kasir, atau masuk daftar belum bayar kalau pelanggannya dikenal.
- Dihitung sebagai penjualan: Saat dibayar
- Jalan keluar: Batal sebelum bayar, retur setelah bayar.
- Yang dipantau pemilik: untung per barang, barang hampir habis, selisih uang laci

### Makanan & minuman
- Tahap: Catat pesanan → Konfirmasi → Siapkan → Siap disajikan → Serahkan → Tutup pesanan
- Di layar kasir: Pilih menu, ukuran, dan tambahan. Bayar dulu atau setelah makan.
- Uang: Bayar di depan, di belakang, pisah tagihan, atau uang muka pesanan besar.
- Dihitung sebagai penjualan: Saat pesanan selesai dan dibayar
- Jalan keluar: Batal sebelum dimasak. Kalau sudah dimasak, bahannya dicatat terbuang.
- Yang dipantau pemilik: hpp dan untung per menu, bahan terbuang, lama masak

### Jasa pengerjaan
- Tahap: Terima barang → Hitung tarif → Konfirmasi → Kerjakan → Periksa → Siap diambil → Serahkan
- Di layar kasir: Catat barang pelanggan, hitung berat, jumlah, atau ukuran, beri tanggal selesai.
- Uang: Uang muka, lunas di depan, atau bayar saat ambil.
- Dihitung sebagai penjualan: Saat barang diserahkan
- Jalan keluar: Kerjakan ulang, ganti rugi, atau batal sebelum dikerjakan.
- Yang dipantau pemilik: pekerjaan telat, belum diambil, untung per layanan

### Jasa reservasi
- Tahap: Pilih layanan → Cari slot → Tahan sementara → Konfirmasi → Hadir → Selesai
- Di layar kasir: Pilih jadwal, petugas, dan layanan. Produk bisa ikut satu nota.
- Uang: Uang muka booking, paket sekian kali, atau bayar setelah selesai.
- Dihitung sebagai penjualan: Saat layanan selesai
- Jalan keluar: Pindah jadwal, batal, atau pelanggan tidak datang.
- Yang dipantau pemilik: jam kosong, yang tidak datang, untung per petugas

### Bengkel & perbaikan
- Tahap: Terima → Periksa → Ajukan biaya → Disetujui → Perbaiki → Uji → Serahkan
- Di layar kasir: Catat keluhan, periksa, kirim perkiraan biaya, kerjakan setelah disetujui.
- Uang: Biaya periksa, uang muka suku cadang, lalu pelunasan.
- Dihitung sebagai penjualan: Saat barang diserahkan
- Jalan keluar: Pelanggan menolak biaya, suku cadang tidak ada, atau servis ulang garansi.
- Yang dipantau pemilik: menunggu persetujuan, servis ulang, untung suku cadang dan jasa

### Penyewaan aset
- Tahap: Cek ketersediaan → Reservasi → Serah keluar → Dipakai → Dikembalikan → Periksa → Tutup
- Di layar kasir: Pilih tanggal atau jam, cek yang tersedia, terima bayaran dan jaminan.
- Uang: Biaya sewa dan uang jaminan dicatat terpisah.
- Dihitung sebagai penjualan: Sesuai waktu sewa yang sudah berjalan
- Jalan keluar: Perpanjang, telat, rusak, hilang, atau batal.
- Yang dipantau pemilik: barang belum kembali, seberapa sering disewa, biaya perawatan

### Grosir & distribusi
- Tahap: Pesan → Periksa batas kredit → Alokasikan stok → Kirim → Terima → Tagih → Lunas
- Di layar kasir: Pilih pelanggan, harga ikut kelompok dan jumlahnya, buat surat jalan.
- Uang: Lunas, uang muka, atau tempo dengan batas per pelanggan.
- Dihitung sebagai penjualan: Saat barang diterima pelanggan
- Jalan keluar: Kiriman kurang, ditolak, retur, atau telat bayar.
- Yang dipantau pemilik: tagihan lewat tempo, untung per pelanggan, selisih kiriman

### Produksi sederhana
- Tahap: Rencana → Hitung bahan → Keluarkan bahan → Proses → Periksa hasil → Masukkan stok jadi
- Di layar kasir: Pilih barang jadi, atau terima pesanan dengan ukuran dan uang muka.
- Uang: Lunas untuk barang jadi, bertahap untuk pesanan.
- Dihitung sebagai penjualan: Saat barang diserahkan
- Jalan keluar: Hasil gagal, dikerjakan ulang, atau pesanan batal.
- Yang dipantau pemilik: biaya bikin per barang, barang gagal, pesanan telat

### Jasa profesional & lapangan
- Tahap: Permintaan → Penawaran → Disepakati → Kerjakan → Tinjau → Serahkan → Tagih sisa
- Di layar kasir: Buat penawaran dari daftar layanan, lalu jadikan tagihan setelah disetujui.
- Uang: Uang muka dan bayar bertahap.
- Dihitung sebagai penjualan: Per tahap yang sudah diterima pelanggan
- Jalan keluar: Penawaran ditolak, revisi tambahan, atau berhenti di tengah.
- Yang dipantau pemilik: tagihan belum dibayar, waktu dan biaya per pekerjaan, penawaran menunggu

### Produk digital
- Tahap: Buat pesanan → Verifikasi tujuan → Konfirmasi pembayaran → Proses → Cek hasil → Selesai
- Di layar kasir: Pilih produk, isi nomor tujuan, terima uang, proses di aplikasi pemasok, lalu catat hasilnya.
- Uang: Tunai masuk laci, saldo aplikasi turun.
- Dihitung sebagai penjualan: Saat berhasil dan dibayar. Di v2 prosesnya dicatat manual, bukan transaksi otomatis.
- Jalan keluar: Tertunda, gagal, atau salah nomor.
- Yang dipantau pemilik: saldo tiap aplikasi, transaksi tertunda, untung biaya admin

## Cara jual 57 jenis usaha

### Toko & perdagangan eceran
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Kelontong & sembako** | gram, kg, pcs, dus | Aktifkan dus, pak, satuan dan berat untuk barang berbeda dalam satu nota |
| **Minimarket** | pcs, pak | Pindai barcode kemasan, tahan keranjang, panggil kembali saat pembeli siap |
| **Buah dan sayur** | gram, kg | Pilih grade, tara wadah, catat penyusutan per lot |
| **Kain dan tekstil** | cm, m, roll | Tentukan roll, warna dan panjang yang dipotong |
| **Bahan bangunan** | batang, sak, m² | Konversi per SKU, jual batang, keramik satu dus dan ongkir terpisah |
| **Pakaian dan sepatu** | pcs, pasang | Pilih model, ukuran lalu warna. Tukar barang membuat retur dan nota pengganti |
| **Kosmetik** | pcs, set | Lacak warna, batch dan masa kedaluwarsa. Pilih batch layak yang paling dekat habis masa pakai |
| **Elektronik & aksesori HP** | unit, pcs | Pindai nomor seri atau IMEI dan rekam garansi pada unit |
| **Frozen food** | pak, kg | Pilih lot, berat kemasan dan tanggal habis. Catat rusak saat penyimpanan |
| **Parfum isi ulang** | ml, botol | Tentukan volume cairan dan tipe botol, pisahkan harga botol |
| **Pet shop** | kg, pcs, sesi | Jual pakan curah dan produk, buka jadwal grooming bila dipilih |
| **Toko pertanian** | sak, kg, liter | Catat varietas benih, batch dan isi sak per produk |
| **Toko online barang fisik** | pcs, paket | Cocokkan ID kanal, stok, kemas, resi dan retur |

### Makanan & minuman
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Kafe & kedai kopi** | gelas, topping | Pilih ukuran, gula, es dan topping. Buat tiket minuman terpisah |
| **Restoran & rumah makan** | porsi, meja | Buka meja, tambah beberapa putaran, pindah meja dan pecah pembayaran |
| **Gerobak & jajanan** | porsi, bungkus | Tampilkan favorit, jumlah cepat dan antrean tanpa denah meja |
| **Toko roti** | pcs, kotak | Pilih hasil produksi per batch dan jam tarik produk dari etalase |
| **Katering** | porsi, paket | Tentukan tanggal acara, jumlah porsi, alamat, tenggat perubahan dan DP |
| **Dapur pesanan online** | menu, paket | Masuk dari beberapa kanal, cek ID sumber, siapkan, panggil kurir |
| **Depot air minum** | galon, isi ulang | Catat galon kosong diterima, galon keluar dan jaminan wadah |

### Jasa pengerjaan
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Laundry kiloan** | kg, layanan | Timbang bersih, tampilkan minimum, urutkan cuci, kering, setrika, kemas |
| **Laundry satuan** | pcs, set | Identifikasi setiap kain, label tiket, catat perlakuan khusus |
| **Cuci sepatu dan tas** | pasang, tas | Catat material, kerusakan awal dan foto atas izin |
| **Percetakan dan fotokopi** | lembar, sisi, m² | Pilih ukuran, sisi, tinta, bahan, finishing dan persetujuan desain |
| **Penjahit dan permak** | potong, jasa | Catat ukuran yang perlu, jenis perubahan, jadwal pas dan koreksi |
| **Cuci kendaraan** | kendaraan, paket | Pilih kelas kendaraan, paket, jalur cuci dan antrean |

### Jasa reservasi
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Barbershop** | sesi, layanan | Pilih barber, antre langsung atau pesan jam. Gabungkan potong dan cuci |
| **Salon & spa** | layanan, paket | Gabungkan terapis, ruang, durasi dan bahan |
| **Studio foto atau musik** | jam, sesi | Pilih ruangan, jam, alat tambahan dan jeda persiapan |
| **Lapangan olahraga** | jam, lapangan | Tetapkan lapangan dan tarif menurut jam ramai |
| **Grooming hewan** | sesi | Pilih ukuran hewan, groomer, catatan dan jadwal ambil |
| **Kursus dan kelas** | pertemuan, paket | Atur kapasitas kelas, paket pertemuan dan kehadiran |

### Bengkel & perbaikan
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Bengkel motor** | jasa, pcs | Catat kendaraan, kilometer dan bagian yang diganti |
| **Bengkel mobil** | jam kerja, unit | Buat daftar pemeriksaan per bagian, jam teknisi dan persetujuan tambahan |
| **Servis HP** | jasa, komponen | Kode perangkat, kondisi layar, aksesori masuk. Jangan simpan PIN pelanggan |
| **Servis laptop dan komputer** | pekerjaan, jam | Catat adaptor, izin tindakan pada data, hasil pengujian |
| **Servis elektronik rumah** | kunjungan, komponen | Jadwal kunjungan, hasil pemeriksaan dan biaya transport |

### Penyewaan aset
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Rental motor & mobil** | jam, hari | Pilih unit, jarak tempuh, bahan bakar dan jam kembali |
| **Kamera & lensa** | unit per hari | Pilih nomor seri dan cek baterai serta aksesori |
| **Alat camping** | paket, malam | Tentukan paket tenda, jumlah pasak dan waktu pengeringan |
| **Alat pesta** | unit, acara | Sewa berdasarkan jumlah, jadwal kirim, pasang dan bongkar |
| **Kostum** | set, hari | Ukuran, jadwal pas, perlengkapan, jadwal cuci setelah kembali |

### Grosir & distribusi
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Grosir sembako** | dus, karung | Tentukan ambang per produk, harga berjenjang dan konversi |
| **Agen minuman** | krat, botol | Pisahkan peti dan botol yang harus kembali, catat jaminan |
| **Pemasok restoran** | kg, lot | Jadwal rutin, berat aktual, menu pengganti berdasarkan konfirmasi |
| **Distributor umum** | karton, satuan | Daftar muat, sales, area pengiriman dan tagihan per toko |

### Produksi sederhana
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Produksi roti** | batch, pcs | Resep tepung, telur, batch panggang dan lot barang jadi |
| **Konveksi** | meter, potong | Catat kain, ukuran pesanan, hasil per ukuran dan sisa potong |
| **Kerajinan** | unit, jam | Catat komponen, jam kerja dan barang pesanan khusus |
| **Minuman kemasan** | liter, ml, botol | Produksi cairan, isi botol, catat tutup dan kemasan |

### Jasa profesional & lapangan
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Desain grafis** | proyek, revisi | Brief, jumlah konsep, revisi dan persetujuan berkas |
| **Pembuatan website** | termin, proyek | Tahap desain, implementasi, penerimaan dan masa pemeliharaan |
| **Fotografi acara** | paket, jam | Tanggal acara, kru, hasil foto, seleksi dan serah |
| **Jasa kebersihan** | m², jam | Lokasi, luas, tim, waktu kunjungan dan bukti selesai |
| **Konsultasi** | jam, sesi | Catat jenis sesi, durasi dan hasil minimum |

### Produk digital
| Usaha | Harga per | Yang khas |
|---|---|---|
| **Pulsa dan kuota** | nominal, paket | Konfirmasi nomor tersamarkan, nominal dan operator |
| **Voucher digital** | kode, nominal | Alokasikan satu kode hanya kepada satu order terbayar |
