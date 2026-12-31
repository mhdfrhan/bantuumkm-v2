# Pendapat soal alur toko online dan jenis usaha

Ditulis 31 Des 2026 sesudah [uji menyeluruh](../project/UJI_MENYELURUH.md). Keputusannya di pemilik.

**Sesudahnya:** yang murni salah sudah dibetulkan di laptop: lunas dulu sebelum selesai, siap diambil, pengingat, kalimat batal, dan batas per toko ([keputusannya](../decisions/0038-aturan-pesanan-toko.md)). Lima keputusan di bawah belum dibuat. Tulisan di bawah ini menggambarkan keadaan sebelum dibetulkan.

## Lima keputusan di [rencana alur toko](rencana-alur-toko.md#7-yang-perlu-kamu-putuskan)

| Nomor | Pendapat | Alasannya |
|---|---|---|
| 1. Pembeli menekan "Udah aku terima", selesai sendiri | **Setuju, dengan syarat** | Yang belum lunas tidak boleh bisa selesai, ditekan siapa pun. Sekarang masih bisa di 14 dari 21 cara usaha, jadi itu harus dibetulkan lebih dulu. Untuk makanan, 3 jam sebaiknya dihitung cuma untuk kurir toko |
| 2. Belum bayar cuma diingatkan | **Setuju** | Transfer dan QRIS dicatat tangan. Batal otomatis bisa membatalkan pembeli yang sebenarnya sudah transfer. Tapi pengingatnya wajib ada, sekarang belum ada sama sekali |
| 3. Tujuh jenis usaha lain sesudah MVP | **Setuju** | Lewat WA sudah jalan di tujuh jenis yang dicoba. Yang perlu diganti cuma tulisannya, sekarang masih "Semua barang" dan "Kirim pesanan" untuk laundry dan bengkel |
| 4. Blokir, tanda, dan uang muka, tanpa wajib login | **Setuju** | Pesanan iseng tidak menyentuh stok dan laporan sebelum diterima. Tambahkan batas pesanan yang dihitung per toko, supaya pembeli yang berbagi internet tidak ikut tertahan |
| 5. Aktivitas biasa 60 hari, uang dan akses selamanya | **Setuju** | Jejak uang satu-satunya cara mencari selisih kas berbulan-bulan kemudian. Arahan lama "tidak bisa dihapus sama sekali" harus diubah dulu supaya tidak bertentangan |

## Kelemahan yang sudah tercatat

| Kelemahan | Hasil uji | Usul |
|---|---|---|
| "Diterima" ditekan penjual | Benar | Keputusan 1 |
| Ambil sendiri tanpa kabar siap diambil | Lebih buruk dari catatannya: pembeli melihat tahap "Dikirim" dan "Diterima" di 15 dari 21 cara usaha | Dikemas, Siap diambil, Selesai |
| Pesanan lupa diselesaikan menggantung | Benar, tapi sudah disebut di Perlu dicek | Keputusan 1 |
| Pembeli tidak bisa membatalkan sesudah diterima | Benar. Kalau toko yang membatalkan, pembeli membaca seolah dia sendiri yang membatalkan | "Minta batal", dan kalimatnya dibetulkan sekarang |
| Belum bayar tidak ada batas waktunya | Benar, dan bisa tertutup tanpa terbayar | Pengingat sesudah 24 jam |
| Cuma eceran, makanan, dan produksi yang tercatat | Benar | Keputusan 3 |
| Pembeli tidak wajib login | Cukup untuk sekarang | Keputusan 4 |

## Tiap kategori

| Kategori | Yang sudah masuk akal | Yang belum |
|---|---|---|
| Toko eceran | Sesudah Terima jelas harus ke mana | Pesanan bisa selesai tanpa dibayar |
| Makanan dan minuman | Kasir ke dapur | Pesanan toko tidak masuk Dapur, tenggatnya "Besok", dan Beranda bilang dapur santai padahal ada pesanan |
| Jasa pengerjaan | Papan dan tenggatnya | Gambar mesin cuci dipakai juga untuk percetakan |
| Jasa reservasi | Jadwal dan antrean dipisah | Tombol Catat jadwal menutupi tanggal berikutnya di HP |
| Bengkel dan servis | Persetujuan biaya dulu, baru dikerjakan | Tulisan tokonya masih kalimat jualan barang |
| Penyewaan | Kalender, Keluar, Kembali | Halaman kosongnya tidak punya tombol ke Barang dan layanan |
| Grosir | Gudang dan Tagihan dipisah | Belum ada temuan |
| Produksi | Bahan ke hasil jelas | Ada 3 pesanan toko jalan, Beranda tetap bilang 0 yang lagi dibikin |
| Jasa profesional | Penawaran dulu | Belum ada temuan |
| Produk digital | Bayar dulu, baru diproses | Menu Pesanan rusak, jadi belum bisa dipakai di browser |

## Siapa yang bisa dirugikan
- **Pemilik usaha:** pesanan yang selesai tanpa dibayar tercatat sebagai jualan dan tidak muncul sebagai utang.
- **Pembeli:** membaca janji yang tidak benar di toko, misalnya "Bisa kirim ke luar kota? Bisa" di toko yang tidak melayani kirim.
- **BantuUMKM:** masa coba bisa diulang. Kerugiannya kecil selama belum ada biaya per usaha.
