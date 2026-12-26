# 0020 Halaman yang dibuka tanpa akun
Tanggal: 26 Des 2026. Status: berlaku. Isinya `/meja`, `/booking`, `/dokumen`, dan `/layar`.

**Konteks.** Pembeli dan tablet dapur tidak punya akun. Halaman seperti ini paling sering dicoba orang iseng.

**Pilihan.**
- Kode di alamat ditaruh sesudah tanda `#`, jadi tidak ikut tercatat di server web. Kodenya acak, bisa diganti atau dicabut sekali tekan, dan yang lama langsung mati.
- Ada batas per alamat internet, per nomor atau meja, dan per cabang. Permintaan yang 2 jam tidak dijawab dianggap lewat.
- Kiriman pembeli cuma jadi **permintaan**. Tidak masuk dapur atau jadwal sebelum staf menyetujui, dan harganya dihitung ulang server.
- Halaman umum tidak menampilkan nama, nomor, atau jadwal orang lain. Nomor WA pembooking disimpan terkunci dan dihapus 30 hari sesudah harinya lewat.
- Angka pemasangan layar dapur **tampil di tablet lalu diketik pemilik**, bukan sebaliknya. Angka yang tertebak cuma memasang tablet itu ke dapur si penebak sendiri.
- Layar dapur tidak punya izin orang. Cuma bisa melihat dan memindah tahap dapur di satu cabang, tanpa harga dan nomor pelanggan.
- Dokumen usaha terkunci begitu disimpan. Mengubah berarti versi baru, dan persetujuan pembeli mencatat waktu serta versinya.

**Konsekuensi.** Migrasi 00026, 00027, 00030, dan 00031. Pengingat booking otomatis menunggu WA resmi.

**Membatalkan.** Matikan modulnya, tautannya langsung tertutup.
