# 0029 · Kode lupa kata sandi lewat WA
**Tanggal:** 29 Des 2026. **Diminta pemilik.** Alur dan batasnya di [rencana lupa sandi WA](../rancangan/rencana-lupa-sandi-wa.md).

## Pilihan
- **GOWA dulu, WhatsApp resmi nanti.** GOWA bukan aplikasi resmi, jadi nomornya bisa diblokir. Itu diterima selama usahanya masih sedikit.
- **Kita tidak pernah mengirim duluan.** Pelanggan mengirim pesan bertanda, lalu dibalas kode. Kodenya tetap diketik di halaman yang meminta.
- **Nomor harus pernah dicek** di Akunku sebelum bisa dipakai memulihkan akun. Kalau nomornya berganti, ceknya batal.
- **Berhenti sendiri** waktu nomornya dibatasi, diblokir, keluar, atau berganti. Yang menyalakan lagi cuma tim, dan tidak bisa selama batasnya belum habis.
- **Paling banyak 3 balasan tiap nomor per jam,** dan 50 sehari buat semuanya. Yang sehari bisa diubah dari admin, 10 sampai 200.
- **Yang ditawarkan cuma jalan yang benar-benar bisa mengirim.** Server menjawab WA dan email masing-masing hidup atau tidak, dan halamannya mengecek lagi tiap 15 detik selama orangnya menunggu.
- **Pengirim yang nomornya disembunyikan WhatsApp tidak dibalas,** karena tidak bisa dipastikan.

## Akibat
- Aturan lama "nomor WA tidak boleh dipakai memulihkan akun" berubah: boleh, asal sudah dicek.
- Sebagian orang bisa tidak dibalas. Mereka memakai email atau dibantu tim.
- Kode lewat email dan pasang email ditutup selama `EMAIL_PROVIDER` kosong, termasuk di server yang sekarang. Sebelumnya layarnya bilang terkirim padahal tidak.
- Kalau WA dan email mati bersamaan, tim belum bisa membantu. Usulannya di [rencana email dan daftar](../rancangan/rencana-email-dan-daftar.md).
- Setelan admin "Kode lewat" yang tidak pernah dipakai server diganti "Jatah kode WA sehari".
- Tabel baru di migrasi 00055. Kode disimpan sebagai sidik, isi chat tidak disimpan.

## Membatalkan
Matikan dari admin, atau kosongkan `GOWA_URL`. Halaman Lupa kata sandi memakai email kalau pengirimnya ada. Migrasi 00055 bisa dimundurkan, tapi tanda nomor yang sudah dicek ikut hilang.
