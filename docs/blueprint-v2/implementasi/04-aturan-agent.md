# Peta tugas untuk AI coding agent
Jangan meminta pengguna menentukan nama tabel atau menu yang sudah dijelaskan. Sebelum mulai tulis satu kalimat sasaran, aktor, status awal/akhir, dampak data, dan uji yang membuktikannya. Jangan menganggap file JSON sebagai bukti fitur sudah tersedia.

## Backlog berurutan
| ID | Bergantung pada | Hasil yang benar-benar bisa dicoba | Syarat penerimaan |
|---|---|---|---|
| T01 | — | Bootstrap Go, PostgreSQL, login, tenant, GET /me, konteks dan dua contoh usaha | SEC01–03, role DB runtime |
| T02 | T01 | Pendaftaran, pencarian template, jawaban dan pratinjau | Ganti jawaban tidak membuat outlet atau tagihan ganda |
| T03 | T02 | Kasir toko, katalog, multi-satuan, penerimaan, kas, nota dan retur | POS01–05, bukti perubahan stok dan kas |
| T04 | T03 | Dashboard pemilik, staf, pergantian outlet dan laporan | Dua cabang dan filter periode cocok, tidak ada data silang |
| T05 | T04 | Android offline, resume, pairing printer dan pemulihan | OFF01–02, UX01–02 pada perangkat fisik |
| T06 | T02 | Katalog versi, quote, invoice SaaS, hak, penghentian, tema sekali beli | BILL01 dan V01–04, V12–13 |
| T07 | T03,T06 | Kafe, jumlah bahan, laundry, DP dan pelunasan | Pilih satu subkategori per PR, uji contoh pada usaha terkait |
| T08 | T03,T06 | Payment gateway merchant sandbox | SEC05 dan V05–06, V14 |
| T09 | T06,T07 | Pengiriman manual, lalu tarif, pemesanan, pelacakan | V07 dan V15, alur tetap jalan tanpa AI |
| T10 | T06,T09 | Dompet kuota, AI pengiriman, pesan dan WhatsApp | V08–11, uji privasi dan kegagalan vendor |
| T11 | T04,T05,T06 | Pengujian pilot, pemulihan dan kapasitas | Lampirkan bukti dokumen 17, jangan klaim hasil simulasi sebagai produksi |

T11 wajib untuk pilot berbayar. Ulangi pemeriksaan sesuai fitur sebelum memperluas pilot. Fitur di luar T01–T11 mengikuti fase P4. Nomor tugas adalah urutan usulan, dependensi menentukan apa yang bisa dikerjakan secara terpisah.

## Cara membaca kebutuhan
- Template baru → KATEGORI.md → usaha/<kelompok>.md → data/templates.json → 01-tampilan → 02-state → 03-data-api → 05-uji. Jangan menambah backend per industri.
- Harga/fitur tambahan → bisnis/01 sampai 03 → data/addons.json → 03-data-api → 05-uji. Untuk pembayaran atau AI tambahkan bisnis/04 atau 05.
- Tenant, izin, uang atau perangkat → baca docs/03, 04, 06, 08, 09 dan tes docs/17. Pastikan cakupan semua jalur alternatif termasuk worker.
- Bila tugas hanya UI, gunakan contoh sintetis, nyatakan integrasi yang belum ada. Jangan menampilkan “Lunas”, “Terkirim” atau “Aktif” berdasarkan timer.

## Contoh perintah siap salin
> Mulai T02 dengan hanya template kelontong. Periksa dulu T01. Bila belum tersedia, jelaskan dan implementasikan prasyarat minimum secara terpisah. Tampilkan pencarian warung, opsi timbang dan dus, pratinjau empat tab. Pastikan toggle fitur gratis tidak membuat invoice. Sertakan uji pengguna A tidak bisa mengatur usaha B. Laporkan perubahan dan bukti.

> Kerjakan T06 untuk brand_receipt sebelum add-on lain. Buat simulasi provider lokal dan dua usaha berbeda. Satu pembayaran terkonfirmasi memberikan satu lisensi, pengulangan event tidak menggandakan hak, tenant lain tidak bisa memakai lisensi itu. Paket dasar yang habis mempertahankan histori dan lisensi. Jangan konek ke produksi.

## Serah terima antar-agent
Buat catatan per tugas di docs/decisions atau PR. Isi ID, status, file yang berubah, kontrak, migrasi, keputusan, risiko, perintah uji dan hasil, data uji, cara rollback serta satu langkah berikutnya. Jika kontrol keamanan gagal, catat sebagai blocker rilis. Jangan meneruskan pekerjaan dengan melemahkan kontrol.
