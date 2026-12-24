# Bengkel & perbaikan · repair

[Indeks](../README.md) · [Katalog add-on](../bisnis/01-addon.md) · [Aturan status](../implementasi/02-state.md)

## Alur dasar

Terima → Periksa → Ajukan biaya → Disetujui → Perbaiki → Uji → Serahkan

**Menu kerja** — Pekerjaan · Suku cadang · Riwayat · Lainnya

**Termasuk** — Tiket servis, estimasi berversi, persetujuan, teknisi, komponen, jasa dan garansi.

**Pilihan tanpa biaya tambahan** — Foto kondisi, daftar pemeriksaan, nomor seri, servis berkala.

**Data yang diperlukan** — Kode aset, keluhan, estimasi, versi persetujuan, bagian yang dipakai, hasil uji.

Teknisi mengusulkan pekerjaan. Pelanggan menyetujui versi dan nominal. Perubahan nilai butuh persetujuan baru. Komponen keluar saat dipasang. Bila ditolak tagih hanya biaya pemeriksaan yang telah disetujui.

**Contoh lintas layar** — Oli Rp55.000 + busi Rp25.000 + jasa Rp45.000 = Rp125.000. Satu nota, dua mutasi suku cadang. Klaim garansi menaut ke servis asal.

## Pilih satu subkategori awal

Setiap subkategori mewarisi fitur utama dan kontrol akses di atas. Aktifkan opsi yang dibutuhkan sesuai jawaban saat pendaftaran. Saran pembelian hanya muncul di halaman pemilik setelah cek prasyarat. Kode dalam kurung adalah SKU stabil.

### Bengkel motor · moto

- **Penyesuaian alur** — Catat kendaraan, kilometer dan bagian yang diganti.
- **Dasar harga** — jasa, pcs.
- **Add-on relevan** — Komisi otomatis (commission) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — Busi batal dipasang dilepas dari reservasi stok.

### Bengkel mobil · car

- **Penyesuaian alur** — Buat daftar pemeriksaan per bagian, jam teknisi dan persetujuan tambahan.
- **Dasar harga** — jam kerja, unit.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Komisi otomatis (commission).
- **Uji penerimaan** — Tambahan komponen mengubah estimasi, blok pemasangan sampai disetujui.

### Servis HP · phone

- **Penyesuaian alur** — Kode perangkat, kondisi layar, aksesori masuk. Jangan simpan PIN pelanggan.
- **Dasar harga** — jasa, komponen.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Pesan WhatsApp otomatis (wa_auto).
- **Uji penerimaan** — Nomor seri tidak muncul pada daftar publik atau pesan massal.

### Servis laptop dan komputer · computer

- **Penyesuaian alur** — Catat adaptor, izin tindakan pada data, hasil pengujian.
- **Dasar harga** — pekerjaan, jam.
- **Add-on relevan** — Dokumen usaha khusus (documents) · Pembayaran otomatis (pay_auto).
- **Uji penerimaan** — Tanpa persetujuan pemilik, tindakan penghapusan data ditahan.

### Servis elektronik rumah · appliance

- **Penyesuaian alur** — Jadwal kunjungan, hasil pemeriksaan dan biaya transport.
- **Dasar harga** — kunjungan, komponen.
- **Add-on relevan** — Pesan WhatsApp otomatis (wa_auto) · Dokumen usaha khusus (documents).
- **Uji penerimaan** — Biaya kunjungan yang disetujui tetap terpisah dari suku cadang.

## Ketika ada kendala

Jika prasyarat belum aktif, tampilkan pengaturan hanya kepada pemilik. Jika modul tidak tersedia, pertahankan proses dasar. Uji tambahan dengan akun petugas tanpa izin harga, dua outlet dan pengiriman ulang aksi yang sama. Ikuti aturan keuangan, koreksi dan pembatalan di dokumen 08 serta tabel status.
