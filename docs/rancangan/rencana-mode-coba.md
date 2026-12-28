# Rencana mode coba: usaha contoh buat pengunjung
> 28 Des 2026, permintaan pemilik. Pengunjung butuh melihat-lihat data contoh walau sistemnya sudah online. Isinya bisa dilihat, ditambah, dan diubah, tapi cuma di perangkat orang itu.

## Caranya
Dashboard yang sama ditayangkan sekali lagi di `coba.bantuumkm.id`, dengan sumber data `contoh` yang sudah ada sejak awal. Isinya sepuluh usaha contoh, satu tiap kategori.

| Hal | Aturannya |
|---|---|
| Tempat data | Penyimpanan browser di alamat `coba`. Browser memisahkannya dari `app`, jadi tidak tercampur dengan usaha asli |
| Sambungan ke server | Tidak ada. Layanannya tidak tersambung ke API dan database, dan browser dilarang mengirim ke alamat lain (`connect-src 'self'`) |
| Masuk dan daftar | Tidak ada. Pengunjung cuma memilih usaha contoh atau salah satu jenis usaha, supaya orang tidak mengira sudah punya akun atau mengetik kata sandi aslinya |
| Tanda di layar | Selalu tertulis mode coba dan datanya cuma di perangkat ini |
| Dashboard asli | Tetap tanpa data contoh. Aturan "jangan merilis `app` dengan sumber contoh" tetap berlaku |
| Mesin pencari | Tidak ikut dicari |

## Yang dibuat
1. Kemasan `coba` di pemasang server, alamat `coba` di Caddy, dan ujinya di GitHub.
2. Layar pilih usaha contoh dan tanda mode coba di dashboard.
3. Pilihan usaha contoh langsung di halaman masuk `app`, sama seperti di lokal. Dashboard asli cuma membawa namanya, isinya dibuka di alamat `coba`.
4. Semua kategori dan jenis usaha bisa dibuka tanpa mendaftar. Isinya kosong, menunya sesuai jenisnya.
5. Tautan "Coba usaha contoh" di situs dan layar pendaftaran yang tertutup.
6. Pemilik menambah satu catatan DNS `coba`.

## Yang diketahui
- Harganya memakai harga bawaan. Kalau tim mengubah harga di admin, mode coba belum ikut berubah sampai dipasang ulang.
- AI, pembayaran, dan pesan di mode coba cuma contoh.
- Aplikasi HP menyusul sebelum aplikasinya dibagikan. Sekarang sumber datanya dipilih waktu aplikasinya dibuat, jadi perlu pemilih di dalam aplikasi.
