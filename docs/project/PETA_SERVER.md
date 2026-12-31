# Peta server dan database
Dibuat 24 Des 2026 atas permintaan pemilik. Ini urutan kerja server dari awal sampai siap rilis. Rincian tugas (nomor T) tetap di [BACKLOG](BACKLOG.md), gerbang tiap tahap di [MASTER_PLAN](MASTER_PLAN.md), dan yang harus disiapkan pemilik di [EXTERNAL_SETUP](EXTERNAL_SETUP.md). Jangan membuat daftar tandingan.

## Susunannya
Satu server, isinya dipisah jadi tiga lapis. Alasannya ada di [keputusan 0005](../decisions/0005-kamar-kategori.md).

| Lapis | Isi | Aturan |
|---|---|---|
| **Inti** | Akun, izin, barang, stok, kasir, kas, nota, laporan, tagihan | Satu-satunya yang boleh mengubah uang dan stok |
| **Kategori** | Sepuluh kamar: retail, fnb, work, booking, repair, rental, wholesale, production, project, digital | Tiap kamar punya folder, skema database, migrasi, dan akun database sendiri |
| **Layanan luar** | Midtrans, email, WA, kurir, AI | Lewat adapter. Kalau mati, kasir tetap jalan |

### Kalau satu kategori rusak
| Kejadian | Yang terjadi |
|---|---|
| Kodenya galat | Cuma permintaan itu yang gagal dan perubahannya dibatalkan. Kategori lain jalan |
| Lambat | Jatah antreannya sendiri yang penuh, bukan milik kategori lain |
| Salah tulis perintah database | Ditolak database, karena akun kamar itu tidak punya hak ke uang, stok, atau kamar lain |
| Migrasinya gagal | Kategori itu ditahan, sisanya tetap diperbarui dan jalan |
| Perlu diperbaiki | Kategori itu bisa dijeda tanpa mematikan server. Riwayat, kas, dan laporannya tetap bisa dibuka |

## Urutan fase
Satu fase selesai dan teruji dulu, baru lanjut. Mulai Fase 2, layar yang fiturnya jadi langsung disambungkan ke server di fase yang sama.

