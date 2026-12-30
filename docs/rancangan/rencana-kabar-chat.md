# Rencana kabar chat dan pesanan yang kelihatan isinya

Ditulis 30 Des 2026 sesudah pemilik mencoba toko percobaan dari HP asli. Keluhannya: chat beruntun cuma bunyi sekali, dan notifikasinya tidak menyebut siapa dan apa isinya.

| Bagian | Keadaan |
|---|---|
| A. Tiap chat bunyi | Dibuat dan teruji di laptop, belum dipasang. Batas 20 bunyi diganti bagian D |
| B. Nama dan isi kelihatan, tanpa Google bisa membaca | Disetujui 30 Des 2026, dibuat, belum dipasang. Berlaku buat semua notifikasi, bukan cuma chat dan pesanan |
| C. Jam tenang dan batas harian buat pesanan dan chat | Disetujui 30 Des 2026, dibuat, belum dipasang |
| D. Yang spam disuruh menunggu | Permintaan pemilik 30 Des 2026, dibuat, belum dipasang |

Yang berlaku sekarang ada di [keputusan 0037](../decisions/0037-isi-notifikasi-terkunci.md). Bagian di bawah ini catatan rencananya.

## A. Tiap chat bunyi
- Sekarang satu rentetan yang belum dibaca cuma satu kabar. Yang kedua dan seterusnya diam.
- Nanti tiap chat baru mengirim lagi dengan nomor yang sama, jadi notifikasi lamanya diganti, bukan menumpuk. Lonceng di aplikasi tetap satu baris per rentetan, dan naik lagi ke atas sebagai belum dibaca.
- Sesudah 20 chat beruntun yang tidak dibaca, berhenti bunyi. Itu pagar buat yang iseng. Chatnya tetap masuk semua.
- Tanpa migrasi dan tanpa memasang ulang aplikasi.

## B. Nama dan isi kelihatan
Keputusan 0036 berjanji Google cuma melihat kalimat umum, dan itu tertulis di halaman Privasi. Jadi isinya dikunci dulu.
- Aplikasi membuat kunci acak waktu HP-nya didaftarkan. Kuncinya disimpan di penyimpanan aman HP dan dikirim ke server lewat jalur biasa. Server menyimpannya terkunci.
- Server mengunci judul dan isi notifikasi dengan kunci HP itu. Google cuma mengantar isi yang tidak bisa dibaca.
- Aplikasi membuka isinya di HP, juga waktu aplikasinya ditutup. Yang gagal dibuka menampilkan kalimat umum seperti sekarang.
- Chat menampilkan nama pembeli dan potongan pesannya. Pesanan menampilkan nama, jumlah barang, dan total. Kabar lain tetap umum.
- Di layar terkunci ikut setelan HP orangnya, boleh kelihatan atau disembunyikan.
- HP yang belum punya kunci tetap dapat kalimat umum.

Butuh: satu migrasi (jadinya 00066), satu isian baru di pendaftaran HP, dan **aplikasi dipasang ulang** karena bagian pembukanya ada di dalam aplikasi Android. Tidak ada pustaka baru.

Uji yang wajib gagal kalau pengamannya dirusak: nama dan isi tidak ada di kiriman ke Google, kunci HP orang lain tidak bisa membuka, kunci ikut terhapus waktu keluar atau HP-nya pindah orang, karyawan tanpa izin toko tidak dikirimi, dan isi yang diubah di jalan ditolak.

## C. Jam tenang dan batas harian
- Sekarang jam 21.00 sampai 07.00 tidak ada kabar yang dikirim ke HP, dan sehari paling banyak 20. Pesanan dan chat ikut kena, jadi pesanan jam 21.30 atau yang ke-21 tidak bunyi sama sekali.
- Usulnya: pesanan dan chat dikecualikan dari dua batas itu. Yang mau tenang bisa memakai mode jangan ganggu di HP, atau mematikan jenisnya di setelan notifikasi. Kabar lain tetap seperti sekarang.
