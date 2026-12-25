# 0016 · UMKM masuk tanpa autentikator
Status: berlaku. Tanggal: 25 Des 2026. Mengganti bagian kode keamanan di 0003, 0006, 0007, 0008, 0012, dan syarat MFA pemilik di Blueprint v2.

## Pilihan
- Orang UMKM cukup nomor WA dan kata sandi. Autentikator, kode enam angka, dan kode cadangan dihapus dari server, web, dan aplikasi. Alasannya dari pemilik: penggunanya banyak yang tidak terbiasa.
- Tim admin BantuUMKM tetap wajib autentikator.
- Yang tetap menjaga: batas salah kata sandi, izin tiap peran, pemisahan data antar usaha, catatan aktivitas, dan sesi yang bisa dimatikan.

## Risiko
Orang yang tahu kata sandi pemilik bisa membuka karyawan, laporan, dan tagihan. Uang tidak bisa ditarik dari sana.

## Cara mundur
Tabel `identity.factors` dan `identity.backup_codes` dibiarkan, belum dihapus. Kodenya dikembalikan dari riwayat Git.
