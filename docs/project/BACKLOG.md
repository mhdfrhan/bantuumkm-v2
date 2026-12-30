# Backlog
Diperbarui 28 Des 2026. Nomor T mengikuti [backlog v2](../blueprint-v2/implementasi/04-aturan-agent.md), dipecah supaya sekali kerja selesai. Status: NOT_STARTED, UI_ONLY, MOCK_IMPLEMENTED, BACKEND_ONLY, PARTIAL, IMPLEMENTED, TESTED, DEFERRED, BLOCKED.

**Berikutnya:** Fase 9 (hosting dan layanan luar: T08, T09, T10). [Rencananya](../rancangan/rencana-fase-9.md). Bagian A (berkas pemasangan) selesai 28 Des 2026, lolos dipasang dari nol di GitHub. Bagian B menunggu domain dan server. Fase 8 selesai 27 Des 2026, sisanya tinggal uji di HP, printer, dan iPhone asli. T06-P dan T06-Q selesai 27 Des 2026.

**Baru selesai, 28 Des 2026:** [pembenahan sebelum Fase 9](../rancangan/rencana-sebelum-fase-9.md), bagian A sampai G. TESTED, HP asli belum.

**Sebelumnya:** [rencana bisnis](../rancangan/rencana-bisnis.md) disetujui 27 Des 2026.

## Ringkasan
| ID | Tugas | Fase | Prioritas | Status | Menunggu |
|---|---|---|---|---|---|
| T01-A | Fondasi server dan database | P0 | Kritis | TESTED | — |
| T01-B | Login, sesi, dan GET /me | P0 | Kritis | TESTED | T01-A |
| T01-F | Kamar kategori, katalog, nomor kirim, dan mesin hitung | P0 | Kritis | TESTED | T01-A |
| T01-C | MFA pemilik (TOTP), dibatalkan pemilik, lihat 0016 | P0 | Tinggi | DIBATALKAN | T01-B |
| T01-D | Pemulihan akun | P0 | Tinggi | TESTED | Pengirim email (D04) |
| T01-E | Dashboard masuk lewat server | P0 | Tinggi | TESTED | T01-B |
| FE-01 | Katalog usaha memakai v2 | P0 | Tinggi | TESTED | — |
| FE-02 | Menu dan warna mengikuti v2 | P0 | Sedang | MOCK_IMPLEMENTED | FE-01 |
| FE-05 | Layar kerja khas tiap usaha | P0 | Tinggi | MOCK_IMPLEMENTED | FE-02 |
| FE-04 | Diskon, ganti harga, dan rincian modal di tampilan | P0 | Tinggi | MOCK_IMPLEMENTED | — |
| FE-06 | Sisa kekhasan usaha di tampilan | P0 | Tinggi | MOCK_IMPLEMENTED | FE-04 |
| FE-07 | Paket, fitur terkunci, absensi, alur bayar, dan modul khusus | P0 | Tinggi | MOCK_IMPLEMENTED | MOB-02, ADM-03 |
| FE-03 | Alat data dan formulir standar | P0 | Rendah | NOT_STARTED | T01-E |
| OPS-01 | Git dan CI | P0 | Tinggi | TESTED | Jalan di GitHub sejak 28 Des 2026 |
| OPS-02 | Lint dan E2E tampilan | P0 | Sedang | NOT_STARTED | OPS-01 |
| OPS-03 | Singkirkan HTML lama | P0 | Rendah | BLOCKED | Persetujuan pemilik |
| T02 | Pendaftaran dan template | P1 | Tinggi | TESTED | T01-B, FE-01 |
| T03-A | Barang, satuan, dan harga | P1 | Tinggi | TESTED | T02 |
| T03-B | Stok dan penerimaan | P1 | Tinggi | TESTED | T03-A |
| T03-C | Kasir tunai, kas, dan nota | P1 | Tinggi | TESTED | T03-B |
| T03-D | Retur | P1 | Tinggi | TESTED | T03-C |
| T03-E | Diskon, ganti harga, dan rincian HPP | P1 | Sedang | TESTED | T03-C |
| T04 | Dashboard, karyawan, cabang, laporan | P2 | Tinggi | TESTED | T03-C, T01-C |
| T05 | Android offline dan printer | P2 | Tinggi | IMPLEMENTED | HP dan printer asli |
| T07-A | Kafe | P2 | Sedang | TESTED | T03, T06 |
| T07-B | Laundry | P2 | Sedang | TESTED | T03, T06 |
| T07-C | Reservasi | P2 | Sedang | TESTED | T03 |
| T07-D | Bengkel dan servis | P2 | Sedang | TESTED | T03 |
| T07-E | Penyewaan | P2 | Sedang | TESTED | T03 |
| T07-F | Grosir | P2 | Sedang | TESTED | T03 |
| T07-G | Produksi | P2 | Sedang | TESTED | T03 |
| T07-H | Proyek | P2 | Sedang | TESTED | T03 |
| T07-I | Produk digital | P2 | Sedang | TESTED | T03 |
| T07-J | Harga bertingkat lebih dari satu | P2 | Tinggi | TESTED | T07 |
| T07-K | Scan barcode di tambah barang | P2 | Tinggi | TESTED | T07 |
| T07-L | Isi otomatis pakai AI | P2 | Tinggi | IMPLEMENTED | T07-J |
| T07-M | Alur usaha yang bisa dipilih | P2 | Tinggi | TESTED | T07 |
| T07-N | Area meja | P2 | Sedang | TESTED | T07-A |
| OPS-04 | Cadangan dan pemulihan | P2 | Tinggi | DEFERRED | T03 |
| T06 | Paket, tagihan, dan hak | P3 | Sedang | TESTED | T02. Midtrans asli di Fase 9 |
| ADM-01 | Aplikasi admin | P3 | Sedang | TESTED | T06, T01-C. Cadangan ke R2 di Fase 9 |
| ADM-02 | Tampilan admin dengan data contoh | P0 | Tinggi | TESTED | Lewat server di ADM-01 |
| ADM-03 | Fitur tambahan, perangkat, dan pendapatan di admin | P0 | Tinggi | TESTED | Lewat server di ADM-01 |
| MOB-01 | Kerangka aplikasi dan alur Toko dengan data contoh | P0 | Tinggi | MOCK_IMPLEMENTED | FE-06 |
| MOB-02 | Alur sembilan jenis usaha lain di aplikasi | P0 | Tinggi | MOCK_IMPLEMENTED | MOB-01 |
| MOB-03 | Sambungan printer thermal Bluetooth | P2 | Tinggi | IMPLEMENTED | Printer asli |
| T08 | Pembayaran pedagang (sandbox) | P4 | Sedang | DEFERRED | T03, T06, pilihan penyedia |
| T09 | Pengiriman | P4 | Rendah | DEFERRED | T06, T07 |
| TOK-01 | Toko online, [rencananya](../rancangan/rencana-toko-online.md) | P4 | Sedang | TESTED | Pemasangan, alamat bintang Cloudflare. Bayar menunggu D06, Biteship menunggu D09 |
| TOK-02 | Template toko baru, harga fitur tambahan, dan pengeluaran admin, [rencananya](../rancangan/rencana-template-dan-harga.md) | P4 | Sedang | TESTED | Bangun ulang aplikasi HP |
| T10 | Kuota, AI, dan WhatsApp | P4 | Rendah | DEFERRED | T06, T09 |
| T11 | Uji pilot dan kapasitas | P5 | Tinggi | NOT_STARTED | T04, T05, T06 |

