# Pendaftaran, AI, dan data contoh
> Bahan pelengkap. Acuan utama tetap [Blueprint v2](../blueprint-v2/README.md). Kalau berbeda, ikuti v2 dan [arahan pemilik](../project/ARAHAN_PEMILIK.md).

Status 23 Des 2026: daftar dan masuk punya tombol coba cepat berisi 10 usaha contoh. Keadaan 22 Des 2026: tampilannya sudah ada di `apps/dashboard` (`/daftar`, `/masuk`, `/lupa-sandi`) dengan data contoh dan AI tiruan. Server dan sambungan NVIDIA belum dibuat. Daftar pilihan usaha dan modul ada di [19](peta-usaha.md) dan [peta-usaha.json](../../contracts/peta-usaha.json).

## Alur daftar
~~~mermaid
flowchart TD
  A[Coba gratis] --> B{Mau cara mana?}
  B -->|Ceritain aja| C[Ngobrol dengan AI]
  B -->|Isi sendiri| D[Formulir]
  C -->|Kurang jelas, paling banyak 3 pertanyaan| C
  C -->|Sudah pas| E[Formulir terisi otomatis]
  C -->|AI gagal atau lama| D
  D --> F[Cek jenis usaha dan fitur]
  E --> F
  F -->|Nggak ada yang cocok| G[Ajukan kategori baru, pakai pola terdekat dulu]
  F --> H[Nama kamu, nomor WA, kata sandi]
  G --> H
  H --> I[Dashboard sesuai modul]
~~~

| Layar | Isi | Catatan |
|---|---|---|
| 1. Pilih cara | “Ceritain usahamu” sebagai pilihan utama, “Isi sendiri” sebagai pilihan kedua | Bisa pindah kapan saja, isian tidak hilang |
| 2. Cerita | Satu kotak tulis, contoh cerita yang bisa diketuk, jawaban balik berupa tombol | Satu pertanyaan per giliran. Selalu ada “Nggak tahu” dan “Lewati” |
| 3. Cek usahamu | Semua isian usaha sudah terisi dan bisa diubah. Fitur yang akan muncul ditampilkan | Beri tanda bagian yang diisi AI. Pemilik yang memutuskan |
| 4. Akunmu | Nama, nomor WA, email, kata sandi, setuju syarat | Diketik sendiri, tidak lewat AI |
| 5. Siap | Dashboard terbuka dengan tiga langkah awal sesuai pola | Masa coba mulai berjalan |

## Isian
| Isian | Wajib | Diisi AI | Aturan |
|---|---|---|---|
| Nama usaha | Ya | Kalau disebut | 2 sampai 60 huruf |
| Kategori dan subkategori | Ya | Ya | Harus ada di peta, atau pengajuan kategori baru |
| Pertanyaan fitur | Tidak | Ya | Paling banyak tiga, dari modul opsional |
| Kota | Tidak | Kalau disebut | Dipakai untuk zona waktu |
| Jumlah cabang | Ya, awalnya 1 | Kalau disebut | Tidak otomatis menaikkan paket |
| Jumlah karyawan | Tidak | Kalau disebut | Untuk saran peran |
| Nama kamu | Ya | Tidak | |
| Nomor WA | Ya | Tidak | Diseragamkan ke format +62, unik per akun |
| Email | Tidak | Tidak | Untuk kode lupa kata sandi. Kalau kosong, dashboard mengingatkan |
| Kata sandi | Ya | Tidak | Minimal 8 huruf, tolak yang terlalu umum, bisa ditampilkan. Sekali ketik saja |

