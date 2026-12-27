# 0021 Uang balik dicek tim, dan bulan pertama Khusus jadi titipan
Tanggal: 27 Des 2026. Status: berlaku. Rinciannya di [rencana uang, alat, dan Khusus](../rancangan/rencana-uang-alat-khusus.md).

**Konteks.** Pemilik minta semua yang dijual bisa diatur dari admin, dan uang balik wajib dicek admin dulu sebelum dicairkan. AI boleh membantu meringkas.

**Pilihan.**
- Pelanggan mengajukan, server mengumpulkan fakta dan mengusulkan jumlah, tim memutuskan. Tidak ada jalan yang mengirim uang tanpa keputusan orang.
- AI cuma meringkas. Tidak menerima nomor rekening, tidak bisa mengubah status, dan kalau mati pekerjaannya tetap jalan.
- Yang memutuskan dan mengirim butuh hak **atur** di Tagihan ditambah kode. Jumlah besar butuh dua orang.
- Nomor rekening disimpan terkunci. Membukanya tercatat.
- Saldo cuma buat uang balik. Bawaannya mati sampai dicek orang hukum.
- Bulan pertama Paket Khusus dibayar waktu setuju dan dicatat sebagai titipan. Baru jadi pendapatan waktu modulnya dipakai, dan balik penuh kalau kami gagal.
- Isi, batas, dan masa tiap tambahan dibaca dari katalog. Yang sudah dibeli tetap memakai isi waktu dibayar.

**Konsekuensi.** Peran Keuangan bawaan tidak bisa lagi menyetujui atau mengirim uang balik sebelum diberi hak atur. Pengirimannya masih manual, nomor buktinya dicatat.

**Membatalkan.** Migrasi 00033 sampai 00036 punya bagian Down, dan ditolak kalau sudah ada catatan uangnya. Saldo cukup dimatikan dari Pengaturan.
