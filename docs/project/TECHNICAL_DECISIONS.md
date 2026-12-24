# Keputusan teknis
Diperbarui 24 Des 2026. Keputusan besar punya berkas sendiri di [decisions](../decisions/).

| ID | Keputusan | Alasan | Status |
|---|---|---|---|
| [0001](../decisions/0001-aplikasi-dan-alamat.md) | Situs, dashboard, admin, dan kasir dipisah alamatnya | Permintaan pemilik, sesi tidak bercampur | Berlaku |
| [0002](../decisions/0002-addon-dan-perangkat.md) | Pendapatan dari add-on dan perangkat | Permintaan pemilik. Daftar SKU ikut v2 | Berlaku |
| [0003](../decisions/0003-hak-akses-fleksibel.md) | Peran bebas diatur pemilik dan admin | Permintaan pemilik | Berlaku |
| [0004](../decisions/0004-fondasi-server.md) | Izin per tindakan, RLS paksa, tiga akun database | T01 v2 | Berlaku, teruji di PostgreSQL 18.3 |
| [0005](../decisions/0005-kamar-kategori.md) | Satu server, tiap kategori punya kamar sendiri | Permintaan pemilik, dan uang tetap dihitung di satu tempat | Berlaku, teruji di PostgreSQL 18.3 |
| TD-05 | Blueprint v2 jadi acuan tunggal, v1 dihapus | Permintaan pemilik | Berlaku |
| TD-06 | Kode dan kontrak server memakai istilah Inggris v2, tampilan memakai bahasa sehari-hari | ID v2 stabil dan terbaca mesin | Berlaku |
| TD-07 | ID template server mengikuti v2 sejak awal | Mencegah pindah data nanti | Berlaku |
| TD-08 | Batas percobaan masuk disimpan di PostgreSQL | Redis belum diperlukan | Berlaku |
| TD-09 | `layananContoh` dipertahankan sampai layar tersambung satu per satu | Tampilan yang sudah disukai tidak rusak | Sementara |
| TD-10 | TanStack Query, RHF, dan Zod dipasang saat layar pertama tersambung | Belum ada manfaat pada data tiruan | Ditunda ke FE-03 |
| TD-11 | Uji integrasi gagal kalau database tidak ada, bukan dilewati | Supaya tidak disangka lulus | Berlaku |
| TD-12 | `go.mod` menahan puddle di 2.2.2 | Versi 2.2.3 belum terunduh | Sementara |
| TD-14 | Harga, diskon, dan modal dihitung satu mesin di `packages/data/src/harga.ts` | Angka di layar tidak boleh beda dari yang disimpan | Berlaku. Pembulatan, diskon, bagi rata, total nota, dan retur sudah ada di `internal/money`, dijaga `contracts/hitungan.json`. Sisanya T03-E |
| TD-15 | Setelah perbaikan, uji hanya yang diubah dan yang terhubung langsung | Permintaan pemilik 23 Des 2026 | Berlaku |
| TD-16 | Semua perubahan admin lewat satu fungsi simpan yang memeriksa izin, isi, kode, dan mencatat sebelum dan sesudahnya | Tidak ada menu yang lolos dari catatan atau tombol Urungkan | Berlaku |
| TD-17 | Data usaha dari admin memakai aturan layanan yang sama dengan dashboard | Stok dan uang tidak punya dua cara hitung | Berlaku |
| TD-18 | Jatah khusus usaha hanya menambah jatah paket | Naik paket tidak tertahan jatah lama | Berlaku |
| TD-19 | Hak fitur disimpan terpisah dari tagihan dan daftar jual, dan bisa dipakai atau tidaknya dihitung saat dibaca | Rilis, rekomendasi, pembelian, dan izin tidak boleh disamakan | Berlaku, ditulis ulang di Go |
| TD-20 | Kuota adalah buku yang cuma ditambah, saldonya hasil jumlah | Selisih selalu bisa ditelusuri | Berlaku |
| TD-21 | Tiap penjualan membawa nomor kirim dan total yang ditagih. Nomor sama tidak dicatat dua kali, total beda ditahan | Tekan dua kali, kirim ulang, dan harga yang berubah tidak boleh membuat toko rugi | Berlaku, ditegakkan server saat T03-C |
| TD-22 | Struk di layar aplikasi dan di printer memakai satu isi, dicetak dengan ESC/POS 32 atau 48 huruf per baris | Angkanya tidak bisa beda | Berlaku untuk aplikasi |
| TD-25 | Nomor kirim disimpan di transaksi yang sama dengan perubahannya, dan terikat ke orang, cabang, dan isinya | Kirim ulang tidak membuat catatan kedua, nomor tidak bisa dipinjam | Berlaku |
| TD-26 | Semua query server ditulis di `queries/*.sql`. Uji menolak SQL yang ditulis langsung di kode | Tidak ada tempat menyisipkan perintah dari isian orang | Berlaku |
| TD-13 | Uang BIGINT rupiah, jumlah NUMERIC, dikirim sebagai teks | v2 docs/06 dan 07 | Dipakai mulai T03 |
| TD-23 | Fitur per paket ditentukan satu daftar (`fiturPaket`), dipakai layar, layanan, admin, dan halaman harga | Tidak ada tempat yang bilang beda | Berlaku, ditulis ulang di server saat T06 |
| TD-24 | Sisa paket lama dihitung jadi rupiah, bukan jadi hari di paket baru | Hari paket murah tidak berubah jadi hari paket mahal | Berlaku |

## Perlu keputusan pemilik
Lihat bagian terakhir [GAP_ANALYSIS](GAP_ANALYSIS.md) dan tabel di [SEBELUM_RILIS](SEBELUM_RILIS.md).
