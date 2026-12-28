# Rencana usaha contoh buat pengunjung
> 28 Des 2026, permintaan pemilik. Pengunjung, termasuk calon partner pembayaran, bisa melihat-lihat data contoh walau sistemnya sudah online. Isinya bisa ditambah dan diubah, tapi cuma di perangkat orang itu. **Tanpa alamat baru:** semuanya di `app.bantuumkm.id`, sama seperti di lokal.

## Caranya
1. Di halaman masuk ada pilihan sepuluh usaha contoh dan tombol "Pilih jenis usaha lain" buat semua kategori.
2. Memilih salah satu membuka `/contoh`. Caddy menaruh penanda di browser, lalu mengantar ke dashboard versi data contoh di alamat yang sama.
3. Keluar, atau menutup browser, mengembalikan orangnya ke dashboard asli.

| Hal | Aturannya |
|---|---|
| Tempat data | Penyimpanan browser (`bantuumkm-contoh`) |
| Sambungan ke server | Tidak ada. Layanannya tidak tersambung ke API dan database, dan browser dilarang mengirim ke alamat lain (`connect-src 'self'`) |
| Mengisi akun | Tidak ada, supaya orang tidak mengira sudah terdaftar atau mengetik kata sandi aslinya |
| Undangan, daftar, lupa sandi | Selalu ke dashboard asli, walau orangnya lagi melihat usaha contoh |
| Dashboard asli | Cuma membawa nama usaha contohnya, bukan isinya |
| Tanda di layar | Selalu tertulis ini usaha contoh |

## Yang diketahui
- Harganya memakai harga bawaan. Kalau tim mengubah harga di admin, usaha contoh ikut berubah sesudah dipasang ulang.
- AI, pembayaran, dan pesan di usaha contoh cuma contoh.
- Usaha dari "Pilih jenis usaha lain" isinya kosong, menunya sesuai jenisnya.
- Aplikasi HP menyusul sebelum aplikasinya dibagikan.
