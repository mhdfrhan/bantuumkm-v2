# Arahan pemilik yang melengkapi Blueprint v2
Diperbarui 24 Des 2026. Isinya keputusan pemilik setelah paket v1, dipindahkan dari dokumen lama sebelum dokumen itu dihapus.

**Urutan kalau ada yang bertentangan:** instruksi terbaru pemilik → dokumen ini → [Blueprint v2](../blueprint-v2/README.md) → [bahan rancangan](../rancangan/). Untuk izin dan uang, pilih yang paling aman lalu laporkan.

## Fokus sekarang
Arahan 23 Des 2026: semua isi tampilan memakai v2, desain yang ada dipertahankan, dan **frontend didahulukan** supaya alurnya bisa dicoba. Halaman daftar dan masuk punya tombol coba cepat. Tambah, ubah, dan hapus hanya tersimpan di localStorage browser orang itu. Pintasan ini cuma untuk data contoh dan tidak boleh ikut ke produksi.

Cara kerja tiap jenis usaha berbeda, jadi **layar, alur, dan berandanya juga harus berbeda**, dengan gaya yang tetap satu. Lihat [layar kerja](../rancangan/layar-kerja.md).

Tampilan harus rapi di **tablet Advan A10** (10,1 inci, 1280×800, Android 14) dan tablet sejenis, posisi tidur dan berdiri.

## Pendaftaran dan akun
| Arahan | Beda dari v2 | Akibat |
|---|---|---|
| Daftar cukup nomor WA dan kata sandi, tanpa OTP | v2 meminta verifikasi kontak | Nomor WA dianggap belum terbukti sampai pemiliknya mengeceknya sendiri di Akunku. Selama belum, tidak boleh dipakai memulihkan akun atau mengirim data usaha |
| **Orang UMKM masuk tanpa autentikator dan tanpa kode keamanan** (25 Des 2026) | v2 meminta MFA pemilik | Cukup nomor WA dan kata sandi. Lihat [0016](../decisions/0016-umkm-tanpa-autentikator.md). Tim admin tetap wajib |
| **Bayar lewat SumoPod atau Midtrans, dipilih di admin** (25 Des 2026). Biayanya ke pelanggan dan terlihat sebelum bayar | v2 memakai satu penyedia | Lihat [0015](../decisions/0015-dua-penyedia-bayar.md) |
| **Lupa kata sandi lewat WA atau email** (29 Des 2026). WA memakai GOWA dulu, pindah ke WhatsApp resmi waktu usahanya puluhan atau ratusan | v2 tidak menentukan salurannya | Nomor atau email harus sudah dicek. Pelanggan yang mengirim duluan, kita cuma membalas. Lihat [0029](../decisions/0029-kode-lewat-wa.md). Kalau salah satunya mati, pelanggan harus dikasih tahu jelas dan diarahkan ke jalan yang hidup |
| **Daftar dan masuk bisa lewat WA atau email** (29 Des 2026). Daftar lewat email wajib mengisi nomor WA, daftar lewat WA tidak wajib mengisi email | v2 tidak menentukan | Belum dibuat. [Rencananya](../rancangan/rencana-email-dan-daftar.md) menunggu persetujuan |
| Tim admin memakai TOTP, passkey menyusul | v2 mengutamakan passkey | Cuma untuk akun tim BantuUMKM |
| Kata sandi dikelola sendiri dengan Argon2id | Sejalan | Tidak memakai penyedia identitas luar |
| **Jangan mempersulit orang UMKM, apa pun perannya** (24 Des 2026). Ditinggal sebentar lalu antrean ramai, kasir harus bisa langsung melayani | v2 meminta kunci otomatis saat tidak aktif dan MFA untuk tiap peran yang menyetujui uang | Tidak ada keluar atau kunci otomatis yang pendek. Sesi bertahan selama perangkatnya dipakai. Kunci layar di aplikasi mati dari awal dan cuma menyala kalau dipilih sendiri. Kode keamanan hanya untuk karyawan, peran, paket, pembayaran, dan ekspor, sekali untuk satu hari kerja. Menyetujui diskon dan retur tidak meminta kode. Pengaman yang ketat ditaruh di server, admin, dan pembayaran |
| **Ingat saya nyala dari awal** (24 Des 2026). Buka aplikasi langsung masuk | v2 meminta sesi pendek | Sesi bertahan selama dipakai. Yang disimpan di perangkat tanda masuknya, bukan kata sandinya. Kalau dimatikan, sesinya berakhir saat browser ditutup atau setelah 24 jam. Web di Fase 2, aplikasi HP di Fase 8 |
| **Masuk pakai sidik jari**, dinyalakan sendiri di Pengaturan, terutama buat pemilik (24 Des 2026) | v2 mengutamakan passkey, tidak menyebut sidik jari | Fase 8. Kuncinya dibuat dan tinggal di HP, server cuma memegang kunci publiknya. Sesi habis, cukup tempel jari. Sandi tidak pernah disimpan di HP. Mengganti kata sandi atau mencabut perangkat mematikannya |
| Pendaftaran dibantu AI, formulir biasa tetap ada | Tidak ada di v2 | Cerita usaha adalah masukan tak tepercaya. Hapus kontak sebelum dikirim, cek jawaban terhadap katalog, kunci hanya di server. Rinciannya di [pendaftaran](../rancangan/pendaftaran.md) |

