# Rencana panduan dan tur pertama masuk
> 31 Des 2026, permintaan pemilik. **Status: kerangka dan contoh Kelontong serta Toko online jadi 31 Des 2026, belum dipasang.** Isinya dikerjakan Antigravity lewat [peta kerja](../panduan-kerja/ATURAN.md), lalu diperiksa Claude. Tur dan pencatatannya di server dikerjakan Claude.

## 1. Keputusan yang disarankan
| Pertanyaan | Saran | Alasannya |
|---|---|---|
| PDF atau web? | **Web**, ditambah tombol "Simpan jadi PDF" | Web bisa dibetulkan kapan saja dan dibuka dari HP. PDF yang sudah disebar tidak bisa ditarik kalau tombolnya berubah |
| Satu panduan buat semua? | **Beda tiap usaha** | Menu dan urutan kerjanya memang beda |
| Dibuka dari mana? | Situs, dan menu Bantuan di dashboard dan aplikasi | Dari dalam aplikasi langsung terbuka panduan usahanya sendiri |
| Turnya sepanjang apa? | **Paling banyak 4 langkah**, sekali seumur akun | Tur panjang biasanya dilewati |

## 2. Yang sudah ada dan dipakai lagi
- Halaman `/cara-pakai`: lima panduan umum tanpa gambar, contohnya memakai menu toko. Halaman ini diganti isinya.
- Kartu "Mulai dari sini, yuk" di Beranda, web dan HP. Isinya sudah mengikuti menu tiap usaha. Tetap dipakai.
- `packages/data/src/alur.ts`: 49 alur, lengkap dengan urutan dan kapan uangnya diterima. Panduan mengambil urutannya dari sini, jadi tidak ditulis dua kali.
- `contracts/peta-usaha.json`: 10 kategori, 57 jenis usaha, dan nama menunya.

## 3. Susunan panduan
Tidak dibuat 57 panduan terpisah, karena banyak yang sama dan akan sulit dijaga. Tiap panduan disusun dari tiga lapis:

| Lapis | Jumlah | Isinya |
|---|---|---|
| **Umum** | 6 | Isi barang atau layanan, tutup kasir, catat pengeluaran, karyawan, lihat laporan, minta bantuan |
| **Cara kerja kategori** | 10 | Satu pekerjaan utama dari awal sampai uangnya diterima, dengan gambar layar |
| **Khas jenis usaha** | 57 | Dua atau tiga kalimat, urutan alurnya, dan contoh barang yang cocok |

Yang dilihat pemilik laundry kiloan, misalnya:
1. **Mulai hari ini:** isi tarif cuci, lalu catat cucian pertama.
2. **Kerjaan sehari-hari:** terima, timbang, cuci, siap diambil, bayar.
3. **Beres-beres:** tutup kasir dan lihat untung.
4. **Kalau butuh lebih:** karyawan, cabang, toko online.

Alamatnya `/panduan`, lalu `/panduan/laundry-kiloan`. `/cara-pakai` dialihkan ke sana. Usaha yang memakai beberapa alur cukup memilih "Cara kerjamu yang mana?", dan yang tampil hanya satu.

### Aturan isi
- Satu panduan satu pekerjaan, paling banyak 5 langkah. Satu langkah satu kalimat dan satu gambar.
- Nama tombol ditulis persis seperti di layar.
- Tanpa istilah teknis. Hal yang jarang dipakai ditaruh di bawah, tertutup.
- Web dan HP dipisah dengan pilihan "Di HP" dan "Di laptop". Yang terbuka duluan mengikuti perangkatnya.
- Fitur yang belum dijual tidak masuk panduan.

## 4. Gambar layar
- Diambil otomatis dari usaha contoh dengan data rekaan. Tidak pernah dari data usaha asli.
- Satu tombol yang harus ditekan diberi lingkaran. Tidak ada panah dan tulisan bertumpuk.
- Lapis umum dan kategori punya gambar. Lapis jenis usaha memakai gambar kategorinya, kecuali layarnya memang beda.
- Perkiraan awal: 16 panduan, sekitar 4 gambar, HP dan laptop, jadi sekitar 130 gambar.
- Kalau tampilan berubah, perintahnya dijalankan lagi. Ujinya gagal kalau tombol yang disebut panduan sudah tidak ada di layar.

## 5. Panduan fitur tambahan
Satu halaman "Cara beli fitur tambahan", lalu satu panduan pendek buat tiap fitur yang benar-benar dijual: Toko online, Tambahan staf, Tambahan cabang, Desain nota premium, dan Bantuan atur usaha.

