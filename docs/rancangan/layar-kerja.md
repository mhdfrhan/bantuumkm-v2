# Layar kerja tiap jenis usaha
Diperbarui 23 Des 2026. Acuannya [Blueprint v2 usaha](../blueprint-v2/usaha/). Kodenya di `apps/dashboard/halaman/kerja`, dipilih menurut pola usaha di `halaman/index.tsx`.

**Aturan:** layar mengikuti cara kerja usahanya. Gaya boleh sama, susunan dan urutan kerja tidak. `Papan` umum hanya cadangan untuk pola yang belum punya layar.

| Pola | Layar utama | Urutan kerja | Yang ditahan | Beranda menyorot |
|---|---|---|---|---|
| Toko | Kasir | Pilih barang, bayar | Stok kurang | Uang masuk |
| Kuliner | Denah meja, layar dapur | Pilih meja, kirim ke dapur, antar, bayar | Tutup meja sebelum lunas | Meja terisi |
| Terima dan ambil | Loket timbang, rak proses, rak ambil | Timbang, beri nomor, proses, serahkan | Ambil sebelum lunas | Cucian yang janji hari ini |
| Janji temu | Kalender petugas, antrean | Janji atau nomor, panggil, selesai, bayar | Jam petugas bentrok | Yang datang berikutnya |
| Servis | Papan "nunggu apa", lembar servis | Cek, rincian biaya, kata pelanggan, kerjakan, serahkan | Kerja sebelum pelanggan setuju | Kendaraan yang menunggu |
| Sewa | Kalender unit, keluar, kembali | Pesan, bayar dan jaminan, keluar, cek kondisi, denda | Unit bentrok, balik sebelum lunas | Keluar dan balik hari ini |
| Grosir | Pesanan toko, kirim, tagihan | Siapkan, kirim sebagian, diterima, tagih | Lewat batas utang | Tagihan jatuh tempo |
| Produksi | Rencana resep, tahap, hasil | Cek bahan, bikin, hitung bagus dan rusak, masuk stok | Bahan kurang | Bahan dan rencana |
| Proyek | Nego, tugas, termin | Penawaran, setuju, kerjakan, revisi, termin | Tutup sebelum lunas | Tenggat terdekat |
| Digital | Loket cepat, diproses | Nomor, nominal, terima uang, pastikan hasil | Kirim ulang saat status belum pasti | Yang masih diproses |

## Ukuran layar
Tablet acuan: Advan A10, 10,1 inci, 1280×800, Android 14. Ukuran yang dipakai menguji: 1280×690, 1280×800, 962×520, 1024×700, 800×1150, 601×870, lalu HP 360 dan 320. Ukuran 962 dan 601 itu perkiraan kalau browser tablet memakai skala layar yang lebih besar. Angka sebenarnya dicek di tablet asli.
- Tombol dan kotak jadwal minimal 44 piksel.
- Tombol kirim dan bayar selalu terlihat, hanya daftar isi keranjang yang bergulir.
- Kalender sewa 7 hari di bawah lebar 1440, 14 hari di atasnya.

## Layar ikut alur usahanya (25 Des 2026)
- Kategori menentukan bentuk layarnya, [alur usaha](alur-usaha.md) menentukan tahap, isian, dan waktu bayarnya.
- Kolom uang muka dimulai **kosong**, supaya tidak kecatat lunas karena langsung ditekan. Kolom pelunasan tetap terisi sisanya.
- Harga yang disebut waktu menerima servis ikut terbawa ke rincian biaya. Tombol setuju baru bisa dipakai kalau harganya ada.
- Centang memakai satu komponen: `Centang` di `packages/ui` untuk web dan di `src/ui/pilihan.tsx` untuk aplikasi. Hijaunya mengembang, lalu centangnya tergambar. Seluruh barisnya bisa ditekan, dan geraknya mati kalau perangkatnya diatur tanpa animasi.
