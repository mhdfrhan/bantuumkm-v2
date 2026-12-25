# Add-on, perangkat, dan layanan luar
> Bahan pelengkap. Acuan utama tetap [Blueprint v2](../blueprint-v2/README.md). Kalau berbeda, ikuti v2 dan [arahan pemilik](../project/ARAHAN_PEMILIK.md).

Dibuat otomatis dari [tambahan.json](../../contracts/tambahan.json) oleh [tambahan.mjs](../../contracts/tambahan.mjs). Status: rancangan 2026-12-23. Daftar dan harga usulan add-on ada di [peta usaha](peta-usaha.md), diambil dari [v2](../blueprint-v2/data/README.md). Harga perangkat sengaja kosong karena belum dicek.

## Sumber pendapatan
| Sumber | Cara bayar |
|---|---|
| Langganan | Bulanan, enam bulanan, tahunan. Lihat [01](../blueprint-v2/docs/01-produk.md) |
| Add-on bulanan, kredit, sekali beli, dan jasa | Lihat [harga v2](../blueprint-v2/bisnis/02-harga.md) |
| Perangkat | Beli satu set atau satuan, ongkir terpisah |

## Yang tidak dijual sebagai add-on
Kasir, diskon, harga per satuan, HPP, untung, nota, catat pembayaran manual, jualan saat offline, ekspor data, hak akses, dan keamanan akun. Ini kebutuhan dasar, jadi selalu ikut langganan. Menu wajib tiap usaha di [peta usaha](peta-usaha.md) juga tidak dikunci dengan add-on.

Contoh batasnya: daftar pesanan dapur dan nomor antrean sudah termasuk. Yang dijual adalah layar khusus tambahannya. Timbangan juga tetap bisa diisi manual tanpa add-on.

## Aturan add-on
1. Yang ditawarkan cuma add-on yang cocok dengan jenis usaha. Tawaran muncul di tempat yang relevan dan bisa ditutup.
2. Cuma pemilik yang boleh membeli atau berhenti. Harga, tanggal tagihan berikutnya, dan cara berhenti terlihat sebelum bayar.
3. Beli di tengah masa langganan dihitung sesuai sisa hari. Berhenti berlaku di akhir masa yang sudah dibayar.
4. Kalau berhenti, data lama tetap bisa dibaca dan diekspor. Cabang atau karyawan yang lewat jatah dipilih pemilik untuk diarsipkan.
5. Yang bayar sesuai pakai memakai saldo. Saldo ditahan saat mulai, dipotong saat berhasil, dan dikembalikan saat gagal. Saldo habis berarti fitur berhenti, bukan jadi utang.
6. Kasir tetap jalan walau add-on atau penyedianya bermasalah. Cadangannya ada di tabel layanan luar.
7. Server yang memeriksa hak add-on. Menyembunyikan tombol saja tidak cukup.

## Paling dekat dengan tiap jenis usaha
Maksimal tiga saran per usaha, sesuai v2.


### Toko & perdagangan eceran
- Set perangkat: Set Toko atau Set Toko Timbang

| Usaha | Disarankan |
|---|---|
| Kelontong & sembako | Koneksi timbangan, Cetak label lanjutan |
| Minimarket | Cetak label lanjutan, Stok lanjutan |
| Buah dan sayur | Koneksi timbangan, Stok lanjutan |
| Kain dan tekstil | Cetak label lanjutan, Katalog dan pesanan online |
| Bahan bangunan | Kurir terhubung, Dokumen usaha khusus |
| Pakaian dan sepatu | Sinkron toko online, Cetak label lanjutan |
| Kosmetik | Pelanggan setia, Cetak label lanjutan |
| Elektronik & aksesori HP | Dokumen usaha khusus, Katalog dan pesanan online |
| Frozen food | Kurir terhubung, Stok lanjutan |
| Parfum isi ulang | Pelanggan setia, Cetak label lanjutan |
| Pet shop | Reservasi online, Koneksi timbangan |
| Toko pertanian | Stok lanjutan, Cetak label lanjutan |
| Toko online barang fisik | Sinkron toko online, Kurir terhubung |

### Makanan & minuman
- Set perangkat: Set Ringkas atau Set Kafe

