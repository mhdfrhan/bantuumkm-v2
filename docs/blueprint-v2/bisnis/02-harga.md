# Model pendapatan dan batas paket
Semua harga di sini adalah **hipotesis untuk diuji**, bukan penawaran yang telah disetujui atau tarif vendor. Simpan di katalog berversi dengan tanggal efektif. Jangan jadikan angka ini konstanta UI. Periksa pajak, kebijakan toko aplikasi, kontrak penyedia dan dukungan per wilayah sebelum menerima uang nyata.

> **Berubah 24 Des 2026:** beda fitur tiap paket dan paket Khusus ditentukan di `docs/project/ARAHAN_PEMILIK.md`. Harga dan jatah di bawah tetap.

## Apa yang dibeli?
Satu langganan dasar per ruang usaha. Pemilik memilih durasi. Modul dasar mengikuti jenis usaha. Harga menagih skala dan otomatisasi. Pemilik tidak perlu membayar lagi untuk kasir tunai, satuan, layanan biasa, nota standar, keamanan, backup server, ekspor dasar dan akses histori sesuai izin.

| Paket | 1 bulan | 6 bulan | 1 tahun | Kuota dan manfaat usulan |
|---|---:|---:|---:|---|
| Mulai | 69.000 | 369.000 | 649.000 | 1 outlet, 3 staf, 1 usaha utama |
| Tumbuh | 159.000 | 859.000 | 1.499.000 | 3 outlet, 15 staf, lintas usaha, rekap gabungan dan transfer dalam bisnis yang sama |
| Maju | 299.000 | 1.599.000 | 2.799.000 | 8 outlet, 40 staf, hak lebih rinci, perbandingan cabang dan dukungan prioritas |

Pemilik tidak dihitung staf. Satu orang di dua outlet dihitung satu staf unik aktif. Satu bisnis dapat memakai fitur pendamping tanpa membeli kategori kedua jika katalog dan laporan sama. Dua merek terpisah memakai dua bisnis dalam kuota outlet. Pindah paket jika outlet melebihi kuota. Di atas delapan, penawaran manual dengan batas eksplisit. Blok staf tambahan hanya menambah staf.

## Arus pendapatan
| Aliran | Objek tagihan | Kapan ada biaya | Risiko yang harus diukur |
|---|---|---|---|
| Paket SaaS | Ruang | Awal periode 1/6/12 bulan | Dukungan, churn, diskon tahunan |
| Otomatisasi | Usaha atau outlet yang dipilih | Tiap bulan mulai aktivasi | Server, integrasi, downtime vendor |
| Lisensi tema, label, adapter | Usaha/outlet | Sekali setelah verifikasi | Dukungan versi dan kompatibilitas |
| AI dan WhatsApp | Kuota per usaha | Beli paket, habiskan saat hasil valid | Biaya per hasil termasuk gagal dan pengulangan |
| Jasa migrasi dan pelatihan | Batch atau sesi | Setelah ruang lingkup disetujui | Jam staf dan perjalanan |
| Jual perangkat | Set berdasarkan pesanan | Pesanan dikonfirmasi | Harga supplier, ongkir, retur, garansi |
| Sewa perangkat | Nomor seri, kontrak | Tiap bulan | Modal, kehilangan, servis, deposit wajib dipisah |

Tahap awal biaya layanan pay_auto berupa langganan tetap. Hindari mengasumsikan pendapatan dari nilai transaksi merchant, potongan QRIS, saldo tertahan, ongkir atau potongan vendor. Pisahkan biaya transaksi merchant sesuai perjanjian provider. BantuUMKM tidak menampung atau membagi dana merchant dalam rancangan ini.

## Contoh tagihan yang harus identik di UI dan API
1. Kelontong, satu outlet, Mulai dan tema nota sekali beli. Bulan pertama Rp69.000 + Rp49.000 = Rp118.000. Bulan berikut Rp69.000 bila tidak ada layanan lain.
2. Kafe, satu usaha tiga outlet, Tumbuh + pay_auto satu usaha + dua layar dapur pada outlet berbeda. Rp159.000 + Rp39.000 + 2 × Rp25.000 = Rp248.000/bulan. Layar ketiga belum aktif.
3. Laundry, Mulai + delivery + pay_auto + 100 saran AI. Pertama Rp69.000 + Rp29.000 + Rp39.000 + Rp25.000 = Rp162.000. Berulang Rp137.000. Ongkir dan biaya kanal pembayaran di luar angka ini. Jika 100 saran habis, staf tetap memilih kurir sendiri.
4. Paket tahunan Mulai dibayar Rp649.000 dan WA otomatis Rp25.000/bulan + 100 pesan Rp35.000. Hari pertama Rp709.000. Bulan kedua Rp25.000 bila disepakati berulang dan tanpa isi ulang. Jangan menagih paket tahunan tiap bulan.

## Perangkat dan paket gabungan
Acuan lama untuk wawancara supplier. Lite Rp699.000 (printer), Smart Rp2.999.000 (tablet, stand, printer, laci), Complete Rp3.999.000 (Smart + scanner). Smart + Mulai tahunan Rp3.599.000 dan Complete + Mulai tahunan Rp4.599.000 masing-masing mendiskon Rp49.000. Pisahkan dua baris dan alokasi diskon. Tahun kedua hanya biaya software. Usulan rental Smart Rp300.000/bulan + paket dasar, minimum 12 bulan, deposit Rp500.000. Tahan peluncuran rental sebelum proses pengembalian, cadangan kerusakan dan kelayakan kas jelas.

## Uji ekonomi unit
- Harga minimum untuk margin kontribusi target m = biaya variabel lengkap / (1 − m). Biaya mencakup provider, biaya tagih, dukungan marginal, retry dan alokasi infrastruktur. Contoh simulasi 100 saran dijual Rp25.000 dengan target 50% → seluruh biaya variabel maksimum Rp12.500 atau Rp125 per saran jika semua dipakai. Jika biaya riil lebih tinggi, kurangi kuota paket baru atau revisi harga. Hormati kuota lama.
- Skenario bulanan 100 akun, 70 Mulai + 25 Tumbuh + 5 Maju semuanya bulanan → Rp10.300.000. Tambah 20 pay_auto, 10 delivery, 8 wa_auto → Rp1.270.000. Total langganan bulanan Rp11.570.000 sebelum diskon, biaya dan pajak. Penjualan 10 tema Rp490.000 tidak termasuk MRR.
- Pantau pendapatan berulang bersih setelah diskon, pendapatan sekali beli, saldo kuota belum dipakai, biaya per transaksi sukses, pelanggan berhenti, waktu sampai transaksi pertama dan jumlah tiket bantuan per 100 outlet. Normalisasi kontrak tahunan ke 12 bulan untuk metrik MRR. Uang kas masuk dan pendapatan periode dicatat terpisah.