## Daftar tanpa OTP
Arahan pemilik 22 Des 2026: tidak ada OTP email maupun WA. Cukup nomor WA dan kata sandi. Akibat yang harus ditangani:
- Nomor WA **belum terbukti milik pendaftar**. Tampilkan sebagai “belum dicek” di admin. Jangan pakai untuk mengirim data usaha atau mengembalikan akun.
- Lupa kata sandi memakai **kode ke email** untuk tahap awal. Diputuskan 22 Des 2026, dan bisa berubah ke WA. Selama uji coba kodenya masih pura-pura. Email perlu dicek dulu sebelum dipakai memulihkan akun, karena salah ketik bisa memberi akses ke orang lain.
- Orang bisa memakai nomor orang lain. Sediakan jalur sengketa nomor di admin.
- Batasi percobaan daftar dan masuk per IP, perangkat, dan nomor. Pesan gagal tidak memberi tahu nomor mana yang sudah terdaftar.
- **MFA:** daftar dan masuk cukup kata sandi. Aplikasi autentikator diminta saat pemilik pertama kali membuka ekspor, karyawan, paket, atau perangkat. Disetujui pemilik 22 Des 2026. Backend menahan tindakan itu sebelum MFA aktif.

## AI pendaftaran
### Batas tugas
AI hanya memilih dari peta dan mengisi formulir. AI tidak membuat akun, tidak menentukan harga, paket, atau hak akses, dan tidak membuat kategori sendiri.

### Alur satu giliran
1. Browser mengirim cerita ke server. Kunci AI hanya ada di server.
2. Server menghapus nomor telepon, email, dan deretan angka panjang, lalu mengirim cerita dan daftar pilihan ke model.
3. Jawaban model wajib berbentuk data di bawah. Server menolak kunci yang tidak ada di peta.
4. Hasilnya satu dari tiga: `tanya`, `cukup`, atau `tidak_cocok`.

~~~json
{
  "status": "tanya",
  "pertanyaan": { "teks": "Kopinya diminum di tempat atau dijual bijian?", "pilihan": ["Diminum di tempat", "Dijual bijian", "Dua-duanya"] },
  "isian": { "nama_usaha": null, "subkategori": null, "modul_tambahan": [], "kota": null, "jumlah_cabang": null, "jumlah_karyawan": null },
  "kandidat": ["kafe", "beras_curah"]
}
~~~

### Supaya nggak bikin bingung
- Bertanya hanya bila jawabannya mengubah jenis usaha atau fitur. Paling banyak tiga pertanyaan, satu per giliran, kurang dari 15 kata.
- Setelah tiga pertanyaan, pilih yang paling mendekati dan minta pemilik mengeceknya.
- Dilarang memakai istilah seperti modul, retail, atau inventory. Ikuti kamus di [13](../blueprint-v2/docs/13-desain.md).
- Kalau pemilik menyebut dua usaha, tanya mana yang utama, lalu nyalakan fitur untuk yang satunya.

### Model
Dipakai lewat NVIDIA NIM, `https://integrate.api.nvidia.com/v1`. Urutan disimpan di pengaturan admin.
| Urutan | Model | Dipakai saat |
|---|---|---|
| Utama | `nvidia/nemotron-3.5-super-vl-120b-a12b` | Selalu dicoba pertama |
| Cadangan 1 | `nvidia/nemotron-3.5-lightning-30b-a3b` | Utama gagal, lama, atau jawabannya tidak sah |
| Cadangan 2 | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | Cadangan 1 juga gagal |
| Terakhir | Pencarian kata kunci dari peta, lalu formulir biasa | Semua model gagal |

- Kunci disimpan di rahasia server dengan nama `NVIDIA_API_KEY`. Jangan ditaruh di browser, berkas proyek, log, atau dokumen. Ganti kunci yang pernah dibagikan lewat chat sebelum dipakai pelanggan.
- Usulan awal: batas 8 detik per model dan 15 detik total, jawaban pendek, mode berpikir panjang dimatikan bila mutunya cukup. Angka ini perlu diukur.
- Pendaftaran terbuka untuk umum, jadi batasi 500 huruf per pesan, jumlah giliran, dan jumlah sesi per IP serta total harian.
- Cerita pelanggan adalah data, bukan perintah untuk AI. Uji cerita yang mencoba menyuruh AI melanggar aturan.
- Beri tahu bahwa cerita diproses layanan AI pihak ketiga. Jangan simpan percakapan setelah daftar selesai, kecuali cerita yang ikut diajukan sebagai kategori baru.
- Sebelum rilis, cek ketentuan pemakaian produksi, batas pemakaian, biaya, dan lokasi pemrosesan data di NVIDIA.