## Sampah, tidak ada yang langsung hilang
Arahan 24 Des 2026: semua data di sisi customer dan admin yang dihapus masuk ke **tab Sampah** dulu, lalu bisa **dipulihkan** atau **dihapus permanen**.

| Data | Aturan | Fase |
|---|---|---|
| Karyawan, peran buatan, cabang | Masuk Sampah. Karyawan pulih dalam keadaan nonaktif, cabang pulih dalam keadaan istirahat, jadi tidak menembus jatah paket dan akses tidak hidup lagi tanpa sengaja | 2 |
| Barang, pelanggan, pemasok, biaya rutin, pesanan yang ditahan | Masuk Sampah | 3 |
| Kerjaan, kelas, dan data khas kategori | Masuk Sampah | 5 |
| Semua data yang bisa dihapus di admin | Masuk Sampah | 7 |
| Aplikasi HP | Tab Sampah yang sama, dari server yang sama | 8 |
| **Uang yang sudah terjadi**: nota, retur, kas, pengeluaran, belanja, utang, tagihan, dan jejak aktivitas soal uang dan akses | Tidak bisa dihapus sama sekali. Salah catat diperbaiki dengan pembatalan, supaya laporan dan kas tidak selisih | Semua |
| **Jejak aktivitas biasa**, misalnya ganti alamat toko atau buka toko | Dibuang sendiri sesudah 60 hari. Diputuskan 31 Des 2026, daftarnya di [0039](../decisions/0039-alur-toko-dan-jatuh-tempo.md) | Server |

- Hapus permanen hanya oleh pemilik (di admin oleh Admin Utama), selalu ditanya ulang, dan tidak bisa dibatalkan. Isi dan data orangnya benar-benar dibuang. Yang tersisa hanya baris kosong supaya catatan lama yang menunjuk ke sana tidak rusak.
- Tidak ada yang terhapus permanen sendiri karena waktu, sampai pemilik menentukan batas harinya.
- Tiap fitur baru yang punya tombol hapus wajib ikut aturan ini.

## Hak akses
v2 memakai enam peran tetap. Arahan pemilik: peran itu cuma titik awal. Pemilik bebas mengubah, menyalin, membuat, dan menghapus peran buatannya. Admin sistem juga begitu untuk timnya. Lihat [keputusan 0003](../decisions/0003-hak-akses-fleksibel.md).

