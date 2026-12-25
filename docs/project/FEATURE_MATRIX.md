# Matriks fitur
Diperbarui 25 Des 2026. Tampilan saja **bukan** selesai. Status diambil dari bagian terlemah: layar, server, database, dan tes.

| Lapisan | Kode | Fitur | Untuk | Status | Task | Catatan |
|---|---|---|---|---|---|---|
| Inti | core.auth | Masuk dan sesi | Semua | TESTED | T01-B | Server dan dashboard tersambung, dengan ingat saya. Aplikasi HP di Fase 8 |
| Inti | core.mfa | Keamanan pemilik (TOTP) | Pemilik | TESTED | T01-C | Autentikator dan sepuluh kode cadangan |
| Inti | core.recovery | Lupa sandi | Semua | PARTIAL | T01-D | Server dan layar teruji. Email belum terkirim sampai D04 |
| Inti | core.tenant | Ruang usaha dan isolasi | Sistem | TESTED | T01-A | Satu orang bisa punya beberapa usaha, ganti lewat menu akun |
| Inti | core.industry | Sepuluh kategori terpisah, jeda per kategori | Sistem | PARTIAL | T01-F | Server teruji. Aturan khasnya diisi di T07 |
| Inti | core.idempotency | Catatan tidak dobel | Sistem | PARTIAL | T01-F | Teruji di semua perubahan toko. Kategori lain di Fase 5 |
| Inti | core.outlet | Usaha dan cabang | Pemilik | TESTED | T01-A, T04 | Tambah, ubah, istirahat, perangkat, dan Sampah lewat server |
| Inti | core.role | Peran dan izin | Pemilik | TESTED | T04 | Peran bawaan dan buatan, tidak bisa memberi melebihi miliknya |
| Inti | core.audit | Jejak audit | Pemilik | TESTED | T01-A | Layar Aktivitas membaca catatan server, untuk pemilik dan yang mengurus karyawan, setelah kode keamanan |
| Inti | core.onboarding | Pendaftaran | Pemilik | TESTED | T02 | 57 jenis v2 lewat server. Retail sudah dibuka, kategori lain setelah Fase 5 |
| Inti | core.catalog | Barang dan layanan | Pemilik, manajer | TESTED | T03-A | Lewat server, dengan impor, resep, paket, dan Sampah |
| Inti | core.inventory | Stok Barang dan Hitung Stok | Stok, manajer | TESTED | T03-B | Saldo selalu sama dengan jumlah mutasinya, termasuk stok per tanggal |
| Inti | core.sales | Kasir tunai | Kasir | TESTED | T03-C | Nota, uang, stok, dan utang dalam satu transaksi |
| Inti | core.returns | Retur | Kasir, manajer | TESTED | T03-D | Tidak bisa melebihi nota, barang rusak dicatat sebagai modal hilang |
| Inti | core.cash | Kas dan tutup kas | Kasir, manajer | TESTED | T03-C | Laci tidak bisa minus, selisih wajib beralasan |
| Inti | core.expense | Pengeluaran | Manajer, keuangan | TESTED | T04 | Dengan biaya rutin |
| Inti | core.customer | Pelanggan | Kasir, manajer | TESTED | T04 | Kontak terkunci di database, ada batas utang |
| Inti | core.staff | Karyawan | Pemilik | TESTED | T04 | Tambah, undang dengan kode sekali tampil, cabut, dan Sampah |
| Inti | core.report | Laporan | Pemilik, keuangan | TESTED | T04 | Beranda, laporan, dan banding cabang. Angkanya dicocokkan dengan notanya |
| Inti | core.offline | Kasir tanpa internet | Kasir | BACKEND_ONLY | T05 | Server menerima sekali saja, tunai, paling lama 8 jam. Aplikasi masih simulasi sampai Fase 8 |
| Inti | core.receipt | Cetak nota | Kasir | UI_ONLY | MOB-03 | Susunan 58 dan 80 mm teruji. Bluetooth belum disambungkan, belum dicoba di printer |
| Industri | fnb.order | Pesanan dan dapur | Kasir, dapur | MOCK_IMPLEMENTED | T07-A | Denah meja, layar dapur, dan bayar belakangan di web dan aplikasi |
| Industri | work.order | Terima, proses, ambil | Petugas | MOCK_IMPLEMENTED | T07-B | Loket timbang, rak proses, dan rak ambil di web dan aplikasi |
| Industri | repair.order | Servis | Teknisi | MOCK_IMPLEMENTED | T07-D | Cek, biaya, persetujuan, dan serah di web dan aplikasi |
| Industri | booking, rental, wholesale, production, project, digital | Kelompok lain | Sesuai kelompok | MOCK_IMPLEMENTED | T07-C, T07-E sampai T07-I | Tiap kelompok punya layar sendiri di web dan aplikasi. Server satu per satu |
| Opsional | opt.weight | Timbang manual | Kasir | TESTED | T03-A | Seperempat kilo sampai Rp4.000 dicoba lewat server |
| Opsional | opt.multi_unit | Beli dus, jual satuan | Stok, kasir | TESTED | T03-A | 5 dus isi 40 sampai sisa 153 |
| Opsional | opt.credit | Pelanggan Belum Bayar | Kasir, keuangan | TESTED | Setelah T03 | Pelunasan bersamaan tidak dobel |
| Opsional | opt.transfer | Pindah stok antar cabang | Stok | TESTED | FE-04 | Rinciannya di stock.transfer |
| Premium | billing.plan | Paket, masa coba, naik dan turun paket | Pemilik | MOCK_IMPLEMENTED | FE-07, T06 | Lengkap di dashboard, aplikasi, dan admin dengan data contoh |
| Premium | billing.gate | Fitur terkunci sesuai paket | Pemilik | PARTIAL | FE-07, T06 | Jatah dan kunci fitur dijaga server. Mengubah isinya dari admin di Fase 7 |
| Premium | billing.pay | Bayar lewat Midtrans | Pemilik | UI_ONLY | FE-07, D05 | Semua keadaan bayar ada, masih simulasi |
| Premium | billing.custom | Paket Khusus dan modul khusus | Pemilik | MOCK_IMPLEMENTED | FE-07, T06 | Cerita, tawaran, dibuat, bayar, perpanjang |
| Opsional | opt.attendance | Absensi, izin, dan rekap | Pemilik, karyawan | TESTED | FE-07, T04 | Paket Tumbuh, awalnya mati. PIN, atau foto muka lalu PIN. Kamera di aplikasi HP menunggu Fase 8 |
| Premium | addon.brand_receipt | Desain nota premium | Pemilik | NOT_STARTED | T06 | Add-on pertama |
| Premium | addon.* | 23 SKU lain | Pemilik | DEFERRED | T08 sampai T10 | Semua belum dirilis |
| Izin | perm.engine | Penjaga izin per cabang | Sistem | TESTED | T01-A | Diperiksa di tiap permintaan |
| Kasir | sales.discount | Diskon, ganti harga, persetujuan | Kasir, manajer, pemilik | TESTED | FE-04 | Batas per peran, persetujuan terikat ke isi keranjang |
| Barang | catalog.cost | Rincian modal, paket, promo, kelompok harga | Pemilik | TESTED | FE-04 | Modal tidak dikirim ke yang tidak berhak |
| Stok | stock.transfer | Kirim antar cabang, barang rusak, hitung stok | Stok, manajer | TESTED | FE-04 | Yang di jalan tidak dihitung dua kali |
| Belanja | purchase.partial | Terima sebagian, tagihan, retur pemasok | Stok, manajer | TESTED | FE-04 | Terima sebagian, bayar, retur, dan uang balik |
| Usaha khas | flow.special | Titipan wadah, kelas, jam ramai, stok per tanggal, ambil sebagian | Sesuai usaha | MOCK_IMPLEMENTED | FE-06 | Tersimpan di browser |
| Admin | admin.addons | Fitur tambahan, kuota, hak per usaha | Tim | MOCK_IMPLEMENTED | ADM-03 | Hak cuma dari tagihan lunas atau pemberian beralasan |
| Admin | admin.devices | Pesanan perangkat, seri, garansi | Tim | MOCK_IMPLEMENTED | ADM-03 | Ongkir masih manual |
| Admin | admin.app | Aplikasi admin | Tim | MOCK_IMPLEMENTED | ADM-02, ADM-01 | [Rancangan](../rancangan/admin.md) |
| Publik | web.public | Situs publik | Pengunjung | UI_ONLY | P5 | Formulir kontak belum terkirim |

Ringkasan: MOCK_IMPLEMENTED 10, TESTED 26, PARTIAL 4, UI_ONLY 3, BACKEND_ONLY 1, NOT_STARTED 1, DEFERRED 1. TESTED berarti lulus di komputer pengembang, belum dipasang di server mana pun.

## Identitas fitur di server
Setiap fitur nanti terdaftar dengan kode, lapisan, status rilis, izin yang dibutuhkan, kelompok usaha, SKU bila berbayar, dan lokasi di layar. Sumbernya [templates.json](../blueprint-v2/data/templates.json), [addons.json](../blueprint-v2/data/addons.json), dan [rules.json](../blueprint-v2/data/rules.json). Pendaftaran fitur dibuat bersama T02 dan T06.
