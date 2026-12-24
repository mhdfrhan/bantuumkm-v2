# 14 · Kecepatan, aksesibilitas dan SEO
Angka di bawah adalah target pengujian awal. Uji build produksi, koneksi lambat, perangkat fisik kelas bawah dan perangkat kasir pelanggan. Catat tipe perangkat, versi aplikasi, ukuran katalog dan kondisi jaringan.

## Anggaran pengalaman
| Area | Target awal | Cara menjaga |
|---|---|---|
| Web publik | p75 LCP ≤2,5 dtk, INP ≤200 ms, CLS ≤0,1 per jenis perangkat | Render statis/server, ukuran gambar tetap, optimasi font dan gambar, tunda elemen di luar layar |
| Kasir | p95 sentuh → keranjang terlihat ≤100 ms, pencarian lokal ≤150 ms untuk 10.000 varian | Indeks lokal, daftar virtual, gambar mini, hindari render ulang seluruh katalog |
| Animasi | Target 60 fps di layar 60 Hz, anggaran sekitar 16,7 ms/frame | Profil frame ponsel rendah, tanpa blur berat, mode kurangi gerak |
| API | p95 baca ≤250 ms, buat penjualan ≤500 ms di sisi server dalam beban 15 | Ukur p99, pool, lock, query lambat dan kegagalan. Pisahkan latensi provider |

Uji lebar 320, 360, 768, 1024 dan 1440 px, potret/lanskap, Android RAM 3 GB sebagai contoh awal, tablet kasir dan browser desktop. Jalankan transaksi berulang selama satu shift. Catat lag, pertumbuhan memori dan kebocoran event listener. Tidak ada jaminan semua perangkat sebelum matriks uji lulus.

## SEO per jenis halaman
- Publik: /, /harga, /solusi/kelontong, /solusi/kafe dan /bantuan sesuai fitur tersedia. Satu H1, judul/deskripsi unik, canonical, lang=id, tautan internal, sitemap hanya URL publik kanonik, Open Graph dan alt yang berguna. Gunakan data terstruktur hanya untuk isi yang benar-benar terlihat.
- Konten kategori perlu menjawab contoh nyata seperti “Cara menjual beras per gram”. Hindari halaman duplikat yang hanya mengganti nama kota/kategori.
- Dashboard, admin, profil, API privat dan file privat wajib otorisasi. Untuk halaman privat dan tautan nota gunakan noindex, Cache-Control private/no-store sesuai konten, Referrer-Policy no-referrer dan keluarkan dari sitemap. robots.txt tidak melindungi data dan dapat menghalangi pembacaan noindex.
- Pisahkan cache CDN publik dari respons personal. Jangan menyimpan respons tenant di cache bersama. Jangan kirim isi nota atau PII ke analytics.
- Ukur Lighthouse sebelum rilis dan data pengguna nyata sesudah rilis bila diizinkan. Periksa Search Console, URL rusak dan regresi p75 secara berkala.
