# Rencana bisnis sebelum Fase 8
> Status: **disetujui pemilik 27 Des 2026**. Yang dibuat dan angkanya ada di [rencana uang, alat, dan Khusus](rencana-uang-alat-khusus.md). Harga pihak luar diambil 26 Des 2026 dan harus dicek lagi sebelum kontrak.

| Dokumen | Isinya |
|---|---|
| Ini | Jawaban, hasil cek, urutan kerja, keputusan |
| [Alur 24 fitur tambahan](alur-fitur-tambahan.md) | Tiap fitur: kebutuhan, alur, admin, kalau rusak, berhenti, refund |
| [Alur beli alat kasir](alur-perangkat.md) | Dari pilih sampai garansi |
| [Alur uang, saldo, dan Khusus](alur-uang-dan-khusus.md) | Refund, saldo, langganan, paket Khusus, bantuan, syarat |

## 1. Pembayaran otomatis atas nama siapa
**Atas nama usahanya sendiri, bukan BantuUMKM.** Dari awal rencananya memang begitu: tiap usaha punya akun sendiri di penyedia pembayaran, uangnya langsung ke rekening mereka.

Yang atas nama BantuUMKM cuma pembayaran langganan dari pelanggan ke kita.

**Kenapa jangan pakai nama BantuUMKM:** pembeli bingung lihat nama lain, uang orang singgah di rekening kita, dan kita jadi butuh izin Bank Indonesia. Kalau satu usaha nipu, kita yang kena.

Dicek ulang 26 Des 2026 dari halaman resmi:

| Cara | Buat usaha | Buat kita | Catatan |
|---|---|---|---|
| **A. Akun Midtrans milik usaha** | Daftar sendiri. Perorangan bisa, cukup KTP dan NPWP | Simpan kunci tiap usaha dengan aman, bikin QR, terima kabar lunas | DealPOS, kasir lain, sudah pakai cara ini. Nama merchant bisa diatur di akunnya |
| **B. Sub-akun Xendit** | **Perorangan dan Perseroan Perorangan sedang ditolak** | Harus disetujui jadi platform dulu | Cocok buat usaha berbadan hukum. Nama merchant yang tampil |
| **C. Sub-akun DOKU** | Halamannya menulis khusus akun bisnis | Lewat tim sales mereka | Nama di QRIS, perorangan, dan biayanya nggak ditulis |
| **D. QRIS cetak milik usaha** | Dari bank atau dompet digital | Udah bisa sekarang, gratis | Kasir cek uangnya sendiri |

**Lama daftar:** Midtrans menulis QRIS statis jadi 3 sampai 7 hari kerja. Lama akun dan QRIS otomatis nggak ditulis. Usahanya nunggu akunnya sendiri, nggak ikut nunggu akun BantuUMKM.

