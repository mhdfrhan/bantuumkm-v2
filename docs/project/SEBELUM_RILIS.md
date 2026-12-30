# Yang harus dibereskan sebelum rilis
Daftar ini diminta pemilik pada 22 Des 2026 supaya tidak ada yang terlupa. **Aturan untuk agent:** baca daftar ini setiap kali pemilik menyebut rilis, produksi, domain, atau hosting, lalu ingatkan poin yang masih terbuka. Tambah barisnya setiap kali memakai sesuatu yang sementara. Tandai selesai hanya dengan bukti.

## Perlu keputusan pemilik
| Hal | Sekarang | Yang ditunggu |
|---|---|---|
| Kode untuk lupa kata sandi | Dua jalan, WA dan email. WA memakai GOWA buat sementara. Kodenya terpasang 29 Des 2026, GOWA dan nomornya belum. **Email belum punya pengirim**, jadi tidak ditawarkan. Selama dua-duanya mati, tim bisa menolong dengan kode sekali pakai. Itu sudah teruji, tapi belum terpasang di server | Persetujuan [rencana email dan daftar](../rancangan/rencana-email-dan-daftar.md), nomor WA khusus, izin memasang GOWA, dan penyedia email. Pindah ke WhatsApp resmi waktu usaha aktif 50 atau ada peringatan pertama |
| Nomor WA pendaftar tidak dibuktikan | Daftar tetap tanpa kode. Nomor yang mau dipakai buat lupa kata sandi dicek sendiri di Akunku | Cukup begitu, atau semua nomor wajib dicek sebelum pilot berbayar |
| HP dan kode cadangan hilang bersamaan | Belum ada jalannya, tim tidak bisa membuka | Cara membuktikan pemilik akun lewat tim |
| Foto absen | Disimpan 30 hari. Dilihat pemilik, atasan yang mengurus absensi, dan orangnya sendiri | Setuju atau diubah, dan perlu lokasi atau tidak |
| Jual tanpa internet | Paling lama 8 jam, 100 nota, dan Rp5.000.000 sekali izin, tunai saja | Setuju atau diubah |
| Batas hari Sampah | Tidak ada yang terhapus sendiri | Berapa hari, atau tetap selamanya |
| Harga dan masa coba | Usulan 01 dan 14 hari, tenggang 3 hari | Angka final dan pajak |
| Saldo uang balik | Jadi, tapi mati | Boleh dinyalakan atau tidak, sesudah dicek orang hukum |
| Nama domain | `bantuumkm.co.id` baru contoh | Domain yang benar-benar dibeli |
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
- [x] Pengunjung pertama sesudah layanan dinyalakan ulang tidak lagi melihat halaman bawaan. 29 Des 2026, dijaga `uji-berbagi.sh`.

## Toko online
Terpasang 29 Des 2026. Rinciannya di [0027](../decisions/0027-toko-online.md).
- [ ] Tanya orang hukum: kewajiban BantuUMKM sebagai tempat jualan online, dan data pembeli. Tambahkan ke Syarat dan kebijakan privasi, termasuk chat yang disimpan 90 hari.
- [ ] Tentukan siapa di tim yang mengecek toko baru tiap hari. Toko pertama tidak tampil sebelum disetujui.
- [ ] Buka penjualan "Katalog dan pesanan online" di admin, Fitur tambahan. Sekarang draf.
- [ ] Alamat bintang: DNS `*` dan sertifikat asal `*.bantuumkm.id`, satu blok di `depan.caddy` dan `Caddyfile`, baru isi `TOKO_DOMAIN`.
- [ ] `TOKO_BAYAR` cuma mengenal tiruan. Sambungan Midtrans atau DOKU atas nama usaha dibuat sesudah kerja samanya jadi.
- [ ] Coba Biteship asli sebelum `TOKO_KURIR` diisi.
- [ ] Foto toko dan foto absen pindah ke R2. Programnya sudah ada ([0035](../decisions/0035-foto-di-r2.md)), menunggu akun R2 dan `sudo bantuumkm foto-pasang`.
- [ ] Aplikasi HP dibangun ulang. Unggah foto toko butuh modul Android dan iPhone yang baru. Yang iPhone belum pernah dikompilasi.
- [ ] Halaman toko masih `noindex`, walau situsnya sudah dibuka ke Google. Putuskan kapan toko pelanggan boleh dicari.
- [ ] Notifikasi pesanan dan chat baru cuma tampil di dalam aplikasi, sampai kunci Firebase dipasang ([0036](../decisions/0036-notifikasi-hp.md)).

