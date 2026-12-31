# Rencana partnership
> Riset 28 Des 2026 dari halaman resmi, kecuali yang ditandai. Bagian 5 dicek ulang 30 Des 2026. **Belum ada mitra yang dihubungi.** [Draf pesannya](draf-pesan-partner.md) siap dikirim, situsnya sudah online. Bagian dari [rencana Fase 9](rencana-fase-9.md) bagian C.

"Tidak ditulis" berarti halaman resminya tidak menyebutkan, jadi harus ditanya.

## 1. Yang harus ada dulu
| Yang disiapkan | Kenapa |
|---|---|
| Situs aktif, email domain sendiri, kebijakan privasi | Meta meminta alamat situs dan kebijakan privasi. Midtrans meminta situs atau media sosial yang aktif |
| NIB | Prasyarat daftar PSE. Kemungkinan juga dipakai untuk verifikasi bisnis Meta |
| **Tanda daftar PSE** | Aplikasi yang menawarkan jasa atau memproses data pribadi untuk transaksi [wajib daftar](https://pse.komdigi.go.id/panduan/kriteria-pendaftaran-pse-lingkup-privat). [Gratis, lewat OSS](https://pse.komdigi.go.id/pertanyaan-umum) |
| Keputusan perorangan atau badan usaha | TikTok Shop, NVIDIA, dan Cloudflare meminta perusahaan. Midtrans, DOKU, Biteship, dan Meta tidak menulis aturannya untuk partner |

PT Perorangan bisa didirikan [satu orang](https://www.hukumonline.com/klinik/a/syarat-dan-cara-pendirian-pt-perorangan-lt614883c49b5bb/). Belum pasti semua partner menerimanya. Xendit menolaknya.

## 2. Pembayaran
| | Midtrans | DOKU | Xendit |
|---|---|---|---|
| Jenis yang cocok | Partner kategori POS. [Olsera, Moka, dan Cashlez](https://midtrans.com/partners) ada di sana | [Platform](https://docs.doku.com/partner/become-a-partner), bukan Affiliate atau Reseller | [xenPlatform](https://docs.xendit.co/docs/xenplatform-overview) |
| Cara daftar | Tombol "Register Here" di halaman partner menuju [formulir kontak umum](https://midtrans.com/id/kontak-kami/registration-and-service-information/pertanyaan-lain), dijawab di jam kerja | [Daftar merchant](https://dashboard.doku.com/bo/register), lalu minta [tim sales](https://www.doku.com/en-US/contact-sales) [menaikkan jadi partner](https://developers.doku.com/partnership/introduction) | Diaktifkan dari dashboard dengan [formulir](https://docs.xendit.co/docs/activate-xenplatform) |
| Sesudah diterima | Dapat ID partner dan kunci, lalu usaha didaftarkan [lewat API](https://docs.midtrans.com/reference/partner-create-merchant-api) | Berkas usaha dikirim dari sistem kita, [DOKU yang memeriksa](https://developers.doku.com/partnership/get-started.md) | Tiap usaha punya sub-akun |
| Usaha perorangan | Ada pilihannya di API | Ada pilihannya di API | [Sedang tidak diterima](https://docs.xendit.co/docs/indonesia-business-documents.md), termasuk Perseroan Perorangan |
| Pemilik platform perorangan | Tidak ditulis | Tidak ditulis | Tidak diterima |
| QRIS otomatis untuk usaha yang didaftarkan | Tidak ditulis | Tidak ditulis | Tidak ditulis |
| Komisi, biaya partner, lama cek | Tidak ditulis | Komisi disebut untuk Affiliate dan Reseller, angkanya tidak | Biaya partner bisa dipotong otomatis |

**Pilihan:** hubungi Midtrans dan DOKU bersamaan. Xendit dilewati dulu karena perorangan ditolak.

**Syarat dari kita:** uang pembeli langsung ke usaha, tidak singgah di BantuUMKM. Partner yang tidak bisa begitu tidak dipakai.

## 3. WhatsApp resmi
**Jalurnya Tech Provider**, [langsung ke Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/get-started-for-tech-providers), tidak perlu surat kerja sama.
1. Buat aplikasi Meta dan akun bisnis.
2. Verifikasi bisnis: nama, alamat, telepon, email, situs.
3. App Review: kebijakan privasi dan dua video, satu kirim pesan dan satu buat template.
4. Usaha menyambungkan nomornya lewat Embedded Signup versi 4.

Nomor dan akun [milik usahanya](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/overview), dan Meta menagih biaya pesan langsung ke mereka. Lama cek dan aturan untuk perorangan tidak ditulis. Tingkat berikutnya, Tech Partner, butuh [2.500 pesan per hari dan 10 akun aktif](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/upgrade-to-tech-partner), jadi belum relevan.

## 4. Kurir: Biteship
- [Program mitra integrasinya](https://biteship.com/id/solusi/mitra-integrasi) terbuka untuk SaaS. Mulainya dari [tim sales](https://biteship.com/id/hubungi-sales), lalu cocokkan produk, sambungan, dan syarat komersial.
- Ringkasan pencarian dari [pusat bantuannya](https://help.biteship.com/hc/en-id/articles/59503214232089) menyebut **Partner Account**: usaha punya akun sendiri lalu mengizinkan kita mengelolanya. Ini cocok dengan rencana kita, tapi halamannya tidak bisa kubuka, jadi harus dipastikan ke mereka.
- NPWP perusahaan, NIB, dan akta hanya disebut untuk [tagihan bulanan](https://biteship.com/id/docs/plan_integration/partnership). Isi saldo di depan tidak menyebut syarat itu.

## 5. GoFood, GrabFood, ShopeeFood
Dicek ulang di halaman resminya 30 Des 2026.

| Jalur | Yang diketahui | Biaya |
|---|---|---|
| **GoFood langsung** | Ada jalur khusus penyedia kasir, namanya [Facilitator Model](https://developer.gobiz.com/docs/docs/food-integration/facilitator/index.html). Harus diterima jadi GoBiz Partner dulu: isi [formulir](https://developer.gobiz.com/contact-us/), dihubungi, dinilai, baru dapat akses uji. Sesudah itu tiap usaha menyambungkan GoFood-nya sendiri dengan kode ke HP-nya. Menu, pesanan, dan promo bisa lewat sistem kita | Tidak ditulis |
| **GrabFood langsung** | Lewat [formulir kerja sama Grab](https://developer.grab.com/contact-us), ada pilihan Indonesia dan Food. Meminta nama perusahaan, situs, dan email perusahaan. Syarat penyedia kasir tidak ditulis | Tidak ditulis |
| **ShopeeFood langsung** | Tidak ketemu halaman resmi untuk penyedia kasir | Tidak diketahui |
| **Lewat Klikit**, tiga-tiganya sekaligus | [Minimal 51 outlet, tanpa pengecualian dan tanpa masa coba](https://klikit.io/en/learn/klikit-partner-api-faq), termasuk buat akses ujinya. Kontrak 12 bulan. Komisi aplikasi dan uang yang diterima usaha tidak ikut terkirim | [Rp250.000 per outlet per bulan, aktivasi Rp350.000 per outlet, isi saldo pertama Rp15.000.000 yang tidak bisa ditarik](https://portal.klikit.io/pricing) |

**Artinya buat kita:**
- Klikit belum bisa dipakai sekarang. Dengan 51 outlet, aktivasinya saja Rp17.850.000 dan bulanannya Rp12.750.000.
- Jalurnya **tanya GoFood dan Grab langsung dulu**, karena gratis bertanya. ShopeeFood menyusul.
- **Jangan dimasukkan ke paket Maju Rp299.000.** Kalau nanti lewat Klikit, modalnya Rp250.000 per outlet, jadi sisanya Rp49.000 sebelum biaya server dan bayar. Jual sebagai **fitur tambahan per cabang**, dan harganya baru ditentukan sesudah biaya mitranya pasti.
- Jangan pernah meminta kata sandi GoBiz atau GrabMerchant milik usaha, atau mengambil pesanan dengan robot. Itu melanggar aturan mereka dan akun usahanya yang kena.
- Kodenya belum dibuat. Yang bisa disiapkan sesudah ada jawaban: pesanan masuk ke layar kasir dan dapur, stok ikut berkurang sekali saja, dan harga tiap aplikasi boleh beda.

## 6. Shopee, Tokopedia, TikTok Shop
- **TikTok Shop:** jenisnya [App Developer](https://partner.tiktokshop.com/docv2/page/developer). [Syarat pendaftaran partner](https://partner.tiktokshop.com/docv2/page/64f19899cb677b0286e75d67) meminta nama, nomor, dan dokumen perusahaan. Halaman itu tidak menyebut khusus apakah App Developer ikut syarat yang sama.
- **Shopee:** halaman resminya tidak bisa dibaca. [Panduan pihak lain](https://rollout.com/integration-guides/shopee/api-essentials) yang sudah lama menyebut harus usaha terdaftar dan produknya sudah jalan.
- **Tetap ditahan**, sesuai [keputusan 27 Des 2026](rencana-bisnis.md).

## 7. Alat kasir
Yang dicari bukan surat partner, tapi pemasok dengan garansi jelas. [Barcodia](https://www.barcodia.id/) membuka reseller dan dropship; harga, minimum beli, dan garansinya tidak ditulis. Bandingkan minimal tiga pemasok.

Yang ditanya: harga reseller, boleh beli satuan, kirim langsung ke pelanggan, garansi dan cara tukar, contoh alat untuk diuji, dan nomor sertifikat perangkat Bluetooth atau Wi-Fi.

## 8. Pembukuan dan pajak
- **Mekari Jurnal:** di [portal developernya](https://developers.mekari.com/) masih "Coming soon".
- **Accurate Online:** aplikasi didaftarkan di area developer, menurut [halaman pihak lain](https://accurateonline.store/integrasi-api/). Syarat resminya belum terbaca.
- **Pajak:** jangan jadi penyedia aplikasi pajak sendiri, karena harus [ditunjuk DJP](https://pajak.go.id/id/mitra-pajak/pjap). Kalau dibutuhkan, sambung ke yang sudah ditunjuk.
- Belum ada fitur yang menunggu ini.

## 9. Bantuan biaya server dan AI
| Program | Dapat | Syarat |
|---|---|---|
| [Cloudflare for Startups](https://www.cloudflare.com/forstartups/) | Kredit $10.000 untuk yang modal sendiri, berlaku setahun, R2 dibatasi $2.500 | Perusahaan terdaftar di bawah 10 tahun, situs aktif, email domain sendiri |
| [NVIDIA Inception](https://www.nvidia.com/en-us/startups.md) | Program startup gratis. Bukan izin memakai kunci NIM untuk produksi | Badan usaha resmi, minimal satu developer, situs aktif |
| [Google for Startups Cloud](https://cloud.google.com/startup) | Kredit untuk startup tahap awal | Angka dan syaratnya beda antar halaman, cek saat mendaftar |

## 10. Cukup daftar akun biasa
SumoPod, Firebase, masuk dengan Google, Cloudflare R2, pengirim email, dan server. Tidak perlu pesan partnership.

## 11. Komunitas, dinas, dan bank
Berguna buat mencari pelanggan, bukan buat menjalankan fitur. Syarat resmi untuk aplikasi kasir tidak ketemu. Mulai sesudah ada beberapa usaha yang benar-benar memakai, supaya ada buktinya.

## Urutan
| Gelombang | Siapa | Kapan |
|---|---|---|
| **1** | **Midtrans, DOKU, Biteship, GoFood, Grab** | Sekarang. Situs sudah aktif, dan pemilik minta GoFood dan Grab ikut ditanya 30 Des 2026 |
| **2** | Meta, pemasok alat | Meta sesudah situs, NIB, dan kebijakan privasi siap. Pemasok boleh ditanya kapan saja |
| **3** | Cloudflare dan NVIDIA | Sesudah ada badan usaha |
| **4** | Klikit, marketplace, pembukuan, komunitas | Sesudah ada pelanggan yang meminta |

## Yang ditanyakan ke gelombang 1
**Midtrans dan DOKU:** enam pertanyaan di [rencana Fase 9](rencana-fase-9.md), ditambah:
- Ada minimum jumlah usaha atau transaksi?
- Ada komisi untuk partner?
- Bisa dapat akses uji sebelum kontrak?

**Biteship:**
- BantuUMKM boleh jadi mitra kalau pemiliknya masih perorangan?
- Tiap usaha bisa memakai akun dan saldonya sendiri lewat sistem kita?
- Ada biaya, minimum, atau komisi?
- Siapa yang mengurus barang hilang dan selisih ongkir?

## Yang harus diputuskan pemilik
1. Tetap perorangan dulu, atau urus badan usaha. Usulan: **tanya gelombang 1 dulu sebagai perorangan**, karena jawabannya menentukan perlu atau tidaknya badan usaha sekarang.
2. Nama, jabatan, email, dan nomor WA yang dipakai di pesan.
