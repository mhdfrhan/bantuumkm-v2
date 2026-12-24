# Jasa reservasi · booking

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Pilih layanan → Cari slot → Tahan sementara → Konfirmasi → Hadir → Selesai

**Menu kerja** — Jadwal · Antrean · Layanan · Lainnya

**Termasuk** — Kalender internal, walk-in, durasi, staf dan kapasitas.

**Pilihan tanpa biaya tambahan** — Jeda antarjadwal, daftar tunggu, DP, pembatalan dan penjadwalan ulang.

**Data yang diperlukan** — Layanan, sumber daya, waktu mulai/akhir, durasi jeda, zona outlet.

Resepsionis menahan slot dengan batas waktu. Kunci sumber daya dan rentang waktu secara transaksional. Pelaksana melihat tugas sendiri. Bila batal atau lewat batas, lepaskan slot dan tinjau uang muka.

**Contoh lintas layar** — Layanan 09.00–09.30 dan jeda 10 menit memakai kursi sampai 09.40. Dua konfirmasi bersamaan hanya satu berhasil. Pindah jadwal mengamankan slot baru sebelum melepaskan yang lama.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Barbershop · barber

- **Penyesuaian alur** — Pilih barber, antre langsung atau pesan jam. Gabungkan potong dan cuci.
- **Dasar harga** — sesi, layanan.
- **Add-on relevan** — Reservasi online (booking_online) · Komisi otomatis (commission).
- **Uji penerimaan** — Satu barber tidak bisa menerima dua pelanggan bersamaan.

### Salon & spa · salon

- **Penyesuaian alur** — Gabungkan terapis, ruang, durasi dan bahan.
- **Dasar harga** — layanan, paket.
- **Add-on relevan** — Paket kunjungan (service_plan) · Reservasi online (booking_online).
- **Uji penerimaan** — Terapis bebas namun ruangan penuh tidak boleh dikonfirmasi.

### Studio foto atau musik · studio

- **Penyesuaian alur** — Pilih ruangan, jam, alat tambahan dan jeda persiapan.
- **Dasar harga** — jam, sesi.
- **Add-on relevan** — Reservasi online (booking_online) · Pembayaran otomatis (pay_auto).
- **Uji penerimaan** — Waktu tambahan ditolak jika masuk waktu booking berikutnya.

### Lapangan olahraga · sport

- **Penyesuaian alur** — Tetapkan lapangan dan tarif menurut jam ramai.
- **Dasar harga** — jam, lapangan.
- **Add-on relevan** — Reservasi online (booking_online) · Pembayaran otomatis (pay_auto).
- **Uji penerimaan** — Dua lapangan boleh digunakan bersamaan. Tarif per slot mengikuti waktunya.

### Grooming hewan · groom

- **Penyesuaian alur** — Pilih ukuran hewan, groomer, catatan dan jadwal ambil.
- **Dasar harga** — sesi.
- **Add-on relevan** — Reservasi online (booking_online) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — Pesanan grooming tidak mengurangi stok pakan.

### Kursus dan kelas · course

- **Penyesuaian alur** — Atur kapasitas kelas, paket pertemuan dan kehadiran.
- **Dasar harga** — pertemuan, paket.
- **Add-on relevan** — Paket kunjungan (service_plan) · Reservasi online (booking_online).
- **Uji penerimaan** — Kursi terakhir hanya bisa diklaim satu orang. Absen ganda tidak mengurangi dua sesi.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
