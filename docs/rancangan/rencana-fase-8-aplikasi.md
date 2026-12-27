# Rencana Fase 8: aplikasi HP

Ditulis 27 Des 2026, sesudah pemilik menyuruh lanjut. Ditulis sebelum kodenya dibuat. Sumbernya cuma planning yang sudah ada: [Blueprint 03, 04, 09, 11, 17](../blueprint-v2/docs/), [notifikasi](notifikasi.md), [arahan pemilik](../project/ARAHAN_PEMILIK.md), [PETA_SERVER](../project/PETA_SERVER.md) baris Fase 8, [SEBELUM_RILIS](../project/SEBELUM_RILIS.md), dan T05 serta MOB-03 di [BACKLOG](../project/BACKLOG.md).

**Tujuan:** aplikasi HP memakai server asli, kasir tetap bisa jualan waktu internet atau server mati, dan tidak ada nota yang hilang atau dobel. Android duluan, iPhone ikut disiapkan dari kode yang sama.

**Tidak dikerjakan di sini:** kunci FCM asli, service worker, dan PWA (N3, Fase 9), pengiriman ke toko aplikasi (Fase 10), dan fitur apa pun yang tidak disebut di sumber di atas.

## Yang sudah ada dan yang masih pura-pura
| Bagian | Keadaan sebelum Fase 8 |
|---|---|
| Layar aplikasi | Lengkap, tapi datanya contoh |
| Penerima nota tanpa internet di server | Ada: izin 8 jam, 100 nota, Rp5.000.000, dan daftar tunggu pemilik |
| Masuk | Server cuma kenal cookie browser. Aplikasi belum punya jalan masuk |
| Antrean nota di HP | Ada, tidak terkunci, dan mengirim ke data contoh |
| PIN ganti petugas | `123456` untuk semua orang |
| Notifikasi | Halamannya ada, isinya karangan. Servernya belum ada |
| Kamera, printer, simpan berkas | Belum ada |

## Urutan kerja
| Langkah | Isi | Selesai kalau |
|---|---|---|
| A | N1: pusat notifikasi di server, dashboard ikut pindah | 8 uji di notifikasi.md yang tidak butuh FCM lulus |
| B | Akun aplikasi: token, PIN, sidik jari, cabut perangkat | Uji pembobolan di bawah lulus |
| C | Semua layar aplikasi lewat server | Tidak ada data contoh dan tombol simulasi di versi server |
| D | Jual tanpa internet | OFF01 dan OFF02, termasuk server mati di tengah pembayaran |
| E | Sampah, N2, kamera, printer, unduh berkas | Jalan di Android, dan kode iPhone-nya ada |
| F | Uji, cek layar yang berubah, dokumen | Bagian "Uji" di bawah |

## A. Pusat notifikasi (N1)
Tabel, 17 kejadian, penerima, dan aturan privasinya persis di [notifikasi.md](notifikasi.md). Tambahan yang diputuskan waktu membuat:
- Penerima dihitung server dari izin menu saat kejadiannya, dengan tabel yang sama dengan `notifikasi.ts`. Satu uji membandingkan keduanya, jadi tidak bisa beda diam-diam.
- Kejadian ditulis di transaksi yang sama dengan perubahannya. Kejadian berdasarkan waktu (kasir belum ditutup, pesanan telat, bon jatuh tempo, belanjaan belum datang, ringkasan, paket mau habis) dicek petugas latar tiap menit.
- Pengirim aslinya belum ada. Sampai Fase 9 antreannya diantar pengirim tiruan, dan tampilan **tidak boleh** bilang notifikasi sudah sampai di HP.
- Angka usulan dipakai sebagai nilai awal: jam tenang 21.00 sampai 07.00, 20 per orang per hari, riwayat 90 hari, pengeluaran besar Rp500.000, ringkasan jam 20.00, semua paket.

## B. Akun aplikasi
**Token.** Permintaan dari aplikasi tidak punya `Origin` dan tidak membawa cookie. Browser selalu mengirim `Origin` waktu menulis, jadi halaman orang lain tidak bisa menyamar jadi aplikasi.
- Token akses 15 menit dan token penyegar yang ganti tiap dipakai. Server cuma menyimpan sidiknya. Di HP disimpan di penyimpanan aman OS (Keystore dan Keychain). Kata sandi tidak pernah disimpan.
- Token penyegar lama dipakai lagi **sesudah** gantinya terpakai: dianggap dicuri, seluruh keluarga sesinya dicabut, dan pemiliknya dikabari. Kalau gantinya belum pernah terpakai, berarti jawabannya hilang di jalan, jadi boleh diulang. Ini supaya sinyal jelek tidak mengeluarkan kasir.
- Token aplikasi ditolak kalau datang bersama `Origin`, dan cookie ditolak di jalur aplikasi.
- Ingat saya nyala dari awal. Lama sesi sama dengan web.