| Fase | Isi | Tugas | Selesai bila | Status |
|---|---|---|---|---|
| **1. Pondasi** | Kamar sepuluh kategori, katalog 57 jenis usaha, pencegah catatan dobel, mesin hitung uang | T01-A, T01-B, T01-F | Satu kategori sengaja dirusak, sembilan lainnya tetap jalan. Hitungan server sama dengan tampilan | Selesai |
| **2. Akun dan usaha** | Daftar, masuk dengan "ingat saya", kode keamanan, cek email, lupa sandi, karyawan, undangan, peran, cabang, Sampah untuk ketiganya, fitur nyala atau mati, masa coba, jatah, dan kunci fitur per paket | T01-C, T01-D, T01-E, T02, T04 bagian akses | Tidak ada yang bisa menaikkan aksesnya sendiri. Akses dicabut langsung berhenti. Daftar dua kali tetap satu usaha | Selesai |
| **3. Toko** | Barang, satuan, harga, stok, belanja, kasir, kas, retur, diskon dan persetujuan, pelanggan dan utang, pengeluaran, pindah stok | T03-A sampai T03-E | POS01 sampai POS05 lulus. Stok, kas, dan nota cocok sampai retur | Selesai |
| **4. Laporan dan absensi** | Beranda, laporan, bandingkan cabang, aktivitas, absensi dengan foto wajah dan PIN ([arahannya](ARAHAN_PEMILIK.md)), penerima nota yang dijual tanpa internet | T04 bagian laporan, T05 bagian server | Angka dua cabang cocok dengan notanya. Nota tanpa internet masuk sekali | Selesai |
| **5. Kategori lain** | Satu per satu: fnb, work, booking, repair, rental, wholesale, production, project, digital | T07-A sampai T07-I | Contoh di `usaha/*.md` tiap kategori lulus, dan uji kategori sebelumnya tetap lulus | Selesai 25 Des 2026. T07-L menunggu kunci NVIDIA untuk diuji dengan model asli |
| **5+. Alur usaha** | Satu subkategori bisa punya beberapa alur, dipilih waktu daftar dan bisa diganti di pengaturan. Alurnya dijabarkan dan disetujui pemilik dulu, baru dibuat | T07-M | Tiap alur terpisah dan lulus uji uang, stok, dan laporan. Ganti alur tidak merusak pesanan yang masih jalan | Selesai 25 Des 2026 |
| **6. Paket dan tagihan** | Paket, naik dan turun paket, fitur tambahan, kuota, paket Khusus, alat kasir, bantuan. Bayarnya memakai penyedia tiruan dulu | T06 | BILL01, V01 sampai V04, V12, V13. Tidak ada fitur aktif tanpa lunas | Selesai 25 Des 2026 dengan penyedia tiruan, lihat [0012](../decisions/0012-paket-dan-tagihan.md) |
| **7. Admin** | Akun tim terpisah, semua menu admin, jejak perubahan, jeda kategori dari layar | ADM-01 | Tim cuma bisa yang diizinkan, semuanya tercatat | Selesai 25 Des 2026, lihat [0014](../decisions/0014-server-admin.md). Cadangan ke R2 menyala 30 Des 2026 |
| **8. Aplikasi HP** | Pusat notifikasi di server (N1) dan pendaftaran perangkat (N2), lihat [notifikasi](../rancangan/notifikasi.md). Simpan tanpa internet yang terenkripsi, ingat saya, masuk pakai sidik jari, PIN tiap orang yang tidak mengunci sendiri, Sampah, printer | T05, MOB-03 | OFF01, OFF02, UX01, UX02 di HP asli | Kode selesai 27 Des 2026, lihat [0022](../decisions/0022-akun-aplikasi-hp.md) dan [0023](../decisions/0023-jualan-tanpa-internet-di-hp.md). HP asli belum |
| **9. Layanan luar** | Notifikasi FCM asli (N3), email, Midtrans, cadangan, penyimpanan berkas, WA, kurir, AI | T08, T09, T10, OPS-04 | Uji di mode percobaan penyedianya | Sebagian. Notifikasi Android, email, kode WA, cadangan, dan foto di R2 menyala 30 Des 2026. Midtrans dan kurir menunggu mitranya |
| **10. Siap rilis** | Beban, pemulihan, tinjauan keamanan, bersih-bersih data contoh | T11, OPS-01, OPS-02 | Semua baris [SEBELUM_RILIS](SEBELUM_RILIS.md) beres | Belum |

Fase 6 dan 7 menyiapkan alur dan tempat sambungannya sampai lengkap dengan penyedia tiruan. Memasang kunci asli dikerjakan di Fase 9, sesuai arahan pemilik.

Fase 5 mendahului urutan v2 yang menaruh sebagian kategori setelah T11. Alasannya arahan pemilik: semua kategori disiapkan dulu, lalu diuji. Kuncinya fitur per paket sudah ada sejak Fase 2, jadi tidak perlu menunggu tagihan.

Tambahan dari pemilik di Fase 5 (25 Des 2026):
- [x] Panel samping dilebarkan dan dibuat lega. Isian pendek dan konfirmasi dipindah ke modal tengah dengan gerakan yang sama halus. Aturannya di [ARAHAN_PEMILIK](ARAHAN_PEMILIK.md).
- [x] Baris isian yang kejepit, misalnya satuan lain, tahap bayar, dan wadah, turun baris kalau tempatnya sempit.

