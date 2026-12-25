# 0011 · Alur usaha
Tanggal: 25 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3 dan lewat penerjemah layar. Rancangannya di [alur usaha](../rancangan/alur-usaha.md).

## Konteks
Satu subkategori bisa punya beberapa cara kerja. Kafe biasanya bayar dulu di kasir, restoran bayar di akhir. Pemilik minta caranya dipilih waktu daftar, bisa diganti, dan yang satu tidak merusak yang lain.

## Pilihan
- **Alur bukan modul baru.** Alur adalah daftar tahap yang dilewati dan syarat tambahan. Mesin kerjaan, uang, stok, dan laporannya tetap satu.
- **Alur cuma boleh memperketat.** Syarat bayar dan stok yang sudah ada tidak pernah dilonggarkan.
- **Tabelnya dua salinan yang dibandingkan.** Layar memakai `packages/data/src/alur.ts`, server memakai `internal/catalog/cara-usaha.json`. `node contracts/cek-peta-server.mjs` gagal kalau isinya beda.
- **Disimpan sebagai kode**, di usaha dan di cabang. Cabang yang kosong ikut usahanya. Cuma pemilik yang bisa mengubah, dan perubahannya tercatat.
- **Tiap kerjaan menyimpan alurnya sendiri.** Akun database aplikasi tidak punya izin mengubah kolom itu, jadi kerjaan yang sudah jalan tidak bisa pindah alur.
- **Server yang memilih tahap berikutnya.** Kiriman layar tidak dipercaya. Yang belum memenuhi syarat ditolak: belum lunas, belum ada uang muka, atau belum ada harga.
- **P2, bikin sesuai pesanan:** satu barang di satu pesanan cuma bisa punya satu rencana produksi, dijaga database.
- **J6, paket beberapa kali datang:** dibayar lunas dulu, jatahnya berkurang tiap datang, dan baru dihitung penjualan setelah habis. Memakai catatan jatah yang sama dengan kelas. Harganya berlaku buat semua kedatangan, dan layar menulis harga sekali datangnya supaya tidak salah jual.
- **J6 termasuk fitur tambahan berbayar.** Yang belum punya ditolak. Paket yang sudah terjual tetap dilayani walau fiturnya berhenti.

## Yang belum dijamin
- ~~Fitur tambahan belum bisa dibeli di server.~~ Selesai di Fase 6, lihat [0012](0012-paket-dan-tagihan.md). J6 terbuka setelah Paket kunjungan lunas.
- Aplikasi HP memakai data contoh. Disambungkan ke server di Fase 8.
- J8, R6, G5, P4, dan P3 belum ditawarkan. Lihat D17 di [fitur yang ditunda](../project/DEFERRED_FEATURES.md).
- HP asli, `-race`, uji beban, dan tinjauan pihak luar belum.

## Cara membatalkan
Usaha yang tidak punya alur memakai urutan lengkap kategorinya seperti sebelum ini. Migrasi inti 00012 dan migrasi booking 00003 menolak mundur selama ada usaha, kerjaan, atau paket yang memakainya, karena syarat bayarnya akan hilang. Kalau sudah ada data, pulihkan dari cadangan.
