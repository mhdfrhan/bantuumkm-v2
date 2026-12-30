# 0025 · Pemasangan server
**Tanggal:** 28 Des 2026. **Status:** dipakai. [Lolos dipasang dari nol di GitHub](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52236446676), di server sewaan belum. Rencananya di [rencana Fase 9](../rancangan/rencana-fase-9.md) bagian A.

## Pilihan
- **Docker Compose dan Caddy di satu server**, ikut [arsitektur](../blueprint-v2/docs/05-arsitektur.md). Satu server satu lingkungan, supaya data dan kunci percobaan tidak bercampur dengan produksi.
- **Kemasan dibuat di server**, bukan diambil dari tempat penyimpanan gambar. Lebih sederhana, tapi memakai CPU dan memori waktu memperbarui. Ditinjau lagi sesudah uji beban.
- **Cuma IPv4.** Lewat IPv6, Docker bisa menyamarkan alamat pengunjung jadi satu. Pagar admin dan batas percobaan masuk jadi salah.

## Pengaman
- Cuma Caddy yang terbuka. Database di jaringan tanpa jalan ke internet. Tampilan tidak bisa menghubungi database dan tidak memegang rahasia.
- Admin dan API-nya diputus kalau alamatnya bukan alamat tim. Di produksi boleh dilepas, lihat [0033](0033-admin-dari-mana-saja.md). Server percobaan begitu juga di semua bagian, kecuali jalur kabar bayar.
- API cuma percaya alamat pengunjung yang disebut Caddy. Yang ditulis sendiri oleh pengunjung dibuang.
- Lima akun database dengan sandi beda, dipasang `cmd/setup`. Akun pengelola cuma dipakai waktu memasang dan memulihkan.
- Alat uji (`seed`, `pay`, `mail`, `ai-lokal`) tidak ikut dikemas.

## Mode uji pembayaran di server percobaan
Dulu mode uji cuma bisa di komputer sendiri. Sekarang juga boleh kalau **semua** alamat dashboard memuat bagian `percobaan`, dan mode asli ditolak kalau **ada satu saja** yang memuatnya. Penyedia tiruan tetap cuma di komputer sendiri. Aturannya menempel di alamat, jadi tidak ada sakelar yang bisa lupa dimatikan di produksi.

## Pengecualian SQL
`internal/platform/setup/setup.go` boleh menulis SQL langsung, sama seperti `vault.go`. Membuat database dan memasang sandi akun tidak bisa digenerate sqlc. Isinya dari berkas rahasia server, bukan dari orang, dan sandi yang memuat tanda pemutus ditolak.

## Membatalkan
Berkas pemasangan tidak dipakai aplikasi di laptop, jadi bisa dihapus tanpa mengubah apa pun. Aturan mode uji dikembalikan dengan menghapus `trial` di `internal/platform/config/config.go`.