| Pilihan per menu | Artinya |
|---|---|
| Nggak bisa | Menu tidak muncul dan server menolak |
| Lihat aja | Membaca, tidak mengubah |
| Punya sendiri | Hanya catatan miliknya atau yang belum ada petugasnya |
| Catat dan ubah | Membuat dan mengubah |
| Atur semuanya | Semua tindakan di menu itu |

| Izin angka penting | Awalnya menyala untuk |
|---|---|
| Lihat total uang masuk | Pemilik, Manajer, Keuangan |
| Lihat modal dan untung | Pemilik, Keuangan |
| Unduh laporan | Pemilik |

Pagar yang tidak bisa dimatikan:
- Peran Pemilik tidak bisa diubah, dihapus, atau diberikan lewat menu karyawan. Alih pemilik punya jalur sendiri.
- Hanya pemilik yang mengubah isi peran. Orang lain hanya bisa memberi peran yang aksesnya tidak melebihi miliknya.
- Mengubah peran dicatat sebelum dan sesudahnya, lalu versi izin naik supaya langsung berlaku.
- Peran yang masih dipakai tidak bisa dihapus. Peran satu usaha tidak berlaku di usaha lain dan tetap mengikuti cabang penugasan.
- Peran hanya membuka fitur yang aktif di usaha itu.

Usulan peran ketujuh, **Penerima pesanan**, untuk pelayan, sales, dan resepsionis: boleh membuat pesanan, tidak menerima uang, tidak melihat omzet atau modal.

### Peran tim BantuUMKM
| Menu admin | Admin Utama | Operasional | Dukungan | Keuangan | Konten |
|---|---|---|---|---|---|
| Daftar usaha, paket, masa coba | Atur | Ubah | Lihat | Lihat | · |
| Kategori, modul, pengajuan kategori | Atur | Ubah | · | · | Ubah |
| Add-on dan perangkat | Atur | Ubah | Lihat | Lihat | · |
| Tagihan BantuUMKM | Atur | · | · | Ubah | · |
| Tiket bantuan | Atur | Ubah | Ubah | · | · |
| Pengaturan AI | Atur | Lihat | · | · | · |
| Kesehatan sistem dan insiden | Atur | Lihat | · | · | · |
| Audit | Lihat | · | · | · | · |
| Tim dan peran | Atur | · | · | · | · |

- Izin tim dan izin pedagang disimpan terpisah. Data usaha pelanggan bisa dibuka dan diperbaiki langsung dari admin tanpa persetujuan pelanggan (keputusan pemilik 23 Des 2026, menggantikan aturan akses bantuan di [v2 docs/03](../blueprint-v2/docs/03-akses.md)). Hanya anggota tim yang diberi izin, dan semuanya tercatat.
- Minimal satu Admin Utama aktif. Tidak ada yang bisa memberi akses melebihi miliknya atau mengubah perannya sendiri.
- Semua anggota tim wajib MFA. Audit hanya bisa dibaca.

## Aplikasi dan alamat
Situs publik, dashboard, admin, dan kasir dipisah. `apps/web`, `apps/dashboard`, `apps/admin`, `apps/mobile`, dengan alamat sendiri-sendiri. Lihat [keputusan 0001](../decisions/0001-aplikasi-dan-alamat.md). `packages/ui` berisi komponen bersama, `packages/data` berisi katalog dan data contoh. Menu admin tambahan: Kategori dan modul, Pengajuan kategori, Pengaturan AI. Kunci penyedia tidak pernah ditampilkan.

## Kasir, harga, dan pendapatan
- Kasir punya diskon, ganti harga, beli ¼ atau ½ kg, rincian HPP, dan harga sales. Rancangannya di [kasir dan untung](../rancangan/kasir-dan-untung.md).
- Pemilik bebas menentukan siapa yang melihat modal dan untung, termasuk kasir. Selama belum dinyalakan, server tidak mengirim modal.
- Pendapatan juga dari add-on dan perangkat ([0002](../decisions/0002-addon-dan-perangkat.md)). Daftar dan harga add-on mengikuti [25 SKU v2](../blueprint-v2/bisnis/01-addon.md). Perangkat dan setnya masih memakai [bahan rancangan](../rancangan/tambahan-perangkat-layanan.md).
- Penyedia pengiriman, WA, dan pembayaran pedagang diriset di akhir. Pembayaran langganan sudah dipilih, lihat bagian bawah.

