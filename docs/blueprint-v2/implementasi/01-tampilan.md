# Alur dari pendaftaran hingga pemakaian harian
## A. Pemilik baru
| Layar | Pertanyaan / kontrol | Tindakan sistem |
|---|---|---|
| Daftar | Kontak, verifikasi, keamanan akun | Buat identitas, MFA pemilik, idempotensi pembuatan ruang |
| Pilih usaha | “Usaha apa yang kamu jalankan?” cari dengan kata sehari-hari | Cari nama subkategori termasuk alias warung → kelontong, kedai kopi → kafe. Tampilkan hanya template yang dirilis |
| Detail | “Apa nama usahamu?”, “Di mana cabang pertamamu?” | Buat usaha dan satu outlet beserta zona waktu. Tunda alamat lengkap sampai perlu kirim barang |
| Kebiasaan | Maksimal tiga pertanyaan di tabel berikut, tombol “Atur nanti” | Simpan jawaban sebagai pengaturan, tanpa menagih atau mengaktifkan integrasi |
| Pratinjau | “Ini yang akan muncul di kasirmu” | Daftar empat tab, fitur opsional dapat dimatikan. Jelaskan paket dan masa coba |
| Pertama kali | “Tambah barang” atau “Tambah layanan” | Isi nama, tarif, satuan. Modal boleh kosong. Untuk barang yang dilacak, isi stok atau terima barang sebelum menjual |
| Siap dipakai | “Coba transaksi contoh” atau “Mulai jualan” | Contoh tidak masuk laporan. Setelah siap, arahkan ke tugas pertama. Undangan staf opsional |

Jika jenis belum tersedia, tawarkan daftar minat atau template umum yang sudah rilis dengan penjelasan batasnya. Simpan progres tiap langkah. Menekan kembali atau mengulang request tidak membuat tenant kedua.

## B. Pertanyaan yang menentukan fitur gratis
| Jenis | Pertanyaan yang membuka opsi |
|---|---|
| Retail | Jual barang timbang? Beli dus jual satuan? Ada harga grosir? |
| F&B | Ada nomor meja? Kirim pesanan ke dapur? Mau menghitung bahan menu? |
| Pengerjaan | Tarif berdasarkan berat? Terima uang muka? Perlu tanggal selesai? |
| Booking | Pilih pegawai? Pesan ruangan? Terima antrean langsung? |
| Servis | Jual suku cadang? Perlu persetujuan estimasi? Ada garansi? |
| Sewa | Minta jaminan? Hitung per jam atau hari? Cek kondisi kembali? |
| Grosir | Harga per pelanggan? Bisa bayar tempo? Sering kirim sebagian? |
| Produksi | Ada resep? Perlu nomor batch? Catat barang rusak? |
| Proyek | Pakai penawaran? Bayar bertahap? Ada batas revisi? |
| Digital | Perlu nomor tujuan? Jual kode? Pakai referensi pemasok? |

Saat pengguna memilih melewati, gunakan preset minimal yang tetap memungkinkan alur utama. Opsi penting seperti persetujuan biaya yang diwajibkan bisnis tetap berlaku. Menonaktifkan tampilan tidak menghapus data atau menghentikan langganan. Tampilkan konsekuensi sebelum menyimpan.

## C. Bagaimana 24 add-on tidak memenuhi menu
- Pemilik melihat Ringkasan, aktivitas utama, Barang/Layanan, Uang dan Lainnya. Isi Lainnya sesuai konteks usaha. Fitur tambahan ada di Lainnya. Kasir tidak pernah diarahkan ke checkout langganan.
- Empat tab dalam dokumen usaha adalah kandidat untuk petugas operasional. Saring per izin. Jika tab pertama tidak tersedia, buka tugas pertama yang diizinkan. Bila kosong, “Belum ada tugas untuk akun ini. Hubungi pemilik.”
- Aksi tambahan berada di tempat dibutuhkan. pay_auto → pilihan saat Bayar. delivery → detail order. ai_dispatch → bandingkan ongkir. wa_auto → pengaturan pesan dan status kirim. brand_receipt → tampilan nota. Hindari tab baru untuk fitur tunggal.
- Cabang berubah → tutup koneksi lama, hapus hasil dan cache layar, ambil ulang hak, cek draf tersimpan menurut outlet. Jangan bawa keranjang lintas cabang.
- Tampilkan badge hanya bila perlu tindakan. Kasir melihat “3 nota belum terkirim”, pemilik melihat “Sisa 7 pesan”. Saat kuota habis, sediakan bagikan manual. Ubah langganan terpisah dari toggle fitur.

## D. Contoh layar
~~~text
Ponsel kasir toko               Web pemilik laundry
Pasar · Rani    Tersambung       Cabang Pasar v       Hari ini v
[ Cari atau pindai ]            Diterima 12   Siap diambil 5
Beras    Rp16.000/kg  [+]       Lewat janji 2   Sisa bayar Rp85.000
[ Keranjang • Rp4.000 ]         [Lihat yang terlambat]
Jual   Riwayat   Kas   Lainnya  Pesanan | Layanan | Uang | Lainnya
~~~
Kasir toko tidak melihat alat produksi. Penjaga laundry tidak perlu membuka Uang untuk menandai pesanan siap. Angka dan tindakan terkait membuka detail dengan filter yang sama.

## E. Layar yang sering terlupa
- Staf menerima undangan satu kali → lihat nama usaha dan cabang → verifikasi identitas → konfirmasi → masuk layar peran. Undangan salah tujuan atau kedaluwarsa tidak memberi akses.
- Ganti kategori → tampilkan pekerjaan yang harus diselesaikan, fitur yang disimpan, biaya aktif dan pratinjau. Versi konfigurasi lama tetap bisa dibaca untuk histori. Jangan mengubah tipe transaksi lama.
- Super admin → katalog versi draf → tinjau perubahan harga/fitur → persetujuan dua petugas untuk publikasi → tentukan tanggal efektif → rollout terbatas → pantau. Tidak mengubah kontrak yang sudah dibayar secara retroaktif.
