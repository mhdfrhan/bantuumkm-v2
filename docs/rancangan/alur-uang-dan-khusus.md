# Alur uang balik, saldo, langganan, dan paket Khusus
> Status: **disetujui dan dibuat 27 Des 2026**. Kalau beda, yang dipakai [rencana uang, alat, dan Khusus](rencana-uang-alat-khusus.md). Tulisan "belum ada" di bawah keadaan 25 Des 2026. Ini uang antara **pelanggan dan BantuUMKM**. Uang pembeli ke usaha nggak pernah masuk ke sini.

## Uang balik
### Sekarang gimana
Admin bisa nyatat uang balik, dan yang dibeli ikut ditutup. Tapi ada yang kurang:
- Uangnya harus dikirim manual di luar sistem, dan sistem nggak tahu udah terkirim atau belum.
- Pelanggan langsung dapat pesan "uangnya udah dikembalikan" begitu dicatat, padahal bisa jadi belum ditransfer.
- Nggak bisa sebagian, nggak ada bukti transfer, dan pelanggan nggak bisa mengajukan dari tagihannya.

### Alur barunya
| Status | Pelanggan | Admin |
|---|---|---|
| **Diajukan** | Tekan "Minta uang balik" di tagihannya, pilih alasan | Masuk antrean |
| **Dicek** | Lihat perkiraan selesai | Sistem nunjukin: dipakai berapa, sisa berapa, usulan jumlahnya |
| **Disetujui** atau **Ditolak** | Lihat jumlah dan alasannya. Bisa minta cek ulang sekali | Penuh atau sebagian, wajib ada alasan. Di atas batas tertentu butuh orang kedua |
| **Dikirim** | Lihat dikirim ke mana dan perkiraan sampainya | Isi nomor bukti |
| **Sampai** | Selesai | Dari kabar Midtrans atau bukti transfer |
| **Gagal** | Diminta betulin rekeningnya | Balik ke Disetujui, uangnya nggak hilang |

Uangnya cuma boleh lewat **satu jalan**. Begitu dipilih, jalan lain dikunci supaya nggak kebayar dua kali.

### Dikirim ke mana
1. **Balik ke cara bayarnya**, kalau bisa.
2. **Transfer ke rekening**, kalau cara bayarnya nggak bisa direfund.
3. **Masuk Saldo**, cuma kalau pelanggannya yang milih.

| Bayar pakai | Bisa balik lewat Midtrans? | Batas |
|---|---|---|
| QRIS dari GoPay | Bisa | 45 hari setelah dananya cair, sampai 1x24 jam |
| QRIS dari aplikasi lain | Bisa | Cuma 7 hari setelah dananya cair, sampainya 15 sampai 20 hari kerja |
| Kartu kredit | Bisa | 6 bulan, 7 sampai 14 hari |
| Transfer virtual, Alfamart, Indomaret | **Nggak bisa** | Harus transfer manual |