### Tambahan database untuk kebutuhan ini
| Kelompok | Tabel dan kolom kunci | Kendala |
|---|---|---|
| Harga | price_lists, price_rules(list_id,unit_id,min_qty,amount_idr,valid_from,valid_to), discount_limits(role,percent,amount_idr) | satu harga terpilih per baris, batas diperiksa server |
| HPP | cost_versions(variant_id,version,yield_qty,waste_pct), cost_lines(version_id,kind,component_variant_id,qty,cost_idr) | versi terpakai tidak diubah, tolak rincian memutar |
| Rincian nota | list_price_idr, price_source, line_discount_idr, allocated_discount_idr, cost_version_id, changed_by, approved_by, reason | total baris cocok dengan total nota |
| Perangkat dijual | hardware_products, hardware_bundles, hardware_orders, hardware_order_items(serial_no,warranty_until) | terpisah dari stok pedagang, nomor seri unik |

## Gaya
- Tulisan santai dan akrab seperti aplikasi GoPay. Pakai “kamu”. Kalimat pendek, kata sehari-hari. Tanpa slang yang cepat basi, emoji, atau tanda seru beruntun. Soal uang, keamanan, dan kesalahan tetap santai tapi maksudnya lengkap.
- Gambar 3D, jarak lapang, modern, tidak kaku. Isi halaman ikut bergerak, bukan cuma judul. Grafik dan angka tumbuh dari 0. Setiap gerak masuk jalan sekali. Mode kurangi gerak langsung menampilkan hasil akhir.
- Selama tahap desain, situs publik boleh memperlihatkan semua jenis usaha dengan label tahap dan data contoh.

## Urutan dan admin (23 Des 2026)
- Urutan: dashboard pelanggan sesuai planning, tampilan admin, desain aplikasi, baru server.
- Admin punya subdomain sendiri dan sefleksibel mungkin. Menambah, mengganti, dan menghapus apa pun di sistem dilakukan dari admin, tanpa coding, database, atau hosting, dan tanpa banyak konfirmasi.
- Keamanan dashboard dan admin wajib ketat. Rancangannya di [admin](../rancangan/admin.md).
- Sesudah perbaikan, uji fitur yang diubah saja, jangan ulang semuanya.

## Paket dan fitur yang dikunci (24 Des 2026)
Menggantikan tabel manfaat di [harga v2](../blueprint-v2/bisnis/02-harga.md). Harga dan jatahnya tetap.

| Paket | Per bulan | Jatah | Tambahan fiturnya |
|---|---|---|---|
| Mulai | Rp69.000 | 1 cabang, 3 karyawan | Kasir, nota, stok, belanja, pengeluaran, laporan untung, unduh data, dan fitur khas jenis usahanya |
| Tumbuh | Rp159.000 | 3 cabang, 15 karyawan | Absensi karyawan, hitung bahan menu, nomor produksi, kirim sebagian, bayar bertahap, bandingin cabang (pindah dari Maju 26 Des 2026) |
| Maju | Rp299.000 | 8 cabang, 40 karyawan | Laporan detail dan Excel rapi, tanya AI soal usaha, bikin peran sendiri, bantuan didahulukan |
| Khusus | mulai Rp250.000 | Ikut tawaran | Modul yang dibuat mengikuti alur usaha itu |

**Laporan dan unduhan, keputusan 26 Des 2026.** Laporan biasa dan unduh CSV tetap kebuka di semua paket, juga waktu masa paketnya habis. Laporan detail, Excel di semua halaman, dan tanya AI cuma di Maju ke atas (kunci `laporan_detail` dan `tanya_ai`). AI-nya cuma membahas usaha penanya, memakai NVIDIA NIM dulu, dan bisa diganti penyedia lain.