## P0

### T01-A · Fondasi server dan database
- **Deskripsi:** Kontrak OpenAPI, migrasi, role database, isolasi tenant, konfigurasi, error dan log.
- **Prioritas:** Kritis · **Status:** TESTED · **Bergantung pada:** —
- **Lingkup:** apps/api, contracts/openapi.yaml, infrastructure/db
- **Diterima bila:** Tenant A tidak bisa membaca B. Kasir A1 tidak bisa membaca A2. Query tanpa konteks tidak menghasilkan data.
- **Risiko:** RLS salah pasang membuka semua data
- **Uji:** SEC01, SEC02 di PostgreSQL nyata

### T01-B · Login, sesi, dan GET /me
- **Deskripsi:** Masuk dengan WA dan sandi, keluar, batas percobaan, CSRF, daftar ruang usaha milik sendiri.
- **Prioritas:** Kritis · **Status:** TESTED · **Bergantung pada:** T01-A
- **Lingkup:** internal/identity, internal/api
- **Diterima bila:** Nomor ada atau tidak memberi jawaban sama. Percobaan paralel tidak menembus batas. Sesi lama tidak bisa dipakai.
- **Risiko:** Nomor bisa ditebak, sandi dicoba massal
- **Uji:** Unit, HTTP, integrasi, SEC03 dan SEC07

### T01-F · Kamar kategori, katalog, nomor kirim, dan mesin hitung
- **Deskripsi:** Sepuluh modul kategori terisolasi, jeda per kategori, katalog 57 jenis usaha, pencegah catatan dobel, dan hitungan uang yang sama dengan tampilan.
- **Prioritas:** Kritis · **Status:** TESTED · **Bergantung pada:** T01-A
- **Lingkup:** internal/modules/industry, internal/platform/idempotency, internal/money, migrations, infrastructure/db
- **Diterima bila:** Satu kategori yang meledak, macet, dijeda, atau gagal migrasi tidak mengganggu sembilan lainnya. Tiga puluh kiriman bersamaan jadi satu catatan.
- **Risiko:** Kesalahan satu kategori mengubah uang atau stok
- **Uji:** Unit, aturan susunan kode, integrasi di PostgreSQL nyata, pengaman yang sengaja dirusak

