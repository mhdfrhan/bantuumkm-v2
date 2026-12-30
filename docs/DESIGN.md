# Panduan desain BantuUMKM
Diperbarui 26 Des 2026. Baca ini sebelum membuat halaman, mengubah tampilan, atau menambah gambar. Angkanya diambil dari kode yang jalan.

**Kalau beda:** pesan terbaru pemilik, lalu [ARAHAN_PEMILIK](project/ARAHAN_PEMILIK.md), lalu berkas ini, lalu [13-desain](blueprint-v2/docs/13-desain.md). Berkas ini lebih baru dari 13-desain, jadi soal latar, ukuran, sudut, dan lama gerakan ikuti yang di sini.

## 1. Rasanya
Ramah, lega, dan jelas. Kartu putih besar bersudut bulat di atas latar hijau pucat, satu warna hijau yang tegas, benda 3D seperti mainan, dan tulisan santai. Pemakainya pemilik warung, kasir, dan orang yang tidak muda, jadi yang utama gampang dilihat dan gampang dipencet.

Pemilik sudah suka desain ini. **Ikuti, jangan ganti gayanya.**

| Lakukan | Jangan |
|---|---|
| Pisahkan bagian dengan jarak dan warna alas | Kotak di dalam kotak, garis di mana-mana, bayangan tebal |
| Satu tombol hijau utama per bagian | Beberapa tombol utama berebut perhatian |
| Pakai komponen yang ada | Membuat tombol, isian, atau modal versi sendiri |
| Tulisan sedikit | Penjelasan panjang di layar |
| Layar beda untuk jenis usaha yang cara kerjanya beda | Layar sama yang cuma ganti nama |

## 2. Sumbernya di kode
| Apa | Web, dashboard, admin | Aplikasi HP |
|---|---|---|
| Warna, sudut, gerakan | `packages/ui/src/styles/globals.css` | `apps/mobile/src/ui/warna.ts`, `gerak.tsx` |
| Komponen | `packages/ui/src/components` | `apps/mobile/src/ui` |
| Gambar 3D | `packages/ui/gambar` | gambar yang sama |
| Gaya situs publik | `apps/web/app/halaman.css` | |

Warna selalu lewat nama (`bg-hijau`, `W.hijau`), jangan menulis kode warna di halaman. Kalau satu warna berubah, ubah di dua tempat: `globals.css` dan `warna.ts`.

## 3. Warna
| Nama | Kode | Untuk |
|---|---|---|
| `hijau` | #005c3d | Warna utama. Tombol utama, pilihan aktif, kartu angka terpenting. Tulisannya putih |
| `hijau-gelap` | #00452e | Hijau saat ditekan, menu samping admin |
| `terang` | #13e886 | Aksen kecil: centang berhasil, menu aktif di admin. Tulisannya **selalu gelap** |
| `mint` | #dcf7e7 | Tombol kedua, tanda aman |
| `krem` | #fdf0d5 | Pengingat, sedang menunggu, info paket |
| `peach` | #ffe2d8 | Perlu diurus: rugi, telat, stok habis |
| `biru` | #dceffb | Alas pembeda, jarang |
| `abu` | #eff4f0 | Latar dashboard dan admin, alas di dalam kartu putih |
| putih | #ffffff | Kartu, latar situs publik |
| `teks` | #14261f | Tulisan utama. Bukan hitam |
| `sekunder` | #476057 | Keterangan. Aman di semua alas muda |
| `garis` | #d5dfd8 | Garis pemisah tipis, seperlunya |
| `tepi-isian` | #7d9388 | Tepi kolom isian saja |
| `bahaya` | #b42318 | Tulisan salah, tombol hapus permanen |

- Tulisan putih di atas `terang` **dilarang**, tidak terbaca (kontras 1,6).
- Mint, krem, peach, dan biru cuma alas. Jangan jadi warna tulisan.
- Status tidak boleh dari warna saja, selalu ada katanya. Pakai `Lencana`: `aman` mint, `tunggu` krem, `penting` peach, `biasa` abu.
- Tampilan terang saja, tidak ada mode gelap. Tidak pakai gradasi.

## 4. Huruf
Satu huruf: **Plus Jakarta Sans**. Tebalnya 500 untuk isi, 700 untuk label dan tombol, 800 untuk judul dan angka penting.

