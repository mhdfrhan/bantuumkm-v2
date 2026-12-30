# Notifikasi

Permintaan pemilik 26 Des 2026: notifikasi lewat Firebase (FCM) di web, aplikasi HP, dan web yang dipasang di layar depan (PWA). Isinya sesuai akun dan peran yang sedang masuk, dan ada halaman riwayat yang rinciannya jelas.

## Sudah ada sekarang
| Bagian | Keadaan |
|---|---|
| Halaman riwayat, `/notifikasi` | Jadi di dashboard dan aplikasi HP, lewat server sejak 27 Des 2026. Dikelompokkan per hari, bisa disaring yang belum dibaca. Rincian di panel: hari, tanggal, jam, cabang, isi kejadian, kenapa orang ini dapat, dan tombol ke halamannya |
| Lonceng dengan jumlah belum dibaca | Jadi, lewat server. Tanda dibaca milik tiap orang |
| Ajakan nyalain setelah masuk | Jadi. Di web, izin browser baru diminta setelah "Nyalain" ditekan. "Nanti aja" ditanya lagi 7 hari kemudian. Di aplikasi HP baru pilihannya yang disimpan |
| Siapa dapat apa | `packages/data/src/notifikasi.ts`, dari izin menu, bukan nama peran. Diuji `uji-notifikasi.mjs` |
| Server | Jadi 27 Des 2026: riwayat, pilihan, pendaftaran HP, dan antrean kirim dengan pengirim tiruan. "Bon jatuh tempo" belum bisa jalan karena bon belum punya tanggal jatuh tempo |
| FCM buat aplikasi Android | Kodenya jadi dan teruji dengan Google tiruan, 30 Des 2026 ([0036](../decisions/0036-notifikasi-hp.md)). **Belum ada kabar yang sampai ke layar HP**, menunggu dipasang dan kuncinya |
| Service worker, PWA, iPhone | **Belum ada** |

## Dikerjakan di fase mana
| Langkah | Fase | Isi | Butuh dari pemilik |
|---|---|---|---|
| N1 | 8, langkah pertama | Pusat notifikasi di server: riwayat, tanda dibaca, pilihan per jenis, antrean kirim dengan pengirim tiruan. Halaman di web pindah dari contoh ke server | Persetujuan angka di bagian "Perlu diputuskan" |
| N2 | 8, setelah aplikasi HP tersambung | Daftarkan perangkat waktu masuk, cabut waktu keluar, izin notifikasi di HP, buka halaman yang tepat waktu notifikasinya ditekan | Izin memasang paket |
| N3 | 9 | Kunci FCM asli, service worker, PWA, dan uji di HP dan browser asli | Akun Firebase, dan akun Apple kalau mau iPhone |

Alasannya: riwayat harus ada di server dulu, karena push cuma pengantar dan bisa gagal sampai. Aplikasi HP baru punya akun asli di Fase 8. Kunci asli semua layanan luar memang dipasang di Fase 9. N1 dan N2 selesai 27 Des 2026 dengan pengirim tiruan. N3 buat Android dibuat 30 Des 2026, menunggu dipasang dan HP asli.

## Siapa dapat apa
Centang berarti dapat dengan izin bawaan. Kalau pemilik mengubah izin atau membuat peran sendiri, notifikasinya ikut berubah.

