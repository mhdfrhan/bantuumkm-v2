# Serah terima pengujian BantuUMKM, 31 Desember 2026

**Sudah dilanjutkan dan selesai 31 Des 2026, 14.04.** Yang di bawah ini keadaan sebelum dilanjutkan. Posisi terbaru di [UJI_MENYELURUH](UJI_MENYELURUH.md), urutan kerjanya di [JURNAL_UJI_LANJUTAN](JURNAL_UJI_LANJUTAN.md).

Rekonstruksi dari [daftar uji](UJI_MENYELURUH.md), riwayat Claude Code sesi `d66f8f1b-4305-438d-bd14-7064c1586f21` dan hasil lokal di `D:\Herd\bantuumkm\uji-sementara`. Jam dalam WIB. Pemeriksaan ini membaca bukti yang ada tanpa menjalankan ulang tes.

## Posisi saat sesi terputus

- 12.17. Daftar uji mencatat 525 dari 535 baris lolos di sedikitnya satu tempat, TA10 gagal sebelum perbaikan, TA9 belum dinilai, 8 terhalang. Sebanyak 421 baris belum dicoba langsung di Android. Angka ini tumpang tindih dengan hitungan utama.
- 12.20–12.21. Claude menyesuaikan tabel Paket di dashboard untuk layar sempit dan melaporkan halaman itu sudah pas. Claude menyebut tampilan aplikasi kafe dan bengkel di 360 rapi. Ia membuka gambar laundry dan barbershop sebelum sesi berakhir pukul 12.21.57.
- Sampai 12.32. Proses latar menghasilkan bukti tambahan. Hasil potret perlu diperiksa sebelum mengubah status menjadi lolos.

## Selesai menurut daftar uji

Langkah 1–6 dan 9 mencakup perbaikan awal, papan ketik, tombol kembali, sidik jari, PIN, simulasi notifikasi, dua build emulator pukul 12.04 dan 42 kombinasi alur untuk 21 jenis usaha. Pengiriman notifikasi melalui Google ke perangkat asli masih perlu dicek.

## Urutan lanjut

1. Langkah 7. Web 360 selesai untuk 10 usaha. Web 320 menghasilkan 99 pemeriksaan menu pada kelontong, kafe, bengkel motor, grosir dan laundry. Kelima log `tmp/s-*-320.txt` hanya memuat jumlah menu. Berkas `k/um/sp-kelontong-320.json` yang sempat hilang tersedia sejak 12.22.50. Buat ulang lembar visual dengan `lembar_web.py` dan tinjau hasilnya. Lengkapi 320 untuk barber, camera, bread, clean, pulsa, lalu 1280 untuk semua usaha.
2. Langkah 8. Periksa gambar asli di `alat/k/hp`. Ada 193/193 gambar 360 untuk 9 usaha, 68/68 gambar 430 untuk kafe, bengkel dan grosir. Mode huruf besar memakai 361 dan skala 1,3 untuk kafe, laundry, bengkel dan grosir. Hanya 88/90 gambar tersedia. Ambil ulang `kafe-bantuan-361.png` dan `kafe-notifikasi-361.png` setelah kegagalan membaca tangkapan emulator. Lembar `L-*` bisa tertimpa antarukuran. Periksa TA9 dan TA10 termasuk nama barang panjang di Riwayat dan pastikan skala maksimum sesuai perangkat.
3. Langkah 10. Log `tmp/penuh-0.txt`, `penuh-1.txt`, `penuh-2.txt` mencatat 99 + 99 + 98 lolos. Ulangi `TestFloodStaysWithItsSender` saat beban rendah dan periksa penyebab jika masih gagal. Dugaan beban komputer belum terbukti.
4. Cek kartu “Mulai dari sini” di Beranda web. Di aplikasi langkah yang sudah dikerjakan dilaporkan menghilang.
5. Catat kendala AK7, M-ABSEN-1/2, M-CABAN-3, M-KASIR-5/8, NO23 dan RA3. Siapkan perangkat, printer, waktu pengamatan dan keputusan fitur jatuh tempo bon. Selesaikan langkah 11 setelah memperbarui bukti.

Catat setiap langkah dengan waktu, perangkat, jenis usaha, nomor uji, hasil dan lokasi bukti. Ikuti mekanisme pembaruan daftar uji yang dibuat skrip. Periksa perubahan lokal sebelum melanjutkan karena commit terbaru mendahului sesi ini.
