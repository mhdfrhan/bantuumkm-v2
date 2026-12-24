# Pengiriman barang, antar-jemput dan pesan berbantuan AI
Ada tiga pilihan mandiri. Toko dapat memakai kurir sendiri tanpa AI. Pelanggan dapat meminta pengiriman tanpa harus menggunakan pembayaran terintegrasi. AI hanya membantu membandingkan tawaran atau menulis draf.

## Pengiriman manual yang termasuk
Pesanan → “Diantar” → alamat minimum dan persetujuan berbagi → tentukan ongkir manual → pelanggan konfirmasi total → kemas → pilih staf/kurir → catat nomor kirim → tandai diterima dengan bukti. Pisahkan biaya yang ditagih pelanggan dari biaya kurir aktual. Status diterima tidak otomatis mengubah pembayaran jadi lunas.

## Add-on delivery
1. Pemilik menghubungkan akun penyedia, memverifikasi alamat asal dan cakupan cabang. Staf berizin mengisi tujuan, paket, dimensi, berat kirim, nilai, batas waktu dan layanan. Tampilkan kekurangan data sebelum lanjut.
2. Minta penawaran tarif dari penyedia. Simpan quote_id, harga, masa berlaku, layanan, batas jemput dan rentang estimasi. Gunakan berat kemasan beserta isi. Jangan memakai faktor berat volumetrik universal.
3. Tampilkan daftar tersedia. Pelanggan menyetujui harga. Kunci versi alamat, berat, ongkir dan order. Perubahan salah satu membatalkan quote. Tarif berubah → minta persetujuan ulang, jangan menambah tagihan diam-diam.
4. Staf menekan “Pesan kurir Rp…”. Server memeriksa izin, pembayaran sesuai kebijakan, masa quote dan belum ada pengiriman aktif untuk paket ini. Gunakan ID operasi yang sama ketika retry. Jika respons hilang, cari berdasarkan referensi terlebih dahulu.
5. Pelacakan per paket: menunggu jemput → dijemput → dalam perjalanan → terkirim, atau gagal/retur. Perubahan dari callback perlu diverifikasi atau dicek balik. Ambil status berkala bila integrasi memungkinkan. Beri tahu staf jika belum pasti.
6. Retur ke pengirim adalah perjalanan baru yang terkait kiriman asal. Tambah stok hanya setelah barang diterima dan diperiksa. Refund ongkir dan barang adalah keputusan terpisah.

**Laundry antar-jemput** punya dua perjalanan dengan ongkir dan penanggung jawab sendiri. Saat jemput, estimasi berat belum menjadi harga final. Setelah ditimbang di outlet, kirim tagihan final untuk disetujui. Saat antar kembali cocokkan tiket dan penerima. Gagal jemput tidak mengubah status cucian menjadi diproses.

## Add-on ai_dispatch
- Masukan minimum sudah disaring di server: daftar ID quote valid, biaya, rentang estimasi, zona umum, jam tutup, jenis paket dan prioritas hemat/cepat. Hindari nama, nomor telepon serta alamat lengkap.
- Mesin aturan menghapus opsi yang tidak menjangkau tujuan, tidak sesuai paket, melewati tenggat atau anggaran. Jika kosong, tampilkan “Belum ada kurir yang sesuai”. Jangan merekayasa pilihan.
- AI merangkum opsi yang tersisa, mengembalikan ID, alasan singkat dan peringatan. Server memeriksa skema dan keanggotaan ID, mengisi biaya dari quote resmi. Hasil tidak dapat membuat order atau menarik uang.
- Contoh pengujian sintetis: batas 2 jam dan Rp25.000. A Rp12.000 tiba 3–4 jam, B Rp18.000 tiba 1–2 jam, C Rp28.000 tiba 45 menit. Hanya B lolos. Tampilkan “B sesuai waktu dan anggaran. Perkiraan 1–2 jam.” Staf memilih dan mengonfirmasi sendiri.
- Jika model gagal, tampilkan urutan biaya atau estimasi terpendek secara lokal tanpa memotong kuota AI. Hindari AI bila aturan biasa sudah cukup. Rekomendasi berdasarkan pilihan pengguna, bukan otomatis tiap pembukaan layar.

## Add-on ai_message dan wa_auto
- “Buat draf” mengambil fakta status resmi dan penanda nama yang diisi lokal. Contoh “Cucian pesanan L-028 sudah siap diambil. Sisa pembayaran Rp14.500.” Pengguna mengedit dan mengonfirmasi. Tanpa WA otomatis, salin atau bagikan manual.
- Pengiriman otomatis memakai aturan deterministik pemilik, templat yang diizinkan provider, persetujuan penerima, pilihan berhenti, jam kirim dan batas frekuensi. Teks bebas keluaran model tidak dikirim otomatis. Blok pesan setelah pencabutan izin, termasuk yang sudah antre.
- Satu transaksi bisnis dapat memicu satu pesan untuk tiap kombinasi event, penerima dan versi tujuan. Retry tidak mengirim dua kali. Saat hasil tidak pasti, cek status, tahan pesan baru. Jangan menganggap pesan terkirim berarti dibaca.
- ai_summary menerima agregat yang sudah dihitung dari laporan yang boleh dibaca. Hanya menjelaskan angka. Cocokkan seluruh nilai dengan snapshot di server. Jika ada data tertunda atau modal kosong, cantumkan keterbatasan. Tidak membuat aksi pengeluaran.

## Keamanan AI dan kuota
Perlakukan catatan order, file, alamat dan teks vendor sebagai data tidak tepercaya. Model tidak boleh memilih tenant, mengakses SQL, memanggil pembayaran, memesan kurir, mengubah izin atau mengirim pesan. Batasi panjang, biaya, waktu dan skema. Rahasia hanya di server. Pisahkan konteks setiap permintaan. Hindari menyimpan prompt mentah. Tinjau persetujuan, retensi dan lokasi pemrosesan vendor.

Reservasi satu kredit atomik sebelum panggilan. Hasil valid tersimpan dan dapat diambil ulang → konsumsi sekali. Gagal jelas → lepaskan. Hasil belum diketahui → tahan dan rekonsiliasi. Kuota pesan dipakai pada penerimaan yang memenuhi syarat oleh provider, bukan generasi draf. Tampilkan dua biaya terpisah bila memakai AI dan WA bersamaan.

Rujukan integrasi untuk dievaluasi: [Biteship Rates](https://biteship.com/en/docs/api/rates), [Orders](https://biteship.com/en/docs/api/orders), [OWASP Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/), [Excessive Agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/). Vendor, tarif dan hak produksi belum ditetapkan.
