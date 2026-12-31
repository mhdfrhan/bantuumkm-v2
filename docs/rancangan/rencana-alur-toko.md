# Rencana alur pesanan toko online, pesanan iseng, dan catatan lama

Ditulis 30 Des 2026, dari percobaan pemilik di toko sungguhan. **Disetujui dan sudah dibuat 31 Des 2026, lihat [0039](../decisions/0039-alur-toko-dan-jatuh-tempo.md).** Yang belum: tujuh jenis usaha lain (sesudah MVP) dan kode WA (menunggu nomor khusus). Melengkapi [rencana toko online](rencana-toko-online.md). Yang perlu diputuskan ada di [bagian 7](#7-yang-perlu-kamu-putuskan).

## 1. Yang kurang sekarang

| Yang terjadi | Akibatnya |
|---|---|
| "Diterima" ditekan penjual, padahal yang tahu barangnya sampai itu pembeli | Penjual menebak, pembeli tidak pernah ditanya |
| Pesanan yang diambil sendiri lompat dari Dikemas ke Selesai | Pembeli tidak tahu kapan barangnya siap diambil |
| Pesanan yang lupa diselesaikan menggantung selamanya | Papan makin penuh, stoknya tetap tertahan |
| Pembeli tidak bisa membatalkan sesudah diterima toko | Cuma bisa lewat chat, dan tidak tercatat |
| Pembeli yang tidak pernah bayar tidak ada batas waktunya | Barangnya tertahan buat orang yang tidak jadi beli |
| Cuma toko, makanan, dan produksi yang pesanannya tercatat | Tujuh jenis usaha lain cuma katalog, WA, dan tautan |

## 2. Siapa menekan apa
Prinsipnya: **yang mengalami yang menekan**. Penjual tetap boleh menekan semuanya, karena banyak pembeli tidak akan membuka halamannya lagi.

| Tahap | Ditekan siapa | Yang dilihat pembeli |
|---|---|---|
| Nunggu dijawab | Pembeli mengirim | "Tokonya lagi baca pesananmu", tombol Batalin |
| Pesanan masuk | Penjual menekan Terima | Total akhir dan cara bayarnya |
| Dikemas | Penjual | "Lagi disiapin" |
| Dikirim | Penjual, sekalian isi kurir atau resi | "Lagi di jalan", tombol **Udah aku terima** dan **Ada masalah** |
| Siap diambil | Penjual. Tahap yang sama dengan Dikirim, namanya beda kalau diambil sendiri | "Udah siap, tinggal diambil", alamat, dan jam buka |
| Diterima | **Pembeli**, penjual, atau otomatis | "Makasih udah belanja" |
| Selesai | Otomatis begitu sudah diterima **dan** lunas | Nota bisa disimpan |

Yang diambil sendiri diselesaikan penjual waktu barangnya diserahkan, karena mereka sedang berhadapan. Pembeli tidak perlu menekan apa pun.

## 3. Selesai sendiri

| Cara terima | Dianggap diterima sesudah | Sebelumnya |
|---|---|---|
| Kurir toko | 2 hari sejak Dikirim | Pembeli yang membuka halamannya melihat sisa waktunya |
| Ekspedisi | 7 hari sejak Dikirim | Sama |
| Ambil sendiri | Tidak pernah otomatis | Sesudah 3 hari masuk "Perlu dicek": "Belum diambil" |

- **Yang belum lunas tidak pernah selesai sendiri.** Dia berhenti di Diterima dan masuk "Perlu dicek" dengan tulisan "Udah sampai, belum dibayar". Kalau diselesaikan otomatis, piutangnya hilang dari pandangan.
- "Ada masalah" menghentikan hitungan otomatis, membuka chat, dan mengabari penjual.
- Uangnya tidak pernah lewat BantuUMKM, jadi kami tidak menahan atau mencairkan apa pun. Tombol "Udah aku terima" cuma penanda, bukan pelepas uang seperti di marketplace. Tulisannya tidak boleh memberi kesan sebaliknya.
- Dihitung di server dari jam tahapnya, aman dijalankan dua kali, dan mencatat "otomatis" sebagai yang menekan.

## 4. Batal dan tidak bayar

| Kejadian | Yang dilakukan |
|---|---|
| Pembeli batal sebelum dijawab | Langsung batal, seperti sekarang |
| Pembeli mau batal sesudah diterima | Tombol **Minta batal** dengan alasan. Penjual setuju atau menolak. Begitu disetujui stoknya balik |
| Sudah dikemas atau dikirim | "Minta batal" hilang, gantinya chat |
| Belum bayar 24 jam sesudah diterima | Masuk "Perlu dicek": **Ingatkan** lewat chat, atau **Batalin** sekali tekan |

Yang belum bayar **tidak dibatalkan otomatis**. Transfer dan QRIS toko dicatat tangan, jadi bisa saja pembelinya sudah bayar dan penjualnya belum mencatat. Batal otomatis baru aman untuk pembayaran yang dicek mesin.

## 5. Tiap jenis usaha

| Jenis | Sekarang | Usulnya | Kapan |
|---|---|---|---|
| Toko eceran | Tercatat | Alur di atas, penuh | Sekarang |
| Makanan dan minuman | Tercatat | Sama, tapi kurir toko dianggap sampai sesudah 3 jam, dan "Siap diambil" jadi yang paling sering dipakai | Sekarang |
| Produksi | Tercatat | Sama, ditambah tanggal jadi yang diisi penjual waktu menerima | Sekarang |
| Laundry, jahit, percetakan | Katalog, WA | **Minta dijemput atau diantar**: nama, alamat, kapan. Harganya dihitung sesudah barangnya dilihat | Sesudah MVP |
| Barbershop, salon, lapangan | Katalog, WA | **Pilih jam**. Harus mengecek bentrok, jadi masuk fitur Reservasi online | Sesudah MVP |
| Bengkel dan servis | Katalog, WA | **Ceritain rusaknya**: barang, keluhan, foto. Tanpa harga di depan | Sesudah MVP |
| Penyewaan | Katalog, WA | **Pilih tanggal**. Harus mengecek barangnya kosong, dan ada jaminan | Sesudah MVP |
| Grosir | Katalog, WA | **Minta dikirim**. Harga beda tiap langganan, jadi totalnya baru keluar sesudah dicek | Sesudah MVP |
| Jasa proyek | Katalog, WA | **Minta penawaran**: kebutuhan, tanggal, kisaran dana | Sesudah MVP |
| Pulsa dan voucher | Katalog, WA | **Jangan dibuka dulu.** Harus bayar di depan dan tidak bisa ditarik lagi, jadi menunggu pembayaran otomatis | Sesudah ada penyedia bayar |

Keenam yang "Minta" memakai **satu mesin yang sama**: permintaan dengan isian yang beda, masuk ke tab Pesanan, lalu penjual menekan Terima dan terbentuk catatan di papan usahanya. Tidak dibuat enam kali.

Saran saya: jangan dikerjakan sebelum MVP. Belum ada pemakai yang memintanya, dan reservasi serta sewa menyentuh pencegah bentrok yang harus benar.

## 6. Orang iseng
**Wajib login tidak menyelesaikannya.** Orang iseng bisa daftar dengan nomor apa saja, sementara pembeli sungguhan banyak yang pergi begitu disuruh daftar. Yang rugi penjualnya.

**Yang sudah ada:** 3 pesanan menunggu per nomor, 200 per toko, 99 per barang, tidak bisa melebihi stok yang dicatat, stok baru ditahan sesudah Terima, pesanan yang tidak dijawab gugur dalam 24 jam, chat bisa diblokir, dan pengirim chat beruntun disuruh menunggu.

Jadi pesanan iseng yang belum diterima tidak memotong stok dan tidak masuk laporan. Kerugiannya waktu penjual dan bunyi notifikasi. Itu yang perlu dikurangi:

| Tingkat | Isinya | Biaya |
|---|---|---|
| 1. Blokir dari pesanan | Tombol "Blokir nomor ini" waktu menolak. Pesanan dan chat berikutnya dari nomor itu ditolak dengan kalimat biasa | Nol |
| 2. Tanda di pesanan | "Baru pertama pesan", "pernah nggak diambil 2 kali". Cuma dari catatan toko itu sendiri | Nol |
| 3. Minta uang muka | Penjual menentukan: pesanan di atas Rp berapa harus bayar sebagian dulu sebelum disiapkan | Nol |
| 4. Kode WA | Cuma kalau mencurigakan: banyak pesanan dari jaringan yang sama, atau nomornya pernah tidak mengambil | Tiap kode bisa berbayar, dan nomor khususnya belum ada |

- Tingkat 1 sampai 3 dibuat dulu. Tingkat 4 menunggu nomor khusus kode.
- Nomor yang diblokir **tidak dibagikan ke toko lain**. Satu toko yang salah paham tidak boleh membuat orang ditolak di semua toko.
- Nomor bisa diganti, jadi blokir mengurangi, bukan menghentikan. Ditulis jujur di layarnya.

## 7. Yang perlu kamu putuskan

| Nomor | Pertanyaannya | Saran saya |
|---|---|---|
| 1 | Pembeli yang menekan "Udah aku terima", dan selesai sendiri 2 hari untuk kurir toko, 7 hari untuk ekspedisi, 3 jam untuk makanan? | Ya |
| 2 | Pesanan yang belum dibayar cuma diingatkan, tidak dibatalkan otomatis? | Ya |
| 3 | Tujuh jenis usaha lain dikerjakan sesudah MVP? | Ya |
| 4 | Pesanan iseng pakai blokir, tanda, dan uang muka dulu, tanpa wajib login? | Ya |
| 5 | Catatan aktivitas biasa dihapus sesudah 60 hari, yang soal uang dan akses tetap disimpan? | Ya, lihat bagian 8 |

## 8. Catatan yang terhapus sendiri

| Catatan | Sekarang | Usulnya |
|---|---|---|
| Notifikasi | 60 hari, terpasang 30 Des 2026 | Tetap |
| Kejadian keamanan akun dan perawatan server | 60 hari, terpasang 30 Des 2026 | Tetap |
| Percobaan masuk | 30 hari | Tetap |
| Nama, nomor, dan alamat pembeli di pesanan toko | 30 hari | Tetap |
| Aktivitas biasa di usaha: ganti nama barang, ganti foto, ubah meja, buka toko | Selamanya | **60 hari** |
| Aktivitas uang dan akses: harga, diskon, retur, kas, stok, utang, gaji, komisi, peran, karyawan | Selamanya | **Tetap selamanya** |
| Catatan kerja tim admin | Selamanya | **Tetap**, karena itu bukti kalau ada yang menyalahgunakan akses |
| Nota, kas, pengeluaran, tagihan | Selamanya | Tetap, bukan catatan biasa |

**Ini bertentangan dengan arahanmu sendiri.** [Arahan pemilik](../project/ARAHAN_PEMILIK.md) menulis jejak aktivitas "tidak bisa dihapus sama sekali", tanggal 24 Des 2026. Karena itu yang dua terakhir di tabel ini belum saya sentuh. Usul saya mempersempit arahan itu: yang menyangkut uang dan akses tetap tidak bisa dihapus.

Alasannya: kalau uang laci selisih, ketahuannya bisa berbulan-bulan kemudian, dan jejak itu satu-satunya cara mencari sebabnya. Berapa lama catatan uang wajib disimpan menurut aturan pajak belum dicek ke orang pajak.

## 9. Kalau disetujui

| Urutan | Isinya | Perlu aplikasi dipasang ulang |
|---|---|---|
| 1 | Siap diambil, tombol pembeli, Ada masalah, selesai sendiri | Sebagian, untuk nama tahapnya |
| 2 | Minta batal, Perlu dicek untuk yang belum bayar dan belum diambil | Ya |
| 3 | Blokir nomor, tanda pembeli, uang muka | Ya |
| 4 | Aktivitas biasa 60 hari | Tidak |

Uji yang wajib gagal kalau pengamannya dirusak:
- Pembeli tidak bisa menandai pesanan orang lain, dan tidak bisa memajukan tahap selain ke Diterima.
- Pesanan yang belum lunas tidak pernah selesai sendiri.
- Petugas otomatis yang jalan dua kali tetap satu perubahan.
- "Minta batal" yang ditekan bersamaan dengan "Dikemas" tidak mengembalikan stok dua kali.
- Blokir dari satu toko tidak berlaku di toko lain.
- Yang soal uang dan akses tidak pernah ikut terhapus.
