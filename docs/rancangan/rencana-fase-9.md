# Rencana Fase 9: hosting dan layanan luar
Tanggal: 28 Des 2026. **Status:** bagian A selesai 28 Des 2026, [pemasangan dari nol lolos di GitHub](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52236446676). Bagian B: domain dan VPS sudah dibeli pemilik (kabar 28 Des 2026), belum dipasang.

Dikerjakan urut dari A. Satu bagian selesai dan teruji baru lanjut. Daftar isian tiap layanan tetap di [EXTERNAL_SETUP](../project/EXTERNAL_SETUP.md), di sini urutan dan alasannya. Konten promosi dikerjakan di sesi lain, hasilnya di `docs/promosi/`.

## Kenapa hosting duluan
[Midtrans](https://docs.midtrans.com/docs/what-are-the-website-or-application-criterias-for-registering-a-midtrans-account) minta situs atau aplikasi yang siap, aktif, dan bisa dibuka. Isinya cocok dengan jenis usaha yang didaftarkan, produknya jelas, dan [harganya kelihatan](https://docs.midtrans.com/docs/how-to-register-as-midtrans-merchant) dalam rupiah. Media sosial atau marketplace juga diterima sebagai gantinya.

Situs BantuUMKM sudah punya halaman harga, syarat, privasi, dan kontak. Yang belum: alamat umum, kontak asli, dan alamat usaha. Halaman yang isinya cuma "coming soon" tidak disebut boleh atau tidak, jadi jangan dipakai mendaftar.

## Siapa mengerjakan apa
| Pemilik | Agent |
|---|---|
| Beli domain dan server, daftar akun, unggah KTP dan NPWP, setujui syarat, bayar | Siapkan berkas pemasangan, pengaman, sambungan, dan uji |
| Isi kunci rahasia langsung di server | Tulis nama kunci dan langkah mengisinya. Kunci tidak pernah lewat chat atau Git |
| Kirim pesan ke Midtrans, DOKU, dan calon mitra | Siapkan teks pesannya |

## A. Persiapan di repo
Tidak butuh akun luar.
1. Berkas pemasangan ikut [arsitektur](../blueprint-v2/docs/05-arsitektur.md): Docker Compose dan Caddy. Database tidak dibuka ke internet.
2. Tiga lingkungan terpisah: lokal, percobaan, dan produksi. Kunci dan datanya tidak dicampur.
3. Alamat terpisah untuk situs, dashboard, API, admin, dan API admin. Admin dibatasi jaringannya.
4. Langkah memasang, memperbarui, kembali ke versi lama, dan memulihkan cadangan.
5. Kabar langsung layar dapur tidak ditahan proxy, dan alamat asli pengunjung tidak bisa dipalsukan.
6. Alat uji di GitHub: cek kode, `go test -race`, dan pencarian kunci rahasia.

### Rincian
Semua berkasnya di `infrastructure/server/`.

| Bagian | Isi |
|---|---|
| Susunan | Satu server memegang satu lingkungan: database, API, API admin, tiga tampilan, dan Caddy di depan |
| Pintu | Cuma Caddy yang terbuka ke internet, port 80 dan 443. Database di jaringan yang tidak punya jalan keluar |
| Admin | Situs admin dan API-nya cuma bisa dibuka dari alamat internet tim. Alamat lain langsung diputus |
| Percobaan | Semua alamatnya memakai kata `percobaan`, dan cuma bisa dibuka tim. Situsnya juga dikunci. Kabar bayar tetap boleh masuk |
| Rahasia | Satu berkas di server, dibuat acak oleh perintah pemasang, tidak ditampilkan. Tiap layanan cuma dapat yang dia perlukan |
| Akun database | Lima akun dengan kata sandi beda, dipasang ulang tiap pembaruan |
| Memperbarui | Bikin versi baru, cadangkan, migrasi, nyalakan, cek. Kalau tidak sehat, balik sendiri ke versi sebelumnya |
| Memulihkan | Selalu ke database baru. Yang lama tidak dihapus |

**Mode uji pembayaran.** Sekarang ditolak di mana pun selain komputer sendiri. Server percobaan perlu memakainya untuk mencoba kabar bayar dari internet. Aturannya:
- Mode uji boleh kalau **semua** alamat dashboard memuat kata `percobaan`.
- Mode asli ditolak kalau **ada satu saja** alamat yang memuat kata itu.
- Penyedia tiruan tetap cuma boleh di komputer sendiri.

Kuncinya di alamat, bukan sakelar. Dashboard produksi tidak bisa jalan memakai alamat percobaan, jadi mode uji tidak bisa terbawa ke sana.

**Urutan server di bagian B:** satu server cukup untuk mulai. Dipakai percobaan dulu, sesudah lolos dipasang ulang jadi produksi supaya situsnya tayang dengan pendaftaran ditutup. Server percobaan kedua dibeli waktu masuk bagian D.

**Cara membuktikan:** Docker belum ada di laptop. Yang bisa diuji di sini: program penyiap database, aturan alamat, dan alur perintahnya. Pemasangan utuh diuji di GitHub Actions sesudah pemilik mengizinkan push, lalu di server percobaan.

## B. Domain, server percobaan, dan situs
> **Diganti 28 Des 2026.** Pemilik memilih berbagi VPS yang sudah ada, jadi urutannya mengikuti [rencana online](rencana-online.md). Tulisan di bawah disimpan sebagai rencana lama.

1. Pemilik membeli domain dan satu server.
2. Dashboard dan admin percobaan dikunci dari umum dan mesin pencari. Isinya data buatan.
3. Situs tayang di alamat utama dengan harga dari admin, kontak asli, dan alamat usaha.
4. Webhook dicoba dari internet memakai mode uji.

**Selesai bila:** situs terbuka dari HP lain lewat HTTPS, formulir kontak masuk ke admin, dan server nyala lagi sendiri sesudah dihidupkan ulang.

### Pendaftaran ditutup dulu
**Selesai 28 Des 2026.** Disetujui pemilik di hari yang sama. Sakelarnya **sudah ada** di admin, Pengaturan, "Pendaftaran dibuka", dan server sudah menolak pendaftar kalau mati. Yang ditambah cuma celahnya:

| Celah | Perbaikan |
|---|---|
| Server baru langsung terbuka sampai ada yang mematikannya | Bawaannya jadi tertutup. Tim yang membukanya di admin |
| Cerita AI tetap jalan walau pendaftaran tutup, biayanya tetap keluar | Ikut ditolak sebelum AI dipanggil |
| Situs masih menawarkan "Coba gratis" | Tombolnya jadi "Hubungi kami" ke halaman Kontak |
| Formulir di dashboard dan HP bisa diisi sampai habis, baru ditolak | Kabarnya tampil dari layar pertama |

**Yang tetap jalan:** masuk, lupa sandi, undangan karyawan, dan usaha yang dibuatkan tim dari admin.

**Terbukti:** server baru menolak pendaftar tanpa disetel apa-apa, tidak ada akun yang terbentuk, AI tidak terpanggil, dan sesudah dibuka dari admin orang bisa mendaftar lagi.

### Server
| Pilihan | 2 CPU, 4 GB | 4 CPU, 8 GB | Lokasi |
|---|---|---|---|
| **Biznet Gio NEO Lite (usulan)** | Rp139.000 atau Rp209.000 per bulan | Rp269.000 atau Rp409.000 per bulan | Indonesia |
| DigitalOcean | US$24 per bulan | US$48 per bulan | Singapura |

Harga Biznet ditulis beda di [halaman harga](https://www.biznetgio.com/pricing) dan [halaman produknya](https://www.biznetgio.com/product/neo-lite). Lihat angka terakhir waktu memesan. Harga DigitalOcean dari [halaman resminya](https://www.digitalocean.com/pricing/droplets). Pajak belum dihitung.

Mulai dari satu server 2 CPU dan 4 GB. Dipakai percobaan dulu, lalu jadi produksi. Server percobaan kedua dibeli waktu masuk bagian D, ukurannya dari hasil uji beban. Sanggup berapa usaha **belum diukur**.

### Domain
Dicek 28 Des 2026: `bantuumkm.com` dan `bantuumkm.co.id` tidak ditemukan di DNS, jadi kemungkinan masih kosong. `bantuumkm.id` belum jelas. Kepastian dan syarat berkasnya ada di penjual domain.

## C. Daftar Midtrans dan DOKU
Ada dua urusan yang tidak boleh dicampur:

| | Usaha membayar BantuUMKM | Pembeli membayar usaha |
|---|---|---|
| Untuk | Langganan, fitur tambahan, alat | QRIS otomatis di kasir |
| Akun | Satu akun milik BantuUMKM | Tiap usaha punya akun sendiri |
| Kode | Sudah jalan di mode uji | Belum dibuat (T08) |
| Uang masuk ke | BantuUMKM | Usaha, tidak singgah di BantuUMKM |

**Berkas Midtrans** menurut [halaman resminya](https://docs.midtrans.com/docs/what-are-the-legal-documents-required-for-midtrans-account-registration): perorangan KTP dan NPWP. PT atau CV memakai akta, SK Kemenkumham, KTP dan NPWP direktur, NPWP perusahaan, serta NIB.

**Partnership:** hasil lengkap dan urutannya ada di [rencana partnership](rencana-partnership.md).
- **Midtrans** punya [Partner API](https://docs.midtrans.com/reference/partner-create-merchant-api) untuk mendaftarkan usaha dari sistem kita, perorangan juga bisa dicatat. ID partner diberi Midtrans. Syarat jadi partner tidak ditulis, jadi harus ditanya.
- **DOKU:** [daftar jadi merchant dulu](https://developers.doku.com/partnership/introduction), lalu minta tim sales menaikkannya jadi partner. API-nya mengenal usaha perorangan, tapi syaratnya tidak ditulis.

**Yang ditanyakan ke dua-duanya:**
1. Boleh jadi partner kalau pemilik BantuUMKM masih perorangan?
2. Usaha perorangan dapat QRIS otomatis?
3. Nama siapa yang tampil di HP pembeli?
4. Uangnya langsung ke rekening usaha, dan kapan?
5. Berapa biaya, minimum, dan lama pengecekannya?
6. Siapa yang menanggung sengketa dan uang balik?

**Selesai bila:** jawaban tertulis dua-duanya tersimpan, dan pemilik memilih yang dibangun duluan.

## D. Wajib sebelum ada pelanggan
| Urut | Yang dipasang | Kenapa wajib |
|---|---|---|
| 1 | Server produksi dan kunci baru, termasuk mengganti kunci NVIDIA | Kunci uji tidak boleh dipakai |
| 2 | Cadangan ke Cloudflare R2, lalu dicoba dipulihkan | Data usaha tidak boleh hilang |
| 3 | Pengirim email | Tanpa ini orang yang lupa sandi tidak bisa masuk |
| 4 | Pemantauan error dan server mati | Masalah ketahuan sebelum pelanggan mengeluh |
| 5 | Midtrans asli buat langganan, SumoPod menyusul | Satu pembayaran kecil sungguhan, browser ditutup, dan tetap tercatat. Dilakukan pemilik |
| 6 | Uji beban dan cek keamanan dari luar | Belum pernah diukur |

[R2](https://developers.cloudflare.com/r2/pricing/) gratis sampai 10 GB per bulan.

## E. QRIS otomatis buat usaha
Dibangun sesudah C dijawab. Cara cadangannya, usaha menyambungkan akun Midtrans miliknya sendiri.
- Kunci tiap usaha dikunci di server dan tidak pernah tampil lagi.
- Kabar bayar lewat jalur terpisah dari langganan, dicek tanda tangan, usaha, nominal, dan nomor notanya.
- Uji pembobolan: kabar palsu, nominal beda, dobel, terlambat, dan akun usaha lain.
- **Tetap mati** sampai satu usaha asli berhasil, dan nama usahanya muncul di HP pembeli.

## F. Layanan lain
Satu per satu, sesudah D.
1. Tempat simpan berkas: foto barang, foto alat rusak, dan Pindah data.
2. Notifikasi HP dan browser lewat Firebase. Tidak disebut jalan sebelum sampai di alat asli.
3. WhatsApp resmi. Tiap usaha memakai nomornya sendiri.
4. Kurir lewat Biteship.
5. Masuk dengan Google.
6. Redis cuma kalau hasil uji beban membutuhkannya.

## Yang harus diputuskan pemilik
| Hal | Usulan |
|---|---|
| Daftar sebagai perorangan atau badan usaha | Perorangan dulu kalau belum punya PT atau CV. Akun langganan cukup KTP dan NPWP |
| Domain | `.com` atau `.co.id`, pilih yang berkasnya siap |
| Server | Biznet Gio, 2 CPU dan 4 GB |
| Pendaftaran sebelum rilis | Situs dan harga dibuka, tombol daftar ditutup sampai D selesai |
| Kontak dan alamat usaha | Diisi yang asli, karena tampil di situs |
| Lupa sandi | Tetap lewat email |