| Usaha | Disarankan |
|---|---|
| Kafe & kedai kopi | Layar dapur, Pelanggan setia |
| Restoran & rumah makan | Pesan dari meja, Layar dapur |
| Gerobak & jajanan | Pembayaran otomatis, Desain nota premium |
| Toko roti | Katalog dan pesanan online, Cetak label lanjutan |
| Katering | Kurir terhubung, Pesan WhatsApp otomatis |
| Dapur pesanan online | Katalog dan pesanan online, Kurir terhubung |
| Depot air minum | Kurir terhubung, Pelanggan setia |

### Jasa pengerjaan
- Set perangkat: Set Laundry

| Usaha | Disarankan |
|---|---|
| Laundry kiloan | Koneksi timbangan, Pesan WhatsApp otomatis |
| Laundry satuan | Pesan WhatsApp otomatis, Paket kunjungan |
| Cuci sepatu dan tas | Dokumen usaha khusus, Kurir terhubung |
| Percetakan dan fotokopi | Dokumen usaha khusus, Pesan WhatsApp otomatis |
| Penjahit dan permak | Dokumen usaha khusus, Pesan WhatsApp otomatis |
| Cuci kendaraan | Komisi otomatis, Paket kunjungan |

### Jasa reservasi
- Set perangkat: Set Meja Depan

| Usaha | Disarankan |
|---|---|
| Barbershop | Reservasi online, Komisi otomatis |
| Salon & spa | Paket kunjungan, Reservasi online |
| Studio foto atau musik | Reservasi online, Pembayaran otomatis |
| Lapangan olahraga | Reservasi online, Pembayaran otomatis |
| Grooming hewan | Reservasi online, Pesan WhatsApp otomatis |
| Kursus dan kelas | Paket kunjungan, Reservasi online |

### Bengkel & perbaikan
- Set perangkat: Set Bengkel

| Usaha | Disarankan |
|---|---|
| Bengkel motor | Komisi otomatis, Pesan WhatsApp otomatis |
| Bengkel mobil | Dokumen usaha khusus, Komisi otomatis |
| Servis HP | Dokumen usaha khusus, Pesan WhatsApp otomatis |
| Servis laptop dan komputer | Dokumen usaha khusus, Pembayaran otomatis |
| Servis elektronik rumah | Pesan WhatsApp otomatis, Dokumen usaha khusus |

### Penyewaan aset
- Set perangkat: Set Bengkel atau Set Meja Depan

| Usaha | Disarankan |
|---|---|
| Rental motor & mobil | Dokumen usaha khusus, Pembayaran otomatis |
| Kamera & lensa | Dokumen usaha khusus, Pesan WhatsApp otomatis |
| Alat camping | Kurir terhubung, Dokumen usaha khusus |
| Alat pesta | Kurir terhubung, Dokumen usaha khusus |
| Kostum | Pesan WhatsApp otomatis, Dokumen usaha khusus |

### Grosir & distribusi
- Set perangkat: Set Gudang

| Usaha | Disarankan |
|---|---|
| Grosir sembako | Stok lanjutan, Kurir terhubung |
| Agen minuman | Kurir terhubung, Analisis lanjutan |
| Pemasok restoran | Kurir terhubung, Pesan WhatsApp otomatis |
| Distributor umum | Komisi otomatis, Stok lanjutan |

### Produksi sederhana
- Set perangkat: Set Gudang

| Usaha | Disarankan |
|---|---|
| Produksi roti | Cetak label lanjutan, Stok lanjutan |
| Konveksi | Dokumen usaha khusus, Cetak label lanjutan |
| Kerajinan | Katalog dan pesanan online, Dokumen usaha khusus |
| Minuman kemasan | Cetak label lanjutan, Stok lanjutan |

### Jasa profesional & lapangan
- Set perangkat: Set Ringkas

| Usaha | Disarankan |
|---|---|
| Desain grafis | Dokumen usaha khusus, Pembayaran otomatis |
| Pembuatan website | Dokumen usaha khusus, Pembayaran otomatis |
| Fotografi acara | Dokumen usaha khusus, Pesan WhatsApp otomatis |
| Jasa kebersihan | Komisi otomatis, Pesan WhatsApp otomatis |
| Konsultasi | Paket kunjungan, Pembayaran otomatis |

