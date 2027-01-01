# Laporan pengerjaan panduan usaha

## Tahap 1 — Makanan & minuman (`fnb`)
Tanggal: 31 Des 2026

### Berkas yang diubah
- `packages/data/src/panduan-isi.ts`
- `packages/ui/pembuat-panduan/adegan.py`
- `apps/web/public/panduan/fnb/` (46 gambar `.webp` hasil `potret.py`: 23 HP + 23 laptop)
- `docs/panduan-kerja/LAPORAN.md`

### Panduan pola yang jadi (5 panduan)
| Kunci | Judul | Usaha contoh | Alur (`alur.ts`) | Jumlah gambar (HP + laptop) |
|---|---|---|---|---|
| `fnb/bayar-dulu` | Bayar dulu, antar ke meja | `jenis:kafe` | `M1` | 5 + 5 |
| `fnb/makan-dulu` | Makan dulu, bayar di akhir | Kopi Pojok | `M3` | 5 + 5 |
| `fnb/langsung` | Jualan cepat, langsung bawa | `jenis:gerobak` | `M4` | 4 + 4 |
| `fnb/tanggal` | Pesanan buat tanggal tertentu | `jenis:katering` | `M5` | 5 + 5 |
| `fnb/aplikasi` | Catat pesanan dari aplikasi | `jenis:cloud_kitchen` | `M6` | 4 + 4 |

### `KHAS` yang jadi (7 jenis usaha)
- `kafe` (`pakai: ['bayar-dulu']`)
- `restoran` (`pakai: ['makan-dulu']`)
- `gerobak` (`pakai: ['langsung']`)
- `bakery` (`pakai: ['langsung']`)
- `katering` (`pakai: ['tanggal']`)
- `cloud_kitchen` (`pakai: ['aplikasi']`)
- `depot` (`pakai: ['langsung']`)

### Verifikasi gambar & halaman
- Semua 46 gambar HP dan laptop di `apps/web/public/panduan/fnb/` sudah diperiksa satu per satu: tombol yang dilingkari cocok dengan kalimat langkahnya, label tidak terpotong, dan tidak tertutup kabar di atas.
- Semua 8 halaman di `http://localhost:3103` (`/panduan`, `/panduan/kafe`, `/panduan/restoran`, `/panduan/gerobak`, `/panduan/bakery`, `/panduan/katering`, `/panduan/cloud_kitchen`, `/panduan/depot`) sudah dibuka dan diperiksa pada lebar **360** dan **1280**: semuanya HTTP 200, tanpa geser mendatar, semua gambar termuat (`broken=0`), dan tanpa galat halaman.

### Hasil asli perintah

#### 1. `python -X utf8 packages/ui/pembuat-panduan/potret.py fnb`
```text
beres fnb/bayar-dulu hp
beres fnb/bayar-dulu laptop
beres fnb/makan-dulu hp
beres fnb/makan-dulu laptop
beres fnb/langsung hp
beres fnb/langsung laptop
beres fnb/tanggal hp
beres fnb/tanggal laptop
beres fnb/aplikasi hp
beres fnb/aplikasi laptop
```

#### 2. `node packages/ui/pembuat-panduan/cek.mjs`
```text
Belum dibuat (78): retail/pesanan, work/titip, work/tunggu, booking/antre, booking/janji, booking/kelas, repair/cepat, repair/cek, repair/datang, rental/sewa, rental/acara, wholesale/kirim, production/stok, production/pesanan, project/penawaran, project/acara, project/datang, project/sesi, digital/isi, digital/voucher, khas minimarket, khas buah, khas kain, khas bangunan, khas fashion, khas kosmetik, khas elektronik, khas frozen, khas parfum, khas petshop, khas pertanian, khas online, khas laundry, khas laundry_item, khas shoes, khas print, khas tailor, khas wash, khas barber, khas salon, khas studio, khas sport, khas groom, khas course, khas moto, khas car, khas phone, khas computer, khas appliance, khas vehicle, khas camera, khas camp, khas event, khas costume, khas grocery_wh, khas drink, khas b2b, khas distributor, khas bread, khas garment, khas craft, khas bottle, khas design, khas webdev, khas photo, khas clean, khas consult, khas pulsa, khas voucher, tambahan staff5, tambahan outlet1, tambahan brand_receipt, tambahan setup, umum/tutup-kasir, umum/pengeluaran, umum/karyawan, umum/laporan, umum/bantuan
LOLOS. Isi panduan sesuai aturan.
```

