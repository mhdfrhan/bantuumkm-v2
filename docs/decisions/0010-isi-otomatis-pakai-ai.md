# 0010 · Isi otomatis pakai AI
Tanggal: 25 Des 2026. Status: berlaku. Teruji dengan model tiruan. Model NVIDIA yang asli belum pernah dipanggil karena kuncinya belum diisi.

## Dipakai di mana
Form diperiksa dulu. AI cuma dipasang di form yang isian berulangnya banyak: **tambah barang**, **catat belanja**, dan **atur meja**. Pelanggan dan karyawan tidak, karena isinya data pribadi. Orang mengetik atau bicara, hasilnya selalu ditampilkan dulu, dan orangnya sendiri yang menekan Simpan.

## Yang menjaga
- **AI tidak bisa berbuat apa-apa.** Tidak punya alat, tidak membaca data usaha, dan tidak menyimpan. Jawabannya cuma isian form.
- **Jawabannya tidak dipercaya.** Bentuknya harus pas, nama barang harus ada di tulisan orangnya, dan angka yang tidak ada di tulisannya ditandai supaya dicek. Permintaan di luar form ditolak.
- **Izinnya sama dengan menyimpan form itu.** Yang tidak boleh menambah barang tidak bisa memakai AI untuk menambah barang.
- **Nomor HP, email, dan deretan angka panjang dibuang** sebelum dikirim. Isi tulisan tidak masuk log.
- **Batas pakai:** 5 kali beruntun lalu 1 kali tiap 10 detik per orang, 100 kali sehari per ruang usaha, dan sekitar 3.000 kali sehari untuk semuanya. Angka ini menunggu persetujuan pemilik.
- **Kunci NVIDIA cuma ada di server.** Alamatnya harus https dan tidak mengikuti pengalihan.

## Kalau gagal
Tiga model dicoba berurutan: Nemotron 3.5 Super VL, Nemotron 3.5 Lightning, lalu Nemotron 3 Nano Omni. Tiap model ditunggu 8 detik, semuanya 15 detik. Yang gagal diistirahatkan 1 menit. Kalau yang menjawab cadangan, hasilnya diberi catatan. Kalau semuanya mati, tulisannya tetap ada dan orang diajak isi manual.

## Suara
Dikenali oleh browser, bukan server kita. Di Chrome suaranya dikirim ke layanan milik Google. Di browser yang tidak bisa, tombolnya tidak muncul.

## Cara mundur
Kosongkan `NVIDIA_API_KEY`, fiturnya mati dan semua form tetap jalan. Migrasi 00011 cuma menambah tabel hitungan pakai, tidak berisi uang.
