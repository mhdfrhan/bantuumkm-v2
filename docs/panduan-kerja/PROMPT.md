# Prompt buat Antigravity
Buka folder `BantuUMKM` di Antigravity. Satu tahap satu percakapan baru, supaya dia tidak lupa aturannya.

## Prompt utama
Salin semuanya, lalu ganti angka tahapnya. Mulai dari 1, terakhir 8.

```text
Kerjakan TAHAP 1 dari docs/panduan-kerja/ATURAN.md. Cuma tahap itu.

Sebelum mengubah apa pun:
1. Baca docs/panduan-kerja/ATURAN.md sampai habis.
2. Baca packages/data/src/panduan-isi.ts dan packages/ui/pembuat-panduan/adegan.py. Isinya contoh jadi yang harus kamu tiru.
3. Nyalakan dua alat di bagian 3, lalu buka tiga halaman contoh di bagian 2 dan lihat hasilnya.
4. Tulis singkat: berkas yang boleh kamu ubah, panduan yang akan kamu buat, dan usaha contoh yang dipakai. Lalu langsung lanjut kerja.

Aturan paling penting:
- Desainnya sudah jadi. Jangan mengubah halaman, komponen, warna, CSS, potret.py, cek.mjs, atau kunci.json. Kamu cuma mengisi tulisan dan adegan gambar.
- Kerjakan satu panduan sampai gambarnya jadi dan kamu lihat, baru pindah ke panduan berikutnya.
- Jalankan sendiri alurnya di usaha contoh sebelum menulis. Nama tombol harus sama persis dengan yang ada di layar.
- Tulis seperti teman yang mengajari pemilik warung: pendek, santai, pakai "kamu". Tiru panjang dan nada contoh Kelontong.
- Gambar cuma dari potret.py. Jangan membuat gambar pakai AI.
- Jangan commit, push, pindah cabang, memasang paket, membaca .env, atau menyentuh server asli.
- Kalau pemeriksanya menolak, betulkan isimu. Jangan mengakali atau mengubah pemeriksanya.

Selesai berarti potret.py mencetak "beres" buat semua panduan tahap ini, dan node packages/ui/pembuat-panduan/cek.mjs mencetak "LOLOS". Tempel hasil asli kedua perintah itu, tulis docs/panduan-kerja/LAPORAN.md, lalu berhenti. Jangan lanjut ke tahap berikutnya.
```

## Kalau hasilnya belum beres
```text
Belum selesai. Jalankan node packages/ui/pembuat-panduan/cek.mjs, betulkan semua yang ditulisnya satu per satu, lalu ambil ulang gambar yang berubah. Buka setiap gambar dan pastikan tombol yang disebut di kalimatnya terlihat dan dilingkari. Jangan mengubah berkas di luar bagian 1 ATURAN.md. Tempel hasil akhirnya.
```

## Kalau bahasanya kaku
```text
Bahasanya masih kaku. Baca lagi bagian 6 di docs/panduan-kerja/ATURAN.md dan contoh Kelontong. Tulis ulang semua kalimat tahap ini supaya terdengar seperti teman yang mengajari pemilik warung. Hapus kalimat yang tidak membantu orang menekan tombol berikutnya. Setelah itu jalankan cek.mjs lagi dan tempel hasilnya.
```

## Buat Claude sesudahnya
```text
Antigravity sudah selesai tahap 1. Periksa hasilnya sesuai docs/panduan-kerja/ATURAN.md, betulkan yang kurang, jangan tulis ulang yang sudah bagus.
```
