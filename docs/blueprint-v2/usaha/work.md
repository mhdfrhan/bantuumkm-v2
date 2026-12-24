# Jasa pengerjaan · work

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Terima barang → Hitung tarif → Konfirmasi → Kerjakan → Periksa → Siap diambil → Serahkan

**Menu kerja** — Pesanan · Proses · Siap diambil · Lainnya

**Termasuk** — Tiket, layanan, tarif minimum, tenggat, DP, pelunasan dan bukti pengambilan.

**Pilihan tanpa biaya tambahan** — Foto kondisi, penanggung jawab, antar-jemput manual, tarif ekspres.

**Data yang diperlukan** — Nomor order, jenis barang, satuan, kondisi, janji selesai, pembayaran awal.

Penerima mencatat jumlah dan tanda pengenal. Pelaksana memperbarui progres. Kasir mencocokkan bukti dan sisa bayar sebelum serah terima. Hubungkan satu order dengan satu tagihan aktif, jangan buat penjualan kedua saat pelunasan.

**Contoh lintas layar** — Cuci 3,5 kg × Rp7.000, total Rp24.500. Kas awal menerima DP Rp10.000. Ketika siap, sisa Rp14.500. Setelah lunas, penerima mengonfirmasi nomor tiket. Cetak ulang tidak mengubah status.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Laundry kiloan · laundry

- **Penyesuaian alur** — Timbang bersih, tampilkan minimum, urutkan cuci, kering, setrika, kemas.
- **Dasar harga** — kg, layanan.
- **Add-on relevan** — Koneksi timbangan (scale_link) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — 2,2 kg dengan minimum 3 kg ditagih 3 kg. Simpan keduanya pada nota.

### Laundry satuan · laundry_item

- **Penyesuaian alur** — Identifikasi setiap kain, label tiket, catat perlakuan khusus.
- **Dasar harga** — pcs, set.
- **Add-on relevan** — Pesan WhatsApp otomatis (wa_auto) · Paket kunjungan (service_plan).
- **Uji penerimaan** — Tiga item masuk, satu tertinggal. Jangan tandai semua diserahkan.

### Cuci sepatu dan tas · shoes

- **Penyesuaian alur** — Catat material, kerusakan awal dan foto atas izin.
- **Dasar harga** — pasang, tas.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Kurir terhubung (delivery).
- **Uji penerimaan** — Sepasang sepatu menjadi satu jasa, akses foto dibatasi petugas.

### Percetakan dan fotokopi · print

- **Penyesuaian alur** — Pilih ukuran, sisi, tinta, bahan, finishing dan persetujuan desain.
- **Dasar harga** — lembar, sisi, m².
- **Add-on relevan** — Dokumen usaha khusus (documents) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — Banner 2 × 3 m dengan tarif Rp25.000/m² menjadi Rp150.000 sebelum finishing.

### Penjahit dan permak · tailor

- **Penyesuaian alur** — Catat ukuran yang perlu, jenis perubahan, jadwal pas dan koreksi.
- **Dasar harga** — potong, jasa.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — Ubah ukuran pesanan berikutnya tanpa mengubah ukuran order selesai.

### Cuci kendaraan · wash

- **Penyesuaian alur** — Pilih kelas kendaraan, paket, jalur cuci dan antrean.
- **Dasar harga** — kendaraan, paket.
- **Add-on relevan** — Komisi otomatis (commission) · Paket kunjungan (service_plan).
- **Uji penerimaan** — Mobil dan motor menggunakan tarif masing-masing. Antrean tidak mengekspos kontak.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
