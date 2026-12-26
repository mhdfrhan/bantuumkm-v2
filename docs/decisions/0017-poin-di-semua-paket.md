# 0017 Poin pelanggan masuk semua paket
Tanggal: 26 Des 2026. Status: server, web, dan aplikasi (data contoh) jadi.

**Konteks.** Pemilik minta fitur yang cocok dimasukkan ke paket, dan cuma yang modalnya mahal yang dijual terpisah. Qasir Pro, Majoo, dan Loyverse memasukkan poin ke paketnya. Modal kita buat poin cuma beberapa baris catatan.

**Pilihan.**
- Modul `poin`, bawaannya mati, ada di semua paket. `loyalty` tetap di katalog tapi tidak dijual.
- Pemilik mengatur sendiri: tiap belanja berapa dapat berapa poin, nilai 1 poin, paling sedikit dipakai, dan masa berlakunya. Nilai poin tidak bisa diturunkan selama masih ada pelanggan yang memegang poin, karena itu janji ke pembeli. Hadiahnya paling besar 50% dari belanja. (Diubah 26 Des 2026, sebelumnya 1 poin selalu Rp1.)
- Poin didapat setelah nota lunas, dari uang yang benar-benar dibayar. Aturannya dikunci waktu nota dibuat.
- Poin bukan diskon, jadi tidak ikut batas diskon kasir. Di laporan, penjualannya dihitung sesudah dipotong poin.
- Retur mengembalikan poin yang dipakai dan menarik yang didapat. Saldo boleh minus dan tertutup dari belanja berikutnya.
- Fitur dimatikan: tidak dapat poin baru, yang lama tetap laku.

**Konsekuensi.** Migrasi 00022. Poin baru dihitung dari nota kasir. Kerjaan dan pesanan yang dibayar belakangan belum dapat poin. Nota tanpa internet tidak bisa memakai poin.

**Membatalkan.** Matikan modulnya. Bagian Down migrasi 00022 menghapus semua catatan poin, jadi jangan dipakai kalau sudah ada pelanggan yang memegang poin.