- Beda paket bukan cuma jumlah cabang dan karyawan. Yang dasar selalu ada di Mulai, yang lebih rumit butuh naik paket.
- Fitur yang belum terbuka tetap kelihatan, diberi tanda paketnya. Kalau diklik muncul ajakan naik paket. Karyawan tidak pernah melihat harga atau tawaran.
- Fitur yang tidak semua usaha butuh awalnya mati, pemilik yang menyalakan.
- Tim bisa mengubah isi paket dari admin. Sumber kodenya `packages/data/src/pengaturan.ts`.
- Naik paket langsung berlaku dan sisa nilai paket lama jadi potongan. Turun paket menunggu masa sekarang habis. Sisa masa coba tidak hangus.
- Telat bayar: 3 hari masih bisa dipakai, setelah itu catatan cuma bisa dilihat dan diunduh.

## Absensi (24 Des 2026)
**Foto wajah dan PIN** (permintaan pemilik 24 Des 2026, jadi di web pada Fase 4):
- **Foto muka tidak wajib.** Pemilik menyalakan atau mematikan absensi. Setelah nyala, baru ada pilihan: wajib foto muka, atau cukup PIN. Awalnya cukup PIN. Aturan foto di bawah hanya berlaku kalau pemilik memilih wajib foto.
- **Pilihannya langsung kelihatan di awal halaman Absensi** (permintaan pemilik 25 Des 2026): selama belum dipilih, pemilik ditanya mau pakai foto muka atau tidak, dan tombolnya membuka tab Aturan. Sesudah dipilih, cukup satu baris yang menunjukkan aturan yang berlaku dengan tombol Ubah. Di aplikasi HP dibuat bersama kameranya di Fase 8.
- Kalau wajib foto, absen memakai **foto wajah lalu PIN**. PIN baru bisa diisi setelah mukanya kelihatan jelas dan pas di tengah bingkai. Kalau belum, PIN-nya terkunci.
- Aplikasi dan web **harus tetap ringan**. Pengenal wajahnya baru dimuat waktu halaman absen dibuka, tidak ikut terbawa di halaman lain, dan dicoba di HP yang pelan.
- Tampilannya modern dengan animasi halus, dan langkahnya gampang diikuti orang UMKM.
- Server yang menentukan jam, mencocokkan PIN, dan membatasi salah tebak. Pemeriksaan posisi wajah di layar cuma membantu, jadi tidak dianggap bukti siapa orangnya.
- Foto wajah termasuk data pribadi, jadi karyawan diberi tahu dan setuju dulu.
- **Pilihan sementara, menunggu persetujuan pemilik:** foto disimpan 30 hari. Yang bisa melihat cuma pemilik, atasan yang mengurus absensi, dan orangnya sendiri. Kalau kameranya bermasalah, karyawan menulis alasan. Absen masuknya menunggu dicek, absen pulangnya langsung tercatat dengan alasan yang kelihatan.

- Masuk paket Tumbuh, awalnya mati. Tawaran menyalakannya ada di halaman Karyawan milik pemilik.
- Karyawan absen masuk dan pulang dari akunnya, serta mengajukan izin atau sakit. Tidak ada yang menyetujui izin atau membetulkan jamnya sendiri.
- Tampilan harian bisa pindah tanggal lewat panah, dan tanggalnya bisa ditekan untuk memilih dari kalender.

## Jam dan tanggal (24 Des 2026)
Memakai **jam setempat tiap cabang**: WIB, WITA, atau WIT. Ini keputusan terakhir pemilik, menggantikan permintaan sebelumnya supaya semua memakai jam Jakarta. Batas hari di laporan dan absensi ikut jam cabangnya.