| Kejadian | Kunci | Syarat izin | Pemilik | Manajer | Kasir | Penerima pesanan | Staf stok | Keuangan | Pelaksana |
|---|---|---|---|---|---|---|---|---|---|
| Barang mau habis | `stok_menipis` | stok: catat, atur | ✓ | ✓ | | | ✓ | | |
| Belanjaan belum datang | `belanja_datang` | pembelian: catat, atur | ✓ | ✓ | | | ✓ | ✓ | |
| Pesanan baru | `kerja_baru` | menu kerja: catat, atur | ✓ | ✓ | ✓ | ✓ | | | |
| Pesanan lewat waktu | `kerja_telat` | menu kerja: catat, atur | ✓ | ✓ | ✓ | ✓ | | | |
| Tugas buatmu | `kerja_untukmu` | menu kerja: punya sendiri | | | | | | | ✓ |
| Uang laci selisih | `kas_selisih` | kas: atur | ✓ | ✓ | | | | | |
| Kasir belum ditutup | `kas_belum_tutup` | kas: punya sendiri | | | ✓ | | | | |
| Barang dikembaliin | `nota_batal` | transaksi: atur | ✓ | ✓ | | | | | |
| Bon jatuh tempo | `bon_tempo` | pelanggan: catat, atur | ✓ | ✓ | ✓ | ✓ | | | |
| Pengeluaran besar | `biaya_besar` | pengeluaran: atur | ✓ | | | | | | |
| Ringkasan harian | `ringkas_harian` | laporan: lihat | ✓ | ✓ | | | | ✓ | |
| Karyawan telat | `absen_telat` | absensi: atur | ✓ | ✓ | | | | | |
| Minta izin | `izin_minta` | absensi: atur | ✓ | ✓ | | | | | |
| Izin dijawab | `izin_dijawab` | absensi, selain pemilik | | | ✓ | ✓ | ✓ | ✓ | ✓ |
| Paket mau habis | `paket_habis` | cuma pemilik | ✓ | | | | | | |
| Harga paket naik | `harga_naik` | cuma pemilik yang memakainya, sekali tiap pengumuman | ✓ | | | | | | |
| Bantuan dibalas | `bantuan_dibalas` | cuma pemilik | ✓ | | | | | | |
| Masuk dari perangkat baru | `masuk_baru` | akunnya sendiri | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Salah kata sandi 5 kali | `masuk_salah` | akunnya sendiri, sekali sehari | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

- "Menu kerja" berbeda tiap usaha: pesanan, dapur, jadwal, pekerjaan, dan lainnya. Diambil dari `cariPola(pola).papan`.
- Menu yang dimatikan atau terkunci paket tidak mengirim notifikasi.
- `kas_belum_tutup`, `kerja_untukmu`, dan `izin_dijawab` hanya ke orang yang bersangkutan, bukan ke semua orang dengan peran itu.
- Orang yang ditugaskan di satu cabang cuma dapat kejadian cabang itu.
- Pelaku tidak dikabari kejadian yang dia buat sendiri.
- Total uang masuk dan modal di rincian tetap ikut izin khusus `uang` dan `modal`.

## Rancangan server
Sudah dibuat di migrasi 00038 dan `internal/notify`. Nama tabelnya bisa sedikit beda dari rancangan ini.

| Tabel | Isi | Aturan |
|---|---|---|
| `notifications` | tenant, cabang, jenis, isi terstruktur, waktu, kunci kejadian | RLS per tenant. Kunci kejadian unik, jadi kejadian yang diulang tidak mengirim dua kali |
| `notification_recipients` | notifikasi, orang, waktu dibaca | Orang cuma bisa membaca dan menandai barisnya sendiri |
| `push_devices` | orang, jenis perangkat, token terenkripsi, sidik token, terakhir dipakai | Satu token satu orang. Orang lain masuk di perangkat yang sama berarti token pindah, bukan dobel |
| `notification_settings` | orang, usaha, jenis, nyala atau mati | Mematikan push tidak menghapus riwayat |
| `push_outbox` | penerima, perangkat, percobaan, coba lagi kapan | Ditulis di transaksi yang sama dengan kejadiannya. Dikirim proses terpisah, jadi FCM mati tidak mengganggu jualan |

Alurnya: kejadian tercatat, penerima dihitung dari izin saat itu, riwayat dan antrean ditulis bersamaan, lalu pengirim mengantar ke FCM HTTP v1. Tepat sebelum mengirim, izin dan keanggotaan **dicek lagi**.

