# 0005 · Satu server, sepuluh kamar kategori
Tanggal: 24 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3.

## Konteks
Pemilik meminta tiap kategori usaha punya modul terpisah, supaya kerusakan di satu kategori tidak merusak yang lain. Blueprint v2 meminta satu backend modular, melarang backend dan tabel penjualan sendiri per kategori, dan meminta modul industri memanggil inti lewat antarmuka sempit.

## Pilihan
- **Uang, stok, nota, dan kas tetap satu di inti.** Sepuluh salinan berarti sepuluh tempat angka bisa berbeda.
- **Yang khas dipisah per kamar** di `apps/api/internal/modules/industry/<kategori>`: kode, skema database `industry_<kategori>`, tabel nomor migrasi, dan akun database `bantu_industry_<kategori>`.
- **Kode kategori cuma berjalan lewat `industry.Set.Do`.** Di situ keanggotaan, cabang, dan kategorinya diperiksa, lalu transaksi berganti ke akun kamar itu. Akun itu tidak punya hak ke tabel inti atau kamar lain, dan tidak bisa mengganti ruang usaha.
- **Tiap kamar dibatasi:** paling banyak seperempat koneksi database, 5 detik per permintaan. Seperempat koneksi selalu disisakan untuk inti.
- **Migrasi kategori yang gagal menahan kategori itu saja.** Server membandingkan nomor migrasi dengan kebutuhan kodenya di setiap permintaan.
- **Jeda per kategori** lewat `go run ./cmd/industry pause <kategori> "<alasan>"`, langsung berlaku. Layarnya menyusul di admin.
- **`internal/modules/industry/all/all_test.go` menolak** kategori yang memanggil kategori lain, menyentuh SQL di luar kamarnya, memakai goroutine, atau membuka jaringan dan berkas.

## Yang tidak dijamin
Semua kategori masih satu program. Kode yang tidak bisa dikompilasi menghentikan rilis semuanya, dan memori habis tetap mematikan satu server. Penjaganya uji sebelum rilis dan lebih dari satu server saat produksi. Sepuluh program terpisah tidak dipilih karena jualan, stok, dan kas tidak lagi bisa disimpan dalam satu transaksi, dan itu risiko selisih uang.

## Konsekuensi
Kategori baru butuh satu folder, satu baris di `all.go`, satu nama di `roles.sql`, dan satu baris `business_groups`. `roles.sql` harus dijalankan ulang oleh admin database sebelum migrasinya. Butuh PostgreSQL 16 ke atas.

## Cara membatalkan
Belum ada data nyata. Mundurkan migrasi 00002 dan migrasi tiap kategori, lalu pindahkan kodenya ke modul inti.
