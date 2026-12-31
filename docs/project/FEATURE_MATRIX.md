# Matriks fitur
Diperbarui 31 Des 2026. Tampilan saja **bukan** selesai. Status diambil dari bagian terlemah: layar, server, database, dan tes.

| Lapisan | Kode | Fitur | Untuk | Status | Task | Catatan |
|---|---|---|---|---|---|---|
| Inti | core.auth | Masuk dan sesi | Semua | TESTED | T01-B | Server dan dashboard tersambung, dengan ingat saya. Aplikasi HP memakai token sendiri, PIN, dan sidik jari, 27 Des 2026 |
| Inti | core.mfa | Keamanan pemilik (TOTP) | Pemilik | DIBATALKAN | T01-C | Dihapus dari sisi UMKM 25 Des 2026, lihat 0016 |
| Inti | core.recovery | Lupa sandi | Semua | TESTED | T01-D | Lewat WA dan email, dua-duanya menyala di server asli sejak 30 Des 2026. Nomor WA diatur dari admin |
| Inti | core.tenant | Ruang usaha dan isolasi | Sistem | TESTED | T01-A | Satu orang bisa punya beberapa usaha, ganti lewat menu akun |
| Inti | core.industry | Sepuluh kategori terpisah, jeda per kategori | Sistem | PARTIAL | T01-F | Server teruji, aturan khasnya sudah diisi |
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
| Inti | core.customer | Pelanggan | Kasir, manajer | TESTED | T04 | Kontak terkunci di database, ada batas utang. Poin pelanggan di semua paket, dari nota kasir dan kerjaan yang lunas |
| Inti | core.staff | Karyawan | Pemilik | TESTED | T04 | Tambah, undang dengan kode sekali tampil, cabut, dan Sampah |
| Inti | core.report | Laporan | Pemilik, keuangan | TESTED | T04 | Beranda, laporan, dan banding cabang. Angkanya dicocokkan dengan notanya |
| Inti | core.offline | Kasir tanpa internet | Kasir | IMPLEMENTED | T05 | Tunai, paling lama 8 jam, antreannya terkunci di HP. Lulus lawan server asli yang dimatikan, HP asli belum |
| Inti | core.receipt | Cetak nota | Kasir | IMPLEMENTED | MOB-03 | Susunan 58 dan 80 mm teruji, Bluetooth disambungkan. **Belum dicoba di printer** |
| Inti | core.assist | Isi otomatis pakai AI | Yang boleh menyimpan formnya | PARTIAL | T07-L | Tambah barang, belanja, dan atur meja. Teruji dengan model tiruan, model asli menunggu kunci |
| Inti | core.flows | Alur usaha yang bisa dipilih | Pemilik | TESTED | T07-M | 44 cara di 57 jenis usaha, per usaha atau per cabang. Web lewat server, aplikasi di Fase 8. J6 dibuka lewat Paket kunjungan |
| Industri | fnb.order | Pesanan dan dapur | Kasir, dapur | TESTED | T07-A | Denah meja per area, layar dapur, dan bayar belakangan. Web lewat server, aplikasi di Fase 8 |
| Industri | work.order | Terima, proses, ambil | Petugas | TESTED | T07-B | Loket timbang, rak proses, dan rak ambil di web dan aplikasi |
| Industri | repair.order | Servis | Teknisi | TESTED | T07-D | Cek, biaya, persetujuan, dan serah di web dan aplikasi |
| Industri | booking, rental, wholesale, production, project, digital | Kelompok lain | Sesuai kelompok | TESTED | T07-C, T07-E sampai T07-I | Tiap kelompok punya layar sendiri di web dan aplikasi. Web lewat server, aplikasi di Fase 8 |
| Opsional | opt.weight | Timbang manual | Kasir | TESTED | T03-A | Seperempat kilo sampai Rp4.000 dicoba lewat server |
| Opsional | opt.multi_unit | Beli dus, jual satuan | Stok, kasir | TESTED | T03-A | 5 dus isi 40 sampai sisa 153 |
| Opsional | opt.credit | Pelanggan Belum Bayar | Kasir, keuangan | TESTED | Setelah T03 | Pelunasan bersamaan tidak dobel |
| Opsional | opt.transfer | Pindah stok antar cabang | Stok | TESTED | FE-04 | Rinciannya di stock.transfer |
| Premium | billing.plan | Paket, masa coba, naik dan turun paket | Pemilik | TESTED | FE-07, T06 | Dashboard lewat server. Aplikasi di Fase 8 |
| Premium | billing.gate | Fitur terkunci sesuai paket | Pemilik | TESTED | FE-07, T06 | Jatah, kunci fitur, dan yang kelebihan dijaga server. Isinya diubah dari admin |
| Premium | billing.pay | Bayar lewat Midtrans | Pemilik | PARTIAL | FE-07, D05 | Tagihan dan kabar bayar teruji dengan penyedia tiruan. Midtrans asli di Fase 9 |
| Premium | billing.custom | Paket Khusus dan modul khusus | Pemilik | TESTED | FE-07, T06-Q | Bulan pertama dibayar waktu setuju dan jadi titipan. Kemajuan, masa coba, dan gagal balik penuh. Aplikasi di Fase 8 |
| Premium | billing.refund | Minta uang balik, rekening, dan pelacakannya | Pemilik | TESTED | T06-Q | Dicek tim dulu. Pengirimannya masih manual |
| Premium | billing.balance | Saldo uang balik dan pencairan | Pemilik | TESTED | T06-Q | Mati sampai dicek orang hukum |
| Premium | addon.outlet1 | Tambahan 1 cabang | Pemilik | TESTED | T06-Q | Rp59.000 per bulan, harga dan batasnya dari admin |
| Opsional | opt.attendance | Absensi, izin, dan rekap | Pemilik, karyawan | TESTED | FE-07, T04 | Paket Tumbuh, awalnya mati. PIN, atau foto muka lalu PIN. Kamera di aplikasi HP sudah ada, belum dicoba di HP asli |
| Premium | addon.brand_receipt | Desain nota premium | Pemilik | TESTED | T06 | Logo, tagline, sosmed, bentuk halus atau bergerigi, dan empat gaya, di nota cetak web dan nota digital. Logo bisa dipasang dari HP dan ikut dicetak printer, belum dicoba di kertas |
| Inti | core.notifications | Notifikasi sesuai izin | Semua | TESTED | N1, N2, N3 | Riwayat, lonceng, dan pilihannya lewat server. Sampai ke layar HP Android asli 30 Des 2026. iPhone dan browser belum |
| Inti | core.receipt_link | Kirim nota digital | Kasir | TESTED | T06-N | Lewat WA atau tautan, bisa dimatikan. Kebuka di HP pelanggan setelah domain dan server dipasang |
| Premium | addon.staff5, setup, migration | 5 staf, bantuan atur, migrasi | Pemilik | TESTED | T06 | Bantuan atur dikerjakan tim. Migrasi katalog berhenti dijual dulu. Paket kunjungan masuk semua paket sejak 27 Des 2026 |
| Premium | addon.* | 19 SKU lain | Pemilik | DEFERRED | T08 sampai T10 | Tampil sebagai Segera, server menolak pembeliannya |
| Izin | perm.engine | Penjaga izin per cabang | Sistem | TESTED | T01-A | Diperiksa di tiap permintaan |
| Kasir | sales.discount | Diskon, ganti harga, persetujuan | Kasir, manajer, pemilik | TESTED | FE-04 | Batas per peran, persetujuan terikat ke isi keranjang |
| Barang | catalog.cost | Rincian modal, paket, promo, kelompok harga | Pemilik | TESTED | FE-04 | Modal tidak dikirim ke yang tidak berhak |
| Stok | stock.transfer | Kirim antar cabang, barang rusak, hitung stok | Stok, manajer | TESTED | FE-04 | Yang di jalan tidak dihitung dua kali |
| Belanja | purchase.partial | Terima sebagian, tagihan, retur pemasok | Stok, manajer | TESTED | FE-04 | Terima sebagian, bayar, retur, dan uang balik |
| Usaha khas | flow.special | Titipan wadah, kelas, jam ramai, stok per tanggal, ambil sebagian | Sesuai usaha | TESTED | FE-06 | Lewat server sejak Fase 5: `TestContainers`, `TestClassFlow`, `TestPeakHours`, `TestPartialPickup` |
| Admin | admin.addons | Fitur tambahan, kuota, hak per usaha | Tim | TESTED | ADM-01, ADM-03 | Hak cuma dari tagihan lunas atau pemberian beralasan |
| Admin | admin.devices | Pesanan perangkat, seri, garansi | Tim | TESTED | ADM-01, T06-Q | Pemasok, daftar tes, link lacak, panduan, dan laporan rusak. Ongkir masih manual, foto nunggu tempat simpan berkas |
| Admin | admin.refund | Uang balik, pencairan, dan ringkasan AI | Tim | TESTED | T06-Q | AI cuma meringkas. Memutuskan dan mengirim butuh hak atur dan kode |
| Admin | admin.app | Aplikasi admin | Tim | TESTED | ADM-01 | Semua menu lewat server. [Rancangan](../rancangan/admin.md) |
| Admin | admin.server | Pantauan server, cadangan, perawatan terjadwal | Tim | TESTED | ADM-01 | Cadangan masih di disk server sampai R2 disambungkan |
| Admin | admin.articles | Artikel situs dan peran Penulis | Penulis, konten | TESTED | ADM-01 | Editor sendiri, simpan otomatis, tayang setelah dicek |
| Kasir | shop.points | Poin pelanggan yang bebas diatur | Pemilik, kasir | TESTED | T06-P | Yang dibayar belakangan dihitung sesudah lunas, 30 Des 2026 |
| Karyawan | staff.commission | Komisi | Pemilik, manajer | TESTED | T06-P | Paket Tumbuh |
| Karyawan | staff.payslip | Slip gaji | Pemilik, karyawan | TESTED | T06-P | Paket Tumbuh. Tanpa pajak dan BPJS |
| Stok | stock.labels | Cetak label di stiker A4 | Stok | TESTED | T06-P | Printer label menunggu alat |
| Stok | stock.plan | Rencana beli | Stok, pemilik | TESTED | T06-P | Paket Maju |
| Kasir | fnb.screen | Layar dapur | Dapur | TESTED | T06-P | Paket Tumbuh |
| Kasir | fnb.table_order | Pesan dari meja | Pembeli, staf | TESTED | T06-P | Paket Tumbuh |
| Jadwal | booking.online | Booking online | Pelanggan, staf | TESTED | T06-P | Paket Tumbuh. Pengingat menunggu WA |
| Dokumen | docs.business | Penawaran, surat kerja, serah terima | Pemilik | TESTED | T06-P | Paket Tumbuh |
| Jasa | team.setup | Sesi Bantuan atur usaha | Pemilik, tim | TESTED | T06-P | Dijual per sesi |
| Admin | admin.qris_cost | Biaya QRIS dan untung bersih | Admin Utama, Keuangan | TESTED | T06-P | Potongan Midtrans perkiraan |
| Admin | admin.expenses | Pengeluaran sekali dan tiap bulan, ikut mengurangi untung bersih | Admin Utama, Keuangan | TESTED | TOK-02 | Modal awal masih perkiraan sampai diisi tim |
| Publik | web.public | Situs publik | Pengunjung | TESTED | P5 | Formulir kontak masuk ke admin |
| Kasir | sales.charges | Biaya layanan, ongkir, pajak, pembulatan, beli X gratis Y | Kasir, pemilik | TESTED | Sebelum 9 F | Semua paket, bawaannya mati |
| Usaha khas | flow.monthly | Langganan bulanan | Pemilik, manajer | TESTED | Sebelum 9 G1 | Kursus, website, kebersihan |
| Usaha khas | flow.carry | Dibawa sales dan titip jual | Pemilik, manajer, kasir | TESTED | Sebelum 9 G2 | Distributor, roti, minuman |
| Usaha khas | flow.material | Bahan titipan pelanggan | Pemilik, manajer | TESTED | Sebelum 9 G3 | Konveksi |
| Toko online | store.page | Halaman toko, template, dan modul | Pemilik, manajer, pembeli | TESTED | TOK-01 | Semua paket, 30 barang |
| Toko online | store.orders | Pesanan tercatat, lacak, dan kurir manual | Staf, pembeli | TESTED | TOK-01 | Fitur tambahan, masih uji coba buat satu usaha. Satu pesanan di server asli, 30 Des 2026 |
| Toko online | store.chat | Chat langsung | Staf, pembeli | TESTED | TOK-01 | Ikut fitur tambahan yang sama |
| Toko online | store.pay_courier | Bayar di sini dan Biteship | Pembeli, staf | BACKEND_ONLY | TOK-01 | Tersembunyi, baru diuji dengan tiruan |
| Admin | admin.stores | Cek toko dan laporan pembeli | Tim | TESTED | TOK-01 | |
| Inti | account.close | Tutup akun dan usaha | Pemilik | TESTED | Sebelum 9 D1 | Ada masa tunggu, bisa dibatalkan |

Ringkasan: TESTED 70, PARTIAL 4, IMPLEMENTED 2, DIBATALKAN 1, DEFERRED 1, BACKEND_ONLY 1. TESTED berarti lulus di komputer pengembang. Semuanya terpasang di server asli sejak 28 Des 2026, tapi baru sebagian yang dicoba di sana.

## Identitas fitur di server
Setiap fitur nanti terdaftar dengan kode, lapisan, status rilis, izin yang dibutuhkan, kelompok usaha, SKU bila berbayar, dan lokasi di layar. Sumbernya [templates.json](../blueprint-v2/data/templates.json), [addons.json](../blueprint-v2/data/addons.json), dan [rules.json](../blueprint-v2/data/rules.json). Pendaftaran fitur dibuat bersama T02 dan T06.
