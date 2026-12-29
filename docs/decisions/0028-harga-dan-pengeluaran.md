# 0028 · Harga tidak boleh rugi, dan pengeluaran dicatat
**Tanggal:** 29 Des 2026. **Diminta pemilik.** Hitungan lengkapnya di [rencana template dan harga](../rancangan/rencana-template-dan-harga.md).

## Pilihan
- **Harga paling murah dihitung server** dari modal, cadangan waktu bantuan, biaya QRIS, dan untung paling sedikit. Untung paling sedikit: langganan dan AI 50%, jasa 40%, titipan pesan ke Meta 15%.
- **Fitur tambahan tidak bisa dijual di bawah modal ditambah biaya QRIS.** Ditolak server, bukan cuma diingatkan layar.
- **Modal awal ditulis di `contracts/modal-awal.json`** dan ditandai perkiraan sampai tim mengisi angka aslinya.
- **Harga baru lewat migrasi 00053,** cuma buat fitur yang masih draf dan belum pernah diubah tim. Harga yang sudah dipakai pelanggan tidak disentuh.
- **Pengeluaran punya tabel sendiri** (`backoffice.expenses`, migrasi 00054). Bisa sekali atau tiap bulan. Isinya tidak bisa diubah atau dihapus, cuma dihentikan atau dibatalkan dengan alasan.
- **Untung bersih = omset - modal - biaya QRIS - pengeluaran.**

## Akibat
- Tagihan Meta, AI, pemasok, dan bayaran jasa jangan dicatat di Pengeluaran, karena sudah masuk modal.
- Gaji di Pengeluaran, waktu bantuan cuma jadi cadangan harga. Jadi tidak dihitung dua kali.
- Waktu tim Rp35.000 per jam dan modal server masih perkiraan.

## Membatalkan
Harga bisa diubah lagi dari admin. Migrasi 00053 dan 00054 bisa dimundurkan, tapi catatan pengeluarannya ikut hilang.