## Fitur tambahan dan modul khusus (24 Des 2026)
- Aplikasi punya menu beli fitur tambahan. Halaman publik menampilkan semua fitur tambahan yang direncanakan.
- Modul khusus dijual sebagai **paket Khusus**, terpisah dari Mulai, Tumbuh, dan Maju. Tidak perlu membeli paket lain dulu. Disewakan per bulan, bukan beli putus.
- Harganya mulai dari Rp250.000 per bulan dan bisa lebih, sesuai fitur yang dibutuhkan. Kalimatnya singkat, ramah, dan jelas, tanpa rentang harga. Sumbernya `PENGATURAN.khusus`.
- Alurnya: pelanggan cerita, tim mengirim tawaran, pelanggan setuju dan membayar bulan pertama, tim membuat, pelanggan mencoba, lalu masanya jalan dan diperpanjang tiap bulan. Ini mengubah arahan awal yang membayar sesudah siap.
- Usaha lain yang alurnya sama boleh menyewa modul itu.
- Modulnya punya BantuUMKM, datanya punya pelanggan. Sewanya paling sebentar 6 bulan. Diputuskan 27 Des 2026.

## Pembayaran langganan (24 Des 2026)
- Pelanggan membayar BantuUMKM lewat **SumoPod atau Midtrans**, dipilih dari admin. Keduanya jalan di mode uji.
- Paket atau fitur baru aktif setelah pemberitahuan resmi dari Midtrans diterima dan dicocokkan server, bukan dari layar “berhasil”.
- Penyedia untuk pembeli membayar pedagang belum dipilih.

## Tampilan (24 Des 2026)
- Menu atas situs terbuka saat disorot di komputer dan saat ditekan di HP.
- Angka uang harus tetap lega sampai miliaran.
- Gambar HP di halaman depan memperagakan beberapa fitur dengan tampilan yang sama seperti aplikasi, pelan, dan ikut gerakan mouse. Kalau layar aplikasi berubah, `apps/web/komponen/peraga.tsx` ikut diubah.
- Semua alur tampilan di web, aplikasi, dan admin diselesaikan dan disetujui dulu, baru server.
- Panel dan modal (25 Des 2026): isian pendek, konfirmasi, dan pilihan singkat muncul sebagai **modal di tengah**. Isian panjang, rincian, dan daftar tetap masuk dari samping, tapi lebih lebar dan lega. Di HP dua-duanya naik dari bawah. Gerakannya sama halus. Judul dan tombol tutup selalu kelihatan waktu isinya digulir. Berlaku di web usaha dan admin lewat `Panel` di `packages/ui`, pakai `tengah` untuk modal.

## Alur usaha (25 Des 2026)
- BantuUMKM bukan cuma fiturnya yang ikut kategori dan subkategori, tapi juga **alur usahanya**. Satu subkategori bisa punya beberapa alur, misalnya kafe yang bayar di awal dan restoran yang bayar di akhir.
- Alurnya dipilih waktu daftar. Dijabarkan dulu untuk semua kategori, disetujui pemilik, baru didesain ulang dan dibuat. Waktunya sesudah Fase 5 dan sebelum Fase 6 (T07-M).
- Penjabarannya **disetujui** 25 Des 2026: boleh lebih dari satu alur dengan satu yang utama, tiap cabang boleh beda dan cuma pemilik yang bisa mengubah, dan lima alur yang butuh bagian baru (J8, R6, G5, P4, P3) dibuat belakangan. Rinciannya di [alur usaha](../rancangan/alur-usaha.md).
- Satu alur atau modul tidak boleh bisa merusak yang lain.
- Pengaturan meja harus cepat: semua area sekali isi dan sekali simpan, dan nantinya cukup dideskripsikan lewat AI. Kalau AI-nya gagal, pesannya harus jelas dan isi manual tetap jalan.
- Pilihan area dan Bungkus ada di atas denah meja, supaya 50 meja tidak perlu digulir jauh.
- Denah meja punya tampilan detail (isi pesanan dan statusnya, jadi bawaan) dan ringkas. Pilihan orangnya diingat, tidak balik ke bawaan. Berlaku juga di daftar lain yang bisa panjang.
- Kotak centang tidak boleh polos dan kaku. Satu desain di semua layar, geraknya halus waktu ditekan.
- Browser cuma dibuka untuk tampilan yang baru atau diubah. Uji tiap fase fokus ke server: keamanan, bug, dan hitungan.