### T01-C · MFA pemilik (TOTP)
- **Deskripsi:** Pasang, verifikasi, kode cadangan, verifikasi ulang tiap 12 jam, penahan tindakan sensitif.
- **Prioritas:** Tinggi · **Status:** TESTED · **Bergantung pada:** T01-B
- **Lingkup:** internal/identity, layar pasang-mfa
- **Diterima bila:** Tindakan sensitif ditolak sebelum MFA. Kode yang sama ditolak pada pemakaian kedua.
- **Risiko:** Pemilik kehilangan perangkat
- **Uji:** Unit waktu, replay, integrasi

### T01-D · Pemulihan akun
- **Deskripsi:** Token sekali pakai ke email, reset sandi, cabut semua sesi. Pengirim memakai penampung lokal.
- **Prioritas:** Tinggi · **Status:** TESTED, email belum terkirim sampai D04 · **Bergantung pada:** T01-B
- **Lingkup:** internal/identity, layar lupa-sandi
- **Diterima bila:** Token kedaluwarsa dan pemakaian kedua ditolak. Reset tidak melewati MFA.
- **Risiko:** Email salah ketik memberi akses orang lain
- **Uji:** Unit, integrasi

### T01-E · Dashboard masuk lewat server
- **Deskripsi:** `layananServer` untuk masuk, keluar, /me, daftar cabang, dan menu dari konteks.
- **Prioritas:** Tinggi · **Status:** TESTED di browser lokal. Uji E2E tetap menyusul di OPS-02 · **Bergantung pada:** T01-B
- **Lingkup:** apps/dashboard/komponen/layanan.ts, klien hasil OpenAPI
- **Diterima bila:** Ganti ruang mengosongkan tampilan lama. Data tiruan mati di build produksi.
- **Risiko:** Data dua usaha bercampur di layar
- **Uji:** Typecheck, build, E2E masuk dan ganti cabang

### FE-01 · Katalog usaha memakai v2
- **Deskripsi:** Ganti 20 kategori dan 129 jenis dengan 10 dan 57 milik v2. Nama lama jadi kata pencarian.
- **Prioritas:** Tinggi · **Status:** TESTED (katalog dan pemilihannya, tampilan saja) · **Bergantung pada:** —
- **Lingkup:** contracts, packages/data, pilih-usaha.tsx, jenis-usaha
- **Diterima bila:** Semua ID ada di templates.json. 16 contoh cerita tetap menemukan usaha yang tepat.
- **Risiko:** Cerita AI jadi kurang tepat
- **Uji:** uji-cerita, uji-layanan, build

### FE-02 · Menu dan warna mengikuti v2
- **Deskripsi:** Empat tab per kelompok, tiga pintu pemilik di Lainnya, latar #F6F8F7, sembunyikan menu yang belum jadi.
- **Prioritas:** Sedang · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** FE-01
- **Lingkup:** kerangka.tsx, ruang.tsx, globals.css
- **Diterima bila:** Tiap kelompok menampilkan tab dari templates.json. Tidak ada halaman kosong di build produksi.
- **Risiko:** Halaman yang sudah disukai pemilik berubah
- **Uji:** Browser 320 sampai 1440

### FE-05 · Layar kerja khas tiap usaha
- **Deskripsi:** Layar, urutan kerja, dan beranda berbeda untuk tiap pola usaha. Rinciannya di [layar kerja](../rancangan/layar-kerja.md).
- **Prioritas:** Tinggi · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** FE-02
- **Lingkup:** apps/dashboard/halaman/kerja, packages/data
- **Diterima bila:** Tiap pola punya layar sendiri, alurnya bisa selesai, dan rapi di Advan A10.
- **Risiko:** Aturan di tampilan dianggap sah padahal server belum memeriksanya
- **Uji:** uji-layanan, alur di browser, 320 sampai 1360, lalu tablet asli
- **Sisa:** tidak ada. Pelayan mencatat pesanan tanpa hak kasir, dijaga `TestWaiterTakesOrders`

### FE-04 · Diskon, ganti harga, dan rincian modal di tampilan
- **Deskripsi:** Bagian tampilan dari T03-E, disimpan di browser dulu. Diskon per barang dan per nota, ganti harga dengan alasan, batas tiap peran, rincian modal.
- **Prioritas:** Tinggi · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** —
- **Lingkup:** kasir.tsx, katalog.tsx, packages/data
- **Diterima bila:** Lewat batas ditolak tanpa membocorkan modal, dan total baris cocok dengan total nota.
- **Risiko:** Angka di tampilan dianggap sah padahal belum dihitung server
- **Uji:** uji-harga, uji-selisih, uji-lanjutan, browser 320 sampai 1440

