# 0008 · Laporan, absensi, dan nota tanpa internet
Tanggal: 25 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3 dan di browser lewat server lokal.

## Konteks
Fase 4 di [PETA_SERVER](../project/PETA_SERVER.md). Aturan absensinya dari [arahan pemilik](../project/ARAHAN_PEMILIK.md#absensi-24-des-2026).

## Laporan
- **Dihitung langsung dari nota, retur, stok, dan kas.** Tidak ada tabel ringkasan yang bisa ketinggalan atau beda.
- **Hari mengikuti jam setempat tiap cabang.** Dua cabang beda zona dihitung dengan harinya masing-masing.
- **Uang jaminan bukan hasil jualan**, dan pengeluaran yang dibatalkan tidak ikut dihitung.
- **Untung cuma dikirim ke yang berhak melihat modal.** Aktivitas dibuka setelah kode keamanan. Pemilik melihat semuanya, yang mengurus karyawan cuma melihat cabangnya.

## Absensi
- **Jam, keterlambatan, dan PIN diputuskan server.** Salah PIN lima kali ditahan 15 menit.
- **PIN absen beda dari kata sandi**, disimpan sebagai hash, dan yang gampang ditebak ditolak.
- **Pencarian wajah berjalan di HP karyawan.** Video kamera tidak pernah dikirim. Yang dikirim satu foto kecil setelah mukanya pas, dan disimpan terkunci selama 30 hari.
- **Ini bukan pengenal identitas.** Fotonya bukti yang bisa dilihat pemilik. Orang yang niat masih bisa mengakali layar dengan foto orang lain.
- **Kamera bermasalah tetap bisa absen** dengan alasan. Absen masuknya menunggu dicek.
- **Tidak ada yang menyetujui izin atau membetulkan jamnya sendiri.** Tiap betulan mencatat jam lama, jam baru, siapa, dan alasannya.

### Asal pola wajah
`packages/data/src/muka-pola.ts` diringkas dari `lbpcascade_frontalface.xml` di folder `data/lbpcascades` milik [OpenCV](https://github.com/opencv/opencv). Salinannya diambil dari paket scikit-image 0.26.0 di komputer pengembang. Berkasnya tidak membawa teks lisensi sendiri. OpenCV memakai BSD 3 pasal sampai versi 4.4 dan Apache 2.0 sejak 4.5. Teks lisensinya terpasang di `/lisensi` sejak 30 Des 2026, yang di aplikasi HP belum ([SEBELUM_RILIS](../project/SEBELUM_RILIS.md)). Kode pencarinya ditulis sendiri.

## Nota tanpa internet
- **HP meminta izin dulu selagi ada internet.** Izinnya untuk satu kasir dan satu laci, paling lama 8 jam, 100 nota, dan Rp5.000.000. Cuma tunai.
- **Tiap nota punya nomor kirim.** Dikirim berkali-kali tetap satu catatan.
- **Nota yang janggal tidak dibuang**, misalnya harganya beda atau stoknya kurang. Uangnya sudah diterima, jadi catatannya menunggu keputusan pemilik.

## Yang belum dijamin
- Kamera di aplikasi HP butuh paket tambahan dan izin pemilik. Sampai Fase 8, karyawan di aplikasi menulis alasan.
- Aplikasi HP belum mengirim nota tanpa internet ke server.
- Foto yang lewat 30 hari langsung tidak bisa dibuka, tapi baru terbuang saat ada yang absen berfoto di usaha itu.
- Pencari wajah belum diuji di kamera asli, cahaya redup, atau HP murah.
- Belum ada uji beban untuk laporan usaha yang notanya sangat banyak.

## Cara membatalkan
Belum ada data nyata. Mundurkan migrasi 00006 untuk menutup lagi pendaftaran retail, lalu 00005. Migrasi 00005 menolak mundur kalau sudah ada absen atau nota tanpa internet.