Sumber: [Midtrans dokumen daftar](https://docs.midtrans.com/docs/what-are-the-legal-documents-required-for-midtrans-account-registration), [Midtrans QRIS statis](https://docs.midtrans.com/docs/pengenalan-qris-statis), [DealPOS nama merchant](https://support.dealpos.com/en/articles/4774132-change-merchant-name), [Xendit dokumen usaha Indonesia](https://docs.xendit.co/docs/indonesia-business-documents.md), [Xendit sub-akun](https://docs.xendit.co/docs/accepting-payments-for-sub-accounts.md), [DOKU sub-akun](https://developers.doku.com/wallet-as-a-service/sub-account/sub-account-v2).

**Diputuskan pemilik 26 Des 2026: dua penyedia, DOKU dan Midtrans.** Dua-duanya dicatat, belum ada yang disambungkan. Fiturnya tetap mati sampai satu usaha asli berhasil lewat penyedia itu.

| | DOKU | Midtrans |
|---|---|---|
| Cara daftar | [Partner API](https://developers.doku.com/partnership/get-started.md): usaha daftar dari dashboard kita, berkasnya dikirim ke DOKU, statusnya kembali ke kita | Usaha daftar sendiri di Midtrans, lalu kuncinya disambungkan |
| Yang menghambat | Kita harus diterima jadi partner dulu, lewat [tim mereka](https://www.doku.com/en-US/contact-sales) | Usaha harus menyalin kunci sendiri, agak ribet |
| Bisa dicoba duluan | Belum, nunggu akses | **Ya**, sambungan Midtrans buat langganan udah ada di mode uji |

**Yang harus ditanyakan ke DOKU:** BantuUMKM boleh jadi partner nggak kalau pemiliknya masih perorangan, usaha perorangan dapat QRIS otomatis atau nggak, nama siapa yang tampil di HP pembeli, uangnya langsung ke rekening usaha atau nggak, biaya dan minimumnya, dan lama ceknya.

D tetap gratis buat semua. A baru dijual setelah satu usaha asli berhasil dan **nama usahanya benar-benar muncul di HP pembeli**. B dan C dipakai nanti kalau pelanggan berbadan hukum sudah banyak.

**Yang harus ditanyakan ke Midtrans:** nama apa yang tampil di QRIS otomatis, perorangan dapat QRIS otomatis atau nggak, syarat jadi Partner, dan apakah Partner bisa bantu mendaftarkan usaha.

**Potongan QRIS** menurut [Bank Indonesia](https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-QRIS.aspx): usaha mikro 0% sampai Rp500.000, lalu 0,3%. Usaha lain 0% sampai Rp100.000, lalu 0,7%. Itu urusan usaha dan penyedianya, kita nggak ngambil bagian.

## 2. Uang balik dan dompet
Uang balik dikirim ke cara bayarnya, atau ditransfer kalau nggak bisa. Tiap akun boleh punya **Saldo** yang bisa dicairkan, tapi isinya cuma uang dari BantuUMKM. Nggak bisa diisi sendiri dan nggak nampung uang pembeli. [Alurnya](alur-uang-dan-khusus.md#saldo-tiap-akun). Perlu dicek orang hukum dulu.

## 3. Ongkir dan lacak kiriman
Usaha nyambungin akun **Biteship miliknya**, ongkir dipotong dari saldo mereka. Cek ongkir, pesan kurir, dan lacaknya dari kartu pesanan. [Alurnya](alur-fitur-tambahan.md#3-kurir-terhubung--delivery--rp29000bulan--akun).

Kenapa bukan akun kita: kita jadi nalangin ongkir semua orang. Telat ditagih atau beratnya beda, kita yang rugi.

| Biaya di Biteship | |
|---|---|
| Paket Starter | Rp0, 100 kiriman per bulan |
| Cek ongkir | Rp5 sekali cek |
| Lacak | Rp10 sekali cek, kabar otomatis lewat jalur lain |
| Paket Grow | Rp149.000 per bulan, 2.000 kiriman |

Sumber: [harga Biteship](https://biteship.com/id/harga), [kuota API](https://biteship.com/id/docs/plans), [status kiriman](https://biteship.com/id/docs/api/orders/overview).

## 4. Hasil cek admin
Dicoba langsung ke server uji, 25 Des 2026.

| Yang dicoba | Hasil |
|---|---|
| Matikan dan nyalakan "dijual" | **Jalan.** Pelanggan langsung nggak bisa beli |
| Ubah nama, harga, penjelasan | **Jalan di server.** Yang ditagih selalu harga baru |
| Buka fitur yang belum jadi | **Ditolak**, benar |
| Uji ke usaha tertentu | **Jalan** |
| Batasi per paket dan jenis usaha | **Jalan** |
| Kasih gratis | **Jalan**, muncul di pelanggan dan admin |
| Tambah jasa baru | Jalan di server, tapi lihat celah 3 |

Dari 25 fitur, **5 bisa dijual**: Tambahan 1 cabang, Tambahan 5 karyawan, Nota premium, Bantuan atur usaha, Pindah data. Paket kunjungan masuk semua paket sejak 27 Des 2026. Sisanya masih draf atau masuk paket.

### Celah yang ketemu
Dicek ulang ke kode dan ujinya, 26 Des 2026.

| # | Celah | Sekarang |
|---|---|---|
| 1 | Harga dan nama baru nggak ikut berubah di daftar | **Beres** di situs dan dashboard |
| 2 | "Yang didapat" dan "Kalau berhenti" dari admin nggak sampai | **Beres** |
| 3 | Jasa baru nggak muncul di halaman beli | **Beres**, masuk "Dibantu tim kami" |
| 4 | Uang balik langsung dibilang sudah dikembalikan | **Beres**, "dikirim" cuma kalau ada nomor bukti |
| 5 | Kuota WA dijual Rp35.000, modalnya sekitar Rp39.588 | **Beres** 29 Des 2026, jadi Rp49.000. Server juga menolak harga di bawah modal. [Hitungannya](rencana-template-dan-harga.md#2-harga-fitur-tambahan) |
| 6 | Alat: nggak ada tahap beli ke pemasok, daftar uji, panduan, dan link lacak | **Beres** 27 Des 2026. Foto di laporan rusak nunggu tempat simpan berkas |
| 7 | Syarat belum membahas uang balik, garansi, dan fitur tambahan | **Beres** 27 Des 2026, masih rancangan sampai dibaca orang hukum |
| 8 | Biaya QRIS dibebankan ke pelanggan BantuUMKM | **Beres** 26 Des 2026, ditanggung BantuUMKM. [BI](https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx) menulis biayanya ditanggung pedagang dan nggak boleh dibebankan ke pembeli. Pedagangnya di sini BantuUMKM |
| 9 | Aplikasi HP belum menandai fitur yang belum dijual sebagai "Segera", dan masih menyarankannya | Belum. Aplikasinya masih data contoh, wajib sebelum tersambung di Fase 8 |

Tarif WA: [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing.md) buat aturannya, [ChatMaxima](https://chatmaxima.com/whatsapp-api-pricing/indonesia/) dan [Invent](https://www.useinvent.com/whatsapp-pricing/indonesia) buat angkanya. Kartu tarif resminya belum bisa kubuka.

## 5. Kelompok fitur dan kerjaannya
Besarnya kerjaan dibanding satu sama lain, bukan hitungan hari.

| Kelompok | Fitur | Kerjaannya |
|---|---|---|
| **Udah jadi** | Poin pelanggan, Cetak label, Komisi, Slip gaji, Layar dapur, Dokumen usaha, Pesan dari meja, Booking online, Stok lanjutan, Bantuan atur usaha, Paket kunjungan, Tambahan 5 karyawan, Nota premium | Aturannya di [rencana fitur](rencana-fitur-sebelum-fase-8.md) |
| **Dijual tapi alurnya kurang** | Pindah data | Sedang: kirim berkas, pratinjau, setujui, batalkan. Butuh tempat simpan berkas |
| **Baru jadi** | Tambahan 1 cabang | Rp59.000 per bulan, paling banyak 2, bisa diatur dari admin |
| **Bisa, tapi cek biaya dulu** | Asisten pesan AI | Kecil: AI-nya udah nyambung. Biaya dan izin pakai resmi NVIDIA belum jelas |
| **Nunggu pihak luar** | Pembayaran otomatis | Besar: akun Midtrans usaha, kunci terkunci, kabar lunas, bayar dobel |
| | Kurir terhubung | Besar: akun Biteship usaha. Apa tiap usaha boleh pakai akun sendiri lewat kita belum ditulis |
| | WA otomatis | Besar: BantuUMKM diverifikasi Meta dulu jadi Tech Provider, lamanya nggak ditulis. Usaha pasang cara bayarnya sendiri ke Meta |
| | Toko online | Besar: nunggu tempat simpan foto |
| | Asisten kirim AI | Setelah kurir. Nilainya kecil |
| **Nunggu alat** | Sambungan timbangan | Uji alat asli dan aturan tera |
| **Jangan dijual** | Kuota WA, Sinkron marketplace, Laporan lanjutan, Ringkasan AI | Rugi, risikonya besar, atau isinya udah ada di paket |

WA: [syarat Tech Provider](https://developers.facebook.com/docs/whatsapp/solution-providers/get-started-for-tech-providers), [cara bayar usaha](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/overview).

### Masuk paket atau dijual terpisah
Arahan pemilik 26 Des 2026: yang cocok masuk paket, cuma yang modalnya mahal atau jarang dibutuhkan yang dijual. Yang belum jadi nggak ditulis di halaman harga.

| Ke mana | Fitur |
|---|---|
| **Semua paket** | Poin pelanggan, Cetak label stiker A4, Paket kunjungan (**semuanya jadi**) |
| **Tumbuh** | Komisi, Layar dapur, Slip gaji, Dokumen usaha, Pesan dari meja, Booking online (**semuanya jadi**) |
| **Maju** | Stok lanjutan (**jadi**). Laporan lanjutan dan Ringkasan AI isinya udah ada di sini |
| **Tetap dijual terpisah** | Pembayaran otomatis, Kurir, WA otomatis, Asisten pesan AI, Toko online, Timbangan, Tambahan karyawan, Tambahan cabang, Nota premium, dua jasa |
| **Ditahan** | Kuota WA, Sinkron marketplace, Asisten kirim AI |

Delapan fitur yang masuk paket udah nggak muncul di daftar beli web, aplikasi, dan situs. Kodenya tetap ada di katalog.

### Harga dibanding aplikasi lain
Dari halaman resmi masing-masing, 26 Des 2026. Sebelumnya nggak ada bahasan ini di planning.

| Aplikasi | Harga | Yang perlu dilihat |
|---|---|---|
| **BantuUMKM** | Mulai Rp649.000, Tumbuh Rp1.499.000, Maju Rp2.799.000 per tahun | 1, 3, dan 8 cabang |
| [Qasir](https://www.qasir.id/en/qasir-pro) | Pro Rp699.000, Pro Plus Rp1.199.000 per tahun, belum pajak | Poin dan absensi ada di Pro, karyawan nggak dibatasi, tambah cabang bayar lagi |
| [Kasir Pintar](https://kasirpintar.co.id/harga) | Gratis, Pro Rp666.000 per tahun termasuk PPN | Poin dan absensi lewat plugin berbayar |
| [Olsera](https://olsera.com/en/olsera-pro) | Rp2.688.000 per tahun | Absensi gratis |
| [Majoo](https://majoo.id/harga/detail) | Rp249.000, Rp499.000, Rp999.000 per cabang per bulan | Poin dan komisi di semua paket |
| [Moka](https://www.mokapos.com/harga) | Rp299.000, Rp499.000, Rp799.000 per cabang per bulan | Karyawan lebih Rp10.000 per orang |
| [Loyverse](https://loyverse.com/pricing) | Dasar gratis | Poin dan layar dapur gratis |

**Kesimpulan:** harga paket udah bersaing, jadi **nggak diubah**. Mulai sedikit di bawah Qasir dan Kasir Pintar. Tumbuh sekitar Rp500.000 per cabang per tahun. Yang kalah itu isinya: absensi baru ada di Tumbuh, padahal Qasir punya di paket termurah.

**Untungnya belum bisa dipastikan.** Modal yang diketahui baru potongan QRIS, sekitar Rp1.113 dari Rp159.000. Biaya server, bantuan, dan SumoPod belum diukur. Isi dulu di admin, Tagihan, tab Untung, baru harganya dicek lagi.

### Alur yang sama buat semua fitur
| Tahap | Aturannya |
|---|---|
| Lihat | Contoh tampilan, syarat, biaya di luar harga, dan yang terjadi kalau berhenti |
| Siapkan | Yang butuh akun luar disambungkan dan dicoba dulu. Belum berhasil berarti belum bisa bayar |
| Bayar | Total dari server. Browser ditutup pun tetap tercatat |
| Pakai | Tombol "Mulai pakai" langsung ke layarnya, dengan langkah pertama |
| Lacak | Punyaku menampilkan status: disiapin, aktif, bermasalah, habis. Kuota punya riwayat pakai. Jasa punya jadwal |
| Gagal | Kuota balik sendiri. Kasir tetap jalan. Selalu ada cara manual |
| Berhenti | Data lama tetap bisa dilihat. Janji ke pembeli, misalnya poin, tetap berlaku |

### Usulan fitur baru
| Fitur | Usulan harga | Kenapa |
|---|---|---|
| Tambahan 1 cabang | Rp59.000 per bulan | Mulai ke Tumbuh loncat dari Rp69.000 ke Rp159.000. Dua cabang jadi Rp128.000, tiga cabang tetap lebih murah naik paket |
| Slip gaji | Masuk Tumbuh, nggak dijual | Absensi dan komisi udah ada datanya. Potongan pajak dan BPJS nggak dihitung dulu |
| Penilaian pelanggan | Rp15.000 per bulan | Tautan di nota digital. Yang kecewa sampai ke pemilik, bukan langsung ke umum |

Harganya baru usulan, belum dites ke pelanggan.

## 6. Urutan kerja yang kusarankan
Pemilik memutuskan 26 Des 2026: fitur yang bisa langsung dibuat dikerjakan **sebelum Fase 8**, sesudah brainstorming.

1. Putuskan harga dan biaya yang merugikan: biaya QRIS, Kuota WA.
2. Rapikan alur bersama: Mulai pakai, status, riwayat kuota, dan alur dua jasa.
3. Poin pelanggan (**jadi**), Komisi, Cetak label, lalu Tambahan 1 cabang kalau disetujui.
4. Layar dapur dan Pesan dari meja.
5. Dokumen, Stok lanjutan, Booking online.
6. Sambil jalan, pemilik daftar ke Midtrans, Meta, dan Biteship karena nunggunya lama.
7. Alat kasir, paket Khusus, uang balik, Saldo, dan Syarat (**jadi** 27 Des 2026, lihat [rencana uang, alat, dan Khusus](rencana-uang-alat-khusus.md)), lalu Fase 8 dan 9.

## 7. Yang udah diputuskan
Pemilik menyetujui semua saran di bawah pada 27 Des 2026.

| # | Pertanyaan | Keputusannya |
|---|---|---|
| 1 | Pembayaran otomatis gimana? | **Diputuskan pemilik 26 Des 2026: DOKU dan Midtrans.** Tahan jualnya sampai terbukti namanya muncul |
| 2 | Akun kurir punya siapa? | Punya usahanya |
| 3 | WA pakai nomor siapa? | Nomor usahanya, bayar langsung ke Meta. Kuota WA nggak dijual |
| 4 | Dompet? | Saldo khusus uang balik, bisa dicairkan, nyala setelah dicek orang hukum |
| 5 | Batas berubah pikiran? | 3 hari dan belum dipakai |
| 6 | Batas lapor alat rusak? | 7 hari sejak sampai. Garansi ikut pemasok |
| 7 | Paket Khusus: kerja dulu atau bayar dulu? | Bulan pertama dibayar waktu setuju, balik penuh kalau kami gagal. Ini **mengubah** arahanmu yang bayar setelah siap |
| 8 | Paket Khusus: lama sewa dan modulnya punya siapa? | Paling sedikit 6 bulan. Modul punya BantuUMKM, data punya pelanggan |
| 9 | Alat: numpuk stok atau pesan dulu? | Pesan dulu, mulai Set Ringkas dan Set Toko |
| 10 | Fitur yang bisa langsung dibuat, sebelum atau sesudah Fase 8? | **Diputuskan pemilik 26 Des 2026: sebelum** |
| 11 | Biaya QRIS langganan siapa yang nanggung? | **Diputuskan 26 Des 2026: BantuUMKM.** Di bawah Rp100.000 potongannya 0%, di atasnya 0,7%. Biaya SumoPod dicek terpisah |
| 12 | Fitur baru mana yang diambil? | Tambahan 1 cabang dan Slip gaji. Dua-duanya jadi |
| 13 | Absensi pindah ke Mulai? | **Diputuskan 26 Des 2026: tetap di Tumbuh.** Usul awalnya pindah, karena Qasir udah memasukkannya di paket termurah. Ini **mengubah** arahan 24 Des 2026 |
| 14 | Paket kunjungan, Pesan dari meja, dan Booking online masuk paket? | Meja dan Booking di Tumbuh. Paket kunjungan di semua paket |

## 8. Yang belum bisa kupastikan
- Nama yang tampil di QRIS otomatis dari akun Midtrans, dan apakah perorangan mendapatkannya.
- Biaya dan izin pakai resmi NVIDIA buat AI yang dijual.
- Kartu tarif resmi WhatsApp Indonesia.
- Aturan garansi dan panduan yang berlaku sekarang, dan aturan tera timbangan.
- PPN atas langganan, fitur, dan alat.
- Status hukum Saldo.
- Syarat mitra marketplace.

Hukum dan pajak perlu ditanyakan ke orangnya langsung. Dokumen ini cuma bahan, bukan nasihat hukum.
