# 0035. Foto absen dan foto toko di R2

Tanggal: 30 Desember 2026. Status: dibuat atas persetujuan pemilik, teruji dengan R2 tiruan, terpasang di server. R2 sungguhan tersambung 30 Des 2026.

## Keputusan
- Yang pindah cuma foto muka absen dan foto besar toko online. Logo nota, versi kecil foto toko, dan gambar artikel tetap di database. Nota dan toko jadi tidak bergantung ke R2.
- Foto selalu masuk database dulu, lalu dipindah server aplikasi di belakang layar. Absen dan unggah foto tidak pernah menunggu R2.
- Salinan di database dilepas cuma sesudah isinya dibaca lagi dari R2 dan sama persis. Foto lama lewat jalan yang sama.
- Semua foto dikunci dengan `SECRET_KEY` sebelum dikirim, dan kuncinya terikat ke usaha dan nomor fotonya. Nama berkasnya acak.
- Layar tidak pernah mendapat alamat R2. Server memeriksa izin, melepas database, baru mengambil fotonya.
- Penghapusan dijaga database, jadi jalan hapus mana pun ikut menghapus berkasnya. Foto toko yang dihapus biasa ditahan 30 hari, supaya cadangan yang dipulihkan masih menemukannya.
- Ember dan kunci foto harus beda dari punya cadangan. Server admin menolak menyala kalau sama.

## Akibatnya
- Kalau R2 mati, foto toko turun ke versi kecil dan foto absen bilang coba lagi. Sesudah satu kegagalan, R2 tidak dicoba selama 30 detik.
- Foto besar tidak lagi ikut cadangan. Yang ikut versi kecilnya.
- `SECRET_KEY` yang hilang berarti foto di R2 tidak bisa dibuka lagi.
- Server yang dibobol bisa menghapus foto di R2. Itu tidak bisa dicegah, karena server memang harus bisa menghapus foto absen.
- Memulihkan cadangan lama bisa meninggalkan berkas terkunci yang tidak terpakai di R2. Yang absen dibuang aturan umur, yang toko tidak.

## Membatalkan
`sudo bantuumkm foto-copot` menarik semua foto balik ke database, menghapus berkasnya di R2, lalu membuang kuncinya. Kalau ada yang gagal, R2 tetap terpasang. Migrasi 00062 menolak mundur selama masih ada foto di R2.
