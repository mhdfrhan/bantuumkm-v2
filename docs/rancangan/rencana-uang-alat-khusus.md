# Rencana: tambahan yang bisa diatur, uang balik, alat kasir, dan Paket Khusus
> 27 Des 2026. Disetujui pemilik ("oke saya setuju semua saranmu"), dengan tambahan: semua bisa diatur dari admin, alurnya jelas dari lihat sampai uang balik, dan **uang balik wajib dicek admin dulu**. Ini kelanjutan [rencana bisnis bagian 6 nomor 7](rencana-bisnis.md#6-urutan-kerja-yang-kusarankan), sebelum Fase 8. Rincian dasarnya tetap di [alur uang](alur-uang-dan-khusus.md) dan [alur alat](alur-perangkat.md). Kalau beda, yang ditulis di sini yang dipakai.

## Yang diputuskan
| Hal | Keputusan |
|---|---|
| Tambahan 1 cabang | Rp59.000 per bulan, paling banyak 2. Harga, isi, dan batasnya bisa diganti dari admin |
| Paket kunjungan | Masuk semua paket, nggak dijual lagi |
| Berubah pikiran | 3 hari dan belum dipakai. Paket: 3 hari sejak bayar pertama kali, perpanjangan nggak bisa |
| Alat datang rusak | Lapor paling lama 7 hari sejak sampai. Garansi ikut pemasok |
| Beli alat | Dibeli ke pemasok sesudah pelanggan bayar. Mulai dari Set Ringkas dan Set Toko |
| Uang balik | Selalu lewat pengajuan yang dicek admin. AI cuma meringkas, orang yang memutuskan |
| Saldo | Cuma buat uang balik, bisa dicairkan. **Mati** sampai pemilik menyalakannya sesudah dicek orang hukum |
| Paket Khusus | Bulan pertama dibayar waktu setuju, balik penuh kalau kami gagal. Paling sedikit 6 bulan. Modul punya BantuUMKM, data punya pelanggan |
| Kurir dan WA | Akun usahanya sendiri. Dibuat Fase 9, di sini cuma dicatat |

## Urutan kerja
1. Tambahan yang bisa diatur, Tambahan 1 cabang, dan Paket kunjungan pindah.
2. Pengajuan uang balik, rekening, Saldo, dan pencairan.
3. Alat kasir.
4. Paket Khusus.
5. Ringkasan AI buat pengajuan uang balik.
6. Halaman Syarat dan versinya.
7. Layar dashboard, aplikasi, web, admin. Uji. Dokumen.

---

## 1. Yang bisa diatur dari admin
Aturan umumnya: semua angka punya bawaan dan batas, perubahannya tercatat dan bisa dibalikin, dan **yang udah dibeli nggak ikut berubah**.

### Di Paket, tab Fitur tambahan (per fitur)
| Yang diatur | Batas | Catatan |
|---|---|---|
| Nama, guna, harga | Rp1.000 sampai Rp100 juta | Udah ada |
| Dapat berapa tiap beli | Mulai 1 | Dulu "5 karyawan" terkunci di kode. Sekarang dibaca dari sini. Yang masih jalan tetap dapat jumlah waktu dia bayar |
| Nambah jatah apa | Karyawan atau cabang | Cuma bisa dipilih waktu bikin. Tim bisa bikin tambahan jatah baru sendiri, misalnya "Tambahan 10 karyawan" |
| Paling banyak dipunyai | 1 sampai 100 | Bawaan: cabang 2, yang lain 10 |
| Batas berubah pikiran | Kosong berarti ikut aturan umum, atau 0 sampai 60 hari | 0 berarti nggak bisa balik karena berubah pikiran. Yang rusak karena kami tetap bisa |
| Rilis, dijual, peserta uji, paket, jenis usaha, letak, hasil, kalau berhenti | | Udah ada |

### Di Sistem, tab Pengaturan
| Kelompok | Pengaturan | Bawaan | Batas |
|---|---|---|---|
| Uang balik | Batas berubah pikiran | 3 hari | 0 sampai 30 |
| | Pengajuan dicek paling lama | 3 hari | 1 sampai 14. Ini yang dijanjiin ke pelanggan |
| | Butuh orang kedua mulai dari | Rp500.000 | 0 sampai Rp100 juta |
| Saldo | Saldo dibuka | Mati | |
| | Paling sedikit sekali cair | Rp10.000 | Rp1.000 sampai Rp1 juta |
| | Nunggu sesudah ganti rekening | 24 jam | 0 sampai 168 |
| | Ingatkan kalau total saldo lewat | Rp500 juta | Sampai Rp900 juta |
| Alat kasir | Lapor rusak waktu datang | 7 hari | 2 sampai 30. Paling sedikit 2 karena aturan |
| | Dianggap sampai kalau diam | 7 hari sesudah dikirim | 3 sampai 30 |
| | Garansi mulai sendiri | 7 hari sesudah sampai | 1 sampai 30 |
| | Diingetin mulai | 3 hari | 1 sampai 14 |
| | Yang dicek di semua pesanan | Nomor seri cocok, foto isi kotak, kabel lengkap, kartu garansi, kertas panduan | |
| Paket Khusus | Tawaran berlaku | 14 hari | 3 sampai 60 |
| | Lama nyoba | 7 hari | 3 sampai 30 |
| | Paling sedikit sewa | 6 bulan | 1 sampai 24 |
| AI | Ringkasan pengajuan uang balik | Nyala | |
| | Batas ringkasan sehari | 50 | 0 sampai 500, semua tim |
| Syarat | Versi syarat | Tanggal naskahnya | Disimpan di tiap tagihan |

### Di Perangkat (per barang dan per set)
Harga, stok, garansi, cocok sama apa, nomor seri, dijual (udah ada). Ditambah: **pemasok**, **nomor sertifikat**, **daftar uji**, **langkah pasang**, **kalau nggak jalan**, dan **bisa dipesan** (boleh ditanyain harganya walau belum ada harga). Bawaan yang bisa dipesan: Set Ringkas, Set Toko, dan isinya. Yang lain tampil "Segera".

---

## 2. Alur tiap yang dijual
Kolomnya sama supaya nggak ada yang bolong. Semua harga dihitung server, dan total tampil sebelum bayar.

| | Paket | Tambahan jatah (cabang, karyawan) | Jasa | Alat kasir | Paket Khusus |
|---|---|---|---|---|---|
| **Lihat** | Kartu dan tabel banding | Hasil, kalau berhenti, aturan uang balik | Sama | Isi set, garansi, aturan lapor | Cerita di obrolan |
| **Beli** | Pilih lama, lihat total, bayar | Pilih jumlah, lihat total, bayar | Sama | Pesan, tim kasih harga, bayar | Tawaran, setuju, bayar bulan pertama |
| **Lacak** | Tanggal habis | Punyaku: aktif sampai kapan | Obrolannya, sesi 1 jam | 8 langkah, resi, link lacak | Isi yang udah jadi, tanggal jadi |
| **Dipasang** | Begitu lunas | Jatah nambah begitu lunas | Sesudah jadwal cocok | Dibeli, disetel, dikirim | Dibikin, dicoba, jalan |
| **Dipakai** | Semua fiturnya kebuka | Tambah cabang atau orang | Sesi jalan | Cetak satu nota, garansi mulai | Modulnya kebuka |
| **Kalau error** | Uang masuk tapi belum kepasang: ditahan, tim pasang ulang | Sama | Diulang gratis | Lapor rusak, garansi | Balik ke tahap dibikin |
| **Habis atau berhenti** | Tenggang, lalu cuma bisa dilihat | Yang paling baru ditahan, datanya utuh | Selesai | Garansi habis | Jadi lihat dan unduh |
| **Uang balik** | [Bagian 3](#3-uang-balik) | Sama | Sama | Sama | Sama |

### Tambahan 1 cabang
Kodenya `outlet1`. Buat semua paket, semua jenis usaha. Jatah cabang paket ditambah isi tambahan yang masih jalan. Lewat dari batas yang boleh dipunyai: ditolak sebelum bayar. Habis masanya: cabang paling baru nggak bisa nyatet dulu (penjaganya udah ada buat turun paket), datanya tetap bisa dilihat. Naik paket: tambahannya tetap jalan sampai habis.

### Paket kunjungan
Pindah sekaligus di server, web, dan aplikasi: nggak butuh beli lagi, hilang dari daftar jual. Yang pernah beli catatannya tetap ada.

---

## 3. Uang balik
### Langkahnya
| Status | Yang dilihat pelanggan | Yang dikerjain admin |
|---|---|---|
| **Diajukan** | Pilih alasan, cerita, pilih dikirim ke mana. "Dicek paling lama 3 hari" | Masuk antrean, yang paling lama di atas |
| **Dicek** | "Lagi dicek", nama petugasnya nggak ditampilkan | Tekan Ambil. Lihat fakta, usulan jumlah, dan ringkasan AI |
| **Nunggu orang kedua** | Tetap "Lagi dicek" | Jumlahnya di atas batas. Orang lain yang menyetujui |
| **Disetujui** | Jumlah, alasan, dikirim ke mana | Uangnya belum dikirim |
| **Ditolak** | Alasannya, dan tombol Minta cek ulang (sekali) | Wajib nulis alasan |
| **Dikirim** | Nomor bukti dan tanggalnya | Isi cara dan nomor bukti |
| **Gagal dikirim** | Diminta betulin rekening | Balik ke Disetujui, uangnya nggak hilang |
| **Dibatalin** | Bisa dibatalin sendiri selama belum diputuskan | |

Status akhirnya "Dikirim". Bank nggak ngasih kabar sampai atau belum, jadi kami nggak pura-pura tahu. Kalau pelanggan bilang belum masuk, tim menandai gagal.

### Alasan dan usulan server
Server menyusun faktanya dari catatan, bukan dari cerita. Usulannya **layak**, **perlu dilihat**, atau **nggak masuk aturan**. Itu cuma usulan: admin tetap boleh memutuskan lain, dan alasannya tercatat.

| Alasan | Layak kalau | Usulan jumlah |
|---|---|---|
| Bayar dobel | Ada uang kedua di tagihan itu | Sebesar yang dobel |
| Uang masuk tapi belum kepasang | Tagihannya lagi ditahan | Penuh |
| Berubah pikiran: paket | Pertama kali bayar dan masih dalam batas hari | Penuh |
| Berubah pikiran: tambahan jatah | Dalam batas hari dan jatahnya belum dipakai | Penuh |
| Berubah pikiran: desain nota | Dalam batas hari dan masih pakai desain biasa | Penuh |
| Berubah pikiran: jasa | Sesinya belum dijadwalkan, atau masih lebih dari sehari lagi | Sebesar sesi yang belum jalan |
| Batal pesan alat | Belum dibeli ke pemasok | Penuh. Kalau udah dibeli: dikurangi biaya nyata dari pemasok |
| Alat datang rusak, salah, atau kurang | Masih dalam batas lapor | Perlu dilihat, paling banyak sebesar tagihannya |
| Nggak bisa dipakai karena kami | | Perlu dilihat. Sesuai sisa hari |
| Kami nggak jadi mengerjakan (Khusus, jasa) | Belum jalan | Penuh |
| Lainnya | | Perlu dilihat, tanpa usulan |

### Aturan
1. Satu tagihan cuma punya satu pengajuan yang lagi jalan. Jumlahnya nggak pernah lebih dari uang yang masuk dikurangi yang udah balik.
2. Uang cuma lewat **satu jalan**: rekening atau Saldo. Sekali dikirim, jalan lain terkunci.
3. Balik semua berarti yang dibeli ikut ditutup, kecuali admin memilih dibiarkan. Sebagian: yang dibeli tetap jalan.
4. Di atas batas, yang menyetujui dan yang mengirim **orang yang beda**, dan perlu dua persetujuan. Kalau di tim cuma ada satu orang yang berhak, dia boleh sendiri dan catatannya bilang begitu.
5. Admin juga bisa memulai sendiri dari Tagihan, tapi jalannya sama: tercatat di daftar yang sama.
6. Tagihan asli nggak pernah diubah atau dihapus.
7. Barang yang udah dikirim cuma bisa balik uang sesudah ditandai kembali. Udah ada.
8. Uang balik dari penyedia bayar (kabar resmi) tetap langsung tercatat, karena uangnya memang udah pindah.

### Rekening
Satu rekening per akun: bank, nomor, nama pemilik. Isi dan ganti butuh **kata sandi**. Disimpan terkunci, yang tampil cuma 4 angka terakhir. Ganti rekening nunggu 24 jam sebelum bisa dipakai kirim. Admin membuka nomor lengkapnya cuma waktu mau kirim, butuh kode, dan tercatat.

**Daftar bank (27 Des 2026).** Isinya dari proyek pemilik, [list-bank-indonesia](https://github.com/mhdfrhan/list-bank-indonesia): bank dan dompet digital.
1. Datanya **disalin** ke `contracts/bank.json`, bukan diambil dari API tiap dibuka. Isian uang nggak boleh ikut mati kalau alamat luar gangguan, dan server perlu daftarnya buat memeriksa.
2. Yang disimpan tetap nama banknya. Nama yang lama tetap sama, jadi rekening yang udah diisi nggak berubah.
3. Unit syariah (UUS) ditulis "Syariah" dan tetap terpisah. Bank Indonesia nggak ikut, karena bukan bank buat nasabah.
4. Server **menolak** nama yang nggak ada di daftar.
5. Memilihnya pakai pencarian: nama pendek, nama resmi, atau kode bank. Yang paling sering dipakai di atas. Sama di dashboard dan aplikasi HP.
6. **Tanpa logo**, keputusan pemilik 27 Des 2026. Sebagian berlisensi CC BY-NC (nggak boleh buat komersial) dan asalnya nggak tercatat satu per satu.

### Kalau error
| Kejadian | Yang terjadi |
|---|---|
| Ditekan dua kali | Tetap satu pengajuan |
| Dua admin memutuskan bersamaan | Yang kedua ditolak, disuruh muat ulang |
| Rekening salah | Tandai gagal, pelanggan betulin, kirim ulang |
| Rekening belum diisi waktu mau dikirim | Nggak bisa dikirim, pelanggan dikabarin |
| Paket udah berubah sesudah diajukan | Jumlah dihitung ulang waktu diputuskan |
| AI mati atau jatahnya habis | Faktanya tetap ada, admin memutuskan tanpa ringkasan |

---

## 4. Saldo
Bawaannya **mati**. Selama mati: pilihan Saldo, halaman Saldo, dan jalurnya nggak ada. Dimatikan lagi waktu masih ada isinya: nggak bisa nambah, tapi yang ada tetap bisa dicairkan dan dipakai.

- **Masuk** cuma dari uang balik yang disetujui, dan dari pencairan yang gagal. Nggak bisa isi sendiri, nggak bisa kirim ke orang lain.
- **Keluar** buat bayar tagihan BantuUMKM atau dicairkan. Bayar pakai Saldo cuma bisa kalau saldonya cukup buat seluruh tagihan, supaya nggak ada tagihan yang dibayar setengah-setengah dari dua tempat.
- **Cair:** isi jumlah dan kata sandi → langsung ditahan dari saldo → admin menyetujui → dikirim dengan nomor bukti. Ditolak, dibatalin, atau gagal: balik ke saldo.
- Bukunya cuma bisa ditambah. Saldonya selalu jumlah semua baris dan nggak bisa minus, dijaga database.
- Di atas batas orang kedua, yang menyetujui dan mengirim orang yang beda.
- Usaha yang masih punya saldo atau pengajuan jalan nggak bisa dihapus.
- Admin melihat total semua saldo dan diperingatkan sebelum lewat batas. Di pendapatan, ini utang, bukan untung.

---

## 5. Alat kasir
### Langkahnya
| # | Status | Pelanggan | Admin | Syarat lanjut |
|---|---|---|---|---|
| 1 | Diminta | Pilih set, alamat, catatan | Kasih ongkir dan perkiraan sampai | Harga lengkap |
| 2 | Nunggu dibayar | Harga, ongkir, total, perkiraan sampai, aturan batal | | Lunas |
| 3 | Dibayar | "Uangmu udah masuk" | Pilih: pesan ke pemasok, atau barangnya udah ada | |
| 4 | **Dibeli** | "Alatmu lagi kami pesan", perkiraan datang | Isi pemasok, modal asli, tanggal datang | Barang datang |
| 5 | **Disetel** | "Lagi disetel dan dites", mana yang udah lulus | Isi nomor seri, centang daftar uji | **Semua centang** |
| 6 | Dikirim | Kurir, resi, link lacak, perkiraan sampai | Isi kurir, resi, link | |
| 7 | Sampai | Langkah pasang tiap alat, kalau nggak jalan | Bisa dibantu tandai | |
| 8 | Siap dipakai | Garansi mulai, lapor rusak | | |

- Daftar uji diambil dari tiap barang waktu mulai disetel, jadi mengganti katalog nggak mengubah pesanan yang lagi jalan.
- Diam sesudah dikirim: diingetin hari ke-3, dianggap sampai hari ke-7. Diam sesudah sampai: garansi mulai sendiri hari ke-7.
- Modal asli dari pemasok dipakai di hitungan untung, menggantikan modal umum.
- Batal sesudah dibayar lewat pengajuan uang balik. Kalau udah dibeli, admin mengisi biaya nyata yang ditagih pemasok, dan itu kelihatan di pelanggan.
- Link lacak cuma boleh https.

### Lapor rusak
Dua jenis: **datang rusak** (sampai 7 hari sejak sampai, nggak perlu garansi) dan **garansi**. Pelanggan memilih alat, nomor serinya, dan cerita. Bisa buat rusak, salah, atau kurang.

| Jawaban tim | Lanjutannya |
|---|---|
| Dibenerin dari jauh | Pelanggan tekan "Udah jalan" |
| Kirim balik ke kami | Pelanggan isi kurir dan resi → tim cek → diperbaiki atau diganti, isi resi pulang → pelanggan tekan "Udah jalan" |
| Diganti | Nomor seri lama mati, yang baru tercatat, garansinya lanjut |
| Uangnya dibalikin | Jadi pengajuan uang balik, dicek seperti biasa |
| Ditolak | Wajib ada alasan. Bisa minta cek ulang sekali |

---

## 6. Paket Khusus
| # | Status | Pelanggan | Admin |
|---|---|---|---|
| 1 | Cerita | Isi alur usahanya | Tanya sampai jelas |
| 2 | Dirancang | | Tulis alurnya, isinya, **yang nggak termasuk**, harga, jatah, tanggal jadi |
| 3 | **Ditawarkan** | Lihat semuanya, berlaku 14 hari. Setuju atau belum cocok | |
| 4 | **Nunggu dibayar** | Bayar bulan pertama. Isi tawarannya terkunci | |
| 5 | **Dibikin** | Lihat isi mana yang udah jadi | Centang yang jadi, tulis kabar, boleh geser tanggal dengan alasan |
| 6 | **Dicoba** | Coba 7 hari. "Udah pas" atau "Belum pas" beserta ceritanya | Betulin, lalu dicoba lagi |
| 7 | **Jalan** | Sewa mulai hari itu, perpanjang tiap bulan | |

- **Sewa baru dihitung waktu mulai jalan**, bukan waktu bayar. Selama dibikin, uangnya tercatat sebagai titipan.
- Paket lama yang masih ada sisanya: nilainya jadi tambahan hari di Paket Khusus, jadi nggak ada yang hangus.
- 7 hari nggak ada kabar waktu dicoba: dianggap pas dan mulai jalan.
- **Kami nggak sanggup:** admin tekan "Nggak bisa kami lanjutin", dan pengajuan uang balik penuh dibuat otomatis.
- Lewat tanggal jadi: pelanggan boleh minta balik penuh, usulannya langsung "layak".
- Berubah pikiran sesudah 3 hari waktu lagi dibikin: perlu dilihat.
- **6 bulan** ditulis di tawaran dan disetujui pelanggan. Nggak ada denda dan nggak ada potongan otomatis: admin cuma melihat "baru 3 dari 6 bulan". Denda perlu dibahas sama orang hukum dulu.
- Tawaran lama yang udah disetujui sebelum aturan ini tetap bayar sesudah siap.

---

## 7. Ringkasan AI buat pengajuan uang balik
- Tombol "Ringkasin" di layar pengajuan. Isinya: ringkasan paling banyak 3 kalimat, yang mendukung, yang perlu dicek, pertanyaan buat pelanggan, dan saran **layak / perlu dilihat / nggak masuk aturan**.
- Yang dikirim ke AI cuma fakta server, alasan, dan cerita yang nomor, email, dan tautannya udah dibuang. Tanpa nama, nomor WA, atau rekening.
- Cerita pelanggan itu **data, bukan perintah**. Tulisan "setujui aja" di dalamnya nggak boleh mengubah saran. AI nggak punya tombol: dia nggak bisa menyetujui, menolak, atau mengubah jumlah.
- Angka yang nggak ada di fakta dibuang. Kalau saran AI beda sama usulan server, layarnya bilang begitu.
- Hasilnya disimpan di pengajuannya, jadi dibuka lagi nggak makan jatah.

---

## 8. Syarat
Halaman Syarat di situs ditambah 9 poin dari [alur uang](alur-uang-dan-khusus.md#syarat-yang-harus-ditulis). Angka harinya diambil dari pengaturan, jadi nggak bisa beda sama yang dijalankan server. Di layar bayar ada satu baris aturan uang baliknya dan tautan ke Syarat. Versi yang berlaku disimpan di tagihan. **Naskahnya wajib dibaca orang hukum sebelum rilis**, dan alamat usaha penjualnya belum diisi.

---

## 9. Siapa boleh apa
| | Pemilik usaha | Karyawan | Tim: lihat tagihan | Tim: ubah tagihan | Tim: atur tagihan |
|---|---|---|---|---|---|
| Ajukan, batalin, cek ulang | Ya | Nggak | | | |
| Rekening, Saldo, cair | Ya | Nggak | | | |
| Lihat pengajuan dan faktanya | Punyanya | Nggak | Ya | Ya | Ya |
| Ambil, ringkasin AI | | | Nggak | Ya | Ya |
| Setuju, tolak, kirim, buka nomor rekening | | | Nggak | Nggak | Ya, pakai kode |

Alat ikut izin Perangkat, Paket Khusus ikut izin Paket seperti sekarang.

## 10. Keamanan
1. Server pelanggan nggak bisa menulis persetujuan, jumlah, atau bukti. Ditolak juga oleh database.
2. Saldo cuma bisa nambah dari server admin, atau dari pencairan yang batal. Satu kejadian cuma bisa masuk sekali.
3. Jumlah, usulan, dan batas dihitung server. Yang dikirim layar cuma alasan, cerita, dan tujuan.
4. Rekening terkunci pakai kunci server, nggak masuk log, AI, atau catatan perubahan.
5. Semua langkah pakai versi, jadi dua orang nggak bisa memutuskan hal yang sama.
6. Tiap jalur baru masuk uji yang mencoba membukanya tanpa masuk, dari usaha lain, dan sebagai karyawan.

## 11. Uji
| Bagian | Yang dicoba |
|---|---|
| Tambahan | Harga dan isi diganti sesudah dibeli, beli lewat batas, dua pembelian bersamaan, habis masanya, bikin tambahan jatah baru |
| Uang balik | Tagihan orang lain, karyawan, jumlah lewat batas, dua pengajuan, diputuskan dua kali, satu orang menyetujui dan mengirim, tanpa rekening, gagal lalu dikirim ulang, cek ulang dua kali |
| Saldo | Waktu mati, cair lebih dari isinya, dua cair bersamaan, bayar pakai saldo dua kali, balik dua kali, buku selalu sama dengan saldonya |
| Alat | Lompat langkah, kirim sebelum semua centang, lapor lewat 7 hari, seri orang lain, link bukan https, otomatis sampai dan garansi |
| Khusus | Bayar tawaran kedaluwarsa, ganti isi sesudah disetujui, mulai sebelum dibayar, sisa paket lama, gagal lalu uang balik penuh |
| AI | Cerita berisi perintah, nomor rekening di cerita, angka karangan, jatah habis, AI mati |

## 12. Yang belum bisa sekarang
| Hal | Nunggu |
|---|---|
| Foto di laporan rusak dan foto paket | Tempat simpan berkas, Fase 9. Sementara diminta lewat obrolan |
| Refund otomatis lewat penyedia bayar | Akun Midtrans asli. Sementara dikirim manual dan dicatat nomor buktinya |
| Kabar ke WA, email, dan HP | Fase 9. Sekarang kelihatan di Bantuan dan di pesanannya |
| Saldo dinyalakan | Jawaban orang hukum |
| Harga alat | Pemasok dipilih pemilik. Semua harga tetap kosong |
| Kurir, WA, timbangan | Fase 9 dan alat asli |
