# 0031 Obrolan WA dijawab AI di nomor terpisah
**Status:** tahap 2 jadi 30 Des 2026, diuji dengan nomor tiruan. Saklarnya mati. Tahap 3 (nomor asli, jatah kecil) menunggu nomor dari pemilik.

## Keputusan
- Program penghubungnya sama (GOWA), tapi nomornya tempat sendiri: `bantuumkm-obrolan`. Catatan, antrean, saklar, dan jatahnya terpisah dari nomor kode. Nomor yang sama ditolak waktu dinyalakan. Kalau nomor obrolan diblokir, kode lupa kata sandi tetap jalan.
- Yang mengurus obrolan ada di `internal/chat`, terpisah dari penghubungnya, jadi pindah ke WhatsApp resmi nanti tidak perlu membuat ulang isinya.
- Cuma membalas orang yang chat duluan. Grup, siaran, pesan tanpa tulisan, dan pengirim yang nomornya disembunyikan WhatsApp didiamkan.
- Pesan beruntun digabung sesudah 5 detik. Kabar yang sama tidak dijawab dua kali.
- Permintaan kode dan pesan percobaan tidak pernah sampai ke AI, dan kode akun tidak pernah keluar dari nomor ini.
- Orang yang menulis "tim" dicatat dengan nomornya, lalu AI diam 12 jam buat dia. AI juga diam kalau tim membalas dari HP nomor itu.
- Jatah: 40 balasan sehari dan 8 per orang tiap jam. Jam menjawabnya terus, di luar jam kerja, atau jam tertentu, dan hari libur tim dijawab seharian. Semuanya diatur dari admin.
- Berhenti sendiri kalau diblokir, dibatasi, keluar, atau nomornya berganti. Menyalakannya lagi cuma dari admin, dijaga juga di database.

## Gaya jawabannya
- Hangat dan santai, tanpa emoji. Kalimat pembuka dipilih AI dari daftar di `internal/ai/guide.go`. Kalimatnya tidak boleh memuat ya, tidak, harga, atau janji.
- Terima kasih dan "oke" dibalas penutup, tanpa bertanya ke AI.
- Tanda "sedang mengetik" tampil selama jawabannya disusun. Nomornya cuma dibuat aktif selama itu, karena nomor yang aktif terus membuat HP tim tidak dapat pemberitahuan.

## Data orang
Isi chat tidak disimpan di server dan tidak masuk log. Pertanyaan yang tidak terjawab disimpan tersamar tanpa nomor, paling lama 30 hari. Nomor cuma dicatat kalau orangnya minta dibalas tim, kelihatan buat yang mengurus Tiket saja, dan dibuang begitu ditandai selesai. Halaman Privasi sudah menyebutnya.

## Batasnya
- Pesan yang lagi diproses hilang kalau servernya dimulai ulang. Orangnya perlu chat lagi.
- Jawaban butuh sekitar 6 sampai 14 detik, diukur di komputer ini dengan layanan AI yang gratis.
- GOWA bukan jalan resmi WhatsApp. Nomornya tetap bisa diblokir.

## Membatalkan
Matikan saklarnya di Pengaturan sistem, WA obrolan. Migrasi 00058 cuma menambah tabel dan izin baca satu kolom, jadi versi lama tetap jalan di atasnya.