### FE-06 · Sisa kekhasan usaha di tampilan
- **Deskripsi:** Yang diminta `usaha/*.md` tapi belum ada: titipan galon dan krat per pelanggan, sewa kembali sebagian dan laundry diambil sebagian, kapasitas kelas, tarif lapangan jam ramai, stok per batch dengan tanggal terdekat keluar duluan.
- **Prioritas:** Tinggi · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** FE-04
- **Lingkup:** packages/data, halaman/kerja, stok.tsx, pelanggan.tsx
- **Diterima bila:** 90 dari 100 kursi kembali, 10 tetap tercatat di luar. Kursi terakhir kelas cuma bisa diambil satu orang. Batch kedaluwarsa tidak bisa dijual.
- **Risiko:** Stok per batch menyentuh semua mutasi stok
- **Uji:** uji-lanjutan dan layar yang diubah saja

### MOB-01 · Kerangka aplikasi dan alur Toko
- **Deskripsi:** Aplikasi Expo dengan desain yang sama dengan web, untuk HP dan tablet, tegak dan mendatar.
- **Prioritas:** Tinggi · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** FE-06
- **Lingkup:** apps/mobile, packages/data, contracts
- **Diterima bila:** Toko bisa jualan sampai tutup kas, angka kas, stok, dan laporan cocok, dan tiap peran hanya membuka bagiannya.
- **Risiko:** Tanpa internet masih simulasi, jadi belum membuktikan sinkronisasi asli
- **Uji:** Semua skrip di packages/data, alur di browser. HP asli belum

### MOB-02 · Alur sembilan jenis usaha lain di aplikasi
- **Deskripsi:** Layar kerja, beranda, dan pengaturan untuk makanan, jasa pengerjaan, janji temu, servis, sewa, grosir, produksi, proyek, dan digital.
- **Prioritas:** Tinggi · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** MOB-01
- **Lingkup:** apps/mobile, packages/data, apps/dashboard untuk aturan yang dipakai bersama
- **Diterima bila:** Tiap usaha bisa dijalankan dari terima sampai lunas, angkanya cocok dengan web, 50 meja muat di satu layar HP, dan tiap peran hanya melihat bagiannya.
- **Risiko:** Penjagaan masih di aplikasi, server belum ada
- **Uji:** Semua skrip di packages/data termasuk uji-celah, alur dan ukuran layar di browser. HP asli belum

### MOB-03 · Sambungan printer thermal Bluetooth
- **Deskripsi:** Kirim struk ESC/POS dari `packages/data/src/cetak.ts` ke printer. Acuan pemilik: Codeshop CMT-58 (RPP02N) dan Iware C58BT-PRO, kertas 58 mm, 384 titik.
- **Prioritas:** Tinggi · **Status:** IMPLEMENTED, belum dicoba di printer asli · **Bergantung pada:** MOB-01
- **Lingkup:** apps/mobile
- **Diterima bila:** Kedua printer mencetak struk utuh, printer mati memberi pesan yang jelas, dan cetak ulang tidak membuat nota baru.
- **Risiko:** Spek CMT-58 tidak menyebut ESC/POS. Butuh kode native, jadi tidak jalan di Expo Go
- **Uji:** Printer asli

### FE-07 · Paket, fitur terkunci, absensi, alur bayar, dan modul khusus
- **Deskripsi:** Alur sistem BantuUMKM sendiri di situs publik, dashboard, aplikasi, dan admin, sesuai [arahan pemilik](ARAHAN_PEMILIK.md) 24 Des 2026.
- **Prioritas:** Tinggi · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** MOB-02, ADM-03
- **Lingkup:** packages/data (`langganan.ts`, `pengaturan.ts`, `tambahan.ts`, `admin-contoh.ts`), apps/dashboard, apps/mobile, apps/admin, apps/web
- **Diterima bila:** Fitur di luar paket terkunci di layar dan di layanan, paket aktif cuma setelah lunas, sisa nilai paket lama tidak hilang dan tidak jadi hari paket mahal, dan karyawan tidak melihat harga.
- **Risiko:** Semuanya masih di browser. Admin dan dashboard belum berbagi data
- **Uji:** uji-paket, uji-tambahan, uji-admin, dan alur di browser

### FE-03 · Alat data dan formulir standar
- **Deskripsi:** TanStack Query, RHF, Zod untuk layar yang tersambung server. Dipasang saat T01-E.
- **Prioritas:** Rendah · **Status:** NOT_STARTED · **Bergantung pada:** T01-E
- **Lingkup:** apps/dashboard
- **Diterima bila:** Layar yang tersambung memakai satu cara ambil data.
- **Risiko:** Menulis ulang layar tanpa manfaat
- **Uji:** Typecheck, build

