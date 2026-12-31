# Rencana task 12, aplikasi Android siap rilis
> Ditulis 30 Des 2026. **Disetujui 31 Des 2026: akun pribadi, paket dibeli lewat web saja ([0040](../decisions/0040-rilis-android.md)).** Tahap 1, 2, 3, 5, dan naskah tahap 8 jadi, jalurnya terbukti dengan kunci percobaan. Menunggu pemilik: kunci sungguhan, akun Play, dan kabar soal ikon di Samsung. Langkahnya di [PANDUAN_PLAY_STORE](../project/PANDUAN_PLAY_STORE.md). Bagian dari [sisa MVP](rencana-sisa-mvp.md).

## Keadaan sekarang
| Hal | Keadaan |
|---|---|
| Aplikasi `id.bantuumkm.kasir` versi 1.0.0 | Terpasang di HP asli pemilik. Bisa masuk, notifikasi sudah pernah sampai |
| Target Android | 36, dilihat dari kemasannya. [Play Store meminta minimal 36](https://support.google.com/googleplay/android-developer/answer/11926878) sejak 31 Agu 2026 |
| Kunci tanda tangan | **Masih kunci percobaan bawaan.** Siapa pun punya kunci yang sama, jadi tidak boleh dipakai rilis |
| Nomor versi | Selalu 1, belum ada aturan naiknya |
| Bentuk kemasan | APK. Play Store meminta AAB |
| Lisensi OpenCV dan huruf | Kodenya jadi 30 Des 2026, di Akunku. Sudah dilihat di versi web aplikasinya, belum di HP |
| Tutup akun | Ada di aplikasi dan di `bantuumkm.id/tutup-akun`. [Play Store mewajibkan dua-duanya](https://support.google.com/googleplay/android-developer/answer/13327111) |
| Ikon di Samsung | Di kemasannya latarnya putih, di HP pemilik tampak transparan. Dugaan: warna ikon ikut tema HP. Belum dipastikan |

## Yang perlu diketahui pemilik dulu
- **Akun pribadi harus diuji 12 orang selama 14 hari berturut-turut** sebelum boleh terbit ke umum ([aturan resmi](https://support.google.com/googleplay/android-developer/answer/14151465)). Jadi ini bagian yang paling lama, dan sebaiknya dimulai duluan.
- Google menyarankan **akun organisasi** untuk kegiatan komersial, dan meminta nomor D-U-N-S yang pendaftarannya gratis ([jenis akun](https://support.google.com/googleplay/android-developer/answer/13634885)). Aturan 12 penguji ditulis untuk akun pribadi.
- Nama asli, negara, dan email pengembang tampil di Play Store ([data yang diminta](https://support.google.com/googleplay/android-developer/answer/13628312)).
- **Pemasangan di luar Play Store makin dibatasi.** Sejak 30 Sep 2026 Indonesia termasuk wilayah pertama verifikasi pengembang untuk toko aplikasi yang ikut serta, dan diperluas ke semua aplikasi mulai 2027 ([halaman resmi](https://developer.android.com/developer-verification)). Membagikan APK langsung bukan jalan jangka panjang.

## Bayar paket di dalam aplikasi: harus diubah
Sekarang paket dan fitur tambahan bisa dibayar dengan QRIS dari dalam aplikasi HP. [Aturan Play Store](https://support.google.com/googleplay/android-developer/answer/10281818) mewajibkan pembayaran Google Play untuk langganan perangkat lunak, dan melarang aplikasinya mengarahkan orang ke cara bayar lain. Kalau dibiarkan, aplikasinya bisa ditolak.

| Pilihan | Untung | Rugi |
|---|---|---|
| **Usul: versi Play Store tanpa pembelian.** Paket yang aktif tetap terlihat, tapi beli dan perpanjang lewat web | Aturannya [membolehkan](https://support.google.com/googleplay/android-developer/answer/10281818), tanpa potongan Google | Aplikasinya tidak boleh menyuruh atau menautkan ke halaman bayar. Pengingat dikirim lewat WA atau email |
| Pakai pembayaran Google Play | Beli langsung di HP | Kena potongan Google, dan sambungannya harus dibuat dari awal |

Bayar QRIS dari **pembeli ke usaha** (barang dan jasa) tidak kena aturan ini. Beli alat kasir juga tidak, karena barang fisik.

## Tahap
| No | Yang dikerjakan | Siapa | Bukti selesai |
|---|---|---|---|
| 1 | Kunci unggah sendiri, RSA minimal 2048. Disimpan di luar repo, sandinya diketik pemilik, ada dua salinan. Kunci akhirnya dipegang Google lewat [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756), jadi kunci unggah yang hilang masih bisa diganti | Skrip dari aku, sandi dari pemilik | Pembangunan rilis **gagal** kalau kuncinya tidak ada atau masih kunci percobaan |
| 2 | Aturan versi: nomor kemasan naik satu tiap bangun, nama versi naik kalau ada perubahan yang terlihat. `aplikasi_min` di admin tidak boleh melebihi versi yang sudah terbit | Aku | Dua kemasan berurutan nomornya beda |
| 3 | Kemasan AAB buat Play Store, dan APK dari kunci yang sama buat dicoba | Aku | Kemasan lolos diperiksa, tidak membawa data contoh atau kunci |
| 4 | Ikon: kalau dugaan tema benar, lapisan satu warna dilepas supaya latarnya selalu putih | Aku, sesudah kabar pemilik | Putih di HP Samsung pemilik |
| 5 | Versi Play Store tanpa tombol beli paket dan fitur tambahan, termasuk tautan ke halaman bayar | Aku, sesudah dipilih | Semua layar dicari, dan ada uji yang gagal kalau tombolnya muncul lagi |
| 6 | Dicoba di HP asli, daftarnya di bawah | Pemilik, kupandu | Tiap baris ditandai dengan tanggal |
| 7 | Akun Play Console dan verifikasi identitas | Pemilik | Akunnya aktif |
| 8 | Isian toko: nama, keterangan, gambar layar, kebijakan privasi, keamanan data, isi aplikasi, akun uji buat pemeriksa | Naskah dari aku, dikirim pemilik | Semua isian hijau |
| 9 | Uji internal, lalu uji tertutup 12 orang selama 14 hari | Pemilik mengajak orang, kupantau galatnya | 14 hari penuh, lalu minta izin terbit |
| 10 | Terbit bertahap | Pemilik yang menekan | Versi terbit bisa masuk dan jualan |

Tahap 1 sampai 5 bisa langsung kukerjakan sesudah disetujui. Tahap 7 bisa jalan bersamaan.

**Akibat ganti kunci:** aplikasi yang sekarang di HP pemilik harus dihapus dulu sebelum memasang yang baru. Nota tanpa internet yang belum terkirim ikut hilang, jadi harus dikirim dulu.

## Dicoba di HP asli
- [ ] Notifikasi pesanan dan chat waktu aplikasi terbuka, di belakang, dan ditutup
- [ ] Jual, cetak, dan jual tanpa internet sampai terkirim sekali saja
- [ ] Printer 58 mm dan 80 mm, termasuk kertas habis dan sambungan putus
- [ ] Pindai barcode, foto absen (cahaya redup, berkacamata, berjilbab), dan sidik jari
- [ ] Unduh Excel dan CSV, bagikan nota, dan buka lisensi
- [ ] Huruf HP dibesarkan dan layar kecil di sepuluh usaha
- [ ] HP murah: kecepatan buka dan kamera

## Penjaga
| Ancaman | Penjaganya |
|---|---|
| Kunci ikut terkirim ke GitHub | Disimpan di luar folder proyek. `cek-rahasia.py` ditambah supaya menolak berkas kunci, sekarang belum |
| Rilis tidak sengaja memakai kunci percobaan | Pembangunan berhenti kalau sidik kuncinya kunci percobaan |
| Kemasan berisi data contoh | Isi kemasan dicari dulu sebelum dikirim |
| Versi lama tertolak semua | `aplikasi_min` dicek terhadap versi yang terbit |

## Tidak termasuk
iPhone (butuh Mac dan akun Apple) dan notifikasi browser.

## Yang harus diputuskan pemilik
1. Akun Play Store **pribadi** atau **organisasi**. Usul: kalau badan usahanya memang mau diurus buat Midtrans dan DOKU, tunggu itu lalu pakai organisasi. Kalau mau cepat, pribadi dan siapkan 12 penguji.
2. Siapa 12 pengujinya. Usul: pemilik usaha sungguhan, bukan cuma teman.
3. Bayar paket di versi Play Store: dilepas dari aplikasi (usul), atau lewat Google Play.
4. Tahap 1 sampai 5 boleh dimulai atau tidak.
