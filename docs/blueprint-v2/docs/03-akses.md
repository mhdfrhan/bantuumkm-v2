# 03 · Peran, izin dan batas data
Tolak secara default. Setiap permintaan memerlukan sesi valid, keanggotaan aktif, cakupan objek yang tepat, fitur diizinkan dan izin tindakan. Terapkan juga pada pencarian, jumlah hasil, file, ekspor, worker dan pembaruan langsung. Semua outlet berarti gabungan outlet berizin.

| Tindakan | Pemilik | Manajer | Kasir | Stok | Keuangan | Pelaksana |
|---|---|---|---|---|---|---|
| Lihat omzet | Semua | Cabang | Shift sendiri | — | Ditugaskan | — |
| Jual, terima tunai, cetak | Ya | Ya | Shift sendiri | — | — | — |
| Ajukan retur | Ya | Ya | Shift sendiri | — | — | — |
| Setujui retur | Ya | Sesuai batas | — | — | — | — |
| Terima barang, hitung stok | Ya | Ya | — | Ya | — | — |
| Ubah harga / lihat modal | Ya | Izin terpisah | — | — | Baca modal | — |
| Catat pengeluaran | Ya | Ya | — | — | Ya | — |
| Ekspor laporan | MFA | — | — | — | Izin + MFA | — |
| Kelola staf, paket, perangkat | MFA | — | — | — | — | — |
| Ubah status pengerjaan | Ya | Ya | Serah terima | — | — | Tugas sendiri |

Manajer, staf stok, keuangan dan pelaksana selalu terbatas pada penugasan. “MFA” di tabel berarti verifikasi ulang yang masih baru. Data pribadi pembeli dan ekspor kontak perlu izin tersendiri. Gunakan respons terbatas per peran agar harga modal tidak sampai ke kasir.

## Aturan keputusan
- Satu identitas dapat memiliki penugasan berbeda di tiap outlet. Jangan gabungkan hak outlet A dengan data outlet B.
- Aksi sensitif seperti ubah rekening, alih pemilik, koreksi stok besar dan retur besar memerlukan verifikasi ulang, alasan, notifikasi dan audit. Pemohon tidak menyetujui permintaan berisiko tinggi miliknya. Jika hanya satu pemilik, batasi nominal, tahan pengecualian untuk peninjauan dan tetapkan kebijakan sebelum fitur aktif.
- Cabut akses → naikkan versi izin → batalkan sesi dan token perpanjangan → hentikan stream dan akses file baru → karantina data offline sesuai 09.
- Tolak penghapusan pemilik terakhir dan pemberian izin melebihi hak pemberi.

## Operator BantuUMKM
Admin platform mengurus paket, status layanan dan metadata tenant. Support hanya melihat tiket serta data tersamarkan. Akses bantuan khusus perlu tiket, persetujuan pemilik, MFA, cakupan satu tenant, baca saja, kedaluwarsa otomatis dan jejak audit. Pisahkan identitas, origin, sesi dan API admin. Dilarang memakai akun kasir pelanggan.