### OPS-01 · Git dan CI
- **Deskripsi:** Repositori, uji Go dengan -race dan PostgreSQL, uji TS, govulncheck.
- **Prioritas:** Tinggi · **Status:** BLOCKED · **Bergantung pada:** Persetujuan pemilik untuk tempat repo
- **Lingkup:** .github atau setara
- **Diterima bila:** Setiap perubahan menjalankan semua cek.
- **Risiko:** Rahasia ikut tersimpan
- **Uji:** Jalankan CI dengan kesalahan yang disengaja

### OPS-02 · Lint dan E2E tampilan
- **Deskripsi:** ESLint, Playwright untuk masuk, kasir, dan izin.
- **Prioritas:** Sedang · **Status:** NOT_STARTED · **Bergantung pada:** OPS-01
- **Lingkup:** apps/*
- **Diterima bila:** Alur utama diuji otomatis di lebar ponsel dan komputer.
- **Risiko:** Uji mudah goyah
- **Uji:** E2E

### OPS-03 · Singkirkan HTML lama
- **Deskripsi:** Hapus pratinjau/halaman-publik setelah pemilik setuju.
- **Prioritas:** Rendah · **Status:** BLOCKED · **Bergantung pada:** Persetujuan pemilik
- **Lingkup:** pratinjau/
- **Diterima bila:** Tidak ada yang menunjuk ke folder itu.
- **Risiko:** Kehilangan acuan lama
- **Uji:** Cari tautan, build

## P1

### T02 · Pendaftaran dan template
- **Deskripsi:** Cari usaha, detail, maksimal 3 pertanyaan, pratinjau 4 tab, buat usaha dan cabang pertama. Mulai dari kelontong.
- **Prioritas:** Tinggi · **Status:** TESTED di server dan dashboard. Aplikasi HP di Fase 8 · **Bergantung pada:** T01-B, FE-01
- **Lingkup:** onboarding, internal/tenant
- **Diterima bila:** Mengulang permintaan tidak membuat ruang, cabang, atau tagihan ganda.
- **Risiko:** Pendaftaran massal palsu
- **Uji:** V01, V17, idempotensi

### T03-A · Barang, satuan, dan harga
- **Deskripsi:** Katalog, konversi dus ke pcs, gram, harga berversi. Barang yang dihapus masuk Sampah.
- **Prioritas:** Tinggi · **Status:** TESTED · **Bergantung pada:** T02
- **Lingkup:** internal/catalog, katalog.tsx
- **Diterima bila:** 5 dus isi 40, jual 1 dus, 1 pak isi 5, 2 pcs, sisa 153.
- **Risiko:** Konversi salah merusak stok
- **Uji:** Unit desimal, integrasi

### T03-B · Stok dan penerimaan
- **Deskripsi:** Mutasi, saldo, HPP rata-rata, hitung fisik.
- **Prioritas:** Tinggi · **Status:** TESTED · **Bergantung pada:** T03-A
- **Lingkup:** internal/inventory, stok.tsx, pembelian.tsx
- **Diterima bila:** Saldo selalu sama dengan jumlah mutasi.
- **Risiko:** Balapan saldo
- **Uji:** POS02, POS05

### T03-C · Kasir tunai, kas, dan nota
- **Deskripsi:** Buka shift, jual, kembalian, tutup kas, cetak ulang.
- **Prioritas:** Tinggi · **Status:** TESTED · **Bergantung pada:** T03-B
- **Lingkup:** internal/sales, kasir.tsx, kas.tsx
- **Diterima bila:** 250 g beras Rp16.000/kg jadi Rp4.000, dikirim 10 kali tetap satu nota.
- **Risiko:** Nota ganda
- **Uji:** POS01, POS03, POS05, SEC03

### T03-D · Retur
- **Deskripsi:** Catatan lawan, batas jumlah, barang rusak dipisah.
- **Prioritas:** Tinggi · **Status:** TESTED · **Bergantung pada:** T03-C
- **Lingkup:** internal/sales, transaksi.tsx
- **Diterima bila:** Dua retur bersamaan tidak melebihi nota.
- **Risiko:** Uang keluar dua kali
- **Uji:** POS04

### T03-E · Diskon, ganti harga, dan rincian HPP
- **Deskripsi:** Sesuai [kasir dan untung](../rancangan/kasir-dan-untung.md).
- **Prioritas:** Sedang · **Status:** TESTED · **Bergantung pada:** T03-C
- **Lingkup:** kasir.tsx, internal/sales
- **Diterima bila:** Lewat batas ditolak tanpa membocorkan modal.
- **Risiko:** Modal bocor lewat pesan
- **Uji:** Tes di dokumen rancangan

## P2

### T04 · Dashboard, karyawan, cabang, laporan
- **Deskripsi:** Undangan sekali pakai, peran bebas, cabut akses, laporan lintas cabang.
- **Prioritas:** Tinggi · **Status:** TESTED di server dan dashboard lokal · **Bergantung pada:** T03-C, T01-C
- **Lingkup:** internal/tenant, internal/reporting
- **Diterima bila:** Dua cabang dan periode cocok. Akses yang dicabut langsung berhenti.
- **Risiko:** Naik hak sendiri
- **Uji:** SEC01, SEC04, V16

### T05 · Android offline dan printer
- **Deskripsi:** Expo, SQLite, antrean, pasang printer. Termasuk ingat saya, masuk pakai sidik jari, tab Sampah, dan kamera untuk absen foto muka.
- **Prioritas:** Tinggi · **Status:** PARTIAL. Penerima nota tanpa internet di server TESTED, bagian HP di Fase 8 · **Bergantung pada:** T04
- **Lingkup:** apps/mobile
- **Diterima bila:** Aplikasi ditutup paksa, antrean tetap ada dan tercatat sekali.
- **Risiko:** Data hilang di HP
- **Uji:** OFF01, OFF02, UX01, UX02 di perangkat

### T07-A · Kafe
- **Deskripsi:** Satu template: pesanan, dapur, bahan. Yang dihapus masuk Sampah, berlaku untuk semua T07.
- **Prioritas:** Sedang · **Status:** TESTED · **Bergantung pada:** T03, T06
- **Lingkup:** modul fnb
- **Diterima bila:** Bahan berkurang sekali per pesanan.
- **Risiko:** Tiket dapur ganda
- **Uji:** Contoh usaha/fnb

### T07-B · Laundry
- **Deskripsi:** Satu template: terima, proses, uang muka, ambil.
- **Prioritas:** Sedang · **Status:** TESTED · **Bergantung pada:** T03, T06
- **Lingkup:** modul work
- **Diterima bila:** 3,5 kg × Rp7.000 = Rp24.500, DP Rp10.000, sisa Rp14.500.
- **Risiko:** Status bayar tercampur status kerja
- **Uji:** Contoh usaha/work

### T07-C sampai T07-I · Tujuh kategori lain
- **Deskripsi:** Aturan khas booking, repair, rental, wholesale, production, project, dan digital di kamar masing-masing. Satu kategori satu tugas, isinya di [PETA_SERVER](PETA_SERVER.md).
- **Prioritas:** Sedang · **Status:** TESTED · **Bergantung pada:** T03
- **Lingkup:** internal/modules/industry
- **Diterima bila:** Contoh di `docs/blueprint-v2/usaha` lulus, dan uji kategori sebelumnya tetap lulus.
- **Risiko:** Jaminan, tagihan, atau bahan salah catat
- **Uji:** Contoh tiap usaha, ditambah aturan di `packages/data/src/uji-*.mjs`

### OPS-04 · Cadangan dan pemulihan
- **Deskripsi:** Cadangan terjadwal, uji pulih.
- **Prioritas:** Tinggi · **Status:** DEFERRED · **Bergantung pada:** T03
- **Lingkup:** infrastructure
- **Diterima bila:** Data pulih di lingkungan kosong dan jumlahnya cocok.
- **Risiko:** Cadangan tidak pernah dicoba
- **Uji:** OPS01 bagian pulih

## P3

### T06 · Paket, tagihan, dan hak
- **Deskripsi:** Katalog berversi, quote 15 menit, invoice, hak, penghentian, kunci fitur per paket, paket Khusus, dan Midtrans (D05). Aturan yang ditiru ada di `packages/data/src/langganan.ts` dan `uji-paket.mjs`. Add-on pertama brand_receipt.
- **Prioritas:** Sedang · **Status:** TESTED · **Bergantung pada:** T02
- **Lingkup:** internal/billing, admin
- **Diterima bila:** Dua checkout bersamaan hanya membuat satu invoice.
- **Risiko:** Hak diberikan tanpa bayar
- **Uji:** BILL01, V01 sampai V04, V12, V13

### T07-J · Harga bertingkat lebih dari satu
- **Deskripsi:** Permintaan pemilik 25 Des 2026. Satu barang boleh punya beberapa tingkat, tiap tingkat berisi minimal beli dan harga satuannya. Sekarang database, kontrak, dan formnya cuma punya satu tingkat.
- **Prioritas:** Tinggi · **Status:** TESTED · **Bergantung pada:** T07
- **Lingkup:** migrations, contracts, internal/product, packages/data, apps/dashboard
- **Diterima bila:** Mi goreng satuan 3.500, beli 3 satuannya 3.200, beli 5 satuannya 3.000. Beli 3 jadi 9.600, beli 4 jadi 12.800, beli 5 jadi 15.000. Tingkat yang lebih banyak harus lebih murah. Barang lama dengan satu tingkat tidak berubah harganya.
- **Risiko:** Harga di layar beda dengan server
- **Uji:** Contoh harga yang sama dijalankan di Go dan TypeScript

### T07-K · Scan barcode di tambah barang
- **Deskripsi:** Permintaan pemilik 25 Des 2026. Scanner langsung jalan tanpa klik kolom dulu, dan enak dipakai untuk banyak barang berurutan. Cuma di usaha yang barangnya punya barcode, daftarnya ditentukan lewat audit kategori.
- **Prioritas:** Tinggi · **Status:** TESTED · **Bergantung pada:** T07
- **Lingkup:** packages/data, apps/dashboard
- **Diterima bila:** Scan di mana saja pada layar Barang membuka barangnya kalau sudah ada, atau membuka tambah barang dengan barcode terisi kalau belum. Ketikan biasa tidak dianggap scan.
- **Risiko:** Ketikan orang terbaca sebagai barcode
- **Uji:** Scan cepat, ketikan biasa, barcode yang sudah dipakai

### T07-L · Isi otomatis pakai AI
- **Deskripsi:** Termasuk pengaturan meja, cukup ditulis "lantai 1 ada 10 meja, teras 6". Permintaan pemilik 25 Des 2026, dikerjakan di akhir Fase 5 sesudah planning diperbarui. Diawali audit form yang isiannya banyak. Orang mengetik atau bicara, bisa banyak barang sekaligus, lalu hasilnya diperiksa dulu sebelum disimpan. Pakai NVIDIA NIM dengan urutan model di [pendaftaran](../rancangan/pendaftaran.md).
- **Prioritas:** Tinggi · **Status:** IMPLEMENTED di server dan web, teruji dengan model tiruan. Model asli menunggu `NVIDIA_API_KEY` dari pemilik · **Bergantung pada:** T07-J
- **Lingkup:** internal/ai, contracts, apps/dashboard
- **Diterima bila:** Model yang gagal digantikan cadangannya. Kalau semuanya mati, orang diberi tahu dengan jelas dan tetap bisa isi manual. AI cuma mengembalikan isian form, tidak punya alat, dan tidak bisa menyimpan sendiri.
- **Risiko:** Disalahgunakan untuk hal lain, biaya bocor, harga salah baca
- **Uji:** Perintah tersembunyi, permintaan di luar form, jawaban rusak, batas pemakaian, semua model mati

### T07-M · Alur usaha yang bisa dipilih

- **Prioritas:** Tinggi · **Status:** TESTED di server dan web 25 Des 2026, aplikasi HP dengan data contoh. Rancangannya di [alur usaha](../rancangan/alur-usaha.md), keputusannya di [0011](../decisions/0011-alur-usaha.md) · **Bergantung pada:** Fase 5 selesai · **Dikerjakan:** sebelum Fase 6 (permintaan pemilik 25 Des 2026)
- **Masalahnya:** satu subkategori bisa punya beberapa alur. Contoh dari pemilik: kafe kebanyakan pesan dan bayar dulu di kasir, dapat nomor meja, lalu diantar atau diambil sendiri. Restoran pilih meja dulu, pesan, dimasak, diantar, bayar di akhir. Yang sekarang jadi baru satu alur per kategori.
- **Urutannya:** 1) jabarkan semua kategori dan subkategori, khusus alur usahanya, lalu tunjukkan ke pemilik. 2) Setelah disetujui, desain ulang alurnya. 3) Baru dibuat.
- **Selesai bila:** waktu daftar, sesudah memilih kategori dan subkategori, pemilik memilih alur usahanya. Alurnya bisa diganti lagi di pengaturan tanpa merusak pesanan yang masih jalan. Tiap alur terpisah, jadi yang satu rusak tidak menjalar ke alur, modul, atau kategori lain. Uang, stok, dan laporan tetap cocok di semua alur.

### T07-N · Area meja

- **Prioritas:** Sedang · **Status:** TESTED di server dan web · **Bergantung pada:** T07-A (permintaan pemilik 25 Des 2026)
- **Selesai bila:** tiap cabang punya area sendiri (lantai, teras, ruangan) berisi nomor meja. Semua area diisi di satu layar dan disimpan sekali, tidak satu-satu. Nomor meja tetap walau area lain ditambah. Area ikut tercatat di pesanan dan kelihatan di dapur. Bisa juga diisi lewat T07-L.

### ADM-02 · Tampilan admin dengan data contoh
- **Deskripsi:** Layar admin di alamat sendiri sesuai [rancangan admin](../rancangan/admin.md). Data contoh di browser, belum ada server.
- **Prioritas:** Tinggi · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** —
- **Lingkup:** apps/admin
- **Diterima bila:** Semua pengaturan di rancangan bisa diubah dari layar, dicatat, dan bisa dikembalikan ke versi sebelumnya.
- **Risiko:** Satu akun admin dibajak berdampak ke semua usaha
- **Uji:** Alur tiap menu, izin tim ditolak, ukuran layar

### ADM-03 · Fitur tambahan, perangkat, dan pendapatan di admin
- **Deskripsi:** Atur, jual, dan pantau fitur tambahan serta perangkat sesuai [hak fitur](../blueprint-v2/bisnis/03-hak.md) dan [aturan mesin](../blueprint-v2/data/README.md).
- **Prioritas:** Tinggi · **Status:** MOCK_IMPLEMENTED · **Bergantung pada:** ADM-02
- **Lingkup:** apps/admin, packages/data
- **Diterima bila:** Fitur cuma didapat setelah lunas atau dikasih dengan alasan, kuota tidak bisa minus, dan uang balik menarik haknya.
- **Risiko:** Hak diberikan tanpa bayar
- **Uji:** uji-admin dan layar yang diubah

### ADM-01 · Aplikasi admin
- **Deskripsi:** Origin terpisah, peran tim, kategori, paket, audit. Semua yang bisa dihapus masuk Sampah.
- **Prioritas:** Sedang · **Status:** TESTED · **Bergantung pada:** T06, T01-C
- **Lingkup:** apps/admin, cmd/admin, cmd/backup, internal/backoffice, internal/settings, halaman artikel di apps/web
- **Diterima bila:** Tim tidak bisa membuka data jualan tanpa akses bantuan.
- **Risiko:** Akun admin dibajak
- **Uji:** SEC06

### T06-P · Fitur sendiri sebelum Fase 8
- **Deskripsi:** Sebelas fitur di [rencana fitur](../rancangan/rencana-fitur-sebelum-fase-8.md), ditambah Tambahan 1 cabang.
- **Prioritas:** Tinggi · **Status:** TESTED · **Bergantung pada:** T06, T07
- **Lingkup:** internal/commission, payroll, orders, purchasing, support, billing
- **Diterima bila:** Uji server dan tampilannya lolos, dan hitungan web, aplikasi, admin, serta server sama.
- **Risiko:** Halaman tanpa akun dibanjiri, komisi atau gaji terbayar dua kali
- **Uji:** Uji integrasi tiap fitur dan `uji-*.mjs`

### T06-Q · Tambahan yang bisa diatur, uang balik, alat kasir, dan Khusus
- **Deskripsi:** Semua isi [rencana uang, alat, dan Khusus](../rancangan/rencana-uang-alat-khusus.md).
- **Prioritas:** Tinggi · **Status:** TESTED di server dan data contoh. Foto laporan, refund otomatis, dan kabar keluar DEFERRED ke Fase 9 · **Bergantung pada:** T06, ADM-01
- **Lingkup:** internal/billing, backoffice, hardware, ai, layar dashboard, aplikasi, admin, web
- **Diterima bila:** Uang balik tidak bisa keluar tanpa keputusan orang, jumlahnya tidak bisa lewat dari yang dibayar, dan yang sudah dibeli tidak berubah waktu admin mengganti isinya.
- **Risiko:** Uang terkirim dua kali, rekening bocor
- **Uji:** `refunds_test`, `hardware_test`, `custom_test`, `flexible_addon_test`, `uji-paket.mjs`, `uji-admin.mjs`, `uji-bayar-semua.mjs`

## P4

### T08 · Pembayaran pedagang (sandbox)
- **Deskripsi:** Intent, webhook, pencocokan.
- **Prioritas:** Sedang · **Status:** DEFERRED · **Bergantung pada:** T03, T06, pilihan penyedia
- **Lingkup:** internal/payments
- **Diterima bila:** Webhook dobel atau salah nominal tidak membuat lunas palsu.
- **Risiko:** Uang salah catat
- **Uji:** SEC05, V05, V06, V14

### T09 · Pengiriman
- **Deskripsi:** Manual dulu, lalu ongkir dan pelacakan.
- **Prioritas:** Rendah · **Status:** DEFERRED · **Bergantung pada:** T06, T07
- **Lingkup:** internal/shipping
- **Diterima bila:** Alur manual tetap jalan kalau kurir gagal.
- **Risiko:** Pesan kurir dua kali
- **Uji:** V07, V15

### T10 · Kuota, AI, dan WhatsApp
- **Deskripsi:** Dompet kuota, draf pesan, kirim dengan izin.
- **Prioritas:** Rendah · **Status:** DEFERRED · **Bergantung pada:** T06, T09
- **Lingkup:** internal/quota, internal/ai
- **Diterima bila:** Kuota terakhir hanya terpakai sekali.
- **Risiko:** Perintah tersembunyi di catatan pelanggan
- **Uji:** V08 sampai V11, V18

## P5

### T11 · Uji pilot dan kapasitas
- **Deskripsi:** Uji beban, pulih, tinjauan keamanan.
- **Prioritas:** Tinggi · **Status:** NOT_STARTED · **Bergantung pada:** T04, T05, T06
- **Lingkup:** seluruh sistem
- **Diterima bila:** Semua gerbang v2 docs/17 punya bukti.
- **Risiko:** Klaim tanpa ukuran
- **Uji:** OPS01
