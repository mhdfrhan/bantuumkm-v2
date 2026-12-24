# 18 · Keputusan, asumsi dan rujukan
## Arah dari pemilik
Nama BantuUMKM, logo hijau opsi 1, web dan aplikasi terhubung lewat API, backend Go, pengembangan dengan AI agent, satu akun pemilik lintas outlet, fitur mengikuti jenis usaha serta bahasa sederhana. Langganan bulanan, enam bulanan, tahunan dan opsi perangkat.

## Rekomendasi yang masih dapat diubah
Pilot retail Android lebih dahulu, Chi, PostgreSQL, sqlc, Next.js, React Native, bentuk menu, nama peran, toleransi offline, target performa dan kapasitas adalah usulan desain. Harga belum tervalidasi. Daftar ini tidak menyatakan bahwa implementasi atau pengujian sudah dilakukan.

| Putuskan sebelum | Hal yang harus jelas |
|---|---|
| Uji toko | Kategori pilot, satuan minimum, pembulatan, batas diskon, HPP, koreksi dan kebijakan stok kurang |
| Mengaktifkan offline | Model perangkat, enkripsi, printer, batas nominal dan durasi, siapa menangani selisih |
| Mengaktifkan pembayaran digital | Provider, metode autentikasi callback, rekonsiliasi, retur, biaya dan pemetaan rekening merchant |
| Rilis komersial | Harga, pajak, tenggang, penurunan paket, ketentuan privasi/retensi, dukungan, model perangkat dan garansi |
| Komitmen layanan | Hasil uji beban, restore, biaya per tenant, jam dukungan, target layanan yang sanggup dipenuhi |

## Rujukan primer untuk implementasi
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/), [MASVS](https://mas.owasp.org/MASVS/), [Multi-Tenant Security](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html)
- [Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [File Upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- PostgreSQL [Row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) dan [PITR](https://www.postgresql.org/docs/current/continuous-archiving.html)
- [Transaksi Go](https://go.dev/doc/database/execute-transactions), [pgx](https://github.com/jackc/pgx), [sqlc](https://github.com/sqlc-dev/sqlc), [oapi-codegen](https://github.com/oapi-codegen/oapi-codegen), [openapi-fetch](https://openapi-ts.dev/openapi-fetch/)
- [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/), [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [Web Vitals](https://web.dev/articles/vitals), [Google Search noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing)

Kunci versi dependensi dan catat versi acuan saat implementasi. Cek dukungan platform pada perangkat asli. Rujukan menjelaskan teknologi dan kontrol. Batas operasional pada dokumen ini adalah pilihan desain BantuUMKM.


## Tambahan v2
Add-on bulanan dan sekali beli, gateway otomatis, serta AI pengiriman termasuk arah produk. Kuota prabayar, tarif, nama SKU, jadwal implementasi dan vendor contoh merupakan usulan. Lihat [model pendapatan](../bisnis/02-harga.md) dan [prioritas pengembangan](../implementasi/04-aturan-agent.md).
