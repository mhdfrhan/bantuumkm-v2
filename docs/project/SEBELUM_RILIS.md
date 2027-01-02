# Yang harus dibereskan sebelum rilis
Daftar ini diminta pemilik pada 22 Des 2026 supaya tidak ada yang terlupa. **Aturan untuk agent:** baca daftar ini setiap kali pemilik menyebut rilis, produksi, domain, atau hosting, lalu ingatkan poin yang masih terbuka. Tambah barisnya setiap kali memakai sesuatu yang sementara. Tandai selesai hanya dengan bukti.

## Ringkasan: tahap sekarang dan syarat production
Diminta pemilik 31 Des 2026. **Sekarang tahap testing**, buat tester dan UMKM nyata yang mau mencoba. Pembayaran ke BantuUMKM masih simulasi, dan memang dibiarkan begitu. **Production baru dimulai kalau delapan syarat di bawah tercentang semua.** Rinciannya di bagian bawah berkas ini, langkah mendaftar ke pihak luar di [EXTERNAL_SETUP](EXTERNAL_SETUP.md).

### Delapan syarat production
- [ ] **1. Pembayaran asli.** SumoPod atau Midtrans menyala dengan kunci asli, satu pembayaran kecil lunas sendiri, uang balik dicoba, dan tombol "Anggap udah dibayar" hilang.
- [ ] **2. Masa uji ditutup.** Tester dikabari dulu, datanya dihitung lalu dihapus atas izin pemilik, tulisan "masa percobaan" diganti, Saldo dimatikan sampai dicek orang hukum.
- [ ] **3. Uji HP dan alat asli.** Printer 58 dan 80 mm, pemindai, kamera absen di HP murah, notifikasi toko, jual waktu internet mati.
- [ ] **4. Kontak di admin diisi:** WA, email, jam balas, alamat usaha.
- [ ] **5. Kunci AI diganti** dan ketentuan pemakaiannya cocok buat production. Kunci lamanya pernah dikirim lewat chat.
- [ ] **6. Cadangan dipulihkan sungguhan** ke database kosong di server, dicatat lamanya. Sekalian server sendiri dan pemantau dari luar, sebelum menerima uang.
- [ ] **7. Admin Utama kedua**, supaya tim tidak terkunci di luar.
- [ ] **8. Hukum:** pajak, lalu syarat dan privasi dibaca orang yang paham.
  - [x] NIB perorangan terbit 2 Jan 2027, KBLI 62199, risiko menengah rendah. Dokumennya disimpan pemilik di luar repo.
  - [x] Tanda Daftar PSE Komdigi terbit 2 Jan 2027, kategori risiko Rendah. Baru situsnya yang terdaftar.
  - [ ] Di portal PSE: isi Pakta Integritas dan asesmen pelindungan data, lalu tambahkan aplikasi Android sesudah ada tautan Play Store.
  - [ ] Uji kelaikan sistem, disebut di lampiran tanda daftarnya.
  - [ ] Kewajiban dari Sertifikat Standar: SOP keamanan data, struktur organisasi, sertifikat pelatihan, dan lapor data industri tiap 6 bulan.
  - [ ] Jawaban OSS soal KBLI 58290, dan apakah fitur Toko online termasuk penyelenggara perdagangan elektronik.

### Yang dimatikan selama testing, nyalakan lagi waktu rilis
Diminta pemilik 1 Jan 2027, supaya jatah gratis Resend dan nomor WA tidak terpakai. **Ikuti dari atas ke bawah.** Yang ditandai "admin" bisa dikerjakan pemilik sendiri tanpa memasang ulang.