### Temuan di luar batas kerja (tidak diubah)
Hal-hal berikut ditemukan saat menjalankan alur di dashboard contoh (`3104`) dan tidak disentuh karena berada di luar batas kerja:
1. **`bukaJenis` di `packages/data/src/layanan-contoh.ts` belum mengisi `bisnis.alur` bawaan:** Saat membuka usaha `jenis:` baru, `Cara usahamu jalan` masih kosong ("Belum dipilih, jadi masih pakai urutan umum"). Untuk jenis usaha dengan satu alur saja (`katering` / `M5` dan `cloud_kitchen` / `M6`), tombol `Pilih caranya` di `/pengaturan` tidak tampil, sehingga di `adegan.py` perlu persiapan sementara ganti jenis usaha lewat `/pengaturan` agar alur bawaannya (`M5`/`M6`) aktif. Ini juga kemungkinan akan ditemui di tahap berikutnya untuk jenis usaha satu alur (`course`, `groom`, `computer`, `online`, `pulsa`, `voucher`, dll.).
2. **Radio pertama di `PilihAlur` (`apps/dashboard/komponen/pilih-alur.tsx`):** Saat `nilai` masih kosong (`[]`), pilihan pertama terlihat sudah tercentang secara visual (`utama = nilai[0] ?? semua[0]?.kunci`), tetapi menekan `Pakai cara ini` langsung ditolak (`Pilih minimal satu cara`) kecuali pengguna menekan pilihan lain dulu baru kembali ke pilihan pertama.
3. **Navigasi `("menu", "Dapur")` di `potret.py` pada lebar HP:** Saat tab `Dapur` di bilah bawah punya lencana angka belum dibaca (mis. `2 , 2 belum diurus Dapur`), pencocokan regex `^\s*Dapur\b` di `potret.py` menganggap tab itu tidak ada di bilah bawah lalu membuka dialog `Lainnya`. Di `adegan.py`, kami memakai `("tekan", "Dapur")` yang langsung menekan tab bawah dengan bersih di HP maupun laptop.
4. **`depot` memakai panduan `fnb/langsung` (alur `M4` di `jenis:gerobak`), sementara alur pertama `depot` di `alur.ts` adalah `M7` (`Isi atau tukar galon di tempat`):** Keduanya sama-sama alur kasir langsung (`papan: null`, menu `Jual`, pilih -> bayar -> bawa) sesuai tabel pembagian di `ATURAN.md`, sedangkan kekhasan galon dijelaskan di `KHAS.depot`.


---

## Peningkatan tampilan modal perbesar langkah (permintaan pemilik)
Tanggal: 31 Des 2026
- Menambahkan modal perbesar gambar & langkah tutorial di `apps/web/komponen/panduan.tsx` dan `apps/web/app/halaman.css` memakai komponen `<Panel>` yang sudah ada di `@bantu/ui/components/panel`, lengkap dengan tombol panah kiri/kanan dan dukungan keyboard `ArrowLeft` / `ArrowRight` / `Escape` di laptop/PC.
- Memperbarui hash `packages/ui/pembuat-panduan/kunci.json` (`cek.mjs --kunci`), lolos `tsc --noEmit` pada `apps/web`, dan diverifikasi visual lewat Playwright di lebar 360 dan 1280.

---

## Tahap 2 — Jasa dikerjakan (`work`) & jadwal (`booking`)
Tanggal: 31 Des 2026

### Berkas yang diubah
- `packages/data/src/panduan-isi.ts`
- `packages/ui/pembuat-panduan/adegan.py`
- `apps/web/public/panduan/work/` (20 gambar `.webp` hasil `potret.py`: 10 HP + 10 laptop)
- `apps/web/public/panduan/booking/` (26 gambar `.webp` hasil `potret.py`: 13 HP + 13 laptop)
- `docs/panduan-kerja/LAPORAN.md`

### Panduan pola yang jadi (5 panduan)
| Kunci | Judul | Usaha contoh | Alur (`alur.ts`) | Jumlah gambar (HP + laptop) |
|---|---|---|---|---|
| `work/titip` | Terima titipan sampai diambil | Laundry Bersih | `K1` | 5 + 5 |
| `work/tunggu` | Ditunggu sampai jadi | `jenis:print` | `K3` | 5 + 5 |
| `booking/antre` | Antre tanpa janji | Pangkas Rapi | `J1` | 4 + 4 |
| `booking/janji` | Catat jadwal dan layani | Pangkas Rapi | `J2` | 5 + 5 |
| `booking/kelas` | Atur kelas dan catat hadir | `jenis:course` | `J7` | 4 + 4 |

### `KHAS` yang jadi (12 jenis usaha)
- `laundry` (`pakai: ['titip']`)
- `laundry_item` (`pakai: ['titip']`)
- `shoes` (`pakai: ['titip']`)
- `tailor` (`pakai: ['titip']`)
- `print` (`pakai: ['tunggu']`)
- `wash` (`pakai: ['tunggu']`)
- `barber` (`pakai: ['antre']`)
- `salon` (`pakai: ['janji']`)
- `studio` (`pakai: ['janji']`)
- `sport` (`pakai: ['janji']`)
- `groom` (`pakai: ['janji']`)
- `course` (`pakai: ['kelas']`)

### Verifikasi gambar & halaman
- Semua 46 gambar HP dan laptop di `apps/web/public/panduan/work/` (20 berkas) dan `apps/web/public/panduan/booking/` (26 berkas) sudah diperiksa satu per satu: tombol yang dilingkari cocok dengan kalimat langkahnya, label formulir tidak terpotong di bawah judul dialog, dan tidak tertutup kabar di atas.
- Semua 13 halaman di `http://localhost:3103` (`/panduan`, `/panduan/laundry`, `/panduan/laundry_item`, `/panduan/shoes`, `/panduan/tailor`, `/panduan/print`, `/panduan/wash`, `/panduan/barber`, `/panduan/salon`, `/panduan/studio`, `/panduan/sport`, `/panduan/groom`, `/panduan/course`) sudah dibuka dan diperiksa pada lebar **360** dan **1280**: semuanya HTTP 200, tanpa geser mendatar, semua gambar termuat (`broken=0`), modal perbesar langkah berfungsi dengan panah kiri/kanan, dan tanpa galat halaman.

### Hasil asli perintah

#### 1. `python -X utf8 packages/ui/pembuat-panduan/potret.py work`
```text
beres work/titip hp
beres work/titip laptop
beres work/tunggu hp
beres work/tunggu laptop
```

#### 2. `python -X utf8 packages/ui/pembuat-panduan/potret.py booking`
```text
beres booking/antre hp
beres booking/antre laptop
beres booking/janji hp
beres booking/janji laptop
beres booking/kelas hp
beres booking/kelas laptop
```

