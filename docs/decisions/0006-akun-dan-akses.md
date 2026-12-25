# 0006 · Akun, akses, dan dashboard lewat server
Tanggal: 24 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3 dan di browser lewat server lokal.

## Konteks
Fase 2 di [PETA_SERVER](../project/PETA_SERVER.md). Pemilik meminta pengaman yang ketat di server, tapi orang UMKM tidak dipersulit di layar. Lihat [arahan pemilik](../project/ARAHAN_PEMILIK.md).

## Pilihan
- **Hak dihitung ulang dari database di tiap permintaan.** Sesi cuma menyimpan siapa orangnya, jadi akses yang dicabut berhenti di permintaan berikutnya.
- **Perubahan orang, peran, dan cabang di satu usaha antre satu per satu.** Dua orang yang menekan bersamaan tidak bisa menembus jatah atau saling menimpa.
- **Orang hanya bisa memberi akses yang dia punya sendiri**, dan hanya mengatur orang yang aksesnya tidak lebih tinggi.
- **Kode keamanan (TOTP)** diminta untuk karyawan, peran, dan hapus permanen. Sekali masuk berlaku 12 jam, bukan 10 menit seperti rencana awal, sesuai arahan "sekali untuk satu hari kerja". Kuncinya terkunci dengan `SECRET_KEY`. Sepuluh kode cadangan masing-masing sekali pakai.
- **Lupa sandi** lewat email yang sudah dicek. Semua sesi mati sesudahnya, kode keamanan tetap diminta. Emailnya menunggu terkunci di `mail_outbox` sampai pengirimnya dipasang di Fase 9.
- **Isian yang datanya sudah diubah orang lain ditolak dan formulirnya dikunci.** Kalau boleh ditekan lagi, isian lama bisa menghidupkan akses yang baru dicabut.
- **Dashboard punya dua sumber**, `NEXT_PUBLIC_SUMBER=contoh` atau `server`. Versi jadi selalu `server` kecuali disuruh lain, dan data contoh tidak ikut terbungkus.
- **Tanpa paket tambahan:** pemanggil server memakai `fetch` dengan tipe hasil generate dari kontrak, dan gambar QR dibuat sendiri di `packages/data/src/qr.ts`. Kunci keamanan tidak pernah lewat layanan pembuat QR orang lain.

## Yang belum dijamin
- Nomor WA pendaftar tidak dibuktikan, sesuai keputusan pemilik. Karena itu nomornya tidak dipakai memulihkan akun.
- Batas kecepatan per akun dan per usaha dihitung di memori tiap server. Kalau servernya lebih dari satu, batasnya ikut berlipat. Percobaan sandi dan kode dihitung di database, jadi tetap tepat.
- Dashboard masih mengizinkan skrip sebaris (`unsafe-inline`). Nonce dikerjakan di T11.

## Cara membatalkan
Belum ada data nyata. Mundurkan migrasi 00003 dan jalankan dashboard dengan `NEXT_PUBLIC_SUMBER=contoh`.