### Produk digital
- Set perangkat: Set Ringkas

| Usaha | Disarankan |
|---|---|
| Pulsa dan kuota | Pembayaran otomatis, Desain nota premium |
| Voucher digital | Pembayaran otomatis, Katalog dan pesanan online |

## Perangkat satuan
| Perangkat | Gunanya | Perlu |
|---|---|---|
| **Tablet kasir Android** | Layar utama kasir. | · |
| **HP kasir Android** | Kasir kecil, keliling, dan kurir. | · |
| **Dudukan tablet** | Tablet tegak dan nggak gampang jatuh. | · |
| **Printer struk 58 mm** | Struk kecil, gampang dibawa. | · |
| **Printer struk 80 mm** | Struk panjang dan toko ramai. | · |
| **Printer label** | Label barang, cucian, dan kiriman. | · |
| **Kertas struk 58 mm** | Isi ulang printer 58 mm. | Printer struk 58 mm |
| **Kertas struk 80 mm** | Isi ulang printer 80 mm. | Printer struk 80 mm |
| **Kertas label** | Isi ulang printer label. | Printer label |
| **Scanner barcode** | Pindai barang dan nomor seri. | · |
| **Laci uang** | Terbuka saat bayar tunai. | Printer struk 80 mm |
| **Timbangan digital** | Timbang barang atau cucian. | · |
| **Layar pembeli** | Pembeli lihat total dan QR bayar. | · |
| **Layar dapur atau antrean** | Tampilkan pesanan atau nomor giliran. | · |
| **Papan QR** | QR menu, meja, atau bayar. | · |
| **Daya cadangan** | Kasir tetap nyala waktu listrik padam. | · |

## Satu set komplit
| Set | Cocok untuk | Isi |
|---|---|---|
| **Set Ringkas** | Baru mulai, booth, kaki lima, jasa kecil | 1 HP kasir Android, 1 Printer struk 58 mm, 10 Kertas struk 58 mm |
| **Set Toko** | Warung, minimarket, toko umum | 1 Tablet kasir Android, 1 Dudukan tablet, 1 Printer struk 80 mm, 10 Kertas struk 80 mm, 1 Scanner barcode, 1 Laci uang |
| **Set Toko Timbang** | Beras, buah, daging, dan bahan curah | 1 Tablet kasir Android, 1 Dudukan tablet, 1 Printer struk 80 mm, 10 Kertas struk 80 mm, 1 Scanner barcode, 1 Laci uang, 1 Timbangan digital |
| **Set Kafe** | Kafe dan restoran | 1 Tablet kasir Android, 1 Dudukan tablet, 2 Printer struk 80 mm, 20 Kertas struk 80 mm, 1 Laci uang, 1 Papan QR |
| **Set Laundry** | Laundry dan usaha terima barang | 1 Tablet kasir Android, 1 Dudukan tablet, 1 Printer struk 58 mm, 10 Kertas struk 58 mm, 1 Printer label, 5 Kertas label, 1 Timbangan digital |
| **Set Bengkel** | Bengkel, servis, dan sewa alat | 1 Tablet kasir Android, 1 Dudukan tablet, 1 Printer struk 80 mm, 10 Kertas struk 80 mm, 1 Scanner barcode, 1 Printer label, 5 Kertas label |
| **Set Gudang** | Grosir, produksi, dan distribusi | 1 HP kasir Android, 1 Scanner barcode, 1 Printer struk 80 mm, 10 Kertas struk 80 mm, 1 Printer label, 10 Kertas label |
| **Set Meja Depan** | Salon, klinik kecil, kelas, dan penginapan | 1 Tablet kasir Android, 1 Dudukan tablet, 1 Printer struk 58 mm, 10 Kertas struk 58 mm, 1 Papan QR |

Isi set bisa ditambah atau dikurangi. Harga set ditampilkan bersama jumlah harga satuannya, jadi hematnya jelas. Sistem menolak pasangan yang tidak cocok, misalnya kertas 80 mm untuk printer 58 mm.