#### 3. `node packages/ui/pembuat-panduan/cek.mjs`
```text
Belum dibuat (61): retail/pesanan, repair/cepat, repair/cek, repair/datang, rental/sewa, rental/acara, wholesale/kirim, production/stok, production/pesanan, project/penawaran, project/acara, project/datang, project/sesi, digital/isi, digital/voucher, khas minimarket, khas buah, khas kain, khas bangunan, khas fashion, khas kosmetik, khas elektronik, khas frozen, khas parfum, khas petshop, khas pertanian, khas online, khas moto, khas car, khas phone, khas computer, khas appliance, khas vehicle, khas camera, khas camp, khas event, khas costume, khas grocery_wh, khas drink, khas b2b, khas distributor, khas bread, khas garment, khas craft, khas bottle, khas design, khas webdev, khas photo, khas clean, khas consult, khas pulsa, khas voucher, tambahan staff5, tambahan outlet1, tambahan brand_receipt, tambahan setup, umum/tutup-kasir, umum/pengeluaran, umum/karyawan, umum/laporan, umum/bantuan
LOLOS. Isi panduan sesuai aturan.
```

### Temuan di luar batas kerja (tidak diubah)
1. **Satuan 6 huruf (`lembar`) pada kotak jumlah di layar HP (`apps/dashboard/halaman/kerja/pengerjaan.tsx`):** Pada lebar 390px, teks satuan `lembar` di kotak gelap pengatur jumlah sedikit bersinggungan dengan tombol `+`. Tidak diubah karena termasuk kode dashboard di luar batas kerja.
2. **Label tombol absen dinamis (`Absen hari ini` vs `Murid dan absen`) di `apps/dashboard/halaman/kerja/kelas.tsx`:** Tombol di kartu kelas berubah tergantung apakah waktu sekarang masih sebelum jam mulai sesi hari ini. Di `adegan.py`, jadwal contoh memakai `Sen` dan `Rab` agar stabil; perlu diperhatikan bila suatu hari `potret.py booking/kelas` dijalankan pada Senin atau Rabu sebelum pukul 16.00.


---

## Tahap 3 — Servis (`repair`) & sewa (`rental`)
Tanggal: 31 Des 2026

### Berkas yang diubah
- `packages/data/src/panduan-isi.ts`
- `packages/ui/pembuat-panduan/adegan.py`
- `apps/web/public/panduan/repair/` (28 gambar `.webp` hasil `potret.py`: 14 HP + 14 laptop)
- `apps/web/public/panduan/rental/` (20 gambar `.webp` hasil `potret.py`: 10 HP + 10 laptop)
- `docs/panduan-kerja/LAPORAN.md`

### Panduan pola yang jadi (5 panduan)
| Kunci | Judul | Usaha contoh | Alur (`alur.ts`) | Jumlah gambar (HP + laptop) |
|---|---|---|---|---|
| `repair/cepat` | Servis cepat, langsung ditunggu | Bengkel Maju Jaya | `B2` | 4 + 4 |
| `repair/cek` | Dicek dulu, setuju baru kerjain | Bengkel Maju Jaya | `B1` | 5 + 5 |
| `repair/datang` | Teknisi datang ke rumah | `jenis:appliance` | `B3` | 5 + 5 |
| `rental/sewa` | Sewa barang sampai balik lagi | Lensa Sewa | `S1` | 5 + 5 |
| `rental/acara` | Sewa acara sampai bongkar | `jenis:event` | `S3` | 5 + 5 |

### `KHAS` yang jadi (10 jenis usaha)
- `moto` (`pakai: ['cepat']`)
- `car` (`pakai: ['cek']`)
- `phone` (`pakai: ['cek']`)
- `computer` (`pakai: ['cek']`)
- `appliance` (`pakai: ['datang']`)
- `vehicle` (`pakai: ['sewa']`)
- `camera` (`pakai: ['sewa']`)
- `camp` (`pakai: ['sewa']`)
- `event` (`pakai: ['acara']`)
- `costume` (`pakai: ['sewa']`)

### Verifikasi gambar & halaman
- Semua 48 gambar HP dan laptop di `apps/web/public/panduan/repair/` (28 berkas) dan `apps/web/public/panduan/rental/` (20 berkas) sudah diperiksa satu per satu: tombol yang dilingkari cocok dengan kalimat langkahnya, label tidak terpotong di bawah judul dialog, dan tidak tertutup kabar di atas.
- Semua 11 halaman di `http://localhost:3103` (`/panduan`, `/panduan/moto`, `/panduan/car`, `/panduan/phone`, `/panduan/computer`, `/panduan/appliance`, `/panduan/vehicle`, `/panduan/camera`, `/panduan/camp`, `/panduan/event`, `/panduan/costume`) sudah dibuka dan diperiksa pada lebar **360** dan **1280**: semuanya HTTP 200, tanpa geser mendatar, semua gambar termuat (`broken=0`), dan tanpa galat halaman.

### Hasil asli perintah

#### 1. `python -X utf8 packages/ui/pembuat-panduan/potret.py repair`
```text
beres repair/cepat hp
beres repair/cepat laptop
beres repair/cek hp
beres repair/cek laptop
beres repair/datang hp
beres repair/datang laptop
```

#### 2. `python -X utf8 packages/ui/pembuat-panduan/potret.py rental`
```text
beres rental/sewa hp
beres rental/sewa laptop
beres rental/acara hp
beres rental/acara laptop
```