**PIN ganti petugas.** Tiap orang masuk sekali di HP itu dengan WA dan sandi, lalu membuat PIN 6 angka sendiri. PIN menempel ke sesinya di HP itu, disimpan server sebagai hash.
- Waktu petugas berganti, sesi yang ditinggal dikunci **di server**: tokennya mati dan cuma bisa disegarkan dengan PIN. Salah lima kali ditahan 15 menit, sama dengan PIN absen.
- Layar tidak mengunci sendiri kecuali dipilih. Membuka kunci layar milik sendiri bisa tanpa internet. Ganti orang butuh internet, karena izin jual tanpa internet memang untuk satu orang dan satu laci.
- Draf keranjang dan antrean dipisah per orang.

**Sidik jari.** Dinyalakan sendiri di Pengaturan, dengan kata sandi. HP membuat pasangan kunci Ed25519. Kunci pribadinya di penyimpanan aman yang cuma terbuka dengan sidik jari atau wajah, server cuma memegang kunci publik. Masuknya dengan menandatangani tantangan sekali pakai yang berlaku 2 menit. Mati waktu ganti sandi, waktu perangkatnya dicabut, dan waktu sidik jari di HP berubah.

**Perangkat hilang.** Pemilik akun melihat HP yang masuk ke akunnya dan bisa mengeluarkannya. Sesi, kunci sidik jari, dan pendaftaran notifikasinya mati bersamaan.

## C. Layar lewat server
- `layananServer` yang sudah dipakai dashboard dipakai juga di aplikasi. Bedanya cuma cara membawa sesi. Versi rilis selalu server, data contoh cuma waktu pengembangan, sama dengan dashboard.
- Dihapus dari versi server: tombol coba usaha, `KODE_CONTOH`, PIN `123456`, semua tombol "masih simulasi", dan "Balikin data contoh" serta "Hapus semua data".
- Pengaturan, harga, dan tulisan dari admin dibaca aplikasi.
- Pesan "datanya baru diubah orang lain" seperti di web.
- Harga naik di antara melihat dan membayar tagihan: bayarnya ditahan, harga baru ditunjukkan.
- Fitur yang belum dijual ditandai "Segera" dan tidak disarankan.

## D. Jual tanpa internet
Aturannya dari [09](../blueprint-v2/docs/09-offline.md) dan [0008](../decisions/0008-laporan-absensi-tanpa-internet.md). Batas 8 jam, 100 nota, Rp5.000.000, tunai saja, tanpa diskon dan ganti harga.

**Kapan dianggap putus.** Tidak ada tombol. Begitu server tidak menjawab, menjawab rusak, atau sibuk, kasir pindah ke mode tanpa internet sendiri, lalu mencoba lagi dengan jeda yang makin panjang dan diacak.

**Yang disimpan di HP.** Satu database per usaha dan cabang, dikunci SQLCipher, kuncinya di penyimpanan aman OS. Kalau SQLCipher ternyata tidak terpasang, mode tanpa internet **tidak dibuka**, karena database-nya diam-diam jadi tidak terkunci. Isinya katalog, shift, izin jual, dan antrean. Cadangan otomatis Android tetap mati, dan di iPhone berkasnya dikeluarkan dari cadangan.

**Satu nota** ditulis dalam satu transaksi sebelum layar bilang "beres": nomor nota, nomor urut, waktu, isi, harga yang ditagih, uang diterima, izinnya, dan status. Gagal menulis berarti kasir diberi tahu **sebelum** barang diserahkan.

**Status:** antre, dikirim, lalu masuk atau perlu dicek. Aplikasi mati waktu mengirim: yang "dikirim" balik ke antre dengan nomor yang sama. Dihapus dari antrean cuma sesudah jawaban akhirnya tersimpan.

**Yang paling bahaya, nota dobel.** Kasir menekan bayar waktu masih tersambung, server mencatat, lalu jawabannya hilang. Kalau aplikasi lalu mencatatnya sebagai nota tanpa internet, uang dan stoknya terhitung dua kali. Jadi:
- Nota yang sama memakai **satu nomor** dari keranjang sampai masuk, lewat jalur mana pun.
- Server mengenali nomor itu di dua arah: nota biasa yang datang sesudah nota tanpa internet, dan sebaliknya. Yang kedua dijawab dengan nota yang pertama.
- Nomornya menempel ke keranjang, jadi menutup lalu membuka panel bayar tidak membuat nomor baru. Keranjang yang nasibnya belum pasti tidak bisa diubah sebelum jelas.

