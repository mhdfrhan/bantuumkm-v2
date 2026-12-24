# 01 · Sasaran dan urutan pembangunan
Pemilik UMKM dengan 1–3 cabang adalah sasaran uji pertama. Ia perlu tahu penjualan, uang yang diterima, dan stok tiap cabang tanpa mengganti nomor telepon. Karyawan memakai identitas masing-masing. Target uji awal: 4 dari 5 kasir baru menyelesaikan contoh transaksi tunai tanpa arahan dalam 60 detik setelah katalog tersedia.

## Batas istilah
- Tenant = ruang kerja yang membayar satu langganan. Di UI sebut “Ruang usaha”.
- Bisnis = merek atau kegiatan usaha dengan katalog dan template sendiri. Outlet = tempat transaksi dan stok. Perangkat = terminal yang terdaftar di outlet.
- 10.000 UMKM pada dokumen kapasitas berarti 10.000 tenant. Pembeli akhir dicatat sebagai pelanggan milik bisnis.
- Nama produk ditulis persis **BantuUMKM**. Default tampilan id-ID, rupiah, zona waktu outlet.

## Tahapan usulan
| Fase | Hasil yang bisa diperagakan | Syarat lanjut |
|---|---|---|
| P0 | Login, dua tenant contoh, pilih outlet, akses ditolak lintas tenant | Tes isolasi dan pencabutan akses lulus |
| P1 | Retail online, multi-satuan, stok masuk, kas tunai, nota, tutup kas, laporan pemilik lintas outlet | Nilai kas dan stok cocok hingga retur |
| P2 | Kasir Android offline, sinkronisasi, printer teruji, langganan dan pemulihan data | Uji putus koneksi, retry, backup dan keamanan lulus sebelum pilot berbayar |
| P3 | Kafe, laundry, transfer stok, pembayaran terintegrasi | Uji alur tiap kategori dan rekonsiliasi provider |
| P4 | Reservasi, servis, rental, produksi, grosir lanjutan, bundel perangkat | Ada kebutuhan pelanggan dan biaya dukungan terukur |

Retail dipilih sebagai pilot teknis karena menguji satuan, stok, kas dan retur. Validasi urutan komersial dengan merchant. Jangan tampilkan pilihan yang belum tersedia.

## Langganan awal untuk diuji, bukan tarif final
| Paket | Outlet / staf selain pemilik | 1 bulan | 6 bulan | 12 bulan |
|---|---|---:|---:|---:|
| Mulai | 1 / 3 | 69.000 | 369.000 | 649.000 |
| Tumbuh | 3 / 15 | 159.000 | 859.000 | 1.499.000 |
| Maju | 8 / 40 | 299.000 | 1.599.000 | 2.799.000 |

Simpan versi paket, hak, harga dan periode di server. Mulai mendukung satu kategori. Paket lain dapat lintas bisnis dalam kuota tenant. Cegah dua permintaan paralel melampaui kuota. Pisahkan biaya perangkat, pesan otomatis dan langganan dari omzet merchant.