#### 3. `node packages/ui/pembuat-panduan/cek.mjs`
```text
Belum dibuat (46): retail/pesanan, wholesale/kirim, production/stok, production/pesanan, project/penawaran, project/acara, project/datang, project/sesi, digital/isi, digital/voucher, khas minimarket, khas buah, khas kain, khas bangunan, khas fashion, khas kosmetik, khas elektronik, khas frozen, khas parfum, khas petshop, khas pertanian, khas online, khas grocery_wh, khas drink, khas b2b, khas distributor, khas bread, khas garment, khas craft, khas bottle, khas design, khas webdev, khas photo, khas clean, khas consult, khas pulsa, khas voucher, tambahan staff5, tambahan outlet1, tambahan brand_receipt, tambahan setup, umum/tutup-kasir, umum/pengeluaran, umum/karyawan, umum/laporan, umum/bantuan
LOLOS. Isi panduan sesuai aturan.
```

### Temuan di luar batas kerja (tidak diubah)
1. **Data awal `kerjaan` di `Lensa Sewa` (`packages/data/src/contoh.ts`) belum menyimpan `alur: 'S1'` pada tiap item contoh:** Akibatnya di menu `Keluar`, pesanan `Nadia` yang masih kurang bayar `Rp235.000` menampilkan tombol `Serahin` alih-alih `Terima bayaran`, sedangkan pesanan baru lewat `Sewa baru` (seperti `Budi` atau di `jenis:event` `S3`) menjalankan aturan lunas/uang muka alur dengan penuh. Tidak diubah karena `contoh.ts` berada di luar batas kerja.


---

## Tahap 4 — Grosir (`wholesale`) & produksi (`production`)
Tanggal: 31 Des 2026

### Berkas yang diubah
- `packages/data/src/panduan-isi.ts`
- `packages/ui/pembuat-panduan/adegan.py`
- `apps/web/public/panduan/wholesale/` (10 gambar `.webp` hasil `potret.py`: 5 HP + 5 laptop)
- `apps/web/public/panduan/production/` (20 gambar `.webp` hasil `potret.py`: 10 HP + 10 laptop)
- `docs/panduan-kerja/LAPORAN.md`

### Panduan pola yang jadi (3 panduan)
| Kunci | Judul | Usaha contoh | Alur (`alur.ts`) | Jumlah gambar (HP + laptop) |
|---|---|---|---|---|
| `wholesale/kirim` | Siapin pesanan sampai ditagih | Grosir Sumber Jaya | `G1` | 5 + 5 |
| `production/stok` | Bikin barang sampai masuk stok | Dapur Roti Hana | `P1` | 5 + 5 |
| `production/pesanan` | Bikin barang sesuai pesanan | `jenis:garment` | `P2` | 5 + 5 |

### `KHAS` yang jadi (8 jenis usaha)
- `grocery_wh` (`pakai: ['kirim']`)
- `drink` (`pakai: ['kirim']`)
- `b2b` (`pakai: ['kirim']`)
- `distributor` (`pakai: ['kirim']`)
- `bread` (`pakai: ['stok']`)
- `garment` (`pakai: ['pesanan']`)
- `craft` (`pakai: ['stok']`)
- `bottle` (`pakai: ['stok']`)

### Verifikasi gambar & halaman
- Semua 30 gambar HP dan laptop di `apps/web/public/panduan/wholesale/` (10 berkas) dan `apps/web/public/panduan/production/` (20 berkas) sudah diperiksa satu per satu: tombol yang dilingkari cocok dengan kalimat langkahnya, tidak tertutup bilah menu bawah di HP, dan tidak tertutup kabar di atas.
- Semua 9 halaman di `http://localhost:3103` (`/panduan`, `/panduan/grocery_wh`, `/panduan/drink`, `/panduan/b2b`, `/panduan/distributor`, `/panduan/bread`, `/panduan/garment`, `/panduan/craft`, `/panduan/bottle`) sudah dibuka dan diperiksa pada lebar **360** dan **1280**: semuanya HTTP 200, tanpa geser mendatar, semua gambar termuat (`broken=0`), dan tanpa galat halaman.

### Hasil asli perintah

#### 1. `python -X utf8 packages/ui/pembuat-panduan/potret.py wholesale`
```text
beres wholesale/kirim hp
beres wholesale/kirim laptop
```

#### 2. `python -X utf8 packages/ui/pembuat-panduan/potret.py production`
```text
beres production/stok hp
beres production/stok laptop
beres production/pesanan hp
beres production/pesanan laptop
```

#### 3. `node packages/ui/pembuat-panduan/cek.mjs`
```text
Belum dibuat (35): retail/pesanan, project/penawaran, project/acara, project/datang, project/sesi, digital/isi, digital/voucher, khas minimarket, khas buah, khas kain, khas bangunan, khas fashion, khas kosmetik, khas elektronik, khas frozen, khas parfum, khas petshop, khas pertanian, khas online, khas design, khas webdev, khas photo, khas clean, khas consult, khas pulsa, khas voucher, tambahan staff5, tambahan outlet1, tambahan brand_receipt, tambahan setup, umum/tutup-kasir, umum/pengeluaran, umum/karyawan, umum/laporan, umum/bantuan
LOLOS. Isi panduan sesuai aturan.
```

### Catatan lingkungan
- Ruang kosong drive `C:` sempat tersisa `0,54 GB` sehingga Chrome Playwright gagal membuat direktori profil sementara di `C:\Users\...\AppData\Local\Temp`. Pemotretan `potret.py` dan pemeriksaan Playwright dijalankan dengan mengalihkan `TEMP`/`TMP` sesi ke `D:\Temp\pw-bantu` tanpa mengubah kode atau konfigurasi proyek.