## Admin tersambung penuh (25 Des 2026)
- Fase 7 menyambungkan **semua** kategori, subkategori, alur, peran, dan fitur ke admin. Laporan pelanggan soal apa pun, yaitu ubah, tambah, hapus data, pembayaran bermasalah, dan transaksi yang salah, harus bisa dibereskan dari admin tanpa membuka database atau kode.
- Yang tetap lewat kode cuma menambah kategori, mengubah alur, dan menambah alur.
- Admin punya **pantauan server**: sisa RAM, penyimpanan, statistik, dan cadangan data. Cadangan otomatis nanti disimpan ke **Cloudflare R2**, disambungkan paling akhir.
- **Perawatan otomatis** bisa diatur hari dan jamnya.
- Peran tim tidak cuma Admin Utama. Ada peran baru **Penulis** untuk menulis artikel.
- Situs punya halaman **artikel** dengan desain yang sama seperti halaman lain. Editornya harus sangat gampang: format tulisan, tautan, gambar, dan semuanya tersimpan rapi.
- Saringan topik artikel harus rapi dalam satu baris. Di detail artikel ada tombol bagikan: salin tautan, WA, dan sosmed lain.
- **Port tetap, juga waktu uji:** 3000 situs, 3001 dashboard, 3002 admin, 3003 aplikasi HP. Jangan memakai port lain untuk tampilan.

## Notifikasi (26 Des 2026)
- Notifikasi lewat Firebase di web, aplikasi HP, dan PWA. Yang tampil sesuai akun dan peran yang sedang masuk.
- Setelah masuk ada ajakan di atas buat nyalain notifikasi.
- Riwayatnya punya halaman sendiri dengan rincian lengkap: hari, tanggal, jam, dan isi kejadiannya, bukan cuma judul.
- Halamannya dibuat duluan dengan data contoh. Server dan FCM menyusul di Fase 8 dan 9, lihat [notifikasi](../rancangan/notifikasi.md).
- Port 3001 memakai usaha contoh dengan AI asli, cuma di laptop.

## Alur bisnis sebelum Fase 8 (25 Des 2026)
- Sebelum Fase 8, semua alur bisnis dijabarkan sampai matang: fitur tambahan, beli alat, paket Khusus, uang balik, garansi, kalau rusak atau error, syarat, dan hubungannya ke admin.
- Usaha pelanggan harus tetap kelihatan profesional. Pembayaran otomatis tidak boleh membuat pembeli melihat nama yang salah. Kalau tidak bisa, fiturnya boleh dihapus.
- Tiap akun punya tempat menyimpan uang balik yang bisa dicairkan.
- Alat dibeli dan disetel tim BantuUMKM, dipastikan jalan, dan ada panduannya. Statusnya diperbarui admin dan kelihatan di dashboard pelanggan.
- Penjabarannya di [rencana bisnis](../rancangan/rencana-bisnis.md). **Disetujui** 27 Des 2026.

