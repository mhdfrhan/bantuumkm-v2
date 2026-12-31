# Peta sambungan antar fitur

Ditulis 31 Des 2026 dari kode dan dari percobaan di laptop dengan data contoh. Dipakai bersama [daftar uji menyeluruh](UJI_MENYELURUH.md) bagian 13 sampai 15.

Tanda di tabel: **+** naik, **-** turun, **kunci** ditahan tanpa dihitung, kosong berarti tidak tersentuh.

## Satu kejadian mengubah apa saja

| Kejadian | Stok | Kas laci | Laporan jualan | Utang | Poin | Komisi | Kabar |
|---|---|---|---|---|---|---|---|
| Jual tunai | - | + | + | | + kalau ada nama pelanggan | + buat kasirnya | |
| Jual, bayar nanti | - | | + | + pelanggan | Menunggu lunas | Menunggu lunas | |
| Pelanggan membayar utang | | + | Uang masuk + | - | + waktu lunas | + waktu lunas | |
| Pakai poin | - | + sebesar sisanya | + sebesar sisanya | | - | | |
| Diskon | | Ikut turun | Ikut turun, diskonnya tercatat | | Ikut turun | Ikut turun | Kasir minta persetujuan |
| Retur | + kalau masih layak | - | - | - duluan kalau masih berutang | Balik | Balik | Ke pengatur transaksi |
| Terima pesanan toko | kunci | | | Sisa tagihan pesanan + | | | Ke pengurus toko, waktu pesanannya masuk |
| Uang muka pesanan | | + | Uang masuk +, jualan belum | Sisa tagihan - | | | |
| Ubah isi pesanan | Dihitung ulang | | | Sisa dihitung ulang | | | |
| Pesanan selesai | - | | + | | + | Lewat kerjaan, bukan nota kasir | |
| Batal pesanan | Balik | - sebesar yang dibayar | Biaya batal kalau ada | Sisa hilang | | | |
| Belanja dipesan | | | | | | | Kalau telat datang |
| Belanja datang | +, modalnya ikut | | | + ke pemasok | | | |
| Bayar pemasok | | - | Uang keluar | - ke pemasok | | | |
| Produksi | Bahan -, barang jadi +, modal per barang dihitung | | | | | | |
| Pindah cabang | Asal -, tujuan + waktu diterima | | | | | | |
| Tutup kas | | Shift terkunci | | | | | Kalau selisih |
| Bayar komisi | | - | Uang keluar | | | Jadi nol | |
| Bayar paket BantuUMKM | | | | | | | Jatah cabang, karyawan, dan foto berubah |

## Hasil percobaan

Satu warung dengan poin, komisi, bayar nanti, dan dua cabang. Tiap kejadian dibandingkan sebelum dan sesudah, sampai rupiah terakhir.

| Sambungan | Cocok | Kalau salah, siapa yang rugi | Buktinya |
|---|---|---|---|
| Jual ke stok, laci, laporan, poin, komisi | Ya | Pemilik usaha | Rp30.000: stok -3, modal Rp21.000, poin 300, komisi Rp3.000 |
| Diskon ke jualan dan poin | Ya | Pemilik usaha | Potongan Rp2.000 ikut di semua angka |
| Retur bertahap ke stok, uang, poin, komisi | Ya | Pemilik usaha | 1 lalu 2, yang berikutnya ditolak |
| Bayar nanti, dicicil, lalu lunas | Ya | Pemilik usaha | Rp15.000 dan Rp25.000. Poin dan komisi baru masuk waktu lunas |
| Poin dipakai lalu nota diretur | Ya | Pemilik usaha dan pelanggan | 400 poin kembali tepat 400 |
| Uang muka, lalu batal | Ya | Pembeli | Rp10.000 keluar lagi, batal kedua ditolak |
| Ubah isi, diskon, lalu lunasi pesanan | Ya | Pemilik usaha | Rp50.000 dikurangi Rp5.000, jualan naik Rp45.000 |
| **Pesanan toko selesai tanpa dibayar** | **Tidak** | **Pemilik usaha, sebesar pesanannya** | Masuk hasil jualan, uang masuk Rp0, dan tidak tercatat sebagai utang di mana pun. 14 dari 21 cara usaha |
| Harga diganti di tengah pesanan | Ya untuk pesanan kasir, macet untuk pesanan toko | Pemilik usaha | Pesanan toko yang menunggu tidak bisa diterima kalau harganya naik |
| Hapus barang yang ada di pesanan | Ya | Pemilik usaha | Pesanannya utuh. Pesanan toko yang masih menunggu tidak bisa diterima, kalimatnya salah alamat |
| Belanja ke stok, laci, utang pemasok | Ya | Pemilik usaha | Rp80.000 dibayar Rp30.000, kelebihan ditolak |
| Produksi ke bahan dan modal | Ya | Pemilik usaha | Tes `TestProduction` |
| Pindah cabang | Ya | Pemilik usaha | 5 keluar, 5 masuk |
| Retur sesudah tutup kas | Ya | Pemilik usaha | Masuk shift sekarang, yang lama tidak berubah |
| Karyawan dikeluarkan waktu masih punya komisi | Ya | Karyawan | Rp4.500 tetap ada dan bisa dibayar |
| Dua kasir, atau kasir dan toko, berebut barang terakhir | Ya | Pembeli | Satu menang, stok 0, tidak pernah minus |
| Dikirim ulang karena sinyal putus | Ya | Pemilik usaha | Empat kiriman, satu nota |
| Kabar bayar palsu dan berulang | Ya | BantuUMKM | Ditolak, dan yang asli cuma mengaktifkan sekali |

## Yang belum diuji ulang dari ujung ke ujung
- Gaji ke kas dan laporan, cuma lewat tes `TestPayroll`.
- Reservasi online dan pesan dari meja ke kas, cuma lewat tes otomatis.
- Bayar online di toko. Penyedianya belum ada, jadi baru bisa dengan yang tiruan.
- Nota yang dibuat waktu internet mati di HP, sesudah kasnya ditutup. Cuma lewat tes `TestOfflineAfterTheDrawerIsClosed`.

## Pengaman yang sengaja dirusak
Dirusak di salinan kode, kode aslinya tidak disentuh. Alatnya `rusak_uang.py` di folder uji.

| Hasil | Pengamannya |
|---|---|
| Ketahuan, 17 | Total dari pembeli, pesanan orang lain, batas 3 pesanan per nomor, harga naik, jual melebihi stok, retur berlebih, lanjut tanpa uang muka, selesai tanpa lunas, komisi dibayar dua kali, poin melebihi saldo, bayar pemasok berlebih, diskon melebihi hak, harga paket dari layar, kabar bayar tanpa tanda tangan, cabang melebihi paket, karyawan yang dikeluarkan, menu yang dimatikan |
| **Tidak ketahuan, 3** | Jumlah barang 1 sampai 99 di toko, batas 200 pesanan menunggu per toko, bayar pesanan melebihi sisanya |

Ketiga yang tidak ketahuan tetap bekerja sekarang, dua di antaranya sudah dicoba langsung dan menolak. Yang lemah ujinya: kalau suatu hari pengamannya terhapus, tidak ada tes yang berbunyi. Batas 200 belum dicoba langsung.