## Celah fitur tambahan dan alat
Ketemu waktu dicoba lewat admin 25 Des 2026. Rinciannya di [rencana bisnis](../rancangan/rencana-bisnis.md#4-hasil-cek-admin). Belum dibenahi, menunggu persetujuan pemilik.
- [x] Harga dan nama fitur yang diubah admin ikut berubah di daftar fitur dashboard dan halaman Fitur tambahan di situs. Yang ditagih sudah benar.
- [x] "Yang didapat" dan "Kalau berhenti" dari admin sampai ke pelanggan.
- [x] Jasa baru dari admin muncul di halaman beli.
- [x] Uang balik punya status sampai benar-benar terkirim, bisa sebagian, dan ada buktinya.
- [ ] Harga Kuota WA di bawah biaya aslinya. Jangan dijual sebelum diubah.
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
- [ ] **Marketplace, pesan antar, peta, dan akuntansi:** cek dulu akses mitranya terbuka atau tidak.
- [ ] **Aturan:** aliran uang pembeli, pajak add-on dan perangkat, serta isi syarat layanan ditinjau pihak yang kompeten.

## Keamanan dan privasi
- [ ] Ganti kunci NVIDIA. Kunci lama pernah dikirim lewat chat. Simpan kunci baru di rahasia server.
- [ ] Cek ketentuan produksi, biaya, batas pemakaian, dan lokasi data NVIDIA NIM.
- [ ] MFA pemilik aktif saat pertama kali membuka ekspor dan paket. Karyawan dan peran sudah, 24 Des 2026. Lihat [03](../project/ARAHAN_PEMILIK.md).
- [x] Batas percobaan cerita AI, 26 Des 2026. Daftar, masuk, lupa sandi, kode, dan undangan sudah, 24 Des 2026.
- [ ] Isi persyaratan yang disetujui saat daftar masih sementara. Naikkan versinya di server kalau teks akhirnya jadi.
- [ ] Jalur sengketa nomor WA yang dipakai orang lain.
- [ ] Kebijakan privasi dan syarat ditinjau pihak yang kompeten.
- [x] CSP dengan nonce di dashboard dan admin, HSTS, dan cookie sesi khusus tiap alamat. Situs publik memakai CSP tanpa nonce, supaya tetap cepat. 30 Des 2026.

## Yang masih pura-pura
- [ ] Notifikasi: riwayat dan lonceng sudah dari server. Yang dikirim ke layar HP belum ada, sampai N1 sampai N3 di [notifikasi](../rancangan/notifikasi.md) selesai, termasuk uji di HP asli.
- [ ] `apps/api/cmd/ai-lokal` cuma buat laptop. Jangan ikut dipasang di server.
- [ ] `layananContoh` diganti `layananServer` di dashboard. Akun, karyawan, peran, cabang, fitur, semua halaman toko, Beranda, laporan, aktivitas, dan absensi sudah lewat server. Layar kerja semua kategori, paket, fitur tambahan, alat kasir, dan bantuan juga sudah, 25 Des 2026.
- [ ] Usaha contoh di aplikasi HP. Di web sudah ada di halaman masuk ([rencananya](../rancangan/rencana-mode-coba.md)).
- [ ] Jangan pernah memasang kemasan `dashboard` dengan `NEXT_PUBLIC_SUMBER=contoh`. Itu cuma buat kemasan `contoh`. Versi server terbukti tidak membawa data contoh dan tombol coba cepat, 24 Des 2026.
- [x] Server baru **mulai dengan pendaftaran tertutup**, 28 Des 2026. Dijaga `TestSignupStartsClosed`
- [ ] **Buka pendaftaran** di admin, Pengaturan, "Pendaftaran dibuka", sesudah bagian D [rencana Fase 9](../rancangan/rencana-fase-9.md) selesai. Semua jenis usaha berstatus uji coba, jadi yang belum siap dipakai umum disembunyikan dulu
- [ ] Isi otomatis (T07-L): `NVIDIA_API_KEY` baru dipasang di server, lalu diuji dengan tulisan asli orang warung. Catat ketepatan dan lamanya. Kunci lama yang pernah dikirim lewat chat dicabut.
- [ ] Batas AI disetujui pemilik: 100 kali sehari per usaha, sekitar 3.000 kali sehari untuk semuanya. Cek biaya dan ketentuan NVIDIA.
- [ ] Kebijakan privasi menyebut tulisan isi otomatis dikirim ke NVIDIA, dan suara dikenali layanan milik browser.
- [x] AI tiruan diganti sambungan server ke NVIDIA, lalu diuji dengan `contoh_cerita`. 26 Des 2026.
- [x] Formulir kontak masuk ke admin, menu Tiket. 28 Des 2026. `SITE_ORIGINS` wajib diisi alamat situs asli.
- [ ] Kontak asli diisi di admin, Pengaturan. Yang kosong tidak ditampilkan.
- [ ] Proxy produksi memakai HTTP/2 dan tidak menahan SSE, supaya dapur dan papan kerja langsung berubah.
- [x] Masa simpan cadangan ditulis di kebijakan privasi, 30 Des 2026, karena data usaha yang ditutup masih ada di cadangan sampai masanya habis.
- [ ] Biaya nota, langganan, titip jual, dan bahan titipan dicoba di HP asli.
- [ ] Tombol coba cepat di halaman daftar dan masuk dihapus atau dipindah ke mode demo yang terpisah dari akun asli.
- [ ] Data di localStorage (`bantuumkm-contoh`) berhenti dipakai. Nama, nomor, dan uang pelanggan asli tidak boleh disimpan di sana. Kalimat “cuma tersimpan di browser” di situs dan dashboard ikut diganti.
- [ ] Pilihan “Balikin data contoh” dan “Hapus semua data” di Pengaturan dihapus atau diganti alur asli.
- [ ] Pilihan “Lihat contoh” dan “Lihat sebagai” di dashboard dihapus.
- [ ] Nama, struk, dan angka contoh dihapus dari dashboard. Di halaman publik tetap diberi keterangan contoh.
- [ ] Kategori dan modul yang belum jadi disembunyikan dari pendaftaran, sesuai tahap di [01](../blueprint-v2/docs/01-produk.md).

- [ ] Kode `123456` untuk lupa sandi dan autentikator (`KODE_CONTOH`) dihapus, diganti kode asli dan QR.
- [x] Belanja datang, retur, bayar nanti, dan pembatalan dihitung ulang server. 24 Des 2026.
- [ ] Peran buatan pemilik baru tersimpan di browser. Server harus memeriksa ulang semua pagar di [03](../project/ARAHAN_PEMILIK.md), mencatat perubahan, dan mencabut sesi lama.
- [ ] Undangan karyawan terkirim, perangkat bisa dipasang, dan foto barang bisa diunggah.
- [ ] QRIS dan transfer masih dicek manual oleh kasir.
- [ ] Cetak struk dan surat jalan ke printer asli. Di web lewat cetak browser, di aplikasi baru contoh hasilnya.
- [ ] Aplikasi: jual tanpa internet, pindai kamera, dan PIN ganti petugas masih simulasi. PIN `123456` dihapus dan tiap orang punya PIN sendiri yang diperiksa server.
- [ ] Tombol coba usaha contoh di halaman masuk aplikasi dihapus dari versi rilis.
- [x] Server menegakkan aturan MOB-02: unit sewa tidak dobel, pesanan grosir tidak diterima sebelum lengkap, jaminan kembali sebelum sewa ditutup, bahan terpakai masuk barang rusak, dan pulsa tidak dikirim ulang selama statusnya belum pasti. 25 Des 2026.
- [ ] Pemilik memutuskan apakah karyawan yang tidak memegang uang boleh melihat nilai tagihan di menu Pesanan, Proyek, dan Tagihan.
- [ ] Aplikasi: antrean nota dan data contoh di HP belum dienkripsi. Data asli tidak boleh disimpan di sana sebelum ini beres.
- [ ] Server menegakkan yang sekarang baru dijaga aplikasi: cabang penugasan, nomor kirim supaya nota tidak dobel, harga yang ditagih, stok, isi laci, batas utang, dan batas salah PIN.
- [ ] Aplikasi mengirim waktu jual tanpa internet ke server. Servernya sudah menyimpannya terpisah dari waktu terkirim, 25 Des 2026.
- [ ] Di dashboard, kalau jawaban server hilang lalu panel bayar ditutup dan dibuka lagi, nomor kirimnya baru. Nota yang sama harus tetap dikenali. Di aplikasi HP sudah beres 27 Des 2026.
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
- [ ] Alamat admin dibatasi jaringannya, misalnya lewat VPN atau daftar IP. Akun, sesi, umur kode, dan kunci layarnya sudah sendiri, 25 Des 2026.
- [ ] Buat Admin Utama pertama dengan `go run ./cmd/admin buat <email> <nama>`, dan pastikan minimal dua orang punya peran itu supaya tidak terkunci di luar.
- [ ] Coba pulihkan cadangan ke database kosong di server asli dengan `cmd/backup`, lalu catat lamanya. Memulihkan sengaja tidak punya tombol di admin.
- [ ] Pindah ke server sendiri waktu pengguna mulai banyak, atau sebelum menerima uang pelanggan. Sekarang berbagi dengan dua proyek lain ([0026](../decisions/0026-berbagi-server.md)).
- [x] Cadangan disalin ke Cloudflare R2, 30 Des 2026.
- [x] Salinan `BACKUP_KEY` dan `SECRET_KEY` ada di dua tempat di luar server, kata pemilik 30 Des 2026. Tanpa itu, cadangan di R2 tidak bisa dibuka kalau servernya hilang.
- [ ] Ganti tulisan “Sekarang masih versi percobaan ya” di admin, menu Tulisan, Kabar di bawah tombol.
- [ ] Tulis artikel asli. Tiga artikel contoh cuma ada di mode contoh.
- [ ] Coba tombol bagikan di HP asli setelah domainnya jadi. Instagram dan TikTok muncul lewat tombol Lainnya, karena keduanya tidak punya tautan berbagi dari web.
- [ ] Hak fitur tambahan, kuota, syarat, dan jatah diperiksa server di tiap permintaan. Harga diambil dari katalog server.
- [ ] Fitur tambahan dibuka ke umum hanya kalau cara kerjanya sudah jadi di aplikasi. Harga perangkat diisi pemilik, sekarang kosong.
- [ ] Pengingat perpanjang belum terkirim ke luar, baru tampil di dashboard. Tagihan otomatis sengaja belum ada. Ongkir alat diisi tim.
- [ ] Data contoh pembeli fitur tambahan, kuota, dan uang masuk dihapus.
- [x] Kunci AI bisa diganti dari admin, tersimpan terkunci, dan tidak ditampilkan lagi. Kunci layanan luar lain diisi di server. 25 Des 2026.

- [ ] Paket dan tagihan: tombol simulasi “Anggap udah dibayar”, “Anggap gagal”, dan sejenisnya (`contoh.kabarBayar`) sudah tidak ada di aplikasi versi server sejak 27 Des 2026. Dashboard versi server sudah tidak membawanya, dan paket cuma aktif dari kabar yang tanda tangan, nomor tagihan, dan nominalnya cocok.
- [x] Tombol simulasi pesanan alat, modul khusus, dan langkah uang balik tidak ada di versi server. 27 Des 2026.
- [x] Admin: “Cek” sudah bertanya ke Midtrans asli (mode uji, 25 Des 2026)
- [x] Kunci fitur per paket, jatah, masa tenggang, dan mode lihat saja diperiksa server di tiap permintaan. 25 Des 2026.
- [ ] `PAYMENT_PROVIDER=fake` dan `cmd/pay` jangan ada di server asli. Server memang menolak menyala, tapi tetap dicek lagi.
- [x] Uang yang ditahan, tiket, tawaran Khusus, dan pesanan alat bisa ditangani tim dari admin. 25 Des 2026.
- [ ] Coba cetak nota berlogo di printer 58 dan 80 mm asli, dan buka tautan nota dari HP lain setelah domainnya jadi.
- [ ] Baru 4 dari 25 fitur tambahan yang dijual: Tambahan 1 cabang, Tambahan 5 staf, Desain nota premium, dan Bantuan atur usaha. Yang terakhir dikerjakan orang, jadi pastikan timnya siap.
- [x] Isi paket, harga Khusus, tawaran, tiket, dan pesanan alat dari admin sampai ke pelanggan. 25 Des 2026.
- [x] Absensi memakai jam server, bukan jam HP. 25 Des 2026.
- [ ] Data absensi dan foto wajah dimasukkan ke kebijakan privasi.
- [x] Foto absen yang lewat 30 hari dibuang perawatan terjadwal, walau tidak ada yang absen lagi.
- [x] Teks lisensi OpenCV (BSD 3 pasal, versi 4.4.0) dipasang di situs, `/lisensi`. 30 Des 2026.
- [ ] Aplikasi HP juga perlu menampilkan lisensi itu sebelum masuk Play Store.
- [ ] Kamera absen di aplikasi HP dicoba di HP murah asli. Kodenya sudah ada, 27 Des 2026.
- [ ] Aplikasi HP dirilis dengan kunci tanda tangan sendiri. Sekarang masih kunci percobaan bawaan Expo. Kuncinya disimpan di luar Git dan ada salinannya.
- [ ] `aplikasi_min` di admin tidak boleh lebih tinggi dari versi di `apps/mobile/app.json`, atau semua orang tertolak.
- [ ] Kode printer dan kamera buat iPhone dibangun di Mac. Swift-nya belum pernah dikompilasi.
- [ ] Notifikasi ke layar HP: kodenya jadi buat Android ([0036](../decisions/0036-notifikasi-hp.md)). Sisanya dipasang di server, `notif-pasang`, aplikasi dibangun ulang, dan dicoba di HP asli. iPhone menunggu APNs.
- [ ] Bon pelanggan belum punya tanggal jatuh tempo, jadi kabar "Bon jatuh tempo" belum bisa jalan. Perlu keputusan pemilik.
- [ ] Harga alat kasir diisi, dan nomor kontak serta alamat pengiriman alat disimpan aman di server.

## Teknis
- [ ] Bahan jawaban AI "Masih masa uji" dihapus atau diganti di admin, menu Tulisan, Jawaban AI.
- [x] Halaman Privasi menyebut penyedia AI sebelum AI menjawab pelanggan lewat WA. 30 Des 2026.
- [ ] AI obrolan WA dicoba dengan nomor asli dan jatah kecil dulu, dan pakai layanan AI berbayar sebelum ramai.
- [x] `noindex` dilepas hanya di situs publik, 30 Des 2026, atas permintaan pemilik walau masih masa uji. Dashboard, admin, dan halaman toko tetap `noindex`.
- [ ] Alamat antar aplikasi diisi lewat `NEXT_PUBLIC_ALAMAT_WEB`, `NEXT_PUBLIC_ALAMAT_DASHBOARD`, dan `NEXT_PUBLIC_ALAMAT_ADMIN`.
- [ ] Sitemap untuk situs publik, termasuk artikelnya. Canonical dan gambar berbagi artikel sudah ada, 25 Des 2026.
- [ ] Lint, uji unit, uji E2E, serta uji di tablet Advan A10 dan HP sungguhan, Safari, dan Firefox.
- [ ] Ukur kecepatan sesuai [14](../blueprint-v2/docs/14-performa.md) di server asli dan HP murah. Ukuran di komputer pengembang ada di [status](CURRENT_STATUS.md).
- [ ] Jalankan govulncheck lagi dengan Go terbaru. Terakhir bersih 25 Des 2026 di 1.27.5.
- [ ] Hapus baris `replace` puddle di `apps/api/go.mod`.
- [ ] Ukur biaya Argon2id di server produksi. Angka sekarang usulan awal.
- [ ] Isi `NEXT_PUBLIC_ALAMAT_API`, `NEXT_PUBLIC_ALAMAT_API_ADMIN`, dan `NEXT_PUBLIC_ALAMAT_WEB` sebelum build, karena alamatnya ikut tertanam. Yang terakhir dipakai di tautan bagikan.
- [ ] Situs juga dibangun dengan server menyala, dan versi rilisnya otomatis memakai data server. Situs peragaan tanpa server butuh `NEXT_PUBLIC_SUMBER=contoh`.
- [ ] Kalau server lebih dari satu, batas permintaan per akun dan per usaha dipindah ke tempat bersama.
- [ ] Isi `TRUSTED_PROXIES` dan cek batas percobaan memakai IP pengunjung, bukan IP proxy.
- [ ] Bersihkan catatan percobaan masuk, sesi lama, kode email lama, email terkirim, dan nomor kirim lama secara berkala.
- [ ] Isi `pool_max_conns` di `DATABASE_URL` sesuai server. Tiap kategori mendapat seperempatnya, jadi minimal 8.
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
- [ ] Scanner barcode USB dan Bluetooth asli, di layar Barang, Kasir, Stok, dan Belanja. Sekarang baru ketikan tiruan.
- [ ] Dua orang mengubah data yang sama bersamaan, dan internet putus di tengah jalan.
- [ ] Kebijakan privasi dan syarat menjelaskan bahwa tim BantuUMKM bisa membuka data usaha untuk membantu.
- [ ] Formulir modul khusus benar-benar terkirim ke tim.
- [ ] Daftar bank di `contracts/bank.json` dicocokkan lagi dengan tabel terbaru Bank Indonesia. Kalau diubah, salin juga ke `apps/api/internal/billing/`.
- [ ] Modal fitur tambahan yang masih **perkiraan** diisi angka aslinya di admin, Tagihan, Untung. Terutama tarif pesan WA dari kartu resmi Meta, harga AI dari penyedia final, dan bayaran tim per jam.
- [ ] Pengeluaran rutin yang asli dicatat di admin, Tagihan, Pengeluaran: server, domain, gaji, dan aplikasi langganan.
