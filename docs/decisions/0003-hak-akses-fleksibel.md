# 0003 · Hak akses bebas diatur
Tanggal: 22 Des 2026. Status: diputuskan pemilik proyek. Contoh jalannya ada di dashboard dengan data tiruan, server belum dibuat.

## Konteks
Kebutuhan tiap usaha beda. Ada pemilik yang mau kasirnya melihat untung, ada yang tidak. Peran tetap memaksa semua usaha memakai aturan yang sama.

## Pilihan
- Tujuh peran bawaan jadi titik awal. Pemilik bisa mengubahnya, membuat peran baru, menyalin dari peran lain, dan menghapus peran buatannya.
- Tiap peran mengatur akses per menu dan izin angka penting. Rinciannya di [03](../project/ARAHAN_PEMILIK.md).
- Peran Pemilik tidak bisa diubah, dihapus, atau diberikan lewat menu karyawan.
- Admin BantuUMKM memakai cara yang sama, dengan daftar izin yang terpisah dari izin pedagang.

## Konsekuensi
- Kode memeriksa izin, bukan nama peran.
- Pemilik bisa memberi akses terlalu luas. Karena itu perubahan meminta MFA, dan nantinya dicatat di audit.
- Tes izin memakai peran bawaan dan peran buatan.

## Cara membatalkan
Matikan tombol bikin dan ubah peran, lalu kembalikan orang ke peran bawaan. Peran buatan disimpan supaya riwayatnya tetap terbaca.
