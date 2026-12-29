# Alur 24 fitur tambahan
> Status: **usulan, menunggu persetujuan pemilik**, kecuali nomor 9 yang udah jadi. 26 Des 2026. Fitur yang masuk paket ada di [rencana bisnis bagian 5](rencana-bisnis.md#masuk-paket-atau-dijual-terpisah), jadi harga di judulnya nggak berlaku. Ringkasan dan daftar keputusannya di [rencana bisnis](rencana-bisnis.md). Harga dan kodenya dari [katalog v2](../blueprint-v2/bisnis/01-addon.md), aturan haknya dari [mesin hak](../blueprint-v2/bisnis/03-hak.md).

## Aturan yang sama buat semua
Ditulis sekali di sini, jadi di tiap fitur cuma ditulis bedanya.

**Beli.** Pemilik buka Fitur tambahan → baca hasilnya, syaratnya, biaya di luar harga, dan apa yang terjadi kalau berhenti → pilih cabang kalau perlu → lihat total → bayar → fitur nyala setelah kabar lunas yang sah. Karyawan nggak lihat harga atau tawarannya.

**Hubungkan dulu, baru bayar.** Fitur yang butuh akun luar (pembayaran, kurir, WA, marketplace) nggak boleh ditagih sebelum akunnya tersambung dan dicoba. Jadi nggak ada yang bayar buat fitur yang ternyata nggak bisa dipakai.

**Akunnya milik usaha itu sendiri.** Buat pembayaran, kurir, WA, dan marketplace, akun, nama, dan uangnya punya usahanya. BantuUMKM cuma penghubung. Uang pembeli nggak pernah lewat BantuUMKM.

**Kalau layanan luarnya gangguan.** Kasir tetap jalan. Layar bilang jelas apa yang mati dan cara manualnya. Yang hasilnya belum pasti ditahan dan dicek ulang, bukan dikirim dua kali.

**Kelompok refund.** Rincian dan alurnya di [alur uang](alur-uang-dan-khusus.md).

| Kelompok | Usulan aturan |
|---|---|
| **B** · bulanan | Belum dipakai dan masih 3 hari sejak bayar: balik penuh. Setelah itu jalan sampai habis. Fitur rusak karena kami: balik sesuai sisa hari atau masanya ditambah, pelanggan yang pilih |
| **S** · sekali beli | Belum dipakai dan masih 3 hari: balik penuh. Nggak jalan di usahanya dan kami nggak bisa benerin: balik penuh kapan pun |
| **K** · kuota | Belum dipakai sama sekali dan masih 3 hari: balik penuh. Gagal diproses: kuotanya balik sendiri. Kalau kami yang nutup fiturnya: sisa kuota dibalikin jadi uang |
| **J** · jasa | Belum dijadwalkan atau batal paling lambat sehari sebelumnya: balik penuh. Hasilnya nggak sesuai janji: diulang gratis, atau balik kalau tetap gagal |

**Yang diatur admin.** Nama, penjelasan, harga, rilis (draf, uji, umum, berhenti), saklar dijual, peserta uji, paket, jenis usaha. Admin juga bisa kasih gratis, tambah hari, cabut, dan lihat siapa yang pakai.

**Status siap:** `SIAP` bisa dijual sekarang · `BIKIN` tinggal dibuat, nggak butuh pihak luar · `AKUN` butuh akun luar · `ALAT` butuh alat asli buat diuji · `TAHAN` saranku jangan dulu.

---

## Terima uang dan pesanan

### 1. Pembayaran otomatis · `pay_auto` · Rp39.000/bulan · `AKUN`
**Buat siapa:** usaha yang QRIS-nya ramai dan capek ngecek mutasi satu-satu.

**Kebutuhan:** akun di penyedia pembayaran **atas nama usaha itu**, KTP pemilik, rekening pemilik, internet. Penyedianya belum dipilih, lihat [perbandingannya](rencana-bisnis.md#1-pembayaran-otomatis-atas-nama-siapa).

| Langkah | Yang terjadi |
|---|---|
| 1. Hubungkan | Pemilik tekan "Hubungkan akun", isi data usahanya **di halaman penyedia**, bukan di BantuUMKM |
| 2. Dicek | Status: belum → dicek penyedia → siap, atau ditolak beserta alasannya. Selama nunggu belum bayar apa-apa |
| 3. Coba | Bayar nominal kecil ke diri sendiri. Pemilik mastiin **nama yang muncul di HP pembeli itu nama usahanya** |
| 4. Beli fitur | Baru di sini Rp39.000 ditagih |
| 5. Kasir pakai | Pilih QRIS otomatis → QR sesuai total muncul → pembeli scan → kabar resmi masuk → nota lunas sendiri |
| 6. Uang masuk | Dari penyedia langsung ke rekening pemilik. Potongan penyedia dicatat sebagai biaya |

**Admin:** lihat status sambungan tiap usaha dan kapan terakhir berhasil. Nggak bisa lihat kunci akunnya dan nggak bisa narik uangnya.

| Kalau | Yang dilakukan |
|---|---|
| Pembeli udah bayar tapi internet putus | Cek status tagihan yang sama. Jangan bikin QR baru sebelum jelas |
| Kebayar dua kali | Dua-duanya dicatat. Lebihnya dibalikin **oleh usahanya** dari akun penyedianya, tombolnya di nota |
| Bayar setelah QR habis | Masuk daftar "perlu dicek", nggak otomatis jadi penjualan |
| Pembeli minta uangnya balik | Retur di nota → refund lewat penyedia. Kalau caranya nggak bisa direfund, transfer manual dan dicatat |
| Penyedianya mati | Tombolnya mati, kasir pakai QRIS cetak milik usaha dan dicatat manual |
| Akun ditolak penyedia | Nggak ditagih. Tetap pakai QRIS cetak dari bank atau dompet digitalnya |

**Berhenti:** nggak bisa bikin tagihan baru, yang lama tetap diberesin. **Refund:** B.
**Syarat khusus:** potongan penyedia ditanggung usaha dan bukan bagian dari Rp39.000. BantuUMKM nggak ambil potongan dari transaksi.

### 2. Toko online · `storefront` · Rp39.000/bulan · `BIKIN`
> Rencana lengkapnya, termasuk alamat toko dan arah beli ke WA atau marketplace, ada di [rencana toko online](rencana-toko-online.md). Kalau beda, ikuti yang di sana.

**Buat siapa:** usaha yang mau terima pesanan dari link.

**Kebutuhan:** barang yang udah ada, alamat halaman, jam buka, cara ambil atau kirim, dan penyimpanan foto (disambungkan di Fase 9).

**Alur:** pemilik pilih barang yang ditampilin → lihat dulu → terbitkan → pembeli pilih barang dan isi nama, nomor, alamat → pesanan masuk ke antrean **terpisah dari kasir** → staf terima atau tolak → stok ditahan waktu diterima → pembeli bayar → disiapin → diambil atau dikirim.

**Bayarnya:** tanpa `pay_auto`, pembeli transfer atau scan QRIS milik usaha dan staf yang mastiin. Dengan `pay_auto`, lunas sendiri.

| Kalau | Yang dilakukan |
|---|---|
| Stok habis waktu diterima | Staf tawarin ganti atau tolak. Uang yang udah masuk dibalikin usahanya |
| Pesanan iseng | Pesanan nggak nahan stok sebelum diterima. Ada batas pesanan per nomor |
| Harga berubah | Harga dikunci waktu pesanan dikirim, dihitung server |
| Barang terlarang | Admin bisa nutup halamannya, pemilik dikabarin alasannya |

**Admin:** daftar halaman yang terbit, laporan dari pembeli, tombol tutup. **Berhenti:** halaman ditutup, pesanan yang jalan tetap diberesin. **Refund:** B.

### 3. Kurir terhubung · `delivery` · Rp29.000/bulan · `AKUN`
**Buat siapa:** usaha yang sering kirim barang dan capek ngecek ongkir satu-satu.

**Kebutuhan:** akun Biteship **milik usaha itu** yang ada saldonya, alamat asal, berat barang. Kirim manual tetap gratis tanpa fitur ini.

| Langkah | Yang dilihat staf | Di belakangnya |
|---|---|---|
| 1. Isi kiriman | Tujuan, berat, ukuran, nilai barang | Alamat boleh pakai kode pos. Kurir instan butuh titik peta |
| 2. Cek ongkir | Daftar kurir, harga, perkiraan sampai | Harga dikunci sama alamat dan beratnya. Berubah salah satu, dihitung ulang |
| 3. Pembeli setuju | Total barang + ongkir | Ongkir yang ditagih dan ongkir asli dicatat terpisah |
| 4. Pesan kurir | Tombol "Pesan kurir Rp18.000" | Dipotong dari saldo Biteship usahanya. Ditekan dua kali tetap satu pesanan |
| 5. Label | Cetak resi | Resi datang dari kurir |
| 6. Lacak | Garis perjalanan di kartu pesanan | Kabar otomatis dari kurir, dicek ulang kalau diam |
| 7. Selesai | Terkirim, siapa yang terima | Status bayar nggak ikut berubah |

**Yang dilihat orang:**

| Tahap di layar | Artinya |
|---|---|
| Nunggu kurir | Pesanan masuk, kurir lagi dicari atau mau jemput |
| Dijemput | Barang udah di kurir. Mulai sini nggak bisa dibatalin |
| Di jalan | Lengkap sama tanggal dan kotanya |
| Lagi diantar | Kurir menuju alamat |
| Sampai | Selesai |
| Ditahan / Balik ke toko / Hilang atau rusak | Muncul merah di atas, ada tombol langkah berikutnya |

Pembeli dapat link lacak sendiri, nggak perlu punya akun.

| Kalau | Yang dilakukan |
|---|---|
| Berat asli beda, ongkir naik | Biteship ngabarin harga baru. Selisihnya dicatat jadi biaya kirim dan pemilik dikabarin |
| Kurir nggak ketemu | Balik ke langkah 2, pilih yang lain |
| Batal | Bisa sebelum dijemput. Setelah dijemput jadi retur |
| Barang balik | Jadi perjalanan baru. Stok nambah setelah barangnya dicek |
| Hilang atau rusak | Klaim ke kurir lewat akun usahanya. Layar nyiapin buktinya: resi, foto, nilai barang |
| Saldo Biteship kurang | "Isi saldo dulu" dengan link ke Biteship. Pesanannya nggak hilang |
| Resi dari luar | Disimpan dan dikasih link ke situs kurirnya. Pelacakan otomatis cuma buat yang dipesan lewat sini |
| COD | Tahap kedua. Uangnya cair ke akun Biteship usahanya, 3 sampai 7 hari setelah sampai |

**Admin:** lihat kiriman yang macet per usaha dan kesehatan sambungan. Nggak bisa lihat alamat pembeli tanpa sesi bantuan yang tercatat. **Berhenti:** yang jalan tetap bisa dilacak. **Refund:** B. Ongkir urusan usaha dan kurirnya.

### 4. Asisten kirim AI · `ai_dispatch` · Rp25.000/100 saran · `AKUN`, setelah nomor 3
**Alur:** ongkir udah muncul → staf pilih mau hemat atau cepat → aturan biasa nyoret yang telat atau kemahalan → AI milih dari sisanya dan nulis alasannya → staf yang nentuin. AI nggak bisa pesan kurir.
**Gagal:** diurutin dari yang termurah, kuota nggak kepotong. **Berhenti:** pilih sendiri. **Refund:** K.
**Catatan:** nilainya kecil kalau ongkir udah bisa diurutin gratis. Bikin paling belakang.

### 5. Sinkron marketplace · `multichannel` · Rp59.000/bulan · `TAHAN`
**Alur:** hubungkan akun toko → cocokkan barang satu-satu → isi stok cadangan → stok dan pesanan jalan dua arah.
**Kebutuhan:** izin mitra dari tiap marketplace. Syaratnya **belum kucek**, dan tiap marketplace beda aturan.
**Risikonya paling besar:** stok telat sinkron bikin barang kejual dua kali, dan tokonya yang kena sanksi.
**Kalau dibuat:** pesanan punya nomor unik, sinkron putus muncul merah, stok cadangan wajib diisi. **Berhenti:** pesanan baru nggak diambil. **Refund:** B.
**Saran:** tahan sampai ada pelanggan yang minta dan izin mitranya keluar.

---

## Bikin pelanggan balik lagi

### 6. WA otomatis · `wa_auto` · Rp25.000/bulan · `AKUN`
**Buat siapa:** laundry, bengkel, salon. Kabarin "udah selesai" tanpa ngetik.

**Kebutuhan:** nomor WA usaha yang didaftarkan ke WhatsApp Business Platform atas nama usahanya, pembayaran ke Meta, dan contoh pesan yang disetujui Meta.

**Alur:** hubungkan nomor → pilih kejadian (selesai dikerjakan, jatuh tempo, besok ada jadwal) → pilih contoh pesan → isi jam kirim dan batas biaya → pelanggan yang setuju dapat pesan → riwayatnya kelihatan: terkirim, sampai, gagal.

| Kalau | Yang dilakukan |
|---|---|
| Pelanggan nggak mau lagi | Balas "berhenti", langsung distop, termasuk yang udah antre |
| Contoh pesan ditolak Meta | Muncul alasannya, ada contoh lain |
| Batas biaya habis | Pesan ditahan jadi draf, pemilik dikabarin |
| Gagal kirim | Tombol kirim manual dari WA sendiri, gratis |

**Berhenti:** otomatisnya mati, kirim manual tetap ada. **Refund:** B. **Syarat khusus:** cuma ke pelanggan yang setuju, bukan buat sebar promo massal.

### 7. Kuota WA · `wa_credits` · Rp35.000/100 pesan · `TAHAN`
**Harga sekarang bikin rugi.** Satu pesan pemberitahuan ke Indonesia sekitar Rp356,65 belum PPN, jadi 100 pesan sekitar **Rp39.588**. Dijual Rp35.000 berarti rugi sekitar **Rp4.588** tiap 100 pesan, belum biaya terima bayarnya. Tarifnya dari dua situs yang mengutip kartu tarif Meta 1 Okt 2026, jadi tetap harus dicocokkan ke kartu resminya.

**Pilihan:**
1. **Saranku: nggak dijual.** Usaha bayar langsung ke Meta dari akunnya sendiri, sama kayak ongkir.
2. Tetap dijual kalau kirimnya lewat akun BantuUMKM, dengan harga di atas biaya aslinya. Tapi yang muncul nama BantuUMKM dan biayanya kita talangin.

### 8. Asisten pesan AI · `ai_message` · Rp19.000/100 draf · `AKUN`
**Alur:** buka pesanan → "Bikin draf" → AI nulis dari status dan sisa bayar → staf baca, ubah, kirim sendiri.
**Aman:** nama dan nomor nggak dikirim ke AI. Angkanya diisi server, bukan AI. **Gagal:** muncul contoh pesan biasa, kuota balik. **Berhenti:** pakai contoh biasa. **Refund:** K.

### 9. Pelanggan setia · `loyalty` · **jadi, masuk semua paket**
Nggak dijual lagi. Namanya di layar **Poin pelanggan**, aturannya di [keputusan 0017](../decisions/0017-poin-di-semua-paket.md).

**Alur:** pemilik nyalain di Fitur, lalu atur persen, paling sedikit dipakai, dan masa berlakunya di Pengaturan → pelanggan dapat poin setelah nota **lunas** → kasir tekan "Pakai poin" waktu bayar → retur narik poinnya balik.

| Kalau | Yang dilakukan |
|---|---|
| Poin udah dipakai lalu barangnya diretur | Poin boleh minus, dipotong dari belanja berikutnya |
| Aturan diubah | Nota lama tetap pakai persen lama, 1 poin tetap Rp1 |
| Karyawan main poin | Nggak ada tombol tambah manual |
| Fiturnya dimatiin | Nggak nambah poin baru, poin lama tetap laku |

**Belum:** kerjaan dan pesanan yang dibayar belakangan belum dapat poin. Hadiah barang belum ada.

### 10. Paket kunjungan · `service_plan` · Rp29.000/bulan · `SIAP`
**Alur:** bikin paket (10 kali cuci, 5 kali potong) → jual ke pelanggan → tiap datang dipotong satu → sisa dan masa berlakunya kelihatan.
**Uangnya:** uang paket tercatat masuk waktu dijual, sisa kunjungan dicatat sebagai kewajiban. **Batal:** sisanya dihitung dan dibalikin usahanya. **Berhenti:** nggak bisa jual baru, sisa lama tetap dilayani. **Refund:** B.

### 11. Booking online · `booking_online` · Rp35.000/bulan · `BIKIN`
**Alur:** pemilik buka jam dan layanan → pelanggan pilih jam kosong dari link → masuk sebagai permintaan → staf setujui → pengingat sebelum hari H → datang → jadi kerjaan biasa.

| Kalau | Yang dilakukan |
|---|---|
| Dua orang pilih jam sama | Yang duluan masuk yang dapat, satunya ditawarin jam lain |
| Nggak datang | Ditandai nggak datang. DP ikut aturan usahanya dan ditulis sebelum booking |
| Usaha mendadak tutup | Sekali tekan batalin semua jam hari itu, pelanggannya masuk daftar buat dikabarin |

**Berhenti:** link ditutup, jadwal di dalam tetap jalan. **Refund:** B.

---

## Meja, dapur, dan timbangan

### 12. Pesan dari meja · `qr_order` · Rp29.000/cabang/bulan · `BIKIN`
**Kebutuhan:** daftar meja (udah ada) dan QR tiap meja yang dicetak dari sini.
**Alur:** pembeli scan QR meja → pilih menu → kirim → staf **setujui dulu** → masuk dapur → bayar di awal atau akhir, ikut alur kafe atau restorannya.

| Kalau | Yang dilakukan |
|---|---|
| Orang di luar toko iseng pesan | Nggak masuk dapur sebelum disetujui staf |
| QR difoto lalu disebar | Kodenya bisa diganti sekali tekan |
| Menu habis | Hilang dari HP pembeli saat itu juga |

**Berhenti:** QR mati, pesanan yang udah masuk tetap jalan. **Refund:** B.

### 13. Layar dapur · `kds` · Rp25.000/cabang/bulan · `BIKIN`
**Kebutuhan:** tablet atau layar yang ada internetnya. Daftar dapur biasa tetap gratis.
**Alur:** pasang layar pakai kode dari pemilik → pilih bagian (minuman, makanan) → pesanan muncul urut waktu → tekan mulai → tekan selesai → pelayan lihat siap diantar.
**Kalau layar putus:** tampil "terputus" besar-besar, pesanan tetap kelihatan di kasir. **Layar hilang:** pemilik cabut dari daftar perangkat. **Berhenti:** balik ke daftar dapur biasa. **Refund:** B.

### 14. Sambungan timbangan · `scale_link` · Rp119.000/cabang sekali · `ALAT`
**Kebutuhan:** timbangan dari **daftar yang udah diuji**. Timbangannya nggak termasuk.
**Alur:** pilih merek dan tipe → hubungkan → coba timbang tiga kali → cocok → baru beli → berat masuk sendiri waktu jual.
**Kalau** angkanya belum tenang, tombol jual nunggu. Kalau putus, ketik manual. **Berhenti:** tetap punya. **Refund:** S.
**Harus dicek dulu:** aturan tera buat timbangan yang dipakai jual beli.

---

## Stok dan label

### 15. Stok lanjutan · `advanced_stock` · Rp39.000/bulan · `BIKIN`
**Alur:** isi batas per barang dan waktu kirim pemasok → muncul saran belanja beserta alasannya → pengurus stok ajukan → pemilik setujui → jadi belanjaan biasa. Kelebihan di satu cabang ditawarin pindah ke cabang lain.
**Salah saran:** selalu bisa diubah, nggak pernah belanja sendiri. **Berhenti:** sarannya hilang, stok dan dokumen tetap ada. **Refund:** B.

### 16. Cetak label · `labels` · Rp79.000/usaha sekali · `BIKIN`
**Kebutuhan:** printer label dari daftar yang udah diuji, atau kertas stiker A4.
**Alur:** pilih barang → pilih ukuran → atur isi (nama, harga, barcode, tanggal) → lihat hasilnya → cetak satu buat coba → cetak semua.
**Hasil miring atau kepotong:** ada geser halus dan cetak percobaan. **Berhenti:** tetap punya. **Refund:** S.

---

## Karyawan dan laporan

### 17. Komisi · `commission` · Rp25.000/bulan · `BIKIN`
**Alur:** atur komisi (persen atau rupiah, per layanan atau orang) → kerjaan selesai dan **lunas** → komisi kehitung → manajer cek → pemilik tandai dibayar → jadi pengeluaran.

| Kalau | Yang dilakukan |
|---|---|
| Barang diretur | Komisinya ikut turun. Kalau udah dibayar, dipotong bulan depan |
| Dua orang ngerjain | Dibagi sesuai aturan |
| Salah atur | Berlaku ke depan, yang lama nggak berubah sendiri |

Karyawan cuma lihat komisinya sendiri. **Berhenti:** aturannya beku, yang udah didapat tetap tercatat. **Refund:** B.

### 18. Tambahan 5 karyawan · `staff5` · Rp19.000/bulan · `SIAP`
**Alur:** beli → jatah nambah 5 saat itu juga → undang karyawan. Bisa beli lebih dari satu.
**Habis:** pemilik pilih siapa yang tetap aktif. Yang lain istirahat, riwayatnya aman. **Refund:** B.

### 19. Laporan lanjutan · `reports_plus` · Rp35.000/bulan · `BIKIN`
**Alur:** bandingin dua masa → simpan bentuk laporannya → jadwalkan kirim ke email orang yang punya izin lihat laporan. Kirim email nunggu Fase 9.
**Gagal kirim:** laporannya tetap ada di aplikasi. **Berhenti:** jadwalnya mati, laporan dasar dan unduh data tetap gratis. **Refund:** B.

### 20. Ringkasan AI · `ai_summary` · Rp29.000/50 ringkasan · `AKUN`
**Alur:** buka laporan → "Jelasin angkanya" → AI nulis penjelasan → tiap angka bisa ditekan buat lihat sumbernya. Semua angka dicocokin server. Yang nggak cocok dibuang dan kuotanya balik.
**Berhenti:** laporan biasa tetap ada. **Refund:** K.

---

## Tampilan dan dokumen

### 21. Nota premium · `brand_receipt` · Rp49.000/usaha sekali · `SIAP`
**Alur:** coba desainnya dulu gratis → beli → pasang logo, tagline, sosmed, warna, bentuk → berlaku di cetak dan link.
**Berhenti:** tetap punya selama usahanya ada. Paket habis: balik ke nota biasa, desainnya disimpan. **Refund:** S.

### 22. Dokumen usaha · `documents` · Rp69.000/usaha sekali · `BIKIN`
**Alur:** pilih jenis (penawaran, surat kerja, serah terima) → atur kop dan syaratnya → isi dari pesanan → cetak atau kirim link.
Dokumen yang udah dikirim **dikunci**. Kalau diubah jadi versi baru. **Berhenti:** tetap punya. **Refund:** S.

---

## Jasa dari tim

### 23. Bantuan atur usaha · `setup` · Rp149.000/sesi 60 menit · `SIAP`, alurnya lengkap
| Langkah | Pelanggan | Admin | Ada? |
|---|---|---|---|
| 1 | Bayar | Tiket kebuka sendiri | Ada |
| 2 | Pilih waktu yang cocok | Setujui atau tawarin jam lain | Ada |
| 3 | Diberi tahu datanya dibuka tim, semuanya tercatat | Masuk lewat sesi bantuan yang tercatat | Ada. Nggak ada langkah izin, sesuai keputusan 23 Des 2026 |
| 4 | Ikut sesinya | Centang yang udah beres | Ada |
| 5 | Bilang udah beres atau belum | Tutup, atau lanjut gratis sekali | Ada |

**Pelanggan nggak datang:** sekali boleh ganti jadwal gratis. **Tim yang nggak datang:** jadwal ulang atau balik penuh. **Belum beres 60 menit karena kami:** dilanjutin gratis. **Refund:** J.

### 24. Pindah data · `migration` · Rp99.000/1.000 baris · `SIAP`, alurnya kurang
| Langkah | Yang terjadi | Ada? |
|---|---|---|
| 1 | Pelanggan kirim berkas (Excel atau CSV) lewat tempat yang aman | **Belum**, nunggu penyimpanan berkas di Fase 9 |
| 2 | Tim hitung barisnya. Lebih dari 1.000, bilang dulu sebelum lanjut | Jumlahnya bisa dibeli lebih dari satu |
| 3 | Tim rapikan, bikin pratinjau: masuk berapa, gagal berapa, kenapa | **Belum** |
| 4 | Pelanggan setujui pratinjau | **Belum** |
| 5 | Dimasukkan sekali jalan, bisa dibatalin sebelum dipakai jualan | **Belum** |
| 6 | Berkas dihapus | **Belum** |

Sementara itu, pelanggan bisa impor sendiri gratis sampai 500 baris. **Refund:** J.

**Saran buat 23 dan 24:** jangan dinyalakan dijual sampai langkah yang kurang selesai, atau batasi ke usaha peserta uji dulu.