- [ ] **Kode lewat WA dan email.** Admin, Pengaturan sistem, kelompok Akun pelanggan, nyalakan "Kirim kode lewat WA dan email" (`kode_kirim`). Satu sakelar ini menghidupkan semuanya: lupa kata sandi lewat WA, lupa kata sandi lewat email, cek nomor WA, dan cek email di Akunku. Info "masih tahap testing" di halaman daftar dan lupa kata sandi hilang sendiri.
- [ ] **Sebelum dinyalakan,** cek di admin nomor kodenya masih tersambung, dan di Resend jatah paketnya cukup.
- [ ] **Sesudah dinyalakan,** coba satu lupa kata sandi lewat WA dan satu lewat email pakai akun sendiri.
- [ ] **Ajak pelanggan lama** mengecek nomor WA atau emailnya di Akunku. Yang daftar selama testing belum pernah dicek, jadi belum bisa memakai kode waktu lupa kata sandi.
- [ ] **Pembayaran asli.** Lihat syarat nomor 1 di atas dan [Menutup masa uji](#menutup-masa-uji).
- [ ] **Tombol coba cepat.** Admin, Pengaturan sistem, kelompok Pendaftaran. Ini kebalikannya: dimatikan waktu rilis.
- [ ] **Kurir, pesan WA otomatis, dan kuota pesan.** Memang belum dijual. Syaratnya di [Rencana menyalakan fitur tambahan](#rencana-menyalakan-fitur-tambahan).

Selama mati, yang lupa kata sandi dibantu tim: dia menulis lewat halaman Kontak, tim memastikan orangnya, lalu membuat kode di admin, menu Usaha. Kalau timnya cuma satu orang, ada masa tunggu sebelum kodenya bisa dibuat. Kabar keamanan akun lewat email, misalnya kata sandi baru diganti, tetap dikirim ke email yang dulu sudah dicek. Jumlahnya sedikit.

### Yang dipakai waktu testing
| Bagian | Sekarang | Yang perlu diketahui tester |
|---|---|---|
| Daftar dan masuk | Jalan, tanpa kode | Coba gratis 14 hari |
| Lupa kata sandi, cek nomor WA, cek email | Dimatikan selama testing | Yang lupa kata sandi dibantu tim lewat halaman Kontak |
| Kasir, stok, kas, pesanan, laporan, karyawan, absen | Jalan | Printer dan pemindai asli belum diuji di sini |
| Isi paket Tumbuh dan Maju | Jalan | Selama masa coba boleh pindah paket gratis |
| Toko online, pesanan, dan chat | Dibuka buat semua 31 Des 2026 | Toko pertama dicek tim dulu. Bayarnya diatur langsung penjual dan pembeli |
| Tambahan staf, cabang, nota premium, Bantuan atur usaha | Jalan, bayarnya simulasi | Tekan "Anggap udah dibayar", tidak ada uang keluar |
| AI: isi otomatis, tanya laporan, obrolan WA | Jalan dengan kunci uji | Jawabannya bisa salah |
| Notifikasi HP Android | Jalan | Butuh aplikasi yang dipasang dari berkas, belum dari Play Store |

### Rencana menyalakan fitur tambahan
Urutannya dari yang paling dekat. Fitur dijual hanya sesudah kolom "Baru dijual kalau" terbukti.

| Fitur | Posisi 31 Des 2026 | Langkah berikutnya | Baru dijual kalau |
|---|---|---|---|
| **Pembayaran otomatis** `pay_auto`, dan bayar di toko online | Midtrans membalas dan meminta data usaha. DOKU belum membalas. Sambungan asli belum dibuat, baru tiruannya | Pemilik menjawab Midtrans. Sesudah diterima: akun uji, sambungkan, lalu coba dengan satu usaha | Uang langsung masuk ke rekening usaha, nama usahanya tampil di HP pembeli, bayar dobel dan telat terbukti aman |
| **Kurir terhubung** `delivery` | Kode sambungan Biteship ada, belum pernah dicoba dengan akun asli, dan mati di server | Pemilik menghubungi Biteship. Sesudah itu isi `TOKO_KURIR` dan coba satu kiriman | Ongkir cocok, dipesan sekali walau ditekan dua kali, resi bisa dilacak, berat berubah tertangani |
| **Asisten kirim AI** `ai_dispatch` | Belum dibuat | Menunggu Kurir terhubung | Kurir sudah dipakai, dan pelanggan memang butuh saran |
| **Pesan WA otomatis** `wa_auto` | Dimatikan dan disembunyikan pemilik 31 Des 2026 | NIB, lalu verifikasi bisnis Meta, daftar Tech Provider, contoh pesan disetujui | Nomornya milik tiap usaha, pelanggan sudah setuju dikirimi, dan bisa berhenti kapan saja |
| **Kuota pesan** `wa_credits` | Dimatikan dan disembunyikan pemilik 31 Des 2026 | Putuskan dulu jadi dijual atau usaha bayar langsung ke Meta. Saran: tidak dijual | Tarif Meta terbaru dicek dan harganya di atas modal |
| **Asisten pesan AI** `ai_message` | Belum dibuat | Kunci AI yang boleh dipakai production | Nama dan nomor tidak ikut terkirim, angkanya diisi server |
| **Koneksi timbangan** `scale_link` | Belum dibuat | Pemilik memilih satu tipe timbangan | Beratnya cocok di timbangan asli |
| **Migrasi katalog** `migration` | Dikerjakan orang, belum dijual | Tentukan siapa yang mengerjakan dan cara menerima berkasnya | Satu katalog asli berhasil dipindah |
| **Sinkron toko online** `multichannel` | Ditahan | Menunggu pelanggan yang meminta dan izin tiap marketplace | Stok tidak pernah terjual dua kali |
| **GoFood dan GrabFood** | Formulir terkirim, menunggu balasan. Belum dibuat | Baca syaratnya, lalu putuskan harganya | Pesanan masuk ke kasir tanpa dobel |
| **Kode WA resmi** | Kode masih lewat nomor biasa | Pindah waktu usaha aktif sampai 50, atau ada peringatan pertama dari WA | Kode sampai lewat jalur resmi |

### Tugas harian tim selama testing
- Buka admin, menu Usaha, bagian Toko online, lalu setujui toko yang menunggu. Tim dikabari lewat email kalau ada yang menunggu.
- Buka menu Tiket dan balas pertanyaan tester.
- Lihat menu Server kalau ada email soal gangguan.

## Perlu keputusan pemilik
| Hal | Sekarang | Yang ditunggu |
|---|---|---|
| Kode untuk lupa kata sandi | WA lewat GOWA dan email lewat Resend sudah terbukti jalan 30 Des 2026. Sejak 1 Jan 2027 dimatikan selama testing, atas permintaan pemilik | Pindah ke WhatsApp resmi waktu usaha aktif 50 atau ada peringatan pertama |
| Nomor WA pendaftar tidak dibuktikan | Daftar tetap tanpa kode. Nomor yang mau dipakai buat lupa kata sandi dicek sendiri di Akunku | Cukup begitu, atau semua nomor wajib dicek sebelum pilot berbayar |
| HP dan kode cadangan hilang bersamaan | Belum ada jalannya, tim tidak bisa membuka | Cara membuktikan pemilik akun lewat tim |
| Foto absen | Disimpan 30 hari. Dilihat pemilik, atasan yang mengurus absensi, dan orangnya sendiri | Setuju atau diubah, dan perlu lokasi atau tidak |
| Jual tanpa internet | Paling lama 8 jam, 100 nota, dan Rp5.000.000 sekali izin, tunai saja | Setuju atau diubah |
| Batas hari Sampah | Tidak ada yang terhapus sendiri | Berapa hari, atau tetap selamanya |
| Harga dan masa coba | Usulan 01 dan 14 hari, tenggang 3 hari | Angka final dan pajak |
| Saldo uang balik | Jadi, tapi mati | Boleh dinyalakan atau tidak, sesudah dicek orang hukum |
| Nama domain | `bantuumkm.id`, dipakai sejak 28 Des 2026 | Sudah beres |
| Kontak | Nomor dan email rekaan | Kontak asli dan jam balas |
| Kuota gudang | Belum dihitung ke kuota cabang | Dihitung atau tidak |
| Harga add-on dan perangkat | Sengaja kosong di [24](../rancangan/tambahan-perangkat-layanan.md) | Harga setelah biaya penyedia dan pemasok dicek |
| Selisih harga sales | Tiga pilihan sudah dirancang di [22](../rancangan/kasir-dan-untung.md) | Pilihan bawaannya |

## Menutup masa uji
Dibuka 28 Des 2026 atas permintaan pemilik. [Rencananya](../rancangan/rencana-masa-uji.md).
- [ ] Hapus semua data yang didaftarkan orang selama masa uji: `sudo bantuumkm masa-uji-tutup` buat menghitung, lalu `masa-uji-tutup HAPUS`. Poster dan Saldo ikut dimatikan. Tanya pemilik dulu. Server menolak menyala dengan penyedia bayar asli selama tagihan simulasinya masih ada.
- [ ] Kosongkan `MASA_UJI` di rahasia server, lalu pasang penyedia bayar asli.
- [ ] Matikan poster "Masa uji" di admin, Tulisan, Poster.
- [ ] Tutup Saldo lagi sampai dicek orang hukum.
- [ ] Ganti dua tulisan "masa percobaan" di situs: kabar di bawah tombol halaman depan (dari admin, Tulisan) dan catatan di bawah harga (`apps/web/komponen/daftar-harga.tsx`).
- [ ] Begitu aplikasi HP ada di Play Store, ganti jawaban soal internet mati (`LURING` di `packages/data/src/tulisan.ts`, atau dari admin). Sekarang ditulis belum bisa diunduh.
- [ ] Ganti kunci NVIDIA. Pendaftaran sekarang terbuka, jadi jatahnya bisa dipakai siapa saja yang mendaftar.
- [ ] Buat ulang `server.gen.ts` dengan `openapi-typescript`, menunggu izin memasangnya. `simulated` dan `posters` masih ditulis tangan di `packages/data`.

## Situs
- [ ] Matikan Web Analytics di Cloudflare. Cloudflare menyisipkan skripnya ke situs dan ditolak aturan keamanan kita, jadi tidak ada data yang terkirim, cuma muncul pesan salah di konsol browser. Dilihat 31 Des 2026.
- [x] Pengunjung pertama sesudah layanan dinyalakan ulang tidak lagi melihat halaman bawaan. 29 Des 2026, dijaga `uji-berbagi.sh`.

## Toko online
Terpasang 29 Des 2026. Rinciannya di [0027](../decisions/0027-toko-online.md).
- [ ] Tanya orang hukum: kewajiban BantuUMKM sebagai tempat jualan online, dan data pembeli. Tambahkan ke Syarat dan kebijakan privasi, termasuk chat yang disimpan 90 hari.
- [ ] Tentukan siapa di tim yang mengecek toko baru tiap hari. Toko pertama tidak tampil sebelum disetujui. Sejak 31 Des 2026 tim dikabari lewat email kalau ada yang menunggu.
- [x] Penjualan "Katalog dan pesanan online" dibuka buat semua usaha, 31 Des 2026, lewat migrasi 00069. Dijaga `TestStorefrontIsOpen`.
- [x] Alamat bintang `nama.bantuumkm.id` menyala 30 Des 2026.
- [x] Satu toko sungguhan dibuka lewat alamatnya sendiri, `kopi-percobaan.bantuumkm.id`, 30 Des 2026. Dilihat di server: 1 pesanan diterima sampai jadi pesanan di kasir, dan chat dua arah. Kata pemilik: status pesanannya berubah di sisi pembeli, dan tokonya sudah dibagikan ke WA.
- [ ] `TOKO_BAYAR` cuma mengenal tiruan. Sambungan Midtrans atau DOKU atas nama usaha dibuat sesudah kerja samanya jadi.
- [ ] Coba Biteship asli sebelum `TOKO_KURIR` diisi.
- [x] Foto toko dan foto absen pindah ke R2 ([0035](../decisions/0035-foto-di-r2.md)), 30 Des 2026. Foto toko asli lolos, satu foto absen asli belum dicoba.
- [x] Aplikasi HP dibangun ulang dengan modul unggah foto, dan terpasang di HP pemilik 30 Des 2026. Modul iPhone belum pernah dikompilasi.
- [ ] Halaman toko masih `noindex`, walau situsnya sudah dibuka ke Google. Putuskan kapan toko pelanggan boleh dicari.
- [ ] Notifikasi pesanan dan chat dicoba di HP asli dengan aplikasi baru. Firebase sudah terpasang 30 Des 2026. Aplikasi barunya terdaftar 30 Des 22.58 WIB, dan sampai 31 Des pagi belum ada pesanan atau chat yang masuk sesudahnya. Yang pernah muncul masih dari aplikasi lama.

## Celah fitur tambahan dan alat
Ketemu waktu dicoba lewat admin 25 Des 2026. Rinciannya di [rencana bisnis](../rancangan/rencana-bisnis.md#4-hasil-cek-admin). Belum dibenahi, menunggu persetujuan pemilik.
- [x] Harga dan nama fitur yang diubah admin ikut berubah di daftar fitur dashboard dan halaman Fitur tambahan di situs. Yang ditagih sudah benar.
- [x] "Yang didapat" dan "Kalau berhenti" dari admin sampai ke pelanggan.
- [x] Jasa baru dari admin muncul di halaman beli.
- [x] Uang balik punya status sampai benar-benar terkirim, bisa sebagian, dan ada buktinya.
- [x] Harga Kuota WA sudah di atas biaya aslinya sejak 29 Des 2026, dan server menolak harga di bawah modal.
- [x] Aplikasi HP menandai fitur yang belum dijual sebagai "Segera" dan tidak menyarankannya. 27 Des 2026.
- [ ] Pengingat booking otomatis menunggu WA resmi. Sekarang staf mengabari sendiri lewat tombol WA.
- [x] Poin buat kerjaan dan pesanan yang dibayar belakangan dihitung sesudah lunas. Dibuktikan 30 Des 2026.
- [ ] Label di printer label menunggu alat asli. Yang sudah jalan stiker A4 dari browser.
- [x] Alat: tahap beli ke pemasok, daftar uji, panduan, dan link lacak. 27 Des 2026.
- [ ] Foto di laporan alat rusak, nunggu tempat simpan berkas (Fase 9).
- [x] Peran Keuangan bawaan punya hak **atur** di Tagihan. Jumlah besar tetap dua orang. 28 Des 2026.
- [ ] Alur uang balik dan titipan Khusus dicoba di sandbox SumoPod dan Midtrans asli. Baru lolos dengan penyedia tiruan.
- [x] Syarat di situs membahas uang balik, garansi, alat, fitur tambahan, dan paket Khusus. 27 Des 2026.
- [ ] Syarat dibaca orang hukum, dan alamat usaha BantuUMKM diisi di situ.

## Riset yang dikerjakan di akhir
Diminta pemilik 22 Des 2026. Cek langsung ke sumber resmi waktu itu juga, karena biaya dan syarat berubah.
- [x] **Biaya QRIS ke pelanggan:** diputuskan 26 Des 2026, ditanggung BantuUMKM ([0018](../decisions/0018-biaya-qris-ditanggung-sendiri.md)). Alasannya aturan BI (PBI 23/6/2021 pasal 52) melarang pedagang membebankannya, dan [halaman BI](https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx) menegaskannya. Tanyakan ke penyedia atau ahli hukum, atau masukkan biayanya ke harga
- [x] **Bayar dobel:** biaya penyedia di pembayaran kedua ditanggung BantuUMKM dan tercatat di Untung, ikut [0018](../decisions/0018-biaya-qris-ditanggung-sendiri.md)
- [ ] **SumoPod:** "Charge fee to customer" dimatikan di akunnya, lalu bentuk kabar bayar aslinya dicocokkan
- [x] **Harga Tambahan 1 cabang** Rp59.000 per bulan, dan Paket kunjungan masuk semua paket. 27 Des 2026
- [ ] **Isi modal** tiap paket, fitur, dan alat di admin, Tagihan, Untung
- [x] **Sepuluh keputusan** di [rencana-bisnis](../rancangan/rencana-bisnis.md) bagian 7. Disetujui 27 Des 2026
- [ ] **Payment gateway:** pedagang membayar BantuUMKM sudah diputuskan lewat Midtrans, tinggal cek biaya dan syaratnya. Yang masih dibandingkan: pembeli membayar pedagang, termasuk Midtrans, Xendit, dan DOKU.
- [ ] **Pengiriman:** bandingkan penyedia ongkir, resi, dan kurir instan, termasuk jangkauan kota kecil.
- [ ] **WhatsApp resmi:** cocokkan tarif kode ke kartu harga Meta, dan putuskan nomornya milik siapa. Kode wajib templat autentikasi, jadi tetap dihitung kena tarif walau pelanggan chat duluan ([rinciannya](../rancangan/rencana-lupa-sandi-wa.md#pindah-ke-yang-resmi)).
- [ ] **Perangkat:** pemasok, uji cetak dan pindai tiap model, garansi, sertifikasi, dan harga set.
- [ ] **Tanda daftar PSE Komdigi:** wajib, gratis, butuh NIB. Lihat [rencana partnership](../rancangan/rencana-partnership.md)
- [ ] **Marketplace, peta, dan akuntansi:** cek dulu akses mitranya terbuka atau tidak. Pesan antar sudah dicek 30 Des 2026, lihat [rencana partnership](../rancangan/rencana-partnership.md#5-gofood-grabfood-shopeefood).
- [ ] **Aturan:** aliran uang pembeli, pajak add-on dan perangkat, serta isi syarat layanan ditinjau pihak yang kompeten.

## Keamanan dan privasi
- [ ] Ganti kunci NVIDIA. Kunci lama pernah dikirim lewat chat. Simpan kunci baru di rahasia server.
- [ ] Cek ketentuan produksi, biaya, batas pemakaian, dan lokasi data NVIDIA NIM.
- [x] ~~MFA pemilik~~ Dibatalkan pemilik 25 Des 2026: autentikator cuma buat tim admin ([0016](../decisions/0016-umkm-tanpa-autentikator.md)).
- [x] Batas percobaan cerita AI, 26 Des 2026. Daftar, masuk, lupa sandi, kode, dan undangan sudah, 24 Des 2026.
- [ ] Isi persyaratan yang disetujui saat daftar masih sementara. Naikkan versinya di server kalau teks akhirnya jadi.
- [ ] Jalur sengketa nomor WA yang dipakai orang lain.
- [ ] Kebijakan privasi dan syarat ditinjau pihak yang kompeten.
- [x] CSP dengan nonce di dashboard dan admin, HSTS, dan cookie sesi khusus tiap alamat. Situs publik memakai CSP tanpa nonce, supaya tetap cepat. 30 Des 2026.

## Yang masih pura-pura
- [x] Notifikasi ke layar HP Android lewat Firebase, muncul di HP asli 30 Des 2026. iPhone dan browser belum.
- [ ] `apps/api/cmd/ai-lokal` cuma buat laptop. Jangan ikut dipasang di server.
- [x] Dashboard di server asli memakai `layananServer` semua. Berkas `layanan-contoh` diganti yang kosong waktu dibangun, dan data contohnya tidak ditemukan di `app.bantuumkm.id`, dicek 31 Des 2026.
- [x] Usaha contoh ada di halaman masuk aplikasi HP dan web.
- [ ] Jangan pernah memasang kemasan `dashboard` dengan `NEXT_PUBLIC_SUMBER=contoh`. Itu cuma buat kemasan `contoh`. Versi server terbukti tidak membawa data contoh dan tombol coba cepat, 24 Des 2026.
- [x] Server baru **mulai dengan pendaftaran tertutup**, 28 Des 2026. Dijaga `TestSignupStartsClosed`
- [x] **Pendaftaran dibuka** buat masa uji sejak 28 Des 2026. Sebelum rilis sungguhan, jenis usaha yang belum siap disembunyikan dulu, ada di baris lain di bawah.
- [ ] Isi otomatis (T07-L): `NVIDIA_API_KEY` baru dipasang di server, lalu diuji dengan tulisan asli orang warung. Catat ketepatan dan lamanya. Kunci lama yang pernah dikirim lewat chat dicabut.
- [ ] Batas AI disetujui pemilik: 100 kali sehari per usaha, sekitar 3.000 kali sehari untuk semuanya. Cek biaya dan ketentuan NVIDIA.
- [ ] Kebijakan privasi sudah menyebut penyedia AI, tanpa nama NVIDIA. Orang hukum menilai cukup atau tidak, juga soal suara yang dikenali layanan milik browser.
- [x] AI tiruan diganti sambungan server ke NVIDIA, lalu diuji dengan `contoh_cerita`. 26 Des 2026.
- [x] Formulir kontak masuk ke admin, menu Tiket. 28 Des 2026. `SITE_ORIGINS` wajib diisi alamat situs asli.
- [ ] Kontak asli diisi di admin, Pengaturan. Yang kosong tidak ditampilkan. Dicek 31 Des 2026: masih kosong di halaman Kontak.
- [ ] Layar dapur dan papan kerja dicoba di server asli: harus berubah sendiri. Setelan proxy-nya sudah terpasang.
- [x] Masa simpan cadangan ditulis di kebijakan privasi, 30 Des 2026, karena data usaha yang ditutup masih ada di cadangan sampai masanya habis.
- [ ] Biaya nota, langganan, titip jual, dan bahan titipan dicoba di HP asli.
- [x] Tombol coba cepat dipisah dari akun asli. Usaha contoh punya kemasan sendiri (`contoh`), dan tombolnya kosong di dashboard asli. 31 Des 2026.
- [x] Data di localStorage (`bantuumkm-contoh`) tidak dipakai di dashboard asli. Kuncinya tidak ditemukan di berkas `app.bantuumkm.id`, 31 Des 2026.
- [x] Pilihan “Balikin data contoh” dan “Hapus semua data” cuma ada di usaha contoh. 31 Des 2026.
- [x] Pilihan “Lihat contoh” dan “Lihat sebagai” cuma muncul di usaha contoh. 31 Des 2026.
- [x] Nama, struk, dan angka contoh tidak ikut di dashboard asli. Dijaga `uji-berbagi.sh`, dan dicek lagi di server asli 31 Des 2026.
- [ ] Kategori dan modul yang belum jadi disembunyikan dari pendaftaran, sesuai tahap di [01](../blueprint-v2/docs/01-produk.md).

- [x] Kode `123456` (`KODE_CONTOH`) kosong di dashboard asli, diganti kode sungguhan lewat WA dan email. Di admin asli kalimatnya masih ikut tersimpan di berkas, tapi cuma tampil di versi contoh. 31 Des 2026.
- [x] Belanja datang, retur, bayar nanti, dan pembatalan dihitung ulang server. 24 Des 2026.
- [x] Peran buatan pemilik disimpan dan diperiksa server, tidak bisa memberi lebih dari miliknya, dan perubahannya tercatat. Task T04, ujinya lulus lagi 30 Des 2026.
- [ ] Undangan karyawan terkirim sendiri. Sekarang tautannya disalin. Perangkat dan foto barang di toko online sudah bisa, foto barang di kasir belum dicek.
- [ ] QRIS dan transfer masih dicek manual oleh kasir.
- [ ] Cetak struk dan surat jalan ke printer asli. Web dan aplikasi sudah bisa langsung ke printer 58 dan 80 mm, tapi baru dicoba dengan printer tiruan.
- [x] Aplikasi: jual tanpa internet, pindai kamera, dan PIN tiap orang sudah sungguhan sejak Fase 8, 27 Des 2026. Lulus di emulator dan lawan server asli yang dimatikan. HP asli masih ada di bagian "Dites ulang".
- [x] Tombol coba usaha contoh tidak ikut di versi rilis aplikasi. `contoh` kosong kalau datanya dari server (`apps/mobile/src/lib/sumber.ts`).
- [x] Server menegakkan aturan MOB-02: unit sewa tidak dobel, pesanan grosir tidak diterima sebelum lengkap, jaminan kembali sebelum sewa ditutup, bahan terpakai masuk barang rusak, dan pulsa tidak dikirim ulang selama statusnya belum pasti. 25 Des 2026.
- [ ] Pemilik memutuskan apakah karyawan yang tidak memegang uang boleh melihat nilai tagihan di menu Pesanan, Proyek, dan Tagihan.
- [x] Aplikasi: data dan antrean nota di HP terkunci dengan SQLCipher. Dicek di emulator, 27 Des 2026.
- [x] Server menegakkan cabang penugasan, nota tidak dobel, harga, stok, isi laci, batas utang, dan batas salah PIN. Antara lain `TestCashierCannotLeaveOutlet`, `TestPayTappedTwice`, `TestServerDecidesThePrice`, `TestStock`, `TestCashDrawer`, `TestDebts`, dan `TestAppPin`, lulus 30 Des 2026.
- [x] Aplikasi mengirim waktu jual tanpa internet ke server (`sold_at`), dan server menyimpannya terpisah dari waktu terkirim. 27 Des 2026.
- [x] Di dashboard, nota yang jawabannya hilang tetap memakai nomor kirim yang sama walau panel bayarnya ditutup lalu dibuka lagi. 30 Des 2026, `uji-nota-gantung.mjs` 15 dari 15 lolos lagi 31 Des 2026.
- [x] Modal disimpan sampai seperseribu rupiah per satuan dasar. 28 Des 2026.
- [x] Retur paket memakai isi paket waktu dijual, walau isinya sudah diubah. Dibuktikan 30 Des 2026.
- [ ] Batas diskon awal tiap peran (kasir 5%, manajer 20%) disetujui pemilik.
- [x] Catatan aktivitas, persetujuan harga, retur, dan nomor seri dibaca dari server. 25 Des 2026.
- [x] Catat uang yang dikembalikan pemasok setelah retur belanja yang sudah lunas. 24 Des 2026, di browser.
- [x] Aturan meja, jaminan, batas utang, termin, dan stok bahan baru diperiksa di browser. Server harus memeriksa ulang. Sudah, 25 Des 2026.
- [x] Pelayan bisa mencatat pesanan tanpa hak menerima uang.

- [x] Admin versi server tidak membawa tombol coba per peran, kode `123456`, dan data contoh. Jangan merilisnya dengan `NEXT_PUBLIC_SUMBER=contoh`. 25 Des 2026.
- [x] Admin versi server tidak memakai data contoh di localStorage (`bantuumkm-admin`). 25 Des 2026.
- [x] Jenis usaha, menu, paket, harga, tulisan, pengumuman, dan pengaturan dari admin dibaca aplikasi HP lewat server. 27 Des 2026.
- [ ] Coba unduh Excel dan CSV di HP asli. Kodenya sudah ada, 27 Des 2026.
- [ ] Balasan tiket, undangan tim, tagihan, dan pesan otomatis benar-benar terkirim. Sekarang balasan tiket terbaca di dashboard, dan tautan undangan disalin sendiri.
- [x] Penghentian usaha, masa aktif, jatah cabang, dan pencabutan sesi dari admin ditegakkan server. 25 Des 2026.
- [x] Pengaturan sistem (perawatan, batas sandi, umur kode, versi aplikasi) dijalankan server. 25 Des 2026.
- [x] ~~Alamat admin dibatasi jaringannya~~ Dibatalkan pemilik 30 Des 2026: admin terbuka dari mana saja, dijaga kata sandi dan autentikator ([0033](../decisions/0033-admin-dari-mana-saja.md)).
- [ ] Tambah satu Admin Utama lagi, supaya tim tidak terkunci di luar. Yang pertama sudah ada, tapi baru satu orang.
- [ ] Coba pulihkan cadangan ke database kosong di server asli dengan `cmd/backup`, lalu catat lamanya. Memulihkan sengaja tidak punya tombol di admin.
- [ ] Pindah ke server sendiri waktu pengguna mulai banyak, atau sebelum menerima uang pelanggan. Sekarang berbagi dengan dua proyek lain ([0026](../decisions/0026-berbagi-server.md)).
- [x] Cadangan disalin ke Cloudflare R2, 30 Des 2026. Kiriman terjadwal pertama berhasil 31 Des 2026 jam 02.00 WIB.
- [x] Salinan `BACKUP_KEY` dan `SECRET_KEY` ada di dua tempat di luar server, kata pemilik 30 Des 2026. Tanpa itu, cadangan di R2 tidak bisa dibuka kalau servernya hilang.
- [ ] Ganti tulisan “Sekarang masih versi percobaan ya” di admin, menu Tulisan, Kabar di bawah tombol.
- [ ] Tulis artikel asli. Tiga artikel contoh cuma ada di mode contoh.
- [ ] Coba tombol bagikan di HP asli setelah domainnya jadi. Instagram dan TikTok muncul lewat tombol Lainnya, karena keduanya tidak punya tautan berbagi dari web.
- [x] Hak fitur tambahan, kuota, syarat, dan jatah diperiksa server, dan harganya dari katalog server. `TestFlexibleAddons`, `TestQuotaShrinks`, dan `TestPrices`, lulus 30 Des 2026.
- [ ] Fitur tambahan dibuka ke umum hanya kalau cara kerjanya sudah jadi di aplikasi. Harga perangkat diisi pemilik, sekarang kosong.
- [ ] Pengingat perpanjang belum terkirim ke luar, baru tampil di dashboard. Tagihan otomatis sengaja belum ada. Ongkir alat diisi tim.
- [x] Data contoh pembeli fitur tambahan, kuota, dan uang masuk tidak ada di admin asli. Catatan modal dan pengeluarannya kosong, dicek 31 Des 2026.
- [x] Kunci AI bisa diganti dari admin, tersimpan terkunci, dan tidak ditampilkan lagi. Kunci layanan luar lain diisi di server. 25 Des 2026.

- [ ] Paket dan tagihan: tombol “Anggap udah dibayar” dan “Anggap gagal” **masih tampil selama masa uji**, karena pembayarannya simulasi. Hilang sendiri sesudah `MASA_UJI` dikosongkan. Cek lagi waktu menutup masa uji.
- [x] Tombol simulasi pesanan alat, modul khusus, dan langkah uang balik tidak ada di versi server. 27 Des 2026.
- [x] Admin: “Cek” sudah bertanya ke Midtrans asli (mode uji, 25 Des 2026)
- [x] Kunci fitur per paket, jatah, masa tenggang, dan mode lihat saja diperiksa server di tiap permintaan. 25 Des 2026.
- [ ] `PAYMENT_PROVIDER=fake` dan `cmd/pay` jangan ada di server asli. Server memang menolak menyala, tapi tetap dicek lagi.
- [x] Uang yang ditahan, tiket, tawaran Khusus, dan pesanan alat bisa ditangani tim dari admin. 25 Des 2026.
- [ ] Coba cetak nota berlogo di printer 58 dan 80 mm asli, dan buka tautan nota dari HP lain setelah domainnya jadi.
- [ ] Baru 5 dari 25 fitur tambahan yang dijual: Toko online, Tambahan 1 cabang, Tambahan 5 staf, Desain nota premium, dan Bantuan atur usaha. Yang terakhir dikerjakan orang, jadi pastikan timnya siap.
- [x] Isi paket, harga Khusus, tawaran, tiket, dan pesanan alat dari admin sampai ke pelanggan. 25 Des 2026.
- [x] Absensi memakai jam server, bukan jam HP. 25 Des 2026.
- [x] Kebijakan privasi menyebut jam masuk dan pulang karyawan. Foto wajahnya sudah disebut, termasuk dihapus sesudah 30 hari.
- [x] Foto absen yang lewat 30 hari dibuang perawatan terjadwal, walau tidak ada yang absen lagi.
- [x] Teks lisensi OpenCV (BSD 3 pasal, versi 4.4.0) dipasang di situs, `/lisensi`. 30 Des 2026.
- [ ] Lisensi OpenCV di aplikasi HP: kodenya jadi 30 Des 2026, di Akunku, dan sudah dilihat di versi web aplikasinya. Belum ikut di aplikasi yang terpasang sekarang.
- [ ] Kamera absen di aplikasi HP dicoba di HP murah asli. Kodenya sudah ada, 27 Des 2026.
- [ ] Aplikasi HP dirilis dengan kunci tanda tangan sendiri. Sekarang masih kunci percobaan bawaan Expo. Langkahnya di [rencana rilis](../rancangan/rencana-rilis-android.md).
- [x] Tombol beli paket dan fitur tambahan dilepas dari aplikasi HP, 31 Des 2026 ([0040](../decisions/0040-rilis-android.md)).
- [ ] `aplikasi_min` di admin tidak boleh lebih tinggi dari versi di `apps/mobile/app.json`, atau semua orang tertolak.
- [ ] Kode printer dan kamera buat iPhone dibangun di Mac. Swift-nya belum pernah dikompilasi.
- [ ] Notifikasi iPhone menunggu akun Apple, dan notifikasi browser menunggu kunci VAPID. Android sudah jalan ([0036](../decisions/0036-notifikasi-hp.md)).
- [x] Bon pelanggan punya tanggal jatuh tempo, dan kabar "Bon jatuh tempo" jalan (31 Des 2026).
- [ ] Harga alat kasir diisi, dan nomor kontak serta alamat pengiriman alat disimpan aman di server.

## Teknis
- [ ] Bahan jawaban AI "Masih masa uji" dihapus atau diganti di admin, menu Tulisan, Jawaban AI.
- [x] Halaman Privasi menyebut penyedia AI sebelum AI menjawab pelanggan lewat WA. 30 Des 2026.
- [ ] Layanan AI berbayar buat obrolan WA sebelum ramai. Nomor aslinya sudah dicoba pemilik 30 Des 2026.
- [x] `noindex` dilepas hanya di situs publik, 30 Des 2026, atas permintaan pemilik walau masih masa uji. Dashboard, admin, dan halaman toko tetap `noindex`.
- [x] Alamat antar aplikasi terisi waktu kemasannya dibuat. Situs, dashboard, admin, dan server asli saling tersambung, 31 Des 2026.
- [x] Sitemap situs publik, termasuk artikelnya kalau sudah ada. Terbuka di `bantuumkm.id/sitemap.xml`, 16 halaman, 31 Des 2026.
- [ ] Lint, uji unit, uji E2E, serta uji di tablet Advan A10 dan HP sungguhan, Safari, dan Firefox.
- [ ] Ukur kecepatan sesuai [14](../blueprint-v2/docs/14-performa.md) di server asli dan HP murah. Ukuran di komputer pengembang ada di [status](CURRENT_STATUS.md).
- [ ] Jalankan govulncheck lagi dengan Go terbaru. Terakhir bersih 25 Des 2026 di 1.27.5.
- [ ] Hapus baris `replace` puddle di `apps/api/go.mod`.
- [ ] Ukur biaya Argon2id di server produksi. Angka sekarang usulan awal.
- [x] `NEXT_PUBLIC_ALAMAT_API`, `NEXT_PUBLIC_ALAMAT_API_ADMIN`, dan `NEXT_PUBLIC_ALAMAT_WEB` diisi `pasang.yml` sebelum build.
- [x] Situs asli memakai data server. Usaha contoh dibangun terpisah dengan `NEXT_PUBLIC_SUMBER=contoh`.
- [ ] Kalau server lebih dari satu, batas permintaan per akun dan per usaha dipindah ke tempat bersama.
- [x] `TRUSTED_PROXIES` terisi, dan batas percobaan memakai alamat pengunjung. Di server asli semua percobaan masuk tercatat dari luar, tidak ada yang dari alamat proxy, 31 Des 2026.
- [ ] Lihat pembersihan berkala jalan di server asli. Kodenya sudah ada dan teruji (`TestUpkeepDropsOldLeftovers`), tapi belum pernah tercatat jalan di sana. Dicek 31 Des 2026: belum gilirannya, pertama jalan Senin 4 Januari 2027 jam 03.00.
- [x] `pool_max_conns` terisi 20 di server asli, 31 Des 2026.
- [ ] Migrasi rilis berakhir dengan kode 1 kalau ada kategori yang ditahan. Pasang peringatannya di proses rilis.

## Dites ulang setelah server tersambung
Keputusan pemilik 23 Des 2026: selama masih tampilan, cukup dicatat di sini.
- [ ] Semua alur dashboard dan admin, dari daftar sampai laporan, memakai data server.
- [ ] Tablet Advan A10, HP Android, dan iPhone asli. Safari dan Firefox.
- [ ] Printer struk 58 mm dan 80 mm asli, termasuk Codeshop CMT-58 (RPP02N) dan Iware C58BT-PRO.
- [ ] Aplikasi di HP Android dan iPhone asli, termasuk gerakan, papan ketik, dan pembaca layar.
- [ ] Aplikasi yang belum dicoba di layar: daftar dan lupa sandi, keranjang yang disimpan, minta dan setujui harga, QRIS, dua cara bayar, bayar nanti, pindai, simpan peran, dan kirim antar cabang.
- [ ] Dashboard yang belum dicoba di layar: atur tanggal stok, terima belanja bertanggal, sewa hilang, catat wadah sesudah jual, catat rusak per tanggal, "siap lagi" di perawatan, ambil nomor saat jam ramai, ubah dan hapus kelas.
- [ ] Admin yang belum dicoba di layar: tambah dan hapus fitur, simpan tawaran, lepas fitur, tambah hari, perpanjang satu fitur, jual per cabang, jual set komplit, batal pesanan, unduh CSV, persetujuan dua orang, tambah orang dan peran, batal nota, lebar 1440. Aturan datanya sudah diuji, kecuali unduh CSV.
- [ ] Tampilan HP dicoba di HP asli, terutama Riwayat, Pelanggan, dan Belanja yang susunan barisnya diubah 24 Des 2026.
- [ ] Absen foto muka di HP murah asli: kecepatan, cahaya redup, berjilbab, berkacamata, dan bermasker. Sekarang baru dicoba dengan gambar.
- [ ] Scanner barcode USB dan Bluetooth asli, di layar Barang, Kasir, Stok, dan Belanja, juga di kasir aplikasi Android. Sekarang baru ketikan tiruan.
- [ ] Dua orang mengubah data yang sama bersamaan, dan internet putus di tengah jalan.
- [x] Syarat menjelaskan bahwa tim BantuUMKM bisa membuka data usaha untuk membantu. Kebijakan privasi sudah.
- [ ] Formulir modul khusus benar-benar terkirim ke tim.
- [ ] Daftar bank di `contracts/bank.json` dicocokkan lagi dengan tabel terbaru Bank Indonesia. Kalau diubah, salin juga ke `apps/api/internal/billing/`.
- [ ] Modal fitur tambahan yang masih **perkiraan** diisi angka aslinya di admin, Tagihan, Untung. Terutama tarif pesan WA dari kartu resmi Meta, harga AI dari penyedia final, dan bayaran tim per jam.
- [ ] Pengeluaran rutin yang asli dicatat di admin, Tagihan, Pengeluaran: server, domain, gaji, dan aplikasi langganan.

## Play Store
- [x] Naskah privasi dan syarat 31 Des 2026 terpasang di server asli, dan tulisan "Ini masih rancangan" sudah hilang.
- [x] Tautan kebijakan privasi ada di keranjang toko online dan halaman booking, 31 Des 2026.
- [x] Lokasi server (Singapura) dan larangan judi online ditulis di privasi dan syarat, 2 Jan 2027. Sudah online, versi 79681c0c8273.
- [x] Pelapor toko bisa meninggalkan nomor WA atau email, dan tim membalasnya dari admin (migrasi 00070). Kontaknya terkunci, lalu dihapus waktu laporannya ditandai beres. Sudah online, versi 0849c02e6e95. Permenkominfo 5/2020 Pasal 10 meminta laporan ditanggapi.
- [ ] Kontak di admin diisi.
- [ ] Kunci unggah dibuat pemilik, dan salinannya ada di dua tempat.
- [ ] Usaha percobaan buat pemeriksa Google dibuat di server asli.