## Isi tiap kamar kategori (Fase 5)
| Urutan | Kategori | Yang cuma ada di sini | Yang dipinjam dari inti |
|---|---|---|---|
| Fase 3 | retail | Menu toko. Barang, timbang, kemasan, dan batch adalah inti karena dipakai banyak kategori | Kasir, stok, kas |
| 5A | fnb | Meja, putaran pesanan, dapur, bahan per menu | Nota, potong bahan, bayar |
| 5B | work | Terima barang, langkah cuci, tenggat, diambil sebagian | Uang muka, pelunasan |
| 5C | booking | Jadwal, bentrok petugas dan ruang, jeda, kelas, hadir, jam ramai | Harga, bayar |
| 5D | repair | Pemeriksaan, persetujuan biaya, garansi, nomor seri | Suku cadang dari stok, bayar |
| 5E | rental | Ketersediaan, serah terima, jaminan, denda, kembali sebagian, rawat | Uang jaminan sebagai titipan |
| 5F | wholesale | Batas utang, alokasi, kirim sebagian, surat jalan, tempo | Stok, pelunasan |
| 5G | production | Rencana, bahan keluar, hasil, gagal, nomor produksi | Mutasi stok dan modal |
| 5H | project | Penawaran, termin, revisi, biaya proyek | Tagihan, pengeluaran |
| 5I | digital | Nomor tujuan, status belum pasti, nomor referensi | Nota, bayar |

Wadah titipan (galon, krat) dipakai lebih dari satu kategori, jadi tempatnya di inti bersama pelanggan.