| Dipakai untuk | Ukuran | Rapat huruf |
|---|---|---|
| Isi biasa | 17px, jarak baris 1,55 | biasa |
| Keterangan | 16px `text-base` | biasa |
| Tanda kecil (`Lencana`) | 15px, paling kecil | biasa |
| Judul bagian | 20px `text-xl font-extrabold` | -0.03em |
| Judul panel dan keadaan kosong | 24px `text-2xl font-extrabold` | -0.035em |
| Judul halaman dashboard | 22 sampai 40px, mengikuti layar | -0.045em |
| Angka uang besar | `UangBesar`, mengecil sendiri | -0.055em |

- Jangan di bawah 15px. Judul cukup naik satu tingkat, jangan semuanya besar.
- Angka memakai `tabular-nums`. Uang tidak boleh patah ke baris bawah (`whitespace-nowrap`), dan harus tetap muat sampai miliaran.
- Judul rata kiri di dashboard dan admin. Rata tengah untuk situs publik dan keadaan kosong.

## 5. Sudut
Makin besar kotaknya, makin bulat. Isi di dalamnya tidak pernah lebih bulat dari pembungkusnya.

| Benda | Sudut |
|---|---|
| Tombol, saringan cabang, foto orang | bulat penuh `rounded-full` |
| Kartu utama, daftar, panel, modal | 32px `rounded-[2rem]` |
| Kartu kecil, baris daftar, alas di dalam kartu | 32px `rounded-3xl`, turun ke 24px kalau bendanya kecil |
| Kolom isian | 20px |
| Pilihan, tombol ikon, menu | 24px `rounded-2xl` |
| Tanda kecil | 16px `rounded-lg` |

Nama sudut di proyek ini lebih bulat dari bawaan Tailwind: `rounded-lg` 16px, `xl` 20px, `2xl` 24px, `3xl` 32px. Situs publik memakai `--bulat`, 28 sampai 52px mengikuti layar.

## 6. Jarak dan ukuran
Kelipatan 4. Yang dipakai: 4, 8, 12, 16, 20, 24, 28, 36.

| Tempat | Jarak |
|---|---|
| Antar kartu di halaman | 20px `gap-5` |
| Isi kartu | 20 sampai 24px di HP, 32px di layar lebar (`p-6 sm:p-8`) |
| Isi panel | 24px di HP, 36px di layar lebar |
| Antar isian di formulir | 24px |
| Antar benda kecil | 8 sampai 16px |
| Tepi halaman | 16px di HP, 24px tablet, 36px layar lebar |

- Semua yang bisa ditekan paling kecil 44x44px. Tombol biasa 48, tombol besar 58, kolom isian 60.
- Lebar isi paling besar 1560px. Baris bacaan paling panjang sekitar 60 huruf.
- Kalau ragu antara mepet dan lega, pilih lega. Tapi daftar panjang tetap ringkas, lihat bagian 8.

## 7. Bentuk layar
| Lebar | Susunan |
|---|---|
| 320 sampai 639 | Satu kolom. Menu bawah mengambang. Panel naik dari bawah |
| 640 sampai 1023 | Boleh dua kolom untuk kartu kecil |
| 1024 ke atas | Menu samping 288px, isi di kanan |
| 1280 dan 1536 ke atas | Baru boleh tiga kolom atau lebih |

- Patokan wajib: HP 320 dan 360, tablet Advan A10 tidur (1280x800) dan berdiri (800x1280). **Lihat dengan mata**, bukan cuma cek geser mendatar.
- Ingat, menu samping mengambil 288px. Di layar 1200, isinya tinggal sekitar 860px, jadi jangan buru-buru membagi kolom.
- **Tidak boleh ada ruang kosong di antara kartu.** Diminta pemilik 30 Des 2026, berlaku di semua halaman. Kalau dua kolom tingginya beda, naikkan kartu pendek ke bawah kolom yang pendek, lalu regangkan satu kartu sampai ujung bawah kedua kolom rata. Contohnya halaman Server di admin (`xl:grid-rows-[1fr_auto]` dan `xl:row-span-2`). Kartu yang jumlahnya berubah-ubah pakai `Susun`. Jangan membiarkan `items-start` menyisakan lubang.
- Isi paling bawah harus lolos dari menu bawah. Kepala dan tombol tutup panel selalu kelihatan.
- Di aplikasi HP, bentuk ditentukan `useLayar()`, bukan merek perangkat.

