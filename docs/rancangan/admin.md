# Rancangan admin
Dibuat 23 Des 2026. Tersambung ke server 25 Des 2026, lihat [0014](../decisions/0014-server-admin.md). Sumber: [akses](../blueprint-v2/docs/03-akses.md), [keamanan](../blueprint-v2/docs/04-keamanan.md), [web](../blueprint-v2/docs/12-web.md), [tampilan](../blueprint-v2/implementasi/01-tampilan.md), [arahan pemilik](../project/ARAHAN_PEMILIK.md). Status: tampilan jadi dengan data contoh (ADM-02 dan ADM-03), belum tersambung server.

## Tujuan
Tim BantuUMKM bisa mengurus pelanggan dan mengatur sistem dari layar, tanpa membuka kode, database, atau hosting. Alamatnya terpisah, dengan akun dan sesi sendiri.

## Menu
| Menu | Yang bisa dilakukan |
|---|---|
| Beranda | Yang perlu ditangani: tiket, pengajuan jenis usaha, tagihan telat, gangguan |
| Usaha | Cari usaha, lihat paket dan status, perpanjang masa coba, ganti paket, hentikan sementara, pulihkan akses |
| Tiket | Balas keluhan (paket Maju didahulukan), bikin tawaran modul khusus, langsung ke data usahanya, catat penyelesaian |
| Jenis usaha | Tambah, ubah, sembunyikan kategori, jenis, menu, isian, urutan kerja, pertanyaan pendaftaran, contoh data |
| Fitur dan paket | Isi paket (fitur apa kebuka di paket mana), harga, batas cabang dan karyawan, masa coba, promo. Permintaan modul khusus dari cerita sampai jalan. Tiap fitur tambahan punya rincian: rilis, syarat, pembeli, uang masuk, tawaran, riwayat harga |
| Tagihan | Tagihan paket, paket Khusus, fitur tambahan, dan perangkat, plus halaman Pendapatan. Status dari Midtrans kelihatan di tiap tagihan, dan yang ditahan masuk saringan “Perlu dicek”. Terpisah dari uang jualan pelanggan |
| Perangkat | Permintaan alat dari pelanggan yang perlu dikasih harga, pesanan, nomor seri, resi, garansi, set komplit, barang, dan stok milik BantuUMKM |
| Tulisan | Isi situs publik, tanya jawab, pengumuman, pesan email dan WA |
| Pengaturan sistem | Nyalakan atau matikan fitur, batas pemakaian, mode perawatan, AI, penyambungan layanan luar |
| Tim | Anggota, peran, izin per menu dan per tindakan |
| Catatan | Semua perubahan: siapa, kapan, sebelum, sesudah. Cuma bisa dibaca |
| Artikel | Tulis, simpan otomatis, kirim buat dicek, terbitkan, dan tarik. Peran Penulis cuma mengurus tulisannya sendiri |
| Server | Sisa RAM dan penyimpanan, statistik 24 jam, cadangan data, perawatan terjadwal, dan gangguan |
| Sampah | Yang dihapus tim. Hapus permanen cuma Admin Utama dan selalu ditanya lagi |

## Supaya fleksibel tanpa coding
- Jenis usaha, menu, isian, urutan kerja, harga, dan tulisan menjadi data yang bisa diedit, bukan ditulis di kode.
- Tiap perubahan tersimpan sebagai versi. Ada pratinjau, jadwal berlaku, dan tombol kembalikan ke versi sebelumnya.
- Data yang sudah dipakai pelanggan disembunyikan, bukan dihapus. Harga yang sudah dibayar tidak berubah mundur.
- Batasnya: cara kerja yang benar-benar baru, rumus uang baru, dan layanan luar yang belum pernah disambung tetap perlu coding. Kunci rahasia hanya bisa diganti, tidak pernah ditampilkan.

## Fitur tambahan
- **Rilis:** Draf, Uji coba buat peserta, Umum, atau Berhenti. Dijual atau tidak diatur terpisah.
- **Hak:** didapat dari tagihan lunas atau dikasih gratis dengan alasan. Bisa ditahan, dilanjutkan, dilepas, dan ditambah harinya.
- **Berhenti sendiri:** kalau paket atau syaratnya mati, fitur berhenti dulu. Data dan sisa kuotanya tetap ada.
- **Fitur baru:** admin bisa membuat barang jualannya. Cara kerja yang belum ada di aplikasi tetap perlu dibuatkan.

## Paket Khusus dan pembayaran
- Status modul khusus: baru, ditawarkan, dibuat, siap, jalan, selesai, atau ditolak. Isi tawaran terkunci setelah dikirim.
- Tagihan jadi lunas lewat satu pintu saja. Paket baru langsung berlaku, sisa nilai paket lama jadi potongan, dan sisa masa coba tidak hangus.
- Data absensi karyawan pelanggan tidak bisa dibuka tim, karena termasuk data pribadi.

## Sedikit konfirmasi, tetap aman
| Tindakan | Cara |
|---|---|
| Harian: balas tiket, ubah tulisan, perpanjang masa coba | Langsung tersimpan, bisa diurungkan |
| Berdampak luas: harga paket, menu jenis usaha, matikan fitur | Satu layar pratinjau dengan jumlah usaha yang kena, lalu simpan |
| Sensitif: hentikan usaha, ubah izin tim, buka akses bantuan | Kode autentikator baru dan alasan |

Pengaman lain: autentikator wajib untuk semua anggota, sesi pendek, izin ditolak kecuali diberi, tidak bisa mengubah peran sendiri, minimal satu Admin Utama aktif, peringatan saat masuk dari perangkat baru, dan catatan yang tidak bisa dihapus.

## Yang bertabrakan dengan planning
| Hal | Keinginan pemilik | Planning v2 | Usulan |
|---|---|---|---|
| Membuka data usaha pelanggan | Langsung, tanpa persetujuan pelanggan | Perlu tiket, persetujuan pemilik usaha, satu usaha, baca saja, ada batas waktu | **Diputuskan pemilik 23 Des 2026: langsung.** Pengganti pengamannya: izin khusus di peran tim, kode autentikator, dan catatan otomatis |
| Terbitkan harga dan katalog | Tanpa banyak konfirmasi | Persetujuan dua petugas | Cukup kode autentikator. Persetujuan dua orang tersedia di Pengaturan sistem dan awalnya mati |

Nota dan catatan uang pelanggan tidak bisa dihapus atau diedit dari admin. Salah catat dibetulkan dengan catatan lawan, sama seperti di dashboard.

## Urutan pembuatan tampilan
1. Kerangka, masuk, autentikator, izin tim, dan catatan.
2. Usaha dan tiket, termasuk perbaikan data pelanggan langsung dari admin.
3. Jenis usaha dengan versi dan pratinjau.
4. Paket, tagihan, tulisan, dan pengaturan sistem.
5. Beranda dan kesehatan, lalu uji izin, alur, dan ukuran layar.