## Pengaman yang berlaku di semua fase
- Harga, diskon, peran, dan status bayar dihitung server. Yang dikirim layar cuma dianggap permintaan.
- Uang rupiah bulat, jumlah tiga angka di belakang koma, tanpa pecahan float.
- Tiap perubahan membawa nomor kirim. Dikirim ulang hasilnya sama, bukan catatan kedua.
- Uang, stok, dan jejak perubahan disimpan dalam satu transaksi. Gagal satu, batal semua.
- Riwayat uang tidak pernah dihapus. Koreksi selalu jadi catatan baru.
- Data lain yang dihapus masuk Sampah dulu, bisa dipulihkan atau dihapus permanen. Rinciannya di [arahan pemilik](ARAHAN_PEMILIK.md#sampah-tidak-ada-yang-langsung-hilang).
- Tiap fitur punya uji yang sengaja mencoba curang: usaha lain, cabang lain, peran kurang, kirim dua kali, dan dua orang bersamaan.
- Tiap fase dicocokkan dengan [04 Keamanan](../blueprint-v2/docs/04-keamanan.md) dan [daftar periksa](SECURITY_CHECKLIST.md) sebelum dianggap selesai. Pengamannya juga sengaja dirusak di salinan untuk memastikan ujinya ikut gagal.
- Uji semua fase sebelumnya dijalankan lagi sebelum satu fase dianggap selesai.

## Tiap fungsi masuk fase mana
Daftar ini diperiksa `node contracts/cek-peta-server.mjs` terhadap `contracts/data-tampilan.ts` dan `data-admin.ts`. Fungsi baru di tampilan wajib ditambahkan di sini.

### Dashboard dan aplikasi
| Fase | Modul server | Fungsi |
|---|---|---|
| 2 | identity | `daftar` `masuk` `keluar` `sesi` `mintaKodeSandi` `gantiSandi` `mintaKodeEmail` `cekEmail` `caraPulih` `mintaKodeWa` `gantiSandiWa` `gantiSandiTim` `cekKode` `bantuanMasuk` `tolakBantuanMasuk` `buktikanNomor` `cekNomor` `pilihUsaha` |
| 2 | tenant | `petaUsaha` `modul` `aturFitur` `ubahBisnis` `logoUsaha` `aturLogo` `pratinjauJenis` `gantiJenis` `tambahCabang` `ubahCabang` `hapusCabang` `istirahatkanCabang` `aturCabang` `sampah` `pulihkan` `hapusPermanen` |
| 2 | access | `daftarPeran` `simpanPeran` `hapusPeran` `karyawan` `tambahKaryawan` `ubahKaryawan` `hapusKaryawan` `gantiPeranKaryawan` `undang` `lihatUndangan` `terimaUndangan` `petugas` |
| 3 | catalog | `barang` `tambahBarang` `ubahBarang` `hapusBarang` `pulihkanBarang` `imporBarang` `aturHarga` |
| 3 | inventory | `ubahStok` `riwayatStok` `catatRusak` `hitungFisik` `aturBatch` `pindahan` `kirimStok` `terimaStok` `batalkanPindahan` |
| 3 | purchasing | `belanja` `tambahBelanja` `terimaBelanja` `batalkanBelanja` `bayarBelanja` `uangBalikPemasok` `returBelanja` `pemasok` `simpanPemasok` `hapusPemasok` |
| 3 | sales | `jual` `hitungKeranjang` `transaksi` `kembalikan` `ajukanRetur` `tahanan` `tahan` `hapusTahanan` `permintaan` `putuskan` `bagikanNota` `cabutNota` `notaPublik` |
| 3 | cash | `shift` `riwayatShift` `bukaShift` `tutupShift` `catatLaci` `pengeluaran` `catatPengeluaran` `batalkanPengeluaran` `biayaRutin` `simpanRutin` `hapusRutin` |
| 3 | customers | `pelanggan` `tambahPelanggan` `ubahPelanggan` `hapusPelanggan` `bayarUtang` `riwayatPelanggan` `aturWadah` `catatWadah` `riwayatWadah` |
| 4 | reporting | `ringkasan` `laporan` `aktivitas` |
| 4 | attendance | `absensi` `absenKerja` `aturPinAbsen` `hapusPinAbsen` `fotoAbsen` `ajukanIzin` `putuskanIzin` `betulinAbsen` `aturAbsensi` |
| 5 | orders, dasar kerjaan yang dipakai kategori | `kerjaan` `tambahKerjaan` `ubahKerjaan` `ubahTahap` `majukan` `catatKerjaan` `bayarKerjaan` `batalkanKerjaan` `hapusKerjaan` `aturDiskon` `rencanakan` |
| 8B | orders, tagihan bulanan dan bahan titipan | `bulanan` `tambahBulanan` `ubahBulanan` `catatBahan` |
| 8B | sales, barang dibawa dan titip jual | `bawaan` `bawaBarang` `cekBawaan` |
| 5 | business, alur usaha (T07-M) | `aturAlur` |
| 5 | ai, isi otomatis (T07-L) | `isiOtomatis` |
| 5A | fnb | `pesan` `tambahPesanan` `aturMeja` |
| 5B | work | `ambilSebagian` |
| 5C | booking | `simpanKelas` `hapusKelas` `absen` `aturJamRamai` `aturJeda` |
| 5E | rental | `serahkanSewa` `terimaSewa` `siapSewa` |
| 5F | wholesale | `kirimBarang` `terimaKiriman` |
| 6 | billing | `paketKu` `tawarPaket` `cobaPaket` `pembayaran` `mulaiBayar` `cekBayar` `batalBayar` `tambahanUsaha` `tawarTambahan` `aturPerpanjang` |
| 6 | support | `bantuan` `kirimBantuan` `balasBantuan` `tutupBantuan` `jawabKhusus` `tawarKhusus` `kabarTim` |
| 6 | hardware | `pesananAlat` `pesanAlat` `ubahPesananAlat` `klaimAlat` `tawarAlat` `langkahLapor` |
| 7+ | billing, uang balik dan Saldo | `bukaBayar` `uangBalik` `mintaBalik` `langkahBalik` `aturRekening` `cairkan` `batalCair` `bayarSaldo` |
| 7+ | support, Paket Khusus dan sesi | `langkahKhusus` `langkahSesi` |
| 7+ | reporting | `laporanDetail` `tanyaLaporan` |
| 7+ | customer, poin | `aturPoin` `aturBiaya` `poinDipegang` `riwayatPoin` |
| 7+ | product | `buatKode` |
| 7+ | commission | `aturanKomisi` `aturKomisi` `komisi` `riwayatKomisi` `kerjaanKomisi` `bagiKomisi` `cekKomisi` `bayarKomisi` |
| 7+ | payroll | `gajiCabang` `aturGaji` `bayarGaji` `slipku` |
| 7+ | purchasing, rencana beli | `rencanaBeli` `aturBeli` `ajukanBeli` `setujuiBeli` `tolakBeli` |
| 7+ | dokumen usaha | `dokumen` `buatDokumen` `bagikanDokumen` `cabutDokumen` `aturanDokumen` `aturDokumen` `dokumenPublik` `setujuiDokumen` |
| 7+ | layar dapur | `layarDapur` `pasangLayar` `cabutLayar` `mintaKodeLayar` `isiLayar` `geserTiket` `dengar` |
| 7+ | pesan dari meja | `menuMeja` `pesanMeja` `pesananMeja` `permintaanMeja` `bukaPesanMeja` `terimaMeja` `tolakMeja` `kodeMeja` `gantiKodeMeja` |
| 7+ | booking online | `halamanBooking` `jamBooking` `kirimBooking` `keadaanBooking` `booking` `aturBooking` `gantiTautanBooking` `terimaBooking` `tolakBooking` `tutupHari` |
| 7+ | storefront, toko online | `toko` `simpanToko` `alamatToko` `terbitkanToko` `bukaToko` `contohToko` `daftarFotoToko` `tambahFotoToko` `gambarToko` `hapusFotoToko` `barangToko` `aturBarangToko` |
| 7+ | storefront, pesanan, chat, kurir | `pesananToko` `terimaPesananToko` `tolakPesananToko` `resiToko` `kurirToko` `chatToko` `isiChatToko` `balasChatToko` `bacaChatToko` `blokirChatToko` `sambungKurir` `lepasKurir` |
| 9 | billing, masa uji | `simulasiBayar` |
| 8 | identity, HP yang masuk | `hpMasuk` `keluarkanHp` |
| 8+ | closing, tutup akun | `bacaTutup` `tutupAkun` `batalTutup` |
| 8 | sales, jual tanpa internet | `izinPutus` `kirimPutus` |
| 8 | notify | `notifikasi` `notifBelum` `bacaNotif` `aturanNotif` `aturNotif` `daftarkanPerangkat` `cabutPerangkat` `cariNotif` `hapusNotif` |
| 9 | ai | `ceritakan` |

repair, production, project, dan digital memakai fungsi dasar kerjaan. Aturan khasnya tetap di kamar masing-masing.

### Admin
| Fase | Modul server | Fungsi |
|---|---|---|
| 7 | admin: akun tim | `masuk` `kodeMasuk` `kodeBaru` `sesi` `sentuh` `keluar` `undang` `bukaUndangan` `siapkanAkun` `pasangUlang` |
| 7 | admin: isi dan catatan | `beranda` `semua` `simpan` `hapus` `kembalikan` `catatan` `antrean` `putuskan` `catatUnduh` `sampah` `pulihkan` `buang` |
| 7 | admin: usaha | `daftarUsaha` `buatUsaha` `pindahPaket` `perpanjang` `hentikan` `lanjutkan` `hapusUsaha` `pulihkanUsaha` `bantuAkun` `bantuanMasuk` `mintaBantuanMasuk` `putuskanBantuanMasuk` `kodeBantuanMasuk` `data` |
| 7 | admin: tagihan | `terbitkan` `lunasi` `cekBayar` `batalkanTagihan` `pendapatan` `majukanKhusus` |
| 7+ | admin: uang balik dan pencairan | `kirimUangBalik` `ulangUangBalik` `batalUangBalik` `daftarUangBalik` `bukaUangBalik` `ambilUangBalik` `ringkasUangBalik` `putuskanUangBalik` `bukaRekening` `daftarPencairan` `putuskanPencairan` `kirimPencairan` `gagalPencairan` |
| 7+ | admin: pesan dari situs | `daftarSurat` `tandaiSurat` |
| 7+ | admin: untung, Khusus, dan bantuan | `untung` `aturModal` `daftarPengeluaran` `catatPengeluaran` `hentikanPengeluaran` `batalkanPengeluaran` `caraBayar` `kerjakanKhusus` `aturSesi` `betulinBeli` `centangUji` |
| 7 | admin: fitur tambahan | `pantauTambahan` `pasangTambahan` `aturPunya` `koreksiKuota` `aturSaran` |
| 7 | admin: alat kasir | `hargaiPesanan` `tolakPesanan` `bikinPesanan` `majukanPesanan` `klaimGaransi` `jawabKlaim` |
| 7 | admin: artikel | `daftarArtikel` `bukaArtikel` `simpanArtikel` `aturArtikel` `unggahGambar` |
| 7+ | admin: toko online | `daftarToko` `barangToko` `fotoToko` `putuskanToko` `cekLaporanToko` `aturJamObrolan` |
| 9 | admin: poster | `unggahPoster` |
| 7 | admin: server | `keadaanServer` `daftarCadangan` `buatCadangan` `cekCadangan` `daftarPerawatan` `rawatSekarang` |
| 7+ | admin: nomor WA | `keadaanWa` `sambungkanWa` `lepasWa` `nyalakanWa` `cobaWa` |
| 7+ | admin: WA obrolan dijawab AI | `keadaanObrolan` `sambungkanObrolan` `lepasObrolan` `nyalakanObrolan` `cobaObrolan` `daftarTanyaWa` `beresTanyaWa` |
| 7+ | admin: jawaban AI | `bahanAi` `cobaAi` |

## Titipan dari fase sebelumnya
| Fase | Yang harus diingat |
|---|---|
| 7 | Permintaan jenis usaha yang tidak ada di katalog perlu layar tinjauan di admin. Dari Fase 6: uang yang ditahan, jawaban tiket, tawaran Khusus sampai modulnya siap, harga dan pengiriman alat kasir, kabar tim, dan pengembalian uang. Semuanya selesai 25 Des 2026 |
| 8 | Aplikasi HP: panel isian ikut aturan panel dan modal yang baru, terutama di tablet. Alur usaha sudah ada di layarnya, tinggal disambungkan. Form di HP perlu pesan "datanya baru diubah orang lain" seperti di web. Di dalam fungsi tombol jangan memaksa isi yang bisa kosong (`x!.y`), karena pengoptimal React membacanya lebih dulu dan layarnya mati. Tab Sampah, ingat saya, dan sidik jari. Kamera untuk absen foto muka, perlu izin pemilik memasang paket kamera. Kirim nota tanpa internet ke penerima yang sudah ada di server |
| 9 | Cadangan otomatis ke Cloudflare R2. Perawatan terjadwal sudah ada sejak Fase 7, termasuk membuang foto absen yang lewat 30 hari. Pengirim email untuk surat yang sudah menunggu di database. Cerita usaha masih dibaca aturan di browser, belum AI |

## Yang perlu dikerjakan di akhir
Tidak dicatat di sini. Akun dan kunci layanan masuk [EXTERNAL_SETUP](EXTERNAL_SETUP.md), pengecekan sebelum rilis masuk [SEBELUM_RILIS](SEBELUM_RILIS.md). Tiap fase wajib memperbarui keduanya.

Sejak 25 Des 2026 kode keamanan orang UMKM dihapus ([0016](../decisions/0016-umkm-tanpa-autentikator.md)), dan penyedia bayarnya dua ([0015](../decisions/0015-dua-penyedia-bayar.md)). Tanda **7+** berarti dibuat sesudah Fase 7 dan sebelum Fase 8.