## 8. Komponen
Cari di sini dulu, pakai yang sudah ada. Kalau memang belum ada, buat jadi komponen yang bisa dipakai ulang lalu tambahkan ke tabel ini. Kalau dipakai di dua aplikasi atau lebih, taruh di `packages/ui`. Padanan aplikasi HP ada di `apps/mobile/src/ui`.

Pilih wadah sesuai beratnya: pilihan pendek pakai menu turun, konfirmasi pakai modal tengah, isian panjang pakai panel samping. Jangan membuka panel cuma buat memilih satu dari dua hal.

| Butuh | Pakai |
|---|---|
| Tombol | `Tombol`, `TombolTautan`, `Button`. Gaya: `default` hijau, `secondary` mint, `putih` dan `terang` di alas hijau, `destructive` hapus permanen |
| Isian | `Isian`, `IsianPanjang`, `IsianPilih`, `IsianSandi`, `IsianPin`. Label di atas, pesan salah di bawah kolomnya |
| Pilih satu dari daftar panjang, misalnya bank | `IsianCari`, ada pencariannya. Di aplikasi HP cukup `IsianPilih` |
| Pilih satu dari beberapa | `Pilihan` |
| Centang, saklar | `Centang`, `Switch` |
| Pilihan cadangan di bawah tombol utama | Satu tautan saja, isinya dibuka di `Panel`. Contohnya `JalanLain`. Jangan menumpuk tautan |
| Pilih satu tindakan dari tombol, misalnya unduh | `MenuTurun`. Menu yang isinya lebih bebas: `DropdownMenu`. Isian kecil yang menempel ke tombol: `Popover` |
| Konfirmasi, isian pendek | `Panel` dengan `tengah` |
| Isian panjang, rincian | `Panel` biasa, dari samping |
| Isian yang hasilnya dilihat di sebelahnya | `Panel` dengan `luas` |
| Tombol atau kolom yang harus selalu kelihatan di bawah panel | `Panel` dengan `kaki` |
| Kartu yang tingginya beda-beda, misalnya daftar per kelompok | `Susun`, dua kolom rapat tanpa ruang kosong. Jangan pakai grid dua kolom biasa |
| Obrolan | `Gelembung`, `Mikir` (tanda AI lagi kerja), `KetikPesan` dari `obrolan`. Di web ditambah `UjungObrolan`, di aplikasi prop `turun` di `Panel`, supaya layarnya ikut ke pesan terakhir |
| Notifikasi | `Lonceng`, `AjakNotifikasi` (ajakan di atas, izinnya baru diminta setelah ditekan), dan `AturNotif` dari `komponen/notifikasi`. Jenis baru ditambah di server (`internal/notify`) dan `packages/data/src/notifikasi.ts` |
| Ajakan isi email di Beranda | `AjakEmail`, sekali tutup buat seterusnya. Ajakan lain jangan ditumpuk di sini |
| Urusan akun sendiri di HP | `Akunku`: email, PIN, sidik jari, HP yang masuk |
| HP belum siap jualan tanpa internet | `SiapPutus`, sekali tekan buat pemilik |
| Pajak, layanan, ongkir, pembulatan | `AturBiaya` buat mengatur, `BiayaKerja` di isian harga, `DaftarTambahan` buat rincian di atas total |
| Langganan, barang di luar, bahan titipan | `DaftarBulanan`, `DenganBawaan`, `IsianBahan` dan `BahanTitipanKerja` |
| Kiriman yang jawabannya hilang | `BelumJelas`. Jangan bilang gagal sebelum nasibnya dicek |
| Kabar langsung lagi putus | `Terputus` |
| Menutup usaha atau akun | `TutupAkun` |
| Tombol angka | `PapanAngka`. Tingginya mengecil sendiri di layar pendek, supaya angka 0 tetap kelihatan |
| Fitur yang belum dipunyai | `ContohFitur`, isinya di `packages/data/src/contoh-fitur.ts`. Fitur baru yang dikunci atau dijual wajib punya contoh, kecuali memang tidak punya tampilan. **Contohnya tampil di tiga tempat: dashboard, aplikasi HP, dan halaman Fitur tambahan di situs tanpa masuk akun.** Berlaku juga buat fitur yang belum dibuka |
| Halaman toko online | `Etalase`, dibungkus `BingkaiToko` buat pratinjau dan `PeragaToko` buat contoh. Gayanya cuma dari `contracts/toko.json`. Template baru wajib punya potret di `packages/ui/gambar/toko` dan toko peraga di `toko-peraga.ts` |
| Tombol buat kemampuan paket tertentu | `TombolFitur`. Yang terkunci cuma kelihatan pemilik, isinya contoh dan ajakan naik paket |
| Memilih hari dan jam | `PilihWaktu`. Hari dulu, baru jam yang masih kosong |
| Dokumen usaha | `LembarDokumen` |
| Halaman yang dibuka pembeli tanpa akun | Tanpa menu, satu kolom, satu tombol utama. Contohnya `/meja` dan `/booking` |
| Daftar | `Daftar` dan `Baris`. Di tempat sempit susunannya berubah sendiri |
| Status | `Lencana` |
| Kabar berhasil, kabar gagal | `kabari()`, `ingatkan()`. Muncul di atas, tidak menutupi tombol |
| Sedang dimuat | `Memuat`. Bentuknya mirip isi yang datang, bukan putaran |
| Kosong, gagal | `Keadaan`, `Gagal`. Gambar 3D, sebabnya, dan langkah berikutnya |
| Uang besar, grafik | `UangBesar`, `Tren`, `Batang` (dua ujungnya melengkung) |
| Poster dari admin | `Poster` di `packages/ui`: gambar saja, tombol X, centang jangan tampilkan hari ini. Nggak pernah muncul di halaman kerja. Di situs publik pakai `sesudahGulir`, supaya isi halamannya kelihatan duluan |
| Unduh | `TombolUnduh`: Excel di paket Maju, CSV di semua paket |
| Nota | `Struk`, `LembarNota` |
| Cari dan saringan | `Cari`, `Bilah`. Pilihan detail atau ringkas nggak ditaruh di sini |
| Detail atau ringkas | `KepalaDaftar`, di kanan atas daftarnya. Pilihan orangnya diingat, bawaannya detail |
| Daftar yang tulisannya panjang | `Tabel`. Di HP kolomnya turun ke bawah |