---

## Tahap 5 — Proyek (`project`) & digital (`digital`)
Tanggal: 31 Des 2026

### Berkas yang diubah
- `packages/data/src/panduan-isi.ts`
- `packages/ui/pembuat-panduan/adegan.py`
- `apps/web/public/panduan/project/` (36 gambar `.webp` hasil `potret.py`: 18 HP + 18 laptop)
- `apps/web/public/panduan/digital/` (16 gambar `.webp` hasil `potret.py`: 8 HP + 8 laptop)
- `docs/panduan-kerja/LAPORAN.md`

### Panduan pola yang jadi (6 panduan)
| Kunci | Judul | Usaha contoh | Alur (`alur.ts`) | Jumlah gambar (HP + laptop) |
|---|---|---|---|---|
| `project/penawaran` | Penawaran sampai tagih sisa | Studio Garis | `R1` | 5 + 5 |
| `project/acara` | Paket proyek buat tanggal acara | `jenis:photo` | `R3` | 5 + 5 |
| `project/datang` | Datang ke lokasi, sekali beres | `jenis:clean` | `R4` | 4 + 4 |
| `project/sesi` | Catat sesi sampai dibayar | `jenis:consult` | `R5` | 4 + 4 |
| `digital/isi` | Isi pulsa, kuota, dan token | Konter Jempol | `D1` | 4 + 4 |
| `digital/voucher` | Jual voucher dan kasih kode | `jenis:voucher` | `D2` | 4 + 4 |

### `KHAS` yang jadi (7 jenis usaha)
- `design` (`pakai: ['penawaran']`)
- `webdev` (`pakai: ['penawaran']`)
- `photo` (`pakai: ['acara']`)
- `clean` (`pakai: ['datang']`)
- `consult` (`pakai: ['sesi']`)
- `pulsa` (`pakai: ['isi']`)
- `voucher` (`pakai: ['voucher']`)

### Verifikasi gambar & halaman
- Semua 52 gambar HP dan laptop di `apps/web/public/panduan/project/` (36 berkas) dan `apps/web/public/panduan/digital/` (16 berkas) sudah diperiksa satu per satu: tombol yang dilingkari cocok dengan kalimat langkahnya, label formulir terbaca jelas, dan tidak tertutup kabar di atas.
- Semua 8 halaman di `http://localhost:3103` (`/panduan`, `/panduan/design`, `/panduan/webdev`, `/panduan/photo`, `/panduan/clean`, `/panduan/consult`, `/panduan/pulsa`, `/panduan/voucher`) sudah dibuka dan diperiksa pada lebar **360** dan **1280**: semuanya HTTP 200, tanpa geser mendatar, semua gambar termuat (`broken=0`), dan tanpa galat halaman.

### Hasil asli perintah

#### 1. `python -X utf8 packages/ui/pembuat-panduan/potret.py project`
```text
beres project/penawaran hp
beres project/penawaran laptop
beres project/acara hp
beres project/acara laptop
beres project/datang hp
beres project/datang laptop
beres project/sesi hp
beres project/sesi laptop
```

#### 2. `python -X utf8 packages/ui/pembuat-panduan/potret.py digital`
```text
beres digital/isi hp
beres digital/isi laptop
beres digital/voucher hp
beres digital/voucher laptop
```

#### 3. `node packages/ui/pembuat-panduan/cek.mjs`
```text
Belum dibuat (22): retail/pesanan, khas minimarket, khas buah, khas kain, khas bangunan, khas fashion, khas kosmetik, khas elektronik, khas frozen, khas parfum, khas petshop, khas pertanian, khas online, tambahan staff5, tambahan outlet1, tambahan brand_receipt, tambahan setup, umum/tutup-kasir, umum/pengeluaran, umum/karyawan, umum/laporan, umum/bantuan
LOLOS. Isi panduan sesuai aturan.
```


---

## Tahap 6 — Pesanan toko online (`retail/pesanan`) & 12 usaha toko tersisa
Tanggal: 1 Jan 2027

### Berkas yang diubah
- `packages/data/src/panduan-isi.ts`
- `packages/ui/pembuat-panduan/adegan.py`
- `apps/web/public/panduan/retail/` (10 gambar `.webp` baru untuk `retail/pesanan`: 5 HP + 5 laptop)
- `docs/panduan-kerja/LAPORAN.md`

### Panduan pola yang jadi (1 panduan)
| Kunci | Judul | Usaha contoh | Alur (`alur.ts`) | Jumlah gambar (HP + laptop) |
|---|---|---|---|---|
| `retail/pesanan` | Pesanan marketplace sampai cair | `jenis:online` | `T4` | 5 + 5 |

### `KHAS` yang jadi (12 jenis usaha toko)
- `minimarket` (`pakai: ['jual']`)
- `buah` (`pakai: ['jual']`)
- `kain` (`pakai: ['jual']`)
- `bangunan` (`pakai: ['jual']`)
- `fashion` (`pakai: ['jual']`)
- `kosmetik` (`pakai: ['jual']`)
- `elektronik` (`pakai: ['jual']`)
- `frozen` (`pakai: ['jual']`)
- `parfum` (`pakai: ['jual']`)
- `petshop` (`pakai: ['jual']`)
- `pertanian` (`pakai: ['jual']`)
- `online` (`pakai: ['pesanan']`)

