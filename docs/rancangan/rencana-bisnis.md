# Rencana bisnis sebelum Fase 8
> Status: **usulan, menunggu persetujuan pemilik**. 25 Des 2026. Belum ada kode yang diubah. Harga pihak luar diambil hari itu dan harus dicek lagi sebelum kontrak.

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

| Cara | Buat usaha | Buat kita | Yang belum pasti |
|---|---|---|---|
| **A. Sub-akun Xendit** | Diundang lewat email, isi datanya sendiri. Perorangan bisa daftar | Kita bisa bikin tagihan buat mereka. Saldonya terpisah per usaha | Xendit bilang nama merchant yang tampil, tapi QRIS nggak disebut khusus. Perlu persetujuan jadi platform |
| **B. Akun Midtrans sendiri** | Daftar sendiri, perorangan bisa. Lebih ribet buat orang awam | Ada akun Partner buat ngurus banyak merchant | Nama di QRIS dan cara nyambungin kuncinya nggak ditulis |
| **C. QRIS cetak milik usaha** | Dari bank atau dompet digital, namanya pasti nama usaha | Kasir cek uangnya sendiri. Udah bisa sekarang | Nggak otomatis |

Sumber: [Xendit sub-akun](https://docs.xendit.co/xenplatform/accounts), [Xendit terima bayar buat sub-akun](https://docs.xendit.co/docs/accepting-payments-for-sub-accounts.md), [Midtrans dokumen daftar](https://docs.midtrans.com/docs/what-are-the-legal-documents-required-for-midtrans-account-registration), [Midtrans Partner](https://docs.midtrans.com/docs/difference-between-merchant-account-and-partner-account.md).

**Saranku: fiturnya jangan dihapus, tapi jangan dijual dulu.** C dipakai semua orang, gratis. A dicoba duluan, B cadangannya. Baru dijual setelah satu usaha asli berhasil dan **nama usahanya benar-benar muncul di HP pembeli**. Kalau dua-duanya gagal di situ, baru fiturnya dihapus.

**Yang harus ditanyakan ke penyedia:** nama apa yang tampil di QRIS, perorangan tanpa NIB boleh atau nggak, biaya buat platform, dan siapa yang nanggung kalau ada sengketa.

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

Dari 24 fitur, **5 bisa dijual**: Paket kunjungan, Tambahan 5 karyawan, Nota premium, Bantuan atur usaha, Pindah data. Sisanya 19 masih draf dan pelanggan lihat "Segera".

### Celah yang ketemu
| # | Celah | Akibatnya |
|---|---|---|
| 1 | Harga dan nama baru **nggak ikut berubah** di daftar fitur di dashboard dan halaman Fitur tambahan di situs | Pelanggan lihat Rp29.000, waktu mau bayar Rp31.500. Harus dibenerin duluan |
| 2 | "Yang didapat" dan "Kalau berhenti" bisa diubah di admin tapi pelanggan tetap lihat yang lama. "Letaknya" juga nggak sampai | Janji ke pelanggan beda sama yang ditulis tim |
| 3 | Jasa baru nggak punya kelompok, jadi **nggak muncul** di halaman beli | Udah dijual tapi nggak ada yang bisa lihat |
| 4 | Catat uang balik langsung bilang "udah dikembalikan" | Pelanggan ngira uangnya udah sampai |
| 5 | Kuota WA dijual Rp35.000, modalnya sekitar Rp39.588 | Rugi tiap kejual. Untungnya masih draf |
| 6 | Alat: nggak ada tahap beli ke pemasok, daftar uji, panduan, dan link lacak | [Rinciannya](alur-perangkat.md) |
| 7 | Halaman Syarat belum ngebahas uang balik, garansi, dan fitur tambahan | Nggak ada pegangan waktu sengketa |

Tarif WA: [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing.md) buat aturannya, [ChatMaxima](https://chatmaxima.com/whatsapp-api-pricing/indonesia/) dan [Invent](https://www.useinvent.com/whatsapp-pricing/indonesia) buat angkanya. Kartu tarif resminya belum bisa kubuka.

## 5. Kelompok fitur
| Kelompok | Fitur | Saran |
|---|---|---|
| Udah jadi | Paket kunjungan, Tambahan 5 karyawan, Nota premium | Siap |
| Jasa, alurnya kurang | Bantuan atur usaha, Pindah data | Lengkapi dulu |
| Tinggal dibuat | Pelanggan setia, Komisi, Cetak label, Dokumen, Layar dapur, Pesan dari meja, Booking online, Toko online, Stok lanjutan, Laporan lanjutan | Bertahap |
| Butuh akun luar | Pembayaran otomatis, Kurir, WA otomatis, Asisten pesan AI, Ringkasan AI, Asisten kirim AI | Setelah akunnya ada |
| Butuh alat asli | Sambungan timbangan | Bareng uji alat |
| Tahan | Sinkron marketplace, Kuota WA | Belum perlu |

## 6. Urutan kerja yang kusarankan
1. **Benerin celah 1 sampai 4.** Kecil, tapi nyangkut uang dan kepercayaan.
2. **Uang balik dan Saldo.** Saldo dibuat tapi mati sampai ada jawaban orang hukum.
3. **Alat kasir lengkap**: beli ke pemasok, daftar uji, panduan, lacak, klaim.
4. **Paket Khusus lengkap** dan alur dua jasa.
5. **Syarat** di situs dan sebelum bayar.
6. **Fase 8**, aplikasi HP.
7. Sepuluh fitur yang tinggal dibuat, langsung buat web dan HP sekaligus. Urutannya: Pelanggan setia, Komisi, Cetak label, Layar dapur, Pesan dari meja, lalu sisanya.
8. **Fase 9**, akun luar: pembayaran, kurir, WA, AI.

Kenapa sepuluh fitur itu setelah Fase 8: supaya layarnya sekali bikin buat web dan HP, dan rilis pertama nggak ketahan.

## 7. Yang perlu kamu putuskan
| # | Pertanyaan | Saranku |
|---|---|---|
| 1 | Pembayaran otomatis gimana? | Atas nama usaha sendiri, tahan jualnya sampai terbukti namanya muncul |
| 2 | Akun kurir punya siapa? | Punya usahanya |
| 3 | WA pakai nomor siapa? | Nomor usahanya, bayar langsung ke Meta. Kuota WA nggak dijual |
| 4 | Dompet? | Saldo khusus uang balik, bisa dicairkan, nyala setelah dicek orang hukum |
| 5 | Batas berubah pikiran? | 3 hari dan belum dipakai |
| 6 | Batas lapor alat rusak? | 7 hari sejak sampai. Garansi ikut pemasok |
| 7 | Paket Khusus: kerja dulu atau bayar dulu? | Bulan pertama dibayar waktu setuju, balik penuh kalau kami gagal. Ini **mengubah** arahanmu yang bayar setelah siap |
| 8 | Paket Khusus: lama sewa dan modulnya punya siapa? | Paling sedikit 6 bulan. Modul punya BantuUMKM, data punya pelanggan |
| 9 | Alat: numpuk stok atau pesan dulu? | Pesan dulu, mulai Set Ringkas dan Set Toko |
| 10 | Sepuluh fitur itu sebelum atau sesudah Fase 8? | Sesudah |

## 8. Yang belum bisa kupastikan
- Nama yang tampil di QRIS buat sub-akun Xendit dan akun Midtrans.
- Kartu tarif resmi WhatsApp Indonesia.
- Aturan garansi dan panduan yang berlaku sekarang, dan aturan tera timbangan.
- PPN atas langganan, fitur, dan alat.
- Status hukum Saldo.
- Syarat mitra marketplace.

Hukum dan pajak perlu ditanyakan ke orangnya langsung. Dokumen ini cuma bahan, bukan nasihat hukum.