Fungsi `Layanan` yang perlu ditambah di contoh dan server: daftar per halaman, tandai dibaca, jumlah belum dibaca, atur pilihan, daftarkan perangkat, cabut perangkat. Saat dibuat, masukkan ke tabel di [PETA_SERVER](../project/PETA_SERVER.md).

## Keamanan dan privasi
- **Layar terkunci cuma berisi kalimat umum**, misalnya "Ada yang perlu dicek di usahamu". Jangan ada nominal, nama pelanggan, nomor HP, atau nama karyawan. Rinciannya diambil dari server setelah aplikasi dibuka.
- Isi pesan ke FCM cuma jenis dan id acak.
- Penerima, tenant, cabang, dan peran ditentukan server. Layar tidak pernah mengirim daftar penerima.
- Halaman yang dibuka dari notifikasi dipilih dari daftar tetap, bukan alamat bebas, dan izinnya dicek lagi.
- Keluar, ganti sandi, atau karyawan dikeluarkan: token dicabut saat itu juga dan antreannya dibuang.
- Token tidak ditulis di log. Berkas akun layanan Firebase cuma ada di server.
- Jawaban `UNREGISTERED` dari FCM: tokennya dihapus. `INVALID_ARGUMENT` bisa juga karena isi pesannya salah, jadi jangan langsung menghapus token.

## Supaya tidak mengganggu
- Kejadian sejenis yang berdekatan digabung, misalnya "5 barang mau habis".
- Ada jam tenang dan batas per orang per hari. Yang tertahan tetap masuk riwayat.
- Gagal kirim diulang dengan jeda yang makin panjang dan ada batasnya. Kabar yang sudah basi tidak dikirim.

## Perlu diputuskan pemilik
| Hal | Usulan |
|---|---|
| Jam tenang | 21.00 sampai 07.00 waktu cabang, kecuali masuk dari perangkat baru |
| Batas push | 20 per orang per hari |
| Lama riwayat disimpan | 90 hari |
| Batas "pengeluaran besar" | Diisi pemilik di Pengaturan, awalnya Rp500.000 |
| Ringkasan harian | Jam 20.00 waktu cabang |
| Paket mana yang dapat | Semua paket, karena ini soal keamanan dan kebiasaan pakai |
| iPhone | Menyusul setelah Android dan web jalan |

## Yang perlu disiapkan
- Proyek Firebase, aplikasi web dan Android di dalamnya, berkas akun layanan untuk server, dan kunci VAPID untuk web. iPhone butuh akun Apple Developer dan kunci APNs.
- Paket baru yang menunggu izin pemilik: pustaka FCM untuk web, dan modul notifikasi untuk aplikasi HP. Pilihannya diputuskan waktu N2 dari dokumen resminya.
- Service worker di alamat utama dashboard, manifest PWA, dan CSP yang membuka alamat Firebase seperlunya saja.
- Di iPhone, web push cuma jalan kalau webnya sudah dipasang ke layar depan. Cek lagi ke sumber resmi waktu N3.
- FCM gratis, dicek 30 Des 2026 di [halaman harga Firebase](https://firebase.google.com/pricing).

## Uji yang wajib lulus
1. Tiap peran cuma menerima yang ada di tabel, termasuk peran buatan sendiri dan menu yang dimatikan.
2. Usaha A tidak bisa membaca, menandai, atau mendaftarkan perangkat untuk usaha B.
3. Izin dicabut setelah antrean ditulis: tidak terkirim.
4. Keluar atau dikeluarkan: perangkatnya langsung berhenti menerima.
5. Kejadian yang sama dikirim dua kali: satu notifikasi.
6. FCM mati: jualan tetap jalan, notifikasi menyusul, dan riwayat tetap lengkap.
7. Isi push tidak memuat nominal dan nama.
8. Terkirim di Chrome, Android asli, dan PWA, waktu aplikasi terbuka, di belakang, dan ditutup.
