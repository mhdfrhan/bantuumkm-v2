# 13 · Visual, gerak dan bahasa
Gunakan komponen konsisten, ruang kosong cukup, satu tindakan utama per layar dan detail lanjutan yang dapat dibuka saat perlu. Jangan sembunyikan biaya, risiko atau hasil pembayaran.

## Token awal
- Logo [BantuUMKM](../assets/logo/BantuUMKM-Logo.svg) dan [ikon](../assets/logo/BantuUMKM-Ikon.svg). Hijau utama #005C3D dengan teks putih. Aksen #13E886 dengan teks gelap. Hindari teks putih pada aksen.
- Latar #F6F8F7, kartu #FFFFFF, teks #14261F, sekunder #476057, bahaya #B42318. Dukung ikon dan label selain warna.
- Font usulan Plus Jakarta Sans atau sistem. Isi 16 px/sp, judul 20–28, angka pembayaran 28–36, angka tabel lebar tetap. Jarak 4/8/12/16/24/32, sudut 12–16. Target sentuh minimal 44 CSS px di web dan 48 dp di Android.
- Target WCAG 2.2 AA. Kontras teks biasa ≥4,5:1, teks besar ≥3:1. Uji fokus terlihat, urutan tab, label pembaca layar, zoom 200%, teks membesar, dan status yang diumumkan tanpa memindah fokus.

## Gerakan
Tekan 80–120 ms, pindah tab 140–180 ms, panel 180–240 ms dengan perlambatan akhir. Prioritaskan opacity dan transform. Pakai animasi native/UI thread di mobile bila sesuai. Jangan animasikan tata letak daftar panjang atau menunda input sampai animasi selesai. Hentikan animasi di latar belakang. Jika pengaturan kurangi gerak aktif, hilangkan perpindahan, shimmer dan efek perayaan. Saat frame turun, matikan dekorasi dahulu.

## Kamus antarmuka
| Istilah internal | Teks pengguna |
|---|---|
| Inventory | Stok barang |
| Stock opname | Hitung stok fisik |
| HPP | Modal barang yang terjual |
| Margin kotor | Persentase laba kotor |
| Piutang | Pelanggan belum bayar |
| Utang usaha | Tagihan yang harus dibayar |
| Rekonsiliasi | Cocokkan catatan dan uang |
| Void / refund | Batalkan transaksi / Kembalikan uang |
| Tenant / role | Ruang usaha / Hak akses |
| Sync pending | Belum terkirim ke server |

Pesan menyebut apa yang terjadi dan tindakan berikutnya. Gunakan “Belum ada barang. Tambah barang pertama.”, “Tersimpan di HP. Akan dikirim saat internet kembali.”, atau “Pembayaran belum terkonfirmasi. Cek status sebelum menagih lagi.” Jangan menampilkan kode teknis sebagai pesan utama. Format Rp12.500, 0,25 kg, 22 Des 2026 dan waktu dengan zona outlet. Bedakan angka nol dari data belum tersedia.
