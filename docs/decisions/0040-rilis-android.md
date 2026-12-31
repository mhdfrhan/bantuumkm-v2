# 0040. Rilis Android: akun pribadi, tanpa jualan paket di aplikasi, dan kunci sendiri

Tanggal: 31 Desember 2026. Diputuskan pemilik: akun Play pribadi, dan paket dibeli lewat web saja.

## Keputusan
- **Aplikasi HP tidak menjual paket, fitur tambahan, atau modul khusus**, dan tidak menyebut tempat belinya. [Aturan Play](https://support.google.com/googleplay/android-developer/answer/10281818) melarang mengarahkan orang ke cara bayar lain. Berlaku buat semua kemasan, bukan cuma versi Play, jadi tidak ada dua aplikasi yang harus dijaga.
- **Tetap ada:** melihat paket, riwayat bayar, uang balik, mencoba paket lain selama masa coba, dan beli alat kasir karena barangnya dikirim.
- **Pengingat perpanjang** tetap lewat notifikasi, WA, dan email. Kalimat server yang menyuruh beli dibuang di aplikasi (`tanpaBeli`).
- **Kunci unggah** RSA 4096 di luar repo, dibuat pemilik lewat `buat-kunci.cmd`. Salinan sandinya dikunci akun Windows-nya. Kunci akhirnya dipegang Google lewat Play App Signing.
- **Nomor kemasan** diambil dari jumlah commit, jadi selalu naik tanpa dicatat. Nama versi di `app.json` dinaikkan kalau ada perubahan yang terlihat.
- **Kemasan** berisi arm64 dan armeabi-v7a, supaya HP murah ikut.

## Penjaganya
| Yang dijaga | Caranya |
|---|---|
| Tombol beli muncul lagi | `uji-tanpa-beli.mjs`, jalan di GitHub dan sebelum membangun rilis. `MulaiBayar` cuma menerima alat kasir |
| Rilis memakai kunci percobaan | Pembangunan berhenti kalau kuncinya tidak ada, dan sidiknya dicocokkan sesudah jadi |
| Isi kemasan | `periksa-kemasan.py`: alamat laptop, alat uji coba, rahasia, berkas kunci, dan pustaka 16 KB |
| Kunci ikut Git | `.gitignore` dan `cek-rahasia.py` |

## Akibatnya
- Aplikasi yang sekarang di HP pemilik harus dihapus dulu sebelum memasang yang dari Play Store, karena kuncinya beda.
- Yang paketnya habis cuma diberi tahu di aplikasi. Dia harus tahu sendiri dari WA atau email bahwa perpanjangnya di web.

## Membatalkan
Ambil lagi `beli-paket.tsx` dan isi lama `paket.tsx` serta `tambahan.tsx` dari commit `f0cf096`. Servernya tidak berubah.