**Tombol selalu rapi di lebar 360.** Tulisannya satu baris, dan tidak ada yang turun sendirian. Deretan `Tombol` di `Kotak baris lipat` dan `Button` di `flex-wrap` mengisi lebarnya sendiri. Kalau ada tiga tombol, yang utama dapat satu baris penuh. Empat atau lima pilihan memakai `petakPilihan`, di aplikasi HP `Pilihan` sudah mengaturnya.

Di HP semua panel naik dari bawah dengan sendirinya. Daftar panjang (50 meja, ratusan barang) memakai petak ringkas dan saringan, bukan kartu besar satu-satu.

## 9. Garis dan bayangan
Pemilik tidak suka kotak bergaris. Pisahkan dengan jarak atau alas `abu`.
- Garis hanya untuk kolom isian, pemisah tipis di daftar rapat, dan pilihan yang memang diminta.
- Bayangan hanya untuk yang mengambang: menu bawah, menu turun, dan lembar nota. Kartu biasa tanpa bayangan.

## 10. Gerakan
Halus dan cepat, sekali jalan.

| Gerakan | Kelas | Lama |
|---|---|---|
| Isi masuk | `animate-naik` | 340ms |
| Baris daftar masuk | `animate-samping` | 300ms |
| Gambar, kabar | `animate-lompat` | 380ms |
| Menu turun dan popover | `MUNCUL` di `packages/ui/src/lib/muncul.ts` | masuk 220ms, keluar 140ms |
| Batang dan grafik tumbuh dari 0 | `animate-tumbuh`, `animate-panjang` | 480ms |
| Salah isi | `animate-goyang` | 420ms |
| Pindah langkah di satu layar, misalnya kode lalu kata sandi | `pindahLangkah` di `packages/ui/src/lib/halus.ts` dan `animate-maju`. Di aplikasi HP `Langkah` dan `Maju` | yang lama pergi 170ms, yang baru masuk 460ms |
| Tombol ditekan | `active:scale-95` | 200ms |

