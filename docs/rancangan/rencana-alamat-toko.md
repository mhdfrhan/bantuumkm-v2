# Rencana task 11, alamat toko `nama.bantuumkm.id`

Ditulis 30 Des 2026 sesudah melihat kode dan server. Disetujui pemilik hari itu juga, termasuk mengubah Caddy.

| Langkah | Keadaan |
|---|---|
| 1. Kode dan uji | ✅ Terpasang, versi `b9bf1cd077b2` |
| 2. Sertifikat bintang | ✅ Tersimpan di server, berlaku sampai Desember 2041 |
| 3. Caddy bersama | ✅ Terpasang lewat `depan.sh`. Proyek lain tidak berubah |
| 4. DNS bintang, lalu `sudo bantuumkm toko-pasang` | ✅ Menyala 30 Des 2026 |
| 5. Pembuktian dari luar | ✅ Alamat, pengalihan, dan pagarnya terbukti. Dicoba pemilik dengan `kopi-percobaan`: pesan, chat, status, dan bagikan ke WA |

Beda dari rencana: pengalihannya diurus Caddy waktu jalan, bukan ditanam di kemasan situs. Jadi menyalakan dan mematikannya cukup satu perintah.

## Keadaan sebelum dikerjakan
- Toko dibuka di `bantuumkm.id/toko/nama`. Belum ada satu pun toko di server yang punya alamat.
- Kode tokonya sudah mendukung alamat sendiri, mati selama `TOKO_DOMAIN` kosong. Server cuma menerima permintaan dari alamat toko itu sendiri, dan itu sudah diuji.
- Kue sesi memakai `__Host-`, jadi tidak pernah terkirim ke alamat toko.
- Sertifikat Cloudflare di sisi pengunjung sudah mencakup `*.bantuumkm.id`. Yang belum ada: DNS bintang, sertifikat bintang di server, dan blok Caddy.

## Kenapa sekarang
Keranjang, chat, dan kunci pesanan pembeli disimpan browser per alamat. Kalau alamat pindah sesudah ada pembeli, semua itu tidak ikut. Selama belum ada toko, tidak ada yang hilang.

## Yang ketemu waktu dicek
| Celah | Dibereskan di |
|---|---|
| `api-admin`, `kode`, `kabar`, `send`, `percobaan`, dan beberapa nama lain belum masuk daftar terlarang, jadi bisa dipilih toko | Langkah 1 |
| Alamat lama `bantuumkm.id/toko/nama` belum diarahkan ke alamat baru | Langkah 1 |
| Kemasan dari GitHub dibuat dengan `TOKO_DOMAIN` kosong, padahal alamatnya tertanam waktu dibuat | Langkah 1 |
| Alamat toko bisa membuka halaman situs lain, misalnya `nama.bantuumkm.id/harga` | Langkah 1 |
| Begitu sertifikat bintang dimuat, Caddy berhenti mengurus sertifikat `app`, `api`, dan lainnya sendiri | Langkah 3, `force_automate` di blok lama, dibuktikan dulu di salinan |

## Langkah
**1. Kode, di laptop saja**
- Daftar nama terlarang ditambah, di `contracts/toko.json` dan salinannya.
- `Caddyfile` di dalam BantuUMKM dapat blok `*.domain` yang tujuannya cuma `web`. Yang lewat cuma halaman depan toko dan berkas tampilannya. Sisanya dijawab tidak ada.
- `/toko/nama` diarahkan ke alamat baru. Toko contoh tetap di alamat lama.
- Toko yang tidak ada tetap dijawab "tidak ketemu", tanpa membocorkan apa pun.
- Uji yang mencoba membobol: toko A memanggil toko B, alamat toko memanggil jalur masuk, dashboard, dan admin, nama palsu bertingkat, dan `Host` yang dipalsukan. Tiap uji harus gagal kalau pengamannya dirusak.

**2. Sertifikat dan DNS, bareng pemilik**
- Kunci sertifikat dibuat di server dan tidak pernah keluar. Yang ditempel pemilik di Cloudflare cuma surat permintaannya, dan yang dibawa balik cuma sertifikatnya. Dua-duanya bukan rahasia.
- DNS bintang (`*`, jenis A, awan oranye) ditambah paling akhir. Selama belum ada, tidak ada orang luar yang bisa sampai ke alamat toko.

**3. Caddy bersama, butuh izin khusus**
- Yang diubah cuma `/etc/caddy/bantuumkm.caddy`. `Caddyfile` utama dan berkas proyek lain tidak disentuh.
- Setelan barunya dicoba dulu di Caddy terpisah di komputer uji, dengan versi yang sama. Di server diperiksa dengan `caddy validate`, lalu dimuat ulang tanpa mematikan Caddy.
- Sambungan panjang proyek lain yang lewat Caddy bisa terputus sekejap waktu dimuat ulang, lalu tersambung lagi. Dikerjakan waktu sepi.

**4. Menyalakan**
- Pasang versi baru, isi `TOKO_DOMAIN`, lalu tambah DNS bintang.

**5. Pembuktian dari luar**
- Satu toko percobaan dibuka lewat alamat barunya: pesan, chat, lacak, dan bagikan ke WA.
- `bantuumkm.id`, `app`, `api`, dan `admin` tetap jalan, dan proyek lain sama seperti sebelumnya.

## Membalikkannya
| Yang salah | Caranya | Akibatnya |
|---|---|---|
| Proyek lain atau alamat BantuUMKM terganggu | Kembalikan salinan `bantuumkm.caddy`, muat ulang. Dijalankan otomatis kalau pemeriksaan sesudahnya gagal | Balik seperti semula |
| Halaman toko salah | Kembali ke versi sebelumnya dan kosongkan `TOKO_DOMAIN` | Toko balik ke `/toko/nama` |
| Alamat toko disalahgunakan | Hapus DNS bintang di Cloudflare | Semua alamat toko mati, yang lain tetap jalan |

Tidak ada migrasi database, jadi tidak ada data yang perlu dikembalikan.

## Yang tidak berubah
- Dinding api, Docker, dan port server.
- Halaman toko tetap `noindex`. Kapan boleh dicari di Google itu keputusan terpisah.
- Biaya. DNS bintang dan sertifikatnya ada di paket gratis Cloudflare.