Isi tiap panduan: gunanya apa, cocok buat siapa, harganya, cara beli, **sesudah dibeli harus ngapain**, dan apa yang terjadi kalau masanya habis. Harganya diambil dari server, tidak ditulis di panduan.

- Sesudah pembayaran beres, muncul tombol "Cara pakainya" ke panduan fitur itu.
- Selama testing, ditulis bahwa pembayarannya simulasi. Tulisan itu hilang sendiri waktu pembayaran asli menyala.
- **Aplikasi HP tidak menampilkan cara beli dan harganya**, sesuai keputusan [0040](../decisions/0040-rilis-android.md). Cara memakai fitur yang sudah dibeli tetap ada.

## 6. Tur pertama masuk
Tur menunjuk tombol yang asli di layar. Bukan gambar atau video.

| Langkah | Pemilik | Kasir atau karyawan |
|---|---|---|
| 1 | "Ini menu utamamu", sesuai usahanya | "Ini menu kerjamu" |
| 2 | "Isi jualanmu di sini" | "Catat dari sini" |
| 3 | "Lihat uangmu di sini" | "Tutup kasir di sini", kalau punya akses |
| 4 | "Bingung? Buka Bantuan" | sama |

### Supaya tidak jadi spam
- Muncul sekali di Beranda, sesudah halamannya siap. Tidak pernah muncul waktu orang sedang jualan atau membayar.
- Tombol "Lewati" ada di setiap langkah. Lewati dihitung selesai, dan tidak ditanya lagi.
- Diingat di **akun**, bukan di HP atau browser. Ganti HP tidak mengulang turnya.
- Usaha yang sudah punya transaksi tidak diberi tur. Turnya buat yang memang baru.
- Tidak pernah tampil bareng poster. Poster dulu, turnya menunggu sampai ditutup.
- Mau melihat lagi? Ada "Ulangi tur" di menu Bantuan.

### Waktu ada fitur baru
- Bukan tur ulang. Cuma satu kartu kecil "Baru" di Beranda, dengan tombol "Lihat caranya" dan "Tutup".
- Paling banyak satu kartu sekali tampil. Kalau ada beberapa, yang terbaru saja.
- Cuma muncul kalau fiturnya cocok dengan usahanya dan orang itu punya aksesnya.
- Akun yang dibuat sesudah fiturnya ada tidak melihatnya, karena buat dia itu bukan hal baru.
- Perbaikan kecil tidak diumumkan. Tim yang menentukan mana yang layak.

## 7. Yang perlu dibuat
| Bagian | Pekerjaan |
|---|---|
| Server | Tabel kecil: akun, kunci tur, waktu selesai. Setiap akun cuma bisa membaca dan mengubah miliknya sendiri |
| Isi panduan | Satu berkas bersama di `packages/data`, dipakai web, dashboard, dan HP |
| Situs | Halaman pilih usaha, halaman panduan, dan tampilan cetak buat PDF |
| Dashboard dan HP | Tur, kartu "Baru", dan pintu ke panduan dari menu Bantuan |
| Alat gambar | Pengambil gambar otomatis dan ujinya |

Tidak perlu paket atau layanan baru.

## 8. Urutan kerja
Dibuat bertahap supaya hasil pertamanya bisa dinilai pemilik sebelum diperbanyak.

- [ ] **Tahap 1, contoh:** panduan lengkap Kelontong, Kafe, dan Laundry kiloan, ditambah panduan beli Toko online. Pemilik menilai bahasa, gambar, dan panjangnya.
- [ ] **Tahap 2, tur:** tur pertama dan kartu "Baru" di dashboard dan HP.
- [ ] **Tahap 3, sisanya:** tujuh kategori lain, 57 jenis usaha, dan panduan empat fitur tambahan lain.
- [ ] **Tahap 4:** tombol simpan jadi PDF, uji menyeluruh, lalu dipasang. Kemasan server belum menyalin `apps/web/public`, jadi `tampilan.Dockerfile` ditambah dulu. Tur di HP butuh APK baru.

## 9. Ujinya
- Semua 57 jenis usaha punya panduan, dan semua menu serta tombol yang disebut memang ada.
- Tur tidak muncul lagi sesudah selesai, dilewati, keluar masuk, dan ganti perangkat.
- Karyawan tidak ditunjuk ke menu yang tidak bisa dia buka.
- Akun lain tidak bisa membaca atau mengubah catatan tur orang.
- Tur dan panduan bisa dipakai dengan keyboard, dan enak dibaca di layar 360 px.
- Dicoba satu dua tester yang belum pernah memakai aplikasinya: jualan pertama selesai tanpa dibantu.