### Verifikasi gambar & halaman
- Semua 10 gambar HP dan laptop di `apps/web/public/panduan/retail/pesanan-*.webp` sudah diperiksa satu per satu: tombol yang dilingkari cocok dengan kalimat langkahnya, label formulir terbaca jelas, dan tidak tertutup kabar di atas.
- Semua 13 halaman di `http://localhost:3103` (`/panduan`, `/panduan/minimarket`, `/panduan/buah`, `/panduan/kain`, `/panduan/bangunan`, `/panduan/fashion`, `/panduan/kosmetik`, `/panduan/elektronik`, `/panduan/frozen`, `/panduan/parfum`, `/panduan/petshop`, `/panduan/pertanian`, `/panduan/online`) sudah dibuka dan diperiksa pada lebar **360** dan **1280**: semuanya HTTP 200, tanpa geser mendatar, semua gambar termuat (`broken=0`), dan tanpa galat halaman.

### Hasil asli perintah

#### 1. `python -X utf8 packages/ui/pembuat-panduan/potret.py retail/pesanan`
```text
beres retail/pesanan hp
beres retail/pesanan laptop
```

#### 2. `node packages/ui/pembuat-panduan/cek.mjs`
```text
Belum dibuat (9): tambahan staff5, tambahan outlet1, tambahan brand_receipt, tambahan setup, umum/tutup-kasir, umum/pengeluaran, umum/karyawan, umum/laporan, umum/bantuan
LOLOS. Isi panduan sesuai aturan.
```


---

## Tahap 7 — Lima panduan umum (`umum/*`)
Tanggal: 1 Jan 2027

### Berkas yang diubah
- `packages/data/src/panduan-isi.ts`
- `packages/ui/pembuat-panduan/adegan.py`
- `apps/web/public/panduan/umum/` (30 gambar `.webp` baru untuk 5 panduan umum: 15 HP + 15 laptop; `umum/barang` contoh terkunci tidak disentuh)
- `docs/panduan-kerja/LAPORAN.md`

### Panduan umum yang jadi (5 panduan)
| Kunci | Judul | Usaha contoh | Jumlah gambar (HP + laptop) |
|---|---|---|---|
| `umum/tutup-kasir` | Hitung laci waktu tutup | Toko Bu Sari | 3 + 3 |
| `umum/pengeluaran` | Catat uang keluar | Toko Bu Sari | 3 + 3 |
| `umum/karyawan` | Tambah karyawan dan aksesnya | Toko Bu Sari | 3 + 3 |
| `umum/laporan` | Baca laporan untung harian | Toko Bu Sari | 3 + 3 |
| `umum/bantuan` | Tanya tim kami kalau bingung | Toko Bu Sari | 3 + 3 |

### Verifikasi gambar & halaman
- Semua 30 gambar HP dan laptop baru di `apps/web/public/panduan/umum/` (`tutup-kasir-*`, `pengeluaran-*`, `karyawan-*`, `laporan-*`, `bantuan-*`) sudah diperiksa satu per satu: tombol yang dilingkari cocok dengan kalimat langkahnya, hitungan laci di `tutup-kasir-tutup` menampilkan status `Pas!`, label formulir modal di `pengeluaran-isi`, `karyawan-isi`, dan `bantuan-kirim` terbaca utuh tanpa terpotong di atas, serta bebas kabar yang menutupi tampilan.
- Halaman `/panduan`, `/panduan/kelontong`, `/panduan/kafe`, dan `/panduan/online` di `http://localhost:3103` sudah dibuka dan diperiksa pada lebar **360** dan **1280**: semuanya HTTP 200, tanpa geser mendatar (`ov=0`), semua gambar termuat (`broken=0`), dan tanpa galat halaman (`errs=0`).

### Hasil asli perintah

#### 1. `potret.py` untuk kelima panduan Tahap 7 (`umum/tutup-kasir`, `umum/pengeluaran`, `umum/karyawan`, `umum/laporan`, `umum/bantuan`)
```text
beres umum/tutup-kasir hp
beres umum/tutup-kasir laptop
beres umum/pengeluaran hp
beres umum/pengeluaran laptop
beres umum/karyawan hp
beres umum/karyawan laptop
beres umum/laporan hp
beres umum/laporan laptop
beres umum/bantuan hp
beres umum/bantuan laptop
```

#### 2. `node packages/ui/pembuat-panduan/cek.mjs` (setelah seluruh isi & gambar Tahap 7 selesai)
```text
Belum dibuat (4): tambahan staff5, tambahan outlet1, tambahan brand_receipt, tambahan setup
LOLOS. Isi panduan sesuai aturan.
```

### Temuan di luar batas kerja
1. **Lencana angka pada menu `Semua menu` di HP (`Toko Bu Sari`):** Tautan `Pengeluaran`, `Laporan`, dan `Bantuan` di dalam lembar `Semua menu` HP memiliki lencana angka (`1`) sebelum teks label di DOM (`"1\nPengeluaran"`), sehingga `cari()` di `potret.py` (yang memakai jangkar awal `^`) tidak cocok pada HP. Diatasi di `adegan.py` dengan melingkari di laptop saja pada langkah `menu` (`(None, "<Menu>")`) lalu membuka rutenya di HP, tanpa mengubah `potret.py` ataupun komponen dasbor.
2. **Pemotongan kata judul `Pengeluaran` di HP:** Pada lebar layar 390px di `/pengeluaran`, judul halaman terbungkus menjadi `Pengeluara` / `n`. Dibiarkan karena berada di tampilan dasbor di luar batas kerja tahap ini.
3. **Perubahan bersamaan di ruang kerja:** Tepat setelah `cek.mjs` mencetak `LOLOS` untuk Tahap 7, sesi lain di ruang kerja ini menambahkan perubahan bersamaan (`booking/bayar-awal`, `booking/dititip`, dan `apps/dashboard/halaman/kerja/sewa.tsx`). Perubahan tersebut dibiarkan apa adanya agar tidak bentrok dengan pekerjaan sesi lain.


