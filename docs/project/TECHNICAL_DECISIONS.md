# Keputusan teknis
Diperbarui 24 Des 2026. Keputusan besar punya berkas sendiri di [decisions](../decisions/).

| ID | Keputusan | Alasan | Status |
|---|---|---|---|
| [0001](../decisions/0001-aplikasi-dan-alamat.md) | Situs, dashboard, admin, dan kasir dipisah alamatnya | Permintaan pemilik, sesi tidak bercampur | Berlaku |
| [0002](../decisions/0002-addon-dan-perangkat.md) | Pendapatan dari add-on dan perangkat | Permintaan pemilik. Daftar SKU ikut v2 | Berlaku |
| [0003](../decisions/0003-hak-akses-fleksibel.md) | Peran bebas diatur pemilik dan admin | Permintaan pemilik | Berlaku |
| [0004](../decisions/0004-fondasi-server.md) | Izin per tindakan, RLS paksa, tiga akun database | T01 v2 | Berlaku, teruji di PostgreSQL 18.3 |
| [0005](../decisions/0005-kamar-kategori.md) | Satu server, tiap kategori punya kamar sendiri | Permintaan pemilik, dan uang tetap dihitung di satu tempat | Berlaku, teruji di PostgreSQL 18.3 |
| [0006](../decisions/0006-akun-dan-akses.md) | Hak dihitung di server tiap permintaan, kode keamanan berlaku 12 jam, dashboard tersambung | Ketat di server tanpa mempersulit orang UMKM | Berlaku |
| TD-05 | Blueprint v2 jadi acuan tunggal, v1 dihapus | Permintaan pemilik | Berlaku |
| TD-06 | Kode dan kontrak server memakai istilah Inggris v2, tampilan memakai bahasa sehari-hari | ID v2 stabil dan terbaca mesin | Berlaku |
| TD-07 | ID template server mengikuti v2 sejak awal | Mencegah pindah data nanti | Berlaku |
| TD-08 | Batas percobaan masuk disimpan di PostgreSQL | Redis belum diperlukan | Berlaku |
| TD-09 | `layananContoh` dipertahankan sampai layar tersambung satu per satu | Tampilan yang sudah disukai tidak rusak | Sementara |
| TD-10 | TanStack Query, RHF, dan Zod dipasang saat layar pertama tersambung | Belum ada manfaat pada data tiruan | Ditunda ke FE-03 |
| TD-11 | Uji integrasi gagal kalau database tidak ada, bukan dilewati | Supaya tidak disangka lulus | Berlaku |
| TD-12 | `go.mod` menahan puddle di 2.2.2 | Versi 2.2.3 belum terunduh | Sementara |
| TD-14 | Harga, diskon, dan modal dihitung satu mesin di `packages/data/src/harga.ts` | Angka di layar tidak boleh beda dari yang disimpan | Berlaku. Pembulatan, diskon, bagi rata, total nota, dan retur sudah ada di `internal/money`, dijaga `contracts/hitungan.json`. Sisanya T03-E |
| TD-15 | Setelah perbaikan, uji hanya yang diubah dan yang terhubung langsung | Permintaan pemilik 23 Des 2026 | Berlaku |
| TD-16 | Semua perubahan admin lewat satu fungsi simpan yang memeriksa izin, isi, kode, dan mencatat sebelum dan sesudahnya | Tidak ada menu yang lolos dari catatan atau tombol Urungkan | Berlaku |
| TD-17 | Data usaha dari admin memakai aturan layanan yang sama dengan dashboard | Stok dan uang tidak punya dua cara hitung | Berlaku |
| TD-18 | Jatah khusus usaha hanya menambah jatah paket | Naik paket tidak tertahan jatah lama | Berlaku |
| TD-19 | Hak fitur disimpan terpisah dari tagihan dan daftar jual, dan bisa dipakai atau tidaknya dihitung saat dibaca | Rilis, rekomendasi, pembelian, dan izin tidak boleh disamakan | Berlaku, ditulis ulang di Go |
| TD-20 | Kuota adalah buku yang cuma ditambah, saldonya hasil jumlah | Selisih selalu bisa ditelusuri | Berlaku |
| TD-21 | Tiap penjualan membawa nomor kirim dan total yang ditagih. Nomor sama tidak dicatat dua kali, total beda ditahan | Tekan dua kali, kirim ulang, dan harga yang berubah tidak boleh membuat toko rugi | Berlaku, ditegakkan server saat T03-C |
| TD-22 | Struk di layar aplikasi dan di printer memakai satu isi, dicetak dengan ESC/POS 32 atau 48 huruf per baris | Angkanya tidak bisa beda | Berlaku untuk aplikasi |
| TD-25 | Nomor kirim disimpan di transaksi yang sama dengan perubahannya, dan terikat ke orang, cabang, dan isinya | Kirim ulang tidak membuat catatan kedua, nomor tidak bisa dipinjam | Berlaku |
| TD-26 | Semua query server ditulis di `queries/*.sql`. Uji menolak SQL yang ditulis langsung di kode | Tidak ada tempat menyisipkan perintah dari isian orang | Berlaku |
| TD-13 | Uang BIGINT rupiah, jumlah NUMERIC, dikirim sebagai teks | v2 docs/06 dan 07 | Dipakai mulai T03 |
| TD-27 | Hak dihitung ulang dari database di tiap permintaan, perubahan orang dan cabang di satu usaha antre | Akses yang dicabut langsung berhenti, jatah tidak bisa ditembus. Rinciannya di [0006](../decisions/0006-akun-dan-akses.md) | Berlaku |
| TD-28 | Dashboard memanggil server lewat `fetch` dengan tipe hasil generate, tanpa pustaka tambahan | Tidak menambah paket di luar stack | Berlaku |
| TD-29 | Semua kabar berhasil dan gagal muncul di atas layar lewat satu komponen `kabar` | Tidak menutupi tombol | Berlaku |
| TD-30 | Penjualan, retur, belanja, dan kas ditulis dalam satu transaksi, dan perubahan di satu cabang antre | Tidak ada nota tanpa uang atau stok yang dobel terjual. Rinciannya di [0007](../decisions/0007-inti-toko.md) | Berlaku |
| TD-31 | Di HP, keterangan dan lencana di `Baris` turun ke bawah judul dan memakai lebar penuh | Tidak kejepit di samping angkanya | Berlaku untuk web |
| TD-32 | Hari di laporan dan absensi memakai jam setempat tiap cabang | Keputusan pemilik. Tutup toko jam 23.30 WIT tidak masuk ke hari yang salah | Berlaku |
| TD-33 | Wajah dicari di HP karyawan dengan kode sendiri dan pola OpenCV, tanpa pustaka tambahan. Fotonya baru dikirim setelah pas | Ringan, dan video kamera tidak pernah keluar dari HP. Rinciannya di [0008](../decisions/0008-laporan-absensi-tanpa-internet.md) | Berlaku untuk web |
| TD-34 | Nota tanpa internet butuh izin dari server sebelum internetnya putus. Yang janggal tetap dicatat dan menunggu pemilik | Uang yang sudah diterima tidak hilang dari catatan. Rinciannya di 0008 | Berlaku di server |
| TD-35 | Keterangan "boleh kosong" pindah ke bawah kolom kalau kolomnya sempit | Label kolom yang berdampingan tetap sejajar | Berlaku untuk web |
| TD-36 | Uang, stok, dan harga kerjaan dipegang inti. Kamar kategori cuma menyimpan yang khas | Satu kategori rusak tidak bisa mengacak uang atau kategori lain. Rinciannya di [0009](../decisions/0009-kerjaan-sembilan-kategori.md) | Berlaku |
| TD-37 | Uang muka baru jadi hasil jualan waktu diserahkan | Laporan tidak menghitung uang yang barangnya belum jadi | Berlaku |
| TD-38 | Kategori mencegah mundur dengan `CHECK (false)` di tabelnya sendiri | Memeriksa semua baris tanpa membuka kunci per usaha dan tanpa keluar kamar | Berlaku |
| TD-39 | Nomor pesanan aplikasi ditolak kalau sama dengan yang masih jalan atau 24 jam terakhir | Nomor pendek dipakai lagi di hari lain, tapi dalam sehari hampir pasti kiriman ulang | Berlaku |
| TD-40 | Nomor meja tetap dan unik di satu cabang, areanya cuma pengelompokan | Menambah meja di satu area tidak menggeser pesanan di area lain | Berlaku |
| TD-41 | AI cuma mengisi form, tidak menyimpan dan tidak membaca data usaha. Jawabannya dicocokkan lagi dengan tulisan orangnya | Tidak bisa disalahgunakan untuk hal lain, dan angka karangan ketahuan. Lihat 0010 | Berlaku |
| TD-42 | Pilihan tampilan detail atau ringkas disimpan di perangkat, per halaman | HP kasir dan laptop pemilik butuh tampilan beda, dan tidak perlu bolak-balik ke server | Berlaku |
| TD-43 | Alur usaha cuma melewati tahap dan menambah syarat, dan tiap kerjaan menyimpan alurnya sendiri | Uang, stok, dan laporan tetap satu aturan. Ganti alur tidak menyentuh yang masih jalan. Lihat 0011 | Berlaku |
| TD-44 | Hak berbayar cuma ditulis akun database `bantu_billing`, dari kabar lunas yang sah. Yang janggal ditahan untuk tim | Salah satu bagian server bocor tidak bisa memberi paket gratis. Lihat [0012](../decisions/0012-paket-dan-tagihan.md) | Berlaku |
| TD-45 | Harga dan katalog fitur di layar dibandingkan dengan server lewat `cek-peta-server.mjs` | Harga yang tampil tidak boleh beda dengan yang ditagih | Berlaku |
| TD-46 | Gambar kecil seperti logo digambar ulang server lalu disimpan di database, lewat `internal/platform/picture` | Isi tempelan terbuang, belum butuh penyimpanan berkas | Berlaku |
| TD-47 | Pengaturan admin disimpan sebagai suntingan di atas isi bawaan `internal/settings/bawaan.json`, yang dibuat dari `packages/data` | Pembaruan aplikasi tetap terbawa, dan layar serta server tidak bisa beda isi | Berlaku |
| TD-48 | Artikel disimpan sebagai susunan, bukan HTML | Tidak ada kode yang bisa diselipkan ke situs | Berlaku |
| TD-49 | Di aplikasi HP, nilai yang bisa berubah di luar React (akun, sidik jari, antrean) dibaca lewat `useSyncExternalStore`, bukan dipanggil langsung di komponen | Pengoptimal React menahan nilai lamanya di aplikasi jadi. Kejadian di tombol sidik jari, 27 Des 2026 | Berlaku |
| TD-23 | Fitur per paket ditentukan satu daftar (`fiturPaket`), dipakai layar, layanan, admin, dan halaman harga | Tidak ada tempat yang bilang beda | Berlaku, juga di server sejak T06 |
| TD-24 | Sisa paket lama dihitung jadi rupiah, bukan jadi hari di paket baru | Hari paket murah tidak berubah jadi hari paket mahal | Berlaku |

## Perlu keputusan pemilik
Lihat bagian terakhir [GAP_ANALYSIS](GAP_ANALYSIS.md) dan tabel di [SEBELUM_RILIS](SEBELUM_RILIS.md).

Tambahan 25 Des 2026: [0015](../decisions/0015-dua-penyedia-bayar.md) dua penyedia bayar, [0016](../decisions/0016-umkm-tanpa-autentikator.md) UMKM tanpa autentikator.

Tambahan 26 Des 2026: [0017](../decisions/0017-poin-di-semua-paket.md) poin pelanggan di semua paket. [0018](../decisions/0018-biaya-qris-ditanggung-sendiri.md) biaya QRIS ditanggung sendiri, [0019](../decisions/0019-komisi.md) komisi dan gaji, [0020](../decisions/0020-halaman-tanpa-akun.md) halaman tanpa akun.

Tambahan 28 Des 2026: [0024](../decisions/0024-pembenahan-sebelum-fase-9.md) kabar langsung, biaya di nota, tutup akun, pengumuman harga, langganan, barang dibawa, dan bahan titipan.
