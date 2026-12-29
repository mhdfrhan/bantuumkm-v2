# 0030 Jawaban AI dari bahan sendiri
**Status:** disetujui pemilik 29 Des 2026, tahap 1 jadi 30 Des 2026.

## Keputusan
- AI menjawab pertanyaan umum soal BantuUMKM, cuma dari **bahan jawaban**. Data usaha pelanggan tidak pernah jadi bahan.
- Nanti dipasang di **nomor WA terpisah**, bukan nomor pengirim kode.
- Bahannya dibaca ulang tiap ada pertanyaan: harga dan jatah paket, isi paket, fitur tambahan yang dijual, jenis usaha yang tampil, tanya jawab, artikel terbit, pengaturan, dan koleksi `bahan` yang ditulis tim di menu Tulisan, Jawaban AI.
- Dicari di ingatan server (`internal/ai/find.go`), bukan di PostgreSQL seperti rencana awal. Bahannya cuma ratusan, dan cara ini bisa menangani salah ketik dan padanan kata tanpa migrasi, paket, atau layanan baru.

## Supaya tidak mengarang
1. Model cuma bisa memilih kode bahan yang ditunjukkan. Tanpa bahan berarti tidak dijawab.
2. Bahan bertanda **apa adanya** (uang, akun, keamanan, yang belum bisa) dikirim persis. Tulisan AI-nya dibuang.
3. Selain itu, angka, nama, tautan, nomor, dan janji di jawabannya harus ada di bahannya. Kalau tidak, yang dikirim bahannya sendiri.
4. Panggilan kedua memeriksa apakah jawabannya didukung bahan dan memang menjawab. Ragu berarti diterusin ke tim.
5. Salam, di luar topik, dan belum tahu memakai kalimat tetap.

Model tidak punya alat. Nomor dan email di pertanyaan disamarkan. Pertanyaannya tidak disimpan dan tidak masuk log.

## Batasnya
- Tidak ada yang bisa menjamin nol salah. Yang dijaga: harga dan aturan uang tidak pernah ditulis AI.
- Layanan NVIDIA yang gratis dibatasi per menit dan kadang lambat. Kalau tidak menjawab, pertanyaannya diterusin ke tim. Sebelum dipakai ramai perlu layanan berbayar.

## Membatalkan
Tahap 1 cuma layar di admin, tidak menyentuh pelanggan. Bahan buatan tim ada di `backoffice.documents`, tidak ada migrasi.
