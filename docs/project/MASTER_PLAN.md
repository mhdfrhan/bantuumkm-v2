# Rencana induk
Acuan: [Blueprint v2](../blueprint-v2/MULAI-DI-SINI.md) dan [arahan pemilik](ARAHAN_PEMILIK.md). Rincian tugas ada di [BACKLOG](BACKLOG.md).

## Peta fase
| Fase proyek | Isi | Tugas v2 | Fase v2 |
|---|---|---|---|
| P0 Fondasi | Audit, server, database, login, isolasi, peran, audit, katalog v2 di tampilan, Git dan CI | T01, FE-01, FE-02, OPS-01 | P0 |
| P1 Inti operasional | Pendaftaran, barang, stok, kasir, kas, retur | T02, T03 | P1 |
| P2 Lengkap untuk MVP | Karyawan, cabang, laporan, Android offline, cetak, cadangan. Kategori: toko, lalu F&B, lalu laundry | T04, T05, T07 | P1 sampai P3 |
| P3 Pendapatan dan admin | Paket, invoice, hak, add-on pertama, aplikasi admin | T06 | P2 |
| P4 Integrasi luar | Pembayaran, pengiriman, WA, AI | T08, T09, T10 | P3 sampai P4 |
| P5 Siap produksi | Uji pilot, kapasitas, pemulihan, tinjauan keamanan | T11 | Gerbang rilis |

T06 boleh dimulai setelah T02, tetapi tidak mendahului kasir toko karena belum ada yang bisa dijual.

Urutan kerja server, isi tiap modul, dan fase tiap fungsi ada di [PETA_SERVER](PETA_SERVER.md).

## Gerbang tiap fase
| Fase | Selesai bila |
|---|---|
| P0 | SEC01, SEC02, dan pencabutan akses lulus di PostgreSQL nyata. Dashboard masuk lewat server |
| P1 | POS01 sampai POS05 lulus. Kas dan stok cocok hingga retur |
| P2 | OFF01, OFF02, UX01, UX02 lulus di perangkat nyata. Data bisa dipulihkan |
| P3 | BILL01, V01 sampai V04, V12, V13 lulus. Tidak ada hak dari layar sukses |
| P4 | SEC05 dan V05 sampai V11, V14, V15 lulus di sandbox |
| P5 | Semua gerbang di [v2 docs/17](../blueprint-v2/docs/17-uji.md) dan [SEBELUM_RILIS](SEBELUM_RILIS.md) beres |

## Lima lapisan fitur
| Lapisan | Contoh | Siapa yang memutuskan |
|---|---|---|
| Inti | Barang, kas, nota, laporan | Selalu ada |
| Industri | Dapur, proses laundry | Template usaha |
| Opsional | Timbang, meja, uang muka | Pemilik, gratis |
| Tambahan berbayar | 24 SKU v2 | Pembelian yang sah |
| Izin | Boleh jual, boleh lihat modal | Pemilik lewat peran |

Fitur terlihat hanya kalau kelima lapisan mengizinkan dan versinya sudah dirilis.

## Cara kerja tiap tugas
Satu tugas kecil sampai teruji. Kontrak API dulu, lalu migrasi, aturan di Go, tes positif dan negatif, baru tampilan. Tugas besar dicatat di [PROGRESS_LOG](PROGRESS_LOG.md).

## Definisi selesai
Tampilan, server, database, aturan, validasi, izin, isolasi tenant teruji, keadaan memuat dan gagal, responsif, tes lulus, tanpa data tiruan di jalur produksi, dokumen diperbarui.