- Masuk berurutan dengan `urut(n)`, paling banyak sembilan langkah, sisanya masuk bareng.
- Menu tumbuh dari sudut yang menempel ke tombolnya: tombol di kiri dari kiri atas, tombol di kanan dari kanan atas, dan dari bawah kalau menunya terbuka ke atas.
- Dua lengkung saja: `ease-lepas` untuk masuk, `ease-pegas` untuk sentuhan.
- Guliran situs publik dihaluskan Lenis (`guliran-halus.tsx`), cuma buat mouse dan touchpad. Layar sentuh pakai guliran bawaan HP. Dashboard dan admin nggak memakainya.
- Gerak yang ikut guliran lewat `useGulir`: ukur dulu, lalu kembalikan fungsi yang mengubah tampilan. Jangan mengukur dan mengubah bergantian, itu yang bikin patah-patah di HP lambat.
- Tulisan terbesar di pembuka mulai dari `opacity: 0.01`, bukan 0, supaya browser langsung menghitungnya sudah tampil.
- Gerakkan posisi, ukuran, dan kejernihan lewat `translate`, `scale`, `opacity`. Jangan menggerakkan lebar atau tinggi daftar panjang.
- Jangan menahan orang menekan tombol sampai gerakan selesai. Kalau perangkatnya minta gerakan dikurangi, langsung tampil jadi.

## 11. Ikon garis
Untuk menu, tombol, dan tanda kecil. **Hanya Lucide** (`lucide-react`, di HP `lucide-react-native`).
- 20px di tombol, 16px di tanda kecil, 24px di menu. Tebal garis bawaan, 2,3 di aplikasi HP.
- Warnanya ikut tulisan di sebelahnya. Ikon tanpa tulisan wajib punya `aria-label`.
- Satu arti satu ikon. Ikon menu dashboard sudah didaftar di `apps/dashboard/komponen/ikon.tsx`, pakai yang sama di semua aplikasi.
- Tidak pakai emoji, dan jangan mencampur dengan kumpulan ikon lain.

## 12. Gambar 3D
Untuk keadaan kosong, sambutan, dan situs publik. Cuma hiasan, jadi `alt` kosong dan tidak pernah menggantikan tulisan. Jangan dipakai sebagai ikon menu.

**Yang sudah ada (33):** baju, beras, cuci, dus, gunting, kamera, koin, kopi, label, laptop, mi, pak, roti, servis, toko, truk. Alat kasir: hp, tablet, printer, laci, scanner, timbangan, papanqr, kertas, dudukan, layar, daya. Satu set: setringkas, settoko, settimbang, setkafe, setbengkel, setgudang. Isi layar cuma putih, hijau muda, dan hijau, jangan warna-warni. Cek dulu apakah salah satunya sudah cocok.

Pakainya `<Gambar nama="toko" kecil className="h-32 w-auto" />`, di HP `<Gambar nama="toko" u={96} />`. Pakai `kecil` kalau tampil sampai 128px. Kalau kecil di HP tapi besar di laptop, isi `sizes`, misalnya `sizes="(max-width: 767px) 100px, 27vw"`, supaya HP nggak mengunduh gambar besar.

### Ciri yang membuatnya sekeluarga
- Bentuk gemuk dan sederhana seperti mainan. Semua sisi membulat, tidak ada yang tajam.
- Bahannya seperti plastik agak halus. Bukan kaca, bukan logam mengilap, bukan foto.
- Dilihat dari depan, sedikit dari atas, badannya serong. Cahaya utama dari kiri atas, cahaya kehijauan tipis dari kanan.
- Satu benda, paling banyak 3 sampai 5 warna. Hampir selalu ada **hijau tua dan krem**, lalu satu warna hangat.
- Latar tembus. Tanpa bayangan di lantai, tanpa tulisan, tanpa logo atau merek orang.
- Detail tetap terbaca waktu tampil 64px.

### Nomor warna bahan
| No | Warna | No | Warna |
|---|---|---|---|
| 0 | putih | 7 | biru kaca #4db3f2 |
| 1 | hijau tua #005436 | 8 | kuning #ffc42e |
| 2 | hijau terang #12e07a | 9 | cokelat roti #e08f40 |
| 3 | krem #fff5e0 | 10 | merah karang #ff6b54 |
| 4 | jingga #ff8529 | 11 | abu logam #d6e0de |
| 5 | cokelat tua #66331a | 12 | kardus #d49457 |
| 6 | hampir hitam #122b21 | 13 | krem tua #fad199 |
| 14 | hijau muda #ccf0db | | |