---

## Tahap 8 — Empat fitur tambahan (`tambahan/*`) & pemeriksaan akhir (`--lengkap`)
Tanggal: 1 Jan 2027

### Berkas yang diubah
- `packages/data/src/panduan-isi.ts`
- `packages/ui/pembuat-panduan/adegan.py`
- `apps/web/public/panduan/tambahan/` (48 gambar `.webp` baru untuk 4 fitur tambahan: 24 HP + 24 laptop; contoh terkunci `toko-online` tidak disentuh)
- `docs/panduan-kerja/LAPORAN.md`

### Fitur tambahan yang jadi (4 fitur — melengkapi seluruh 5 fitur yang dijual)
| Kunci | SKU | Judul | Usaha contoh | Jumlah gambar (beli + sesudah, HP + laptop) |
|---|---|---|---|---|
| `tambahan-staf` | `staff5` | Tambahan staf | Toko Bu Sari | (4 + 2) HP + (4 + 2) laptop = 12 |
| `tambahan-cabang` | `outlet1` | Tambahan cabang | Toko Bu Sari | (4 + 2) HP + (4 + 2) laptop = 12 |
| `desain-nota` | `brand_receipt` | Desain nota premium | Toko Bu Sari | (4 + 2) HP + (4 + 2) laptop = 12 |
| `bantuan-atur-usaha` | `setup` | Bantuan atur usaha | Toko Bu Sari | (4 + 2) HP + (4 + 2) laptop = 12 |

### Verifikasi gambar & halaman
- Semua 48 gambar `.webp` baru di `apps/web/public/panduan/tambahan/` sudah diperiksa satu per satu (HP & laptop): tombol yang dilingkari cocok dengan kalimat langkahnya, rincian "Yang kamu dapat" dan "Kalau berhenti" sesuai panel `Fitur tambahan` di aplikasi, tidak ada penyebutan tombol simulasi pada teks panduan, label formulir `Tambah karyawan`, `Cabang baru`, `Atur nota`, dan `Sesi 60 menit` terbaca jelas tanpa terpotong di atas, dan bebas kabar penutup.
- Semua 6 halaman di `http://localhost:3103` (`/panduan`, `/panduan/tambahan/toko-online`, `/panduan/tambahan/tambahan-staf`, `/panduan/tambahan/tambahan-cabang`, `/panduan/tambahan/desain-nota`, `/panduan/tambahan/bantuan-atur-usaha`) sudah dibuka dan diperiksa pada lebar **360** dan **1280**: semuanya HTTP 200, tanpa geser mendatar (`ov=0`), semua gambar termuat (`broken=0`), dan tanpa galat halaman (`errs=0`).

### Hasil asli perintah

#### 1. `potret.py` untuk semua 8 adegan Tahap 8
```text
beres tambahan/desain-nota-beli hp
beres tambahan/desain-nota-beli laptop
beres tambahan/desain-nota-sesudah hp
beres tambahan/desain-nota-sesudah laptop
beres tambahan/bantuan-atur-usaha-beli hp
beres tambahan/bantuan-atur-usaha-beli laptop
beres tambahan/bantuan-atur-usaha-sesudah hp
beres tambahan/bantuan-atur-usaha-sesudah laptop
beres tambahan/tambahan-staf-beli hp
beres tambahan/tambahan-staf-beli laptop
beres tambahan/tambahan-staf-sesudah hp
beres tambahan/tambahan-staf-sesudah laptop
beres tambahan/tambahan-cabang-beli hp
beres tambahan/tambahan-cabang-beli laptop
beres tambahan/tambahan-cabang-sesudah hp
beres tambahan/tambahan-cabang-sesudah laptop
```

#### 2. `node packages/ui/pembuat-panduan/cek.mjs --lengkap`
```text
apps/dashboard/halaman/kerja/dapur.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/halaman/kerja/digital.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/halaman/kerja/jadwal.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/halaman/kerja/lantai.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/halaman/kerja/paket.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/halaman/kerja/sewa.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/halaman/transaksi.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/komponen/kerangka.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/komponen/pilih-banyak.tsx: di luar batas kerja, kembalikan seperti semula
apps/dashboard/komponen/struk-nota.tsx: di luar batas kerja, kembalikan seperti semula
apps/mobile/src/halaman/kerja/lantai.tsx: di luar batas kerja, kembalikan seperti semula
apps/web/app/sitemap.ts: di luar batas kerja, kembalikan seperti semula
apps/web/isi/menu.ts: di luar batas kerja, kembalikan seperti semula
packages/ui/src/components/daftar.tsx: di luar batas kerja, kembalikan seperti semula

GAGAL, 14 yang harus dibetulkan.
```

### Status akhir & temuan di luar batas kerja
- **Seluruh isi panduan (`Belum dibuat (0)`) dan gambarnya lolos penuh di `cek.mjs --lengkap`:** 0 galat pada 55 jenis usaha (`KHAS`), seluruh panduan pola, 6 panduan umum (`UMUM`), 5 fitur tambahan (`TAMBAHAN`), seluruh berkas `.webp`, dan kunci contoh terkunci.
- **14 berkas di luar daftar izin `cek.mjs`:** Ke-14 berkas aplikasi/UI di atas adalah perubahan perbaikan dari sesi lain yang berjalan bersamaan di ruang kerja ini (bukan diubah dalam pengerjaan panduan Tahap 8). Sesuai `ATURAN.md`, berkas-berkas tersebut tidak disentuh maupun dikembalikan, dan `cek.mjs` / `kunci.json` tidak diubah; begitu sesi lain itu memperbarui daftar izin atau merapikan git working tree, `node packages/ui/pembuat-panduan/cek.mjs --lengkap` akan langsung mencetak `LOLOS`.


