# Perbandingan proyek dengan Blueprint v2
Tanggal: 23 Des 2026, sebelum server dibuat. Ini catatan waktu itu dan tidak diperbarui. Keadaan sekarang ada di [CURRENT_STATUS](CURRENT_STATUS.md).

## Sudah sesuai
- Aplikasi web terpisah dari admin, satu backend Go direncanakan, pnpm workspace.
- Warna utama `#005C3D`, aksen `#13E886`, teks `#14261F`, dan logo sama persis dengan v2.
- Harga paket Mulai, Tumbuh, Maju, dan masa coba 14 hari.
- Bahasa sehari-hari, uang dan jumlah desimal berupa teks, waktu dengan zona, ID UUID.
- Halaman punya keadaan memuat, kosong, gagal, dan tanpa izin.
- Modal tidak dikirim ke kasir kecuali diizinkan.

## Perlu disempurnakan
| Hal | Sekarang | Menurut v2 | Task |
|---|---|---|---|
| Menu pemilik | Fitur dan paket tersebar | Fitur usaha, Fitur tambahan, Paket & tagihan ada di Lainnya | FE-02, T06 |
| Pendaftaran | Cerita AI atau formulir, lalu cek usaha | Cari usaha, detail, maksimal 3 pertanyaan, pratinjau 4 tab, langkah pertama | T02 |
| Peran | 7 peran bisa diubah | 6 kode peran. Kebebasan mengubah tetap dari arahan pemilik | T04 |
| Pengambilan data | Hook sendiri | TanStack Query, RHF, Zod | FE-03 |

## Belum ada
Server, database, login, MFA, audit, kontrak API, langganan dan hak, invoice, admin, Android, offline, printer, pembayaran, pengiriman, WA, email, pemantauan, cadangan data, CI.

## Tidak sesuai v2
| Hal | Tindakan |
|---|---|
| ~~129 jenis usaha dengan kunci sendiri~~ | Selesai 23 Des 2026: 57 ID v2, nama lain jadi kata pencarian (FE-01) |
| ~~30 add-on rancangan sendiri~~ | Selesai 23 Des 2026: 24 SKU v2 |
| Jenis usaha yang belum jadi tetap bisa dipilih di dashboard | Tampilkan hanya template yang dirilis (T02) |
| Menu yang belum jadi membuka halaman “Lagi disiapin” | v2 melarang halaman kosong di produksi. Sembunyikan (FE-02) |

### Padanan jenis usaha
Catatan sejarah. “Kunci sekarang” adalah kunci lama yang sudah tidak dipakai.

| Kelompok v2 | ID v2 → kunci sekarang |
|---|---|
| retail | kelontong → kelontong · minimarket → minimarket · buah → buah_sayur · kain → kain · bangunan → bahan_bangunan · fashion → pakaian, sepatu_tas · kosmetik → kosmetik · elektronik → elektronik, hp_aksesori · frozen → makanan_beku · parfum → **belum ada** · petshop → hewan_pakan · pertanian → tani_toko · online → toko_online |
| fnb | kafe → kafe · restoran → restoran, warung_makan · gerobak → kaki_lima, minuman_booth · bakery → roti_kue · katering → katering · cloud_kitchen → dapur_online · depot → air_isi_ulang |
| work | laundry → laundry_kiloan · laundry_item → laundry_satuan · shoes → cuci_sepatu · print → fotokopi, percetakan · tailor → penjahit · wash → cuci_kendaraan |
| booking | barber → barbershop · salon → salon, spa_pijat · studio → studio_foto · sport → sewa_tempat · groom → grooming · course → kursus, bimbel |
| repair | moto → bengkel_motor · car → bengkel_mobil · phone → servis_hp · computer → servis_komputer · appliance → servis_elektronik |
| rental | vehicle → sewa_kendaraan · camera → sewa_kamera · camp → sewa_camping · event → sewa_pesta · costume → sewa_busana |
| wholesale | grocery_wh → grosir_sembako · drink → **belum ada** · b2b → pemasok_makanan · distributor → distributor |
| production | bread → **belum ada** · garment → konveksi · craft → kerajinan · bottle → makanan_rumahan |
| project | design → desain · webdev → agensi_digital · photo → foto_video · clean → bersih_bersih · consult → konsultan |
| digital | pulsa → konter_pulsa · voucher → topup_game |

## Komponen yang dipakai ulang
`packages/ui` seluruhnya, kerangka dashboard, antarmuka `Layanan` (diganti isinya, bukan halamannya), aturan peran di `packages/data/src/peran.ts` sebagai contoh tes server, dan pencocok kata di `cerita.ts` untuk pencarian usaha.

## Aturan usaha yang belum diterapkan di server
Semua aturan di [v2 docs/08](../blueprint-v2/docs/08-transaksi.md): harga dihitung server, idempotensi, satu commit untuk jual dan stok, HPP rata-rata, retur sebagai catatan lawan, tutup kas. Juga hak dari webhook, kuota tidak minus, dan izin offline.

## Ketergantungan
T01 → T02 → T03 → T04 → T05. T06 bergantung pada T02. T07 pada T03 dan T06. T08 pada T03 dan T06. T09 pada T06 dan T07. T10 pada T06 dan T09. T11 pada T04, T05, T06.

## Risiko
| Risiko | Jenis | Penanganan |
|---|---|---|
| Data antar usaha tercampur | Keamanan | RLS paksa, FK gabungan, tes dua tenant, role runtime tanpa hak bypass |
| Tampilan tiruan dianggap jadi | Produk | Status di [FEATURE_MATRIX](FEATURE_MATRIX.md) memisahkan UI dan backend |
| Nomor WA belum terbukti | Keamanan | Tidak dipakai untuk pemulihan. Jalur sengketa sebelum rilis |
| Tidak ada Git | Arsitektur | OPS-01 |
| Peran bebas terlalu longgar | Keamanan | Pagar di [ARAHAN_PEMILIK](ARAHAN_PEMILIK.md), MFA, audit |
| Menyetor banyak kategori sekaligus | Produk | Satu template per tugas |

## Integrasi luar
Semua belum terhubung. Daftarnya di [DEFERRED_FEATURES](DEFERRED_FEATURES.md) dan langkahnya di [EXTERNAL_SETUP](EXTERNAL_SETUP.md).

## Perlu konfirmasi pemilik
| Hal | Yang dipakai sekarang | Kapan harus pasti |
|---|---|---|
| v2 meminta verifikasi kontak saat daftar, kamu minta tanpa OTP | Tanpa OTP | Sebelum pilot |
| v2 meminta MFA pemilik saat daftar, kamu minta saat tindakan sensitif | Saat tindakan sensitif | Sebelum pilot |
| Selisih harga sales milik siapa | Belum dipilih | Sebelum fitur sales |
| Kode lupa sandi lewat email atau WA | Email | Sebelum pilot |
| Gudang dihitung ke kuota cabang atau tidak | Tidak dihitung | Sebelum T06 |
