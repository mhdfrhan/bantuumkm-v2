# Matriks fitur
Diperbarui 24 Des 2026. Tampilan saja **bukan** selesai. Status diambil dari bagian terlemah: layar, server, database, dan tes.

| Lapisan | Kode | Fitur | Untuk | Status | Task | Catatan |
|---|---|---|---|---|---|---|
| Inti | core.auth | Masuk dan sesi | Semua | PARTIAL | T01-B | Server teruji. Tampilan masih tiruan, belum tersambung |
| Inti | core.mfa | Keamanan pemilik (TOTP) | Pemilik | UI_ONLY | T01-C | Kode 123456 |
| Inti | core.recovery | Lupa sandi | Semua | UI_ONLY | T01-D | Kode tiruan |
| Inti | core.tenant | Ruang usaha dan isolasi | Sistem | PARTIAL | T01-A | Server teruji di PostgreSQL 18.3. Tampilan belum tersambung |
| Inti | core.industry | Sepuluh kategori terpisah, jeda per kategori | Sistem | PARTIAL | T01-F | Server teruji. Aturan khasnya diisi di T07 |
| Inti | core.idempotency | Catatan tidak dobel | Sistem | PARTIAL | T01-F | Dasarnya teruji di server, dipakai mulai T02 |
| Inti | core.outlet | Usaha dan cabang | Pemilik | PARTIAL | T01-A, T04 | Baca dan ganti nama di server, tambah cabang belum |
| Inti | core.role | Peran dan izin | Pemilik | MOCK_IMPLEMENTED | T04 | Penjaga izin server ada, layar masih tiruan |
| Inti | core.audit | Jejak audit | Pemilik | PARTIAL | T01-A | Ditulis saat nama cabang berubah |
| Inti | core.onboarding | Pendaftaran | Pemilik | MOCK_IMPLEMENTED | T02 | Memakai 57 jenis v2, ada 10 usaha contoh |
| Inti | core.catalog | Barang dan layanan | Pemilik, manajer | MOCK_IMPLEMENTED | T03-A | Tambah, ubah, hapus di browser |
| Inti | core.inventory | Stok Barang dan Hitung Stok | Stok, manajer | MOCK_IMPLEMENTED | T03-B | Barang datang menambah stok di browser |
| Inti | core.sales | Kasir tunai | Kasir | MOCK_IMPLEMENTED | T03-C | Nota hanya di browser |
| Inti | core.returns | Retur | Kasir, manajer | MOCK_IMPLEMENTED | T03-D | Catatan lawan, batas jumlah di browser |
| Inti | core.cash | Kas dan tutup kas | Kasir, manajer | MOCK_IMPLEMENTED | T03-C | · |
| Inti | core.expense | Pengeluaran | Manajer, keuangan | MOCK_IMPLEMENTED | T04 | · |
| Inti | core.customer | Pelanggan | Kasir, manajer | MOCK_IMPLEMENTED | T04 | · |
| Inti | core.staff | Karyawan | Pemilik | MOCK_IMPLEMENTED | T04 | Tambah, ubah, hapus di browser. Undangan belum terkirim |
| Inti | core.report | Laporan | Pemilik, keuangan | MOCK_IMPLEMENTED | T04 | · |
| Inti | core.offline | Kasir tanpa internet | Kasir | UI_ONLY | T05 | Simulasi di aplikasi: tunai saja, 8 jam, antre lalu kirim ulang. Belum ada sinkronisasi asli |
| Inti | core.receipt | Cetak nota | Kasir | UI_ONLY | MOB-03 | Susunan 58 dan 80 mm teruji. Bluetooth belum disambungkan, belum dicoba di printer |
| Industri | fnb.order | Pesanan dan dapur | Kasir, dapur | MOCK_IMPLEMENTED | T07-A | Denah meja, layar dapur, dan bayar belakangan di web dan aplikasi |
| Industri | work.order | Terima, proses, ambil | Petugas | MOCK_IMPLEMENTED | T07-B | Loket timbang, rak proses, dan rak ambil di web dan aplikasi |
| Industri | repair.order | Servis | Teknisi | MOCK_IMPLEMENTED | T07-D | Cek, biaya, persetujuan, dan serah di web dan aplikasi |
| Industri | booking, rental, wholesale, production, project, digital | Kelompok lain | Sesuai kelompok | MOCK_IMPLEMENTED | T07-C, T07-E sampai T07-I | Tiap kelompok punya layar sendiri di web dan aplikasi. Server satu per satu |
| Opsional | opt.weight | Timbang manual | Kasir | MOCK_IMPLEMENTED | T03-A | ½ kg sudah dicoba di browser |
| Opsional | opt.multi_unit | Beli dus, jual satuan | Stok, kasir | MOCK_IMPLEMENTED | T03-A | · |
| Opsional | opt.credit | Pelanggan Belum Bayar | Kasir, keuangan | MOCK_IMPLEMENTED | Setelah T03 | Catat dan terima bayaran di browser |
| Opsional | opt.transfer | Pindah stok antar cabang | Stok | MOCK_IMPLEMENTED | FE-04 | Rinciannya di stock.transfer |
| Premium | billing.plan | Paket, masa coba, naik dan turun paket | Pemilik | MOCK_IMPLEMENTED | FE-07, T06 | Lengkap di dashboard, aplikasi, dan admin dengan data contoh |
| Premium | billing.gate | Fitur terkunci sesuai paket | Pemilik | MOCK_IMPLEMENTED | FE-07, T06 | Daftarnya bisa diubah dari admin |
| Premium | billing.pay | Bayar lewat Midtrans | Pemilik | UI_ONLY | FE-07, D05 | Semua keadaan bayar ada, masih simulasi |
| Premium | billing.custom | Paket Khusus dan modul khusus | Pemilik | MOCK_IMPLEMENTED | FE-07, T06 | Cerita, tawaran, dibuat, bayar, perpanjang |
| Opsional | opt.attendance | Absensi, izin, dan rekap | Pemilik, karyawan | MOCK_IMPLEMENTED | FE-07 | Paket Tumbuh, awalnya mati |
| Premium | addon.brand_receipt | Desain nota premium | Pemilik | NOT_STARTED | T06 | Add-on pertama |
| Premium | addon.* | 23 SKU lain | Pemilik | DEFERRED | T08 sampai T10 | Semua belum dirilis |
| Izin | perm.engine | Penjaga izin per cabang | Sistem | PARTIAL | T01-A | Aturan lulus tes unit |
| Kasir | sales.discount | Diskon, ganti harga, persetujuan | Kasir, manajer, pemilik | MOCK_IMPLEMENTED | FE-04 | Batas tiap peran di browser |
| Barang | catalog.cost | Rincian modal, paket, promo, kelompok harga | Pemilik | MOCK_IMPLEMENTED | FE-04 | Modal tidak dikirim ke peran tanpa izin |
| Stok | stock.transfer | Kirim antar cabang, barang rusak, hitung stok | Stok, manajer | MOCK_IMPLEMENTED | FE-04 | Yang di jalan tidak dihitung dua kali |
| Belanja | purchase.partial | Terima sebagian, tagihan, retur pemasok | Stok, manajer | MOCK_IMPLEMENTED | FE-04 | · |
| Usaha khas | flow.special | Titipan wadah, kelas, jam ramai, stok per tanggal, ambil sebagian | Sesuai usaha | MOCK_IMPLEMENTED | FE-06 | Tersimpan di browser |
| Admin | admin.addons | Fitur tambahan, kuota, hak per usaha | Tim | MOCK_IMPLEMENTED | ADM-03 | Hak cuma dari tagihan lunas atau pemberian beralasan |
| Admin | admin.devices | Pesanan perangkat, seri, garansi | Tim | MOCK_IMPLEMENTED | ADM-03 | Ongkir masih manual |
| Admin | admin.app | Aplikasi admin | Tim | MOCK_IMPLEMENTED | ADM-02, ADM-01 | [Rancangan](../rancangan/admin.md) |
| Publik | web.public | Situs publik | Pengunjung | UI_ONLY | P5 | Formulir kontak belum terkirim |

Ringkasan: MOCK_IMPLEMENTED 31, UI_ONLY 6, PARTIAL 7, NOT_STARTED 1, DEFERRED 1. **Belum ada yang berstatus IMPLEMENTED atau TESTED.**

## Identitas fitur di server
Setiap fitur nanti terdaftar dengan kode, lapisan, status rilis, izin yang dibutuhkan, kelompok usaha, SKU bila berbayar, dan lokasi di layar. Sumbernya [templates.json](../blueprint-v2/data/templates.json), [addons.json](../blueprint-v2/data/addons.json), dan [rules.json](../blueprint-v2/data/rules.json). Pendaftaran fitur dibuat bersama T02 dan T06.