### Alur beli perangkat
Pilih set atau satuan → cek cocok dengan HP atau tablet yang sudah punya → alamat dan ongkir → bayar → disiapkan dan dipasangkan → dikirim → diterima → tes cetak → garansi aktif.

- Stok dan nomor seri perangkat milik BantuUMKM dicatat terpisah dari stok pedagang.
- Barang rusak: lapor → dicek jarak jauh → kirim balik → diperbaiki, diganti, atau uang kembali.
- Kertas habis bisa dibeli lagi dari menu Perangkat. Printer dari toko lain tetap boleh dipakai kalau modelnya sudah diuji.
- Sebelum dijual: uji tiap model, pilih pemasok, tentukan garansi, dan cek kewajiban sertifikasi perangkat.

## Layanan luar
Nama di kolom calon hanya bahan riset. Biaya, syarat, dan fiturnya **belum dicek**, jadi ini belum rekomendasi.

| Layanan | Dipakai untuk | Calon | Yang dinilai | Kalau mati atau belum ada |
|---|---|---|---|---|
| **Penyedia pembayaran** | QRIS, transfer virtual, kartu, dan dompet digital | SumoPod, Midtrans, Xendit, DOKU | Uang langsung ke pedagang, daftar mudah untuk usaha perorangan, biaya, lama uang cair, pengembalian dana, dan tanda bukti yang bisa diverifikasi | Terima manual, kasir tandai lunas |
| **Pengiriman** | Cek ongkir, panggil kurir, cetak resi, lacak | Biteship, RajaOngkir, KiriminAja | Pilihan kurir di kota kecil, kurir instan, COD, penyesuaian berat, asuransi, dan pembatalan | Isi ongkir dan nomor resi sendiri |
| **WhatsApp resmi** | Nota, kabar pesanan, pengingat, promo, dan mungkin kode OTP | WhatsApp Business Platform langsung, Mitra resmi Meta | Resmi, biaya per pesan, nomor milik pedagang, persetujuan isi pesan, dan laporan terkirim | Buka WA dengan pesan siap kirim |
| **Pengirim email** | Lupa kata sandi, faktur langganan, laporan berkala | Belum ditentukan | Sampai ke kotak masuk, biaya, dan catatan gagal kirim | Tidak ada, wajib tersedia sebelum lupa kata sandi dibuka |
| **Peta dan alamat** | Titik alamat, jarak antar, dan rute | Google Maps, Mapbox, Peta berbasis OpenStreetMap | Alamat Indonesia yang tepat, biaya, dan izin menyimpan data | Tulis alamat dan tarif per wilayah |
| **Marketplace** | Sinkron barang, stok, dan pesanan | Shopee, Tokopedia dan TikTok Shop, Lazada | Syarat jadi mitra, batas sinkron, dan pencegahan stok terjual dua kali | Impor berkas pesanan |
| **Aplikasi pesan antar** | Pesanan makanan dan menu | GoFood, GrabFood, ShopeeFood | Akses mitra tersedia atau tidak, potongan, dan perubahan menu | Catat pesanan dengan asal aplikasinya |
| **Akuntansi dan pajak** | Kirim jurnal, rekap, dan data faktur | Accurate, Jurnal, Ekspor berkas umum | Dipakai pelanggan, cocok dengan retur, dan aturan pajak terkini | Ekspor Excel atau CSV |
| **Model AI** | Baca cerita pendaftaran dan bantu baca laporan | NVIDIA NIM | Izin untuk produksi, biaya, lokasi data, dan mutu bahasa Indonesia | Isi manual dan laporan biasa |

### Dua aliran uang yang harus dipisah
1. **Pedagang ke BantuUMKM:** langganan, add-on, dan perangkat. Masuk ke rekening BantuUMKM.
2. **Pembeli ke pedagang:** hasil jualan. Langsung ke akun pedagang di penyedia pembayaran, tidak ditampung BantuUMKM. Menampung uang orang lain punya aturan izin sendiri dan perlu ditinjau ahlinya.

Pembayaran dinyatakan lunas hanya dari kabar penyedia yang sudah diverifikasi server, bukan dari tangkapan layar pembeli. Biaya penyedia dicatat sebagai biaya, jadi untung tetap benar.
