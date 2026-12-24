# Penyewaan aset · rental

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Cek ketersediaan → Reservasi → Serah keluar → Dipakai → Dikembalikan → Periksa → Tutup

**Menu kerja** — Kalender · Keluar · Kembali · Lainnya

**Termasuk** — Unit aset, tarif waktu, kondisi, jaminan dan pengembalian.

**Pilihan tanpa biaya tambahan** — Denda, perpanjangan, perawatan, paket aksesori.

**Data yang diperlukan** — ID aset, durasi, tarif, aturan terlambat, deposit, bukti kondisi.

Petugas mengunci unit untuk rentang sewa. Deposit dicatat sebagai titipan. Penahanan sebagian perlu alasan dan persetujuan. Unit rusak pindah ke perawatan. Jangan mengurangi aset seperti barang jual.

**Contoh lintas layar** — Kamera dua hari × Rp150.000 + deposit Rp500.000 menghasilkan penerimaan Rp800.000, jasa Rp300.000. Pengembalian normal mengembalikan Rp500.000.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Rental motor & mobil · vehicle

- **Penyesuaian alur** — Pilih unit, jarak tempuh, bahan bakar dan jam kembali.
- **Dasar harga** — jam, hari.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Pembayaran otomatis (pay_auto).
- **Uji penerimaan** — Jangan izinkan perpanjangan yang bentrok reservasi lain.

### Kamera & lensa · camera

- **Penyesuaian alur** — Pilih nomor seri dan cek baterai serta aksesori.
- **Dasar harga** — unit per hari.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — Lensa belum kembali menahan penutupan paket.

### Alat camping · camp

- **Penyesuaian alur** — Tentukan paket tenda, jumlah pasak dan waktu pengeringan.
- **Dasar harga** — paket, malam.
- **Add-on relevan** — Kurir terhubung (delivery) · Dokumen usaha khusus (documents).
- **Uji penerimaan** — Tenda basah belum tersedia sampai selesai dikeringkan.

### Alat pesta · event

- **Penyesuaian alur** — Sewa berdasarkan jumlah, jadwal kirim, pasang dan bongkar.
- **Dasar harga** — unit, acara.
- **Add-on relevan** — Kurir terhubung (delivery) · Dokumen usaha khusus (documents).
- **Uji penerimaan** — 90 dari 100 kursi kembali, 10 tetap tercatat di luar.

### Kostum · costume

- **Penyesuaian alur** — Ukuran, jadwal pas, perlengkapan, jadwal cuci setelah kembali.
- **Dasar harga** — set, hari.
- **Add-on relevan** — Pesan WhatsApp otomatis (wa_auto) · Dokumen usaha khusus (documents).
- **Uji penerimaan** — Baju yang sedang dicuci tidak bisa diserahkan.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