Sumber: [Midtrans, metode yang punya fitur refund](https://docs.midtrans.com/docs/metode-pembayaran-apa-yang-memiliki-fitur-refund). Dicek ulang waktu akunnya jadi.

### Kapan uangnya balik
| Kejadian | Usulan |
|---|---|
| Bayar dobel atau salah tagih | Penuh, tanpa syarat |
| Uang masuk tapi nggak bisa dipasang | Pelanggan pilih: dipasang ulang atau balik penuh |
| Fitur rusak karena kami | Sesuai sisa hari, atau masanya ditambah |
| Berubah pikiran soal paket | 3 hari sejak bayar **pertama kali**. Perpanjangan nggak bisa, karena udah ada masa coba |
| Fitur tambahan, kuota, jasa | [Kelompok refund](alur-fitur-tambahan.md#aturan-yang-sama-buat-semua) |
| Alat | [Kalau bermasalah](alur-perangkat.md#kalau-bermasalah) |
| Paket Khusus | [Di bawah](#paket-khusus) |

Tagihan aslinya nggak pernah dihapus. Uang balik selalu jadi catatan lawan.

**Jangan pernah ditulis di syarat:** "uang yang sudah dibayar tidak dapat dikembalikan". [UU 8/1999 pasal 18](https://peraturan.go.id/files/uu8-1999.pdf) ngelarang aturan baku yang nolak pengembalian barang atau uang, dan aturan begitu batal demi hukum.

## Saldo tiap akun
Permintaanmu: tiap akun punya dompet buat nyimpan uang balik dan bisa dicairkan. **Bisa, asal isinya dibatasi.**

### Yang boleh dan nggak
| Boleh | Nggak boleh |
|---|---|
| Masuk dari uang balik yang disetujui | Isi saldo sendiri |
| Masuk dari koreksi tagihan | Uang pembeli, hasil QRIS, COD, atau ongkir |
| Dipakai motong tagihan BantuUMKM | Kirim ke pengguna lain |
| Dicairkan ke rekening sendiri, kapan aja, tanpa biaya | Dipakai belanja di luar BantuUMKM |

**Kenapa dibatasi:** begitu orang bisa nitip uang atau uang pembeli singgah di kita, itu udah masuk urusan izin Bank Indonesia. [PBI 23/6/2021 pasal 162](https://peraturan.go.id/files/pbi6-2021pjl.pdf) cuma ngecualiin uang elektronik yang dipakai di penerbitnya sendiri dan totalnya **di bawah Rp1 miliar**, itu pun tetap wajib ngatur risiko dan ngelindungi konsumen.

Menurut bacaanku, saldo yang isinya cuma uang balik itu **utang kita ke pelanggan**, bukan dompet digital. Tapi ini bukan nasihat hukum. **Wajib ditanyakan ke konsultan hukum sebelum dinyalakan.** Kalau jawabannya nggak boleh, Saldo dimatikan dan uang balik langsung ditransfer. Alur yang lain nggak berubah.

### Halaman Saldo
Angka besar saldonya, tombol **Cairkan** dan **Pakai buat bayar**, lalu riwayatnya: dari tagihan mana, kapan, dan statusnya. Cuma pemilik yang bisa buka.

### Alur cair
Isi rekening → nama pemilik rekening dicocokkan → masukin kode keamanan → jumlahnya **langsung ditahan** dari saldo → admin cek → transfer → isi bukti → selesai. Gagal: balik ke saldo dan dikabarin.

| Risiko | Penjaganya |
|---|---|
| Akun dibajak lalu dicairkan | Ganti rekening butuh kode keamanan, pemilik dikabarin, dan nunggu 24 jam |
| Ditekan dua kali | Satu permintaan punya satu nomor unik. Saldo nggak bisa minus, dijaga database |
| Orang dalam main uang | Yang nyetujui dan yang ngirim orang yang beda. Semua tercatat |
| Uang orang kepakai buat operasional | Dicatat sebagai utang, bukan pendapatan. Disarankan rekening terpisah |
| Akun ditutup masih ada saldo | Harus dicairkan dulu. Nggak pernah hangus |
| Totalnya kebesaran | Admin lihat total semua saldo dan dikasih peringatan jauh sebelum Rp1 miliar |

Nomor rekening disimpan terenkripsi dan yang tampil cuma 4 angka terakhir.

## Langganan
| Kejadian | Yang terjadi | Ada? |
|---|---|---|
| Masa coba 14 hari | Nggak minta kartu. Habis ya berhenti, nggak ditagih | Ada |
| Mau habis | Diingetin. Nggak ada yang kepotong otomatis | Ada, kirim ke WA atau email nunggu Fase 9 |
| Telat | 3 hari masih jalan, lalu cuma bisa lihat dan unduh | Ada |
| Naik paket | Langsung, sisa paket lama jadi potongan | Ada |
| Turun paket | Setelah masanya habis. Cabang dan karyawan yang lebih dipilih dulu | Ada |
| Paket habis, fitur tambahan masih jalan | Nggak bisa dibeli melewati masa paket, jadi nggak ada yang bayar sia-sia | Ada |
| Bayar tapi belum aktif | Uangnya ditahan buat dicek, pelanggan dikasih tahu jangan bayar lagi | Ada |
| Harga naik | Berlaku di tagihan berikutnya, dikabarin paling lambat 30 hari sebelumnya | Tagihan lama aman, kabarnya **belum** |
| Layanan mati lama karena kami | Masa paket semua yang kena ditambah | Tambah hari ada, tapi satu-satu |
| Berhenti | Unduh data dulu, saldo dicairkan, baru tutup | Unduh ada, tutup akun **belum** |

## Paket Khusus
Alurnya ngikutin [arahanmu](../project/ARAHAN_PEMILIK.md): cerita → tawaran → setuju → dibuat → bayar setelah siap → perpanjang.

| # | Status | Pelanggan | Admin | Ada? |
|---|---|---|---|---|
| 1 | **Cerita** | Isi alur usahanya, contoh nota atau foto buku catatannya | Tanya balik sampai jelas | Ada, unggah foto belum |
| 2 | **Dirancang** | Lihat ringkasan "usahamu jalannya gini" dan gambar layarnya, lalu betulin | Tulis langkah, siapa ngapain, hitungan uangnya, dan yang **nggak** termasuk | **Belum**, masih di obrolan |
| 3 | **Ditawarin** | Harga per bulan, jatah, isi, perkiraan jadi, syarat | Kirim tawaran, berlaku 14 hari | Ada, tanggal dan syaratnya belum |
| 4 | **Setuju** | Tekan setuju. Versinya dikunci | — | Ada |
| 5 | **Dibikin** | Lihat sampai langkah mana | Perbarui kemajuannya | Ada, kemajuannya belum |
| 6 | **Dicoba** | Coba 7 hari pakai data contoh, tandai yang belum pas | Betulin sampai disetujui | **Belum** |
| 7 | **Nunggu dibayar** | Bayar bulan pertama | — | Ada |
| 8 | **Jalan** | Dipakai, perpanjang tiap bulan | Rawat | Ada |

| Kalau | Usulan |
|---|---|
| Pelanggan ganti pikiran waktu lagi dibikin | Perubahan kecil masuk. Yang ngubah alur atau hitungan uang ditawarin ulang |
| Kami nggak sanggup atau telat banget | Bebas batal tanpa biaya |
| Pelanggan hilang setelah jadi | Diingetin, lalu modulnya disimpan dan boleh disewakan ke usaha lain |
| Modulnya rusak | Didahulukan. Berhari-hari nggak bisa dipakai: masanya ditambah |
| Minta tambah fitur | Tawaran baru, harga bulanannya boleh berubah setelah disetujui |
| Berhenti sewa | Sama kayak paket lain: jadi lihat dan unduh |
| Usaha lain mau nyewa | Yang disewa **modulnya**, bukan datanya. Rahasia dagang pelanggan pertama nggak ikut |
| Refund | Belum mulai dipakai: penuh. Rusak karena kami: sesuai sisa hari |

**Risiko buat kamu:** kita kerja duluan, dibayar belakangan. Kalau orangnya hilang, waktunya kebuang. Pilihan jaganya ada di daftar keputusan nomor 7.

**Batas teknis:** modul baru tetap dibuat lewat kode dan diuji kayak modul lain, terkurung sendiri supaya nggak ngerusak usaha lain. Admin cuma ngatur tawaran, jatah, harga, dan siapa yang boleh pakai.

## Bantuan dan gangguan
| Kejadian | Alurnya |
|---|---|
| Pelanggan lapor | Tiket → dijawab → nunggu pelanggan → selesai. Udah ada |
| Dibalas "belum beres" | Tiket kebuka lagi, bukan bikin baru |
| Tim perlu masuk ke datanya | Sesi bantuan, ada batas waktu, semua tercatat. Udah ada |
| Layanan luar mati | Pasang pengumuman, tombol fiturnya kasih tahu cara manual |
| Server mati | Kasir di aplikasi HP tetap bisa jualan tunai (Fase 8), pengumuman setelah nyala |
| Pelanggan marah soal uang | Naik ke orang kedua, jawabannya wajib tertulis di tiket |

Paket Maju didahulukan. Target waktu balasnya perlu kamu tentukan, jangan janji yang nggak bisa ditepati.

## Syarat yang harus ditulis
Halaman Syarat di situs **belum ngebahas** uang balik, fitur tambahan, alat, garansi, atau paket Khusus. Yang perlu ditambah:

1. Siapa yang jual, alamat, dan cara dihubungi.
2. Apa yang didapat, sampai kapan, dan apa yang nggak termasuk.
3. Kapan uang balik, berapa lama, ke mana.
4. Nggak ada potongan otomatis.
5. Alat: garansi, cara klaim, yang nggak ditanggung, batas lapor.
6. Khusus: siapa punya modulnya, lama sewa, perubahan, berhenti.
7. Layanan luar: akun dan uangnya milik usaha, BantuUMKM cuma penghubung.
8. Harga atau aturan berubah: dikabarin dulu, nggak berlaku mundur.
9. Kalau ada sengketa: lapor ke mana.

Ringkasannya tampil **sebelum bayar**, dan versi syarat yang disetujui disimpan bareng tagihannya. Naskah akhirnya wajib dibaca orang hukum.