| Kejadian | Yang terjadi |
|---|---|
| Harga berubah, stok kurang, jam aneh, lewat batas | Masuk daftar tunggu pemilik. Uang dan buktinya tetap ada |
| Akun dicabut | Tidak bisa jualan lagi. Antreannya dikarantina, dan bisa dikirim pemilik dari HP itu buat dicek |
| Paket habis | Antrean ditahan, tidak hilang, jalan lagi sesudah paket aktif |
| Jam HP mundur atau izin habis | Jual tanpa internet berhenti sampai tersambung |
| Memori penuh | Ditolak sebelum terima uang |
| Keluar, hapus data, tutup kasir | Ditahan selama masih ada antrean |

## E. Bagian yang butuh perangkat
| Bagian | Android | iPhone |
|---|---|---|
| Simpan aman, sidik jari atau wajah | Keystore | Keychain, Face ID |
| Database terkunci | SQLCipher | SQLCipher |
| Kamera: absen foto muka dan pindai barcode | Izin diminta waktu dipakai, isi manual tetap ada | Sama |
| Printer Bluetooth 58 dan 80 mm | Bluetooth biasa (SPP), yang dipakai printer murah | iPhone cuma bisa Bluetooth hemat daya (BLE). Printer yang tidak punya BLE tidak bisa dipakai, dan aplikasinya bilang begitu |
| Unduh Excel dan CSV | Simpan lalu bagikan | Sama |
| Notifikasi | Izin, pendaftaran, dan buka halaman yang tepat. Token FCM menunggu akun Firebase | Menyusul, butuh akun Apple |

Dua printer acuan pemilik (CMT-58 atau RPP02N, dan C58BT-PRO): keterangan penjual menyebut Bluetooth dan ESC/POS, tapi **tidak ada sumber resmi** soal dukungan iPhone. Buktinya harus dari printer asli.

## Paket baru yang butuh izin pemilik
Semua dari Expo sendiri kecuali yang terakhir. Versinya mengikuti SDK 58 yang sudah terpasang.
| Paket | Buat |
|---|---|
| `expo-secure-store` | Token, kunci database, kunci sidik jari |
| `expo-local-authentication` | Tahu HP-nya punya sidik jari atau wajah |
| `expo-camera` | Absen foto muka dan pindai barcode |
| `expo-notifications` | Izin notifikasi dan buka halaman yang tepat |
| `expo-file-system`, `expo-sharing` | Simpan dan bagikan Excel |
| `expo-dev-client` | Aplikasi percobaan di HP asli, karena kode native tidak jalan di Expo Go |
| `@noble/ed25519` | Tanda tangan sidik jari. Kecil dan tanpa paket turunan |

Printer dibuat sebagai modul sendiri di dalam `apps/mobile/modules`, jadi tidak perlu paket Bluetooth orang lain.

## Uji
**Server, yang mencoba membobol:** token penyegar dicuri dan dipakai dua pihak, sepuluh penyegaran bersamaan, token aplikasi dari browser, cookie di jalur aplikasi, token sesudah keluar, ganti sandi, dan dikeluarkan, menebak PIN bersamaan, PIN orang lain, tantangan sidik jari dipakai ulang, basi, dan milik kunci lain, nota yang sama lewat dua jalur bersamaan, izin orang lain, notifikasi usaha lain, dan mendaftarkan HP orang lain.

**Aplikasi:** database antrean diuji dengan mesin SQLite asli: mati di tiap titik, jawaban hilang, server mati, sibuk, dan balik lagi, dua kali tekan, 100 nota, memori penuh, jam mundur, ganti orang. Hasil akhirnya dicocokkan ke server: jumlah nota, stok, dan laci harus pas.

**Layar:** cuma yang baru, berubah, atau dihapus, di 320, 360, 800x1280, dan 1280x800, dengan huruf 200%.

**Butuh barang asli, jadi belum bisa dibuktikan dari laptop:** Bluetooth ke printer, sidik jari, kamera, internet putus di HP, dan semuanya di iPhone.

## Cara membatalkan
Migrasinya cuma menambah tabel. Jalur aplikasi terpisah dari jalur web, jadi mencabutnya tidak mengganggu dashboard. Nota tanpa internet yang sudah masuk tidak ikut dihapus.