## Tambahan, uang balik, alat, dan Khusus (27 Des 2026)
- Semua saran di rencana bisnis disetujui. Rencana rincinya [rencana uang, alat, dan Khusus](../rancangan/rencana-uang-alat-khusus.md), dibuat dulu sebelum kode.
- **Semua fitur bisa diatur dari admin**, terutama fitur tambahan. Contohnya harga Tambahan 1 cabang (sekarang Rp59.000 per bulan).
- Alurnya jelas dari awal sampai akhir: lihat, beli, lacak, dikirim, dipakai, kalau error, dan uang balik.
- **Uang balik wajib dicek admin sebelum cair.** Ada pelacakannya, dan admin menilai pantas atau tidak. AI boleh meringkas, orang yang memutuskan.
- Paket Khusus: bulan pertama dibayar waktu setuju, balik penuh kalau kami gagal, paling sedikit 6 bulan. Modul punya BantuUMKM, data punya pelanggan.
- Kurir dan WA memakai akun usahanya sendiri. Kuota WA tidak dijual.

## Harga, paket, dan penyedia bayar (26 Des 2026)
- Jangan terlalu kapitalis, sesuaikan dengan kantong UMKM. Fitur yang cocok masuk paket. Yang dijual terpisah cuma yang modalnya mahal atau tidak cocok buat semua. Jangan memaksa langganan semua fitur.
- Harga harus bersaing dengan aplikasi lain. Untungnya jelas, tidak kebanyakan dan tidak kekecilan. Perubahan harga diusulkan dulu ke pemilik.
- Pembayaran otomatis disiapkan buat **dua penyedia: DOKU dan Midtrans**.
- Fitur yang butuh pihak luar dimatikan sampai sambungannya selesai. Sambil menunggu, kerjakan fitur yang bisa dibuat sendiri.
- Menggantikan aturan "halaman publik menampilkan semua fitur tambahan": yang masuk paket tidak ditampilkan di daftar beli.

## Fitur tambahan sebelum Fase 8 (26 Des 2026)
- **Planning dulu, baru kode.** Fitur atau tampilan di luar [rencananya](../rancangan/rencana-fitur-sebelum-fase-8.md) tidak dibuat. Kalau perlu, rencananya diubah dulu dan pemilik dikabari.
- Poin harus bebas diatur pemilik usaha: belanja berapa dapat berapa poin.
- Absensi tetap di paket Tumbuh.
- Biaya QRIS langganan ditanggung BantuUMKM dan tercatat rapi di admin: berapa biayanya dan berapa untung bersihnya. Yang melihat Admin Utama dan Keuangan.
- Di lokal cukup memakai SumoPod dan Midtrans mode uji.
- Uji selalu di server dan tampilan. Tampilan yang diuji cuma yang ditambah, diperbaiki, atau dihapus.
- Layanan luar disambungkan paling akhir, tapi cara menyambung dan tempatnya didaftarkan dari sekarang.
- Alur beli, pasang, gagal, dan bayar harus sesuai rencana, termasuk kalau ada yang error.

## Toko online (29 Des 2026)
- Tiap usaha bisa menjual produknya lewat halaman toko di BantuUMKM. Pembelinya bebas diarahkan ke WA, Instagram, Shopee, Tokopedia, Lazada, atau tempat lain, semaunya pemilik usaha.
- Desainnya konsisten dengan BantuUMKM: modern, enak dilihat, tidak terlalu sederhana.
- Kurir lewat Biteship, lalu marketplace menyusul.
- [Rencananya](../rancangan/rencana-toko-online.md) disetujui, semua tahap dikerjakan sekaligus. Alamatnya subdomain, dipasang kalau Cloudflare-nya siap.
- Pemilik usaha bebas mengatur template, warna, tema, dan tata letak. Templatenya beragam dan modern, setara situs publik.
- Bayar di halaman toko dan kurir otomatis tidak ditampilkan sama sekali sebelum penyedianya siap.
- Chat pembeli harus langsung sampai, bukan bertanya terus ke server.

## Pratinjau fitur tambahan (29 Des 2026)
- **Tiap fitur tambahan, yang lama maupun yang baru, wajib punya pratinjau** berupa gambar atau contoh yang bisa dibuka, walau fiturnya belum bisa dipakai. Orang harus bisa melihat apa yang akan dibeli.
- Pratinjaunya juga ada di halaman publik, jadi bisa dilihat tanpa daftar atau masuk.
