# 0019 Komisi dan slip gaji
Tanggal: 26 Des 2026. Status: server, web, dan aplikasi (data contoh) jadi. Paket Tumbuh.

**Pilihan.**
- Komisi masuk sesudah kerjaan selesai **dan** lunas, atau nota kasir lunas. Hitungannya dari uang yang benar-benar dibayar dan dibulatkan ke bawah.
- Satu aturan saja yang dipakai, yaitu yang paling khusus. Komisi tidak menumpuk. Aturannya dikunci waktu nota dibuat atau kerjaan pertama kali selesai.
- Catatan komisi cuma bisa ditambah. Retur menambah baris minus. Kalau sudah dibayar, minusnya dipotong dari komisi berikutnya, bukan dari gaji.
- Menu Komisi berdiri sendiri, karena manajer boleh mengecek komisi tapi tidak boleh membuka menu Karyawan.
- Slip gaji melunasi komisi di cabang yang sama, jadi tidak bisa dibayar lewat dua jalan. Satu orang satu slip per bulan.
- Pengeluaran gaji ditulis tanpa nama orangnya, supaya yang cuma boleh melihat pengeluaran tidak tahu gaji siapa.
- Pajak dan BPJS tidak dihitung, dan itu ditulis di slipnya.

**Konsekuensi.** Migrasi 00024 dan 00029. Turun paket: tidak ada yang baru, yang sudah jadi hak orang tetap bisa dilihat dan dibayar.

**Membatalkan.** Matikan modulnya. Migrasinya menolak mundur kalau sudah ada catatan.