### Cara menguji
Pakai `contoh_cerita` di peta-usaha.json. Setiap perubahan model atau perintah harus dijalankan ulang ke semua cerita. Catat ketepatan, jumlah pertanyaan, waktu jawab, dan berapa kali cadangan dipakai. Tambah cerita nyata yang sudah disamarkan saat uji pengguna.

## Ajukan kategori baru
Pemilik tidak menunggu. Ia langsung memakai pola terdekat, sementara pengajuannya masuk ke admin.

Status: dikirim → ditinjau → perlu info → selesai atau ditolak.
| Keputusan admin | Akibat |
|---|---|
| Sudah ada kategori yang cocok | Pemilik ditawari pindah |
| Buat subkategori baru | Admin memilih pola, modul, pertanyaan, dan tingkat gudang yang sudah ada |
| Butuh modul baru | Dicatat sebagai permintaan fitur, pemilik diberi tahu apa adanya |
| Ditolak | Alasan ditulis jelas, pola sementara tetap dipakai |

Perubahan tidak pernah diterapkan diam-diam ke usaha yang sudah berjalan. Pemilik melihat apa yang berubah, lalu menyetujui. Data lama tetap ada.

## Data contoh untuk tampilan
Bentuknya ada di [data-tampilan.ts](../../contracts/data-tampilan.ts). Halaman hanya boleh mengambil data lewat antarmuka `Layanan`, jadi saat backend siap cukup ganti isinya.

| Sekarang | Nanti |
|---|---|
| `layananContoh` membaca data contoh, memberi jeda, dan bisa meniru gagal | `layananServer` memanggil Go API lewat klien hasil OpenAPI |
| Peta dibaca dari peta-usaha.json | `GET /v1/business-catalog` |
| AI tiruan mencocokkan kata kunci | `POST /v1/onboarding/assist`, sudah jalan di mode server |
| Usaha baru dan semua catatannya disimpan di localStorage, tanpa kata sandi | `POST /v1/onboarding/register` |
| Modul dihitung dari peta | `GET B/modules` sesuai [07](../blueprint-v2/docs/07-api.md) |

Aturan data contoh: nama dan nomor rekaan, uang dan jumlah desimal berupa teks, waktu ISO dengan zona, ID UUID, setiap layar punya keadaan memuat, kosong, gagal, dan tanpa izin. Sembunyikan menu di tampilan hanya membantu pengguna. Izin sebenarnya tetap diperiksa server.

Saat kontrak OpenAPI dibuat, berkas tipe sementara ini diganti dengan tipe hasil generate.

## Tampilan dashboard berikutnya
- Satu kerangka untuk semua jenis usaha: menu samping di komputer, menu bawah di ponsel. Isinya dari modul aktif, tidak dibuat ulang per kategori.
- Komponen dasar yang dipakai berulang: tombol, isian, pilihan, kartu angka, daftar, tabel yang jadi kartu di ponsel, papan status, kalender, panel samping, keadaan kosong, dan pemberitahuan.
- Empat layar pola dipakai lintas modul: daftar dan detail, papan tahap kerja, kalender, serta kasir. Itu menutup sebagian besar dari modul di peta.
- Gerak mengikuti [13](../blueprint-v2/docs/13-desain.md): panel, pindah halaman, angka, dan perpindahan kartu. Kasir tidak boleh menunggu animasi.
- Halaman contoh pertama: daftar, masuk, lalu dashboard untuk warung kelontong, kafe, laundry, dan bengkel. Setelah pas, pola lain mengikuti.

## Pilih cara kerja (25 Des 2026)
Urutannya: kategori, subkategori, **cara kerja**, cek usaha, lalu akun. Tiap pilihan menunjukkan urutan langkahnya dan di mana uangnya diterima. Rinciannya di [alur usaha](alur-usaha.md).