Jangan menambah nomor warna baru tanpa alasan kuat, karena ini yang menjaga keseragamannya.

### Membuat yang baru
Pembuatnya ada di `packages/ui/pembuat-gambar`. Butuh Chrome dan Python dengan Pillow, tidak perlu Blender. Ukuran, cahaya, dan bahannya sudah tetap, jadi yang ditulis cuma bentuknya.

1. Tambah satu isi di `benda.js`: `nama: [putar, tinggi kamera, bentuk]`. Putar antara -0.35 dan -0.62, tinggi kamera 0.18 sampai 0.60. Benda tinggi pakai angka kecil, benda yang isinya di atas (cangkir, kotak) pakai angka besar.
2. Bentuknya fungsi `map(vec3 p)` yang mengembalikan jarak dan nomor warna. Bendanya muat di sekitar -1,1 sampai 1,1. Bahan bangunnya: `box`, `cylY`, `cylZ`, `cylX`, `torY`, `torZ`, `ell`, `cap`, dan `ext` untuk bentuk datar yang ditebalkan. Gabung beda warna dengan `U`, lebur halus dengan `smin`, lubangi dengan `smax`. Contoh paling gampang ditiru: `dus`, lalu `cuci`.
3. Coba cepat, hasilnya di folder sementara: `python -X utf8 packages/ui/pembuat-gambar/buat.py nama`
4. Jejerkan dengan dua gambar lama di alas `abu`, lalu lihat besar dan 64px. Kalau kelihatan asing, perbaiki bentuknya, jangan cahayanya.
5. Buat yang halus dan simpan: `python -X utf8 packages/ui/pembuat-gambar/buat.py nama --simpan`. Jadinya dua berkas di `packages/ui/gambar`: `nama.webp` 640px dan `nama-kecil.webp` 200px.
6. Daftarkan di `packages/ui/src/components/gambar.tsx` dan `apps/mobile/src/ui/gambar.tsx`, di bagian besar dan kecil.

`--simpan` menimpa gambar bernama sama. Jangan mengambil gambar 3D dari internet atau pembuat gambar AI: gayanya beda dan izinnya tidak jelas.

Logo cuma dari `assets/logo` lewat komponen `Logo`. Jangan digambar ulang, dimiringkan, atau diganti warnanya.

## 13. Bahasa di layar
- Santai, pakai "kamu". Pendek, kata sehari-hari. Tanpa emoji dan tanda seru beruntun.
- Tombol menyebut yang terjadi: "Simpan barang", "Kembalikan Rp12.000". Bukan "OK" atau "Submit".
- Pesan salah menyebut sebabnya dan langkah berikutnya. Jangan tampilkan kode teknis.
- Kata yang dipakai: Barang, Modal, Untung, Uang masuk, Bayar nanti, Cabang, Karyawan, Peran. Bukan inventory, HPP, margin, piutang, tenant, role.
- Tulisan: `Rp12.500`, `0,25 kg`, `26 Des 2026`. Yang tidak boleh dilihat jangan ditulis Rp0.
- Data contoh diberi tahu sekali, tidak berulang.

## 14. Situs publik
Lebih berani dari dashboard: latar putih, judul sangat besar rata tengah, bagian berjarak 80 sampai 168px, benda 3D yang ikut guliran. Gayanya di `halaman.css`. Kalau layar aplikasi berubah, peragaan HP di `apps/web/komponen/peraga.tsx` ikut diubah.

## 15. Sebelum bilang beres
- [ ] Memakai komponen dan nama warna yang ada
- [ ] Cuma satu tindakan utama, dan langsung kelihatan
- [ ] Ada keadaan dimuat, kosong, gagal, dan tanpa izin
- [ ] Dicoba dengan nama panjang, uang miliaran, dan daftar 50 baris
- [ ] Dilihat di 320, 360, 800x1280, dan 1280x800. Tidak ada tulisan patah, kejepit, atau ketutup
- [ ] Tidak ada lubang kosong di antara kartu, dan ujung bawah kolomnya rata
- [ ] Bisa ditekan dengan jempol, dan bisa dipakai lewat papan ketik
- [ ] Tidak ada kotak bergaris yang tidak perlu
- [ ] Halaman yang sama di aplikasi HP dan admin tetap serasi