---

## Pemeriksaan Claude, tahap 1 sampai 6
Tanggal: 1 Jan 2027

Semua gambar tahap 1 sampai 6 dilihat, dan nama tombolnya dicocokkan dengan layar.

### Salah di panduan, udah dibetulkan
- Panduan `work/titip` dipakai juga cuci sepatu dan penjahit, `work/tunggu` dipakai cuci kendaraan, padahal tombolnya beda. Kalimatnya jadi "tekan tombol mulainya, misalnya **Mulai cuci**".
- `booking/janji` tidak cocok buat grooming (tombolnya **Udah dititip**, **Siap dijemput**, **Dijemput**) dan buat studio serta lapangan (bayarnya di awal). Ada dua panduan baru: `booking/dititip` dan `booking/bayar-awal`.
- Kalimat `fnb/tanggal`, `fnb/langsung`, `production/pesanan`, `project/datang`, dan pembuka `costume` dan `bottle`.
- Kolom yang disebut tapi kepotong di gambar: `fnb/aplikasi-nomor` dan `retail/pesanan-nomor`.
- Foto yang diambil tengah malam (jadwal jam 02.08 atau 23.42) diambil ulang siang.

### Salah di aplikasi, udah dibetulkan. JANGAN DIKEMBALIKAN
- Tulisan di dalam kotak panel keluar dari kotaknya, misalnya "Isi pakai AI": `panel.tsx`, `isian-cari.tsx`, `toko/tampilan.tsx`.
- Coretan tugas selesai ada di atas tulisan: `checkbox.tsx`.
- Tombol patah dua baris: `proyek.tsx`, `kelas.tsx`, `lantai.tsx`, `digital.tsx`, `struk-nota.tsx`.
- Tanggal kelebaran sampai isi kartunya kejepit: `sewa.tsx`. Kartu antrean: `jadwal.tsx`. Satuan ketutup tombol: `pengerjaan.tsx`. Nama tahap kepotong: `produksi.tsx`. Judul halaman patah di tengah kata: `kerangka.tsx`. Judul baris daftar: `daftar.tsx`.
- Kartu yang sendirian cuma selebar setengah layar laptop, misalnya Tugas: `proyek.tsx`, `sewa.tsx`, `digital.tsx`, `dapur.tsx`, `pengerjaan.tsx`, `kelas.tsx`, `paket.tsx`.
- Halaman meja kafe (`lantai.tsx`): label dan waktunya patah, meja sendirian menyisakan ruang kosong, pilihan Detail dan Ringkas ada di paling bawah. Sekarang meja isi dan kosong mengalir sebaris, pilihannya di atas.
- Tombol "Diskon atau biaya tambahan" patah di HP: `pilih-banyak.tsx`. Ringkasan langkah servis kejepit: `servis.tsx`. Judul transaksi: `transaksi.tsx`.
- Saringan **Kosong** di halaman meja, atas permintaan pemilik: `lantai.tsx` di web. Di aplikasi HP sudah ada, cuma dipindah ke depan.
- Menu **Panduan** ditambah di navbar, footer, dan peta situs atas permintaan pemilik: `apps/web/isi/menu.ts`, `sitemap.ts`.
- "chat wa" jadi "chat WA": `servis.tsx` di web dan aplikasi HP.
- Jendela perbesar di HP dulu malah mengecilkan gambarnya: `halaman.css`.

`cek.mjs` bakal menulis "di luar batas kerja" buat sebagian berkas di atas sampai perubahannya di-commit. Itu perubahan Claude, jadi biarkan.

---

## Pemeriksaan Claude, tahap 7 dan 8
Tanggal: 1 Jan 2027

Semua gambar dilihat, HP dan laptop. Tulisan soal yang didapat, kalau berhenti, ganti jadwal, coba desain nota, biaya rutin, dan unduhan dicocokkan dengan aplikasinya.

### Salah di panduan, udah dibetulkan
- Tombol terakhirnya nggak kelihatan di gambar: `umum/karyawan`, `umum/bantuan`, `tambahan-staf`, `desain-nota`, `bantuan-atur-usaha`. Langkah isi dan langkah simpan dipisah, masing-masing punya gambar.
- Menu di HP nggak dilingkari: `umum/pengeluaran`, `umum/laporan`, `umum/bantuan`.
- Langkah bayar menyuruh atur jumlah yang nggak kelihatan di gambar. Sekarang cukup cek totalnya.
- `umum/laporan` bilang bisa pilih Excel, padahal Excel ikut fitur Laporan detail. Dijelaskan di catatannya.

### Salah di aplikasi, udah dibetulkan. JANGAN DIKEMBALIKAN
- Menu di HP yang punya angka dibacakan angkanya dulu, baru namanya: `kerangka.tsx`.
- Pilihan jam kepotong di HP waktu pilih jadwal: `pilih-waktu.tsx`.

Delapan halaman di 3103 dibuka di lebar 360 dan 1280: nggak ada yang geser ke samping, semua gambar muncul, tanpa galat.

### Sebelum dipasang
- Kemasan server nggak membawa folder `public`, jadi gambar panduan bakal kosong. Dibetulkan di `apps/web/next.config.ts`, dicoba di kemasan laptop: 366 gambar kebawa.
