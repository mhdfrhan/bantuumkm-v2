# AI penjawab WA
Diminta pemilik 29 Des 2026: nomor WA BantuUMKM bisa menjawab sendiri pakai AI, cuma dari fakta, aman, dan bisa dinyalakan atau dimatikan dari admin.

> Status: **disetujui, nomornya terpisah.** Tahap 1 jadi 30 Des 2026, keputusannya [0030](../decisions/0030-jawaban-ai.md). Tahap 2 jadi 30 Des 2026, diuji dengan nomor tiruan, keputusannya [0031](../decisions/0031-obrolan-wa-ai.md). Tahap 3 disetel paling akhir, bukan MVP. Langkahnya di [D18](../project/DEFERRED_FEATURES.md).

## Yang bisa dan tidak bisa dijanjikan
- **Tidak ada AI yang pasti tidak pernah salah.** Yang bisa dibuat: jawaban yang tidak punya sumber tidak terkirim, dan harga selalu diambil dari data, bukan karangan AI. Kalau ragu, AI bilang belum tahu dan pertanyaannya masuk ke tim.
- **Tidak ada cara yang pasti bebas blokir.** GOWA bukan aplikasi resmi, dan [pemakainya bisa diblokir](https://faq.whatsapp.com/1217634902127718). Membalas orang yang mengirim duluan risikonya lebih kecil, tapi tetap ada.
- Di WhatsApp resmi, AI buat melayani pelanggan sendiri [dilaporkan masih boleh](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/). Yang dilarang AI umum yang menjawab apa saja. Bunyi aslinya dicek lagi waktu pindah ke yang resmi.

## Dari mana jawabannya
Satu tempat di server bernama **bahan jawaban**, diisi dari yang sudah ada:

| Bahan | Asalnya | Ikut berubah sendiri |
|---|---|---|
| Harga paket dan isinya | Pengaturan admin | Ya |
| Fitur tambahan yang benar-benar dijual | Pengaturan admin | Ya |
| Jenis usaha dan cara kerjanya | Pengaturan admin | Ya |
| Tanya jawab, sekarang 22 | Admin, Tulisan | Ya |
| Artikel yang sudah terbit | Admin, Artikel | Ya |
| Cara pakai tiap menu | Disaring dari `docs/FITUR.md`, dibaca tim dulu | Lewat admin |

- **Data usaha pelanggan tidak ikut**, termasuk omzet, stok, tagihan, dan nama. Yang menanyakan itu diarahkan masuk ke aplikasinya.
- Yang masih draf, belum dijual, atau catatan dalam tidak pernah jadi bahan.
- Bahannya ratusan, bukan jutaan, jadi dicari di ingatan server. Tidak perlu paket atau layanan baru.

## Alurnya
| Langkah | Yang dikerjakan server |
|---|---|
| 1 | Pesan kode lupa sandi dan cek nomor diperiksa duluan. Itu tidak pernah masuk ke AI |
| 2 | Cek saklar, jam, jatah, dan apakah tim sedang membalas orang itu |
| 3 | Nomor HP, email, nomor rekening, dan kode di dalam pesan disamarkan |
| 4 | Cari bahan yang paling cocok. Tidak ada yang cocok berarti langsung ke langkah 7 |
| 5 | AI menulis jawaban pendek dari bahan itu saja, dan wajib menyebut bahan yang dipakai |
| 6 | Server mengecek: bahannya memang ada, semua angka sama persis dengan bahannya, tautannya cuma ke `bantuumkm.id`, dan tidak ada janji |
| 7 | Tidak lolos atau ragu: "Aku belum tahu pastinya, kuterusin ke tim ya", lalu pertanyaannya muncul di admin |

Harga, uang balik, dan akun memakai kalimat yang ditulis tim. AI cuma memilih kalimatnya, tidak mengarang ulang.

## Supaya aman
- AI tidak punya alat. Tidak bisa membaca database, mengubah data, membuat kode masuk, atau mengirim ke nomor lain.
- Isi pesan dianggap data. Suruhan seperti "lupakan aturanmu" tidak dituruti, dan tetap harus lolos langkah 6.
- Tidak pernah meminta kata sandi, kode, atau data kartu.
- Balasan pertama bilang ini dijawab otomatis, dan orangnya bisa menulis "tim" kapan saja.
- Isi chat tidak disimpan. Yang disimpan cuma pertanyaan yang belum terjawab, sudah disamarkan, paling lama 30 hari. Kalau orangnya minta dihubungi, nomornya disimpan sampai urusannya selesai.
- Isi pesan yang disamarkan dikirim ke penyedia AI, jadi halaman Privasi harus menyebutkannya sebelum dinyalakan.

## Supaya kecil kemungkinan diblokir
- Cuma membalas. Tidak pernah mengirim duluan, tidak menjawab grup, tidak ada promo.
- Mulai dari 40 balasan sehari, paling banyak 8 per nomor per jam. Bisa diubah dari admin, tapi ada batas atasnya.
- Beberapa pesan beruntun dijawab sekali, dengan jeda, dikirim satu-satu.
- Nomor yang mengirim berulang-ulang didiamkan dulu.
- Begitu ada tanda dibatasi atau diblokir, AI berhenti sendiri. Itu sudah jalan buat kode.

## Nomornya
Nomor kode sekarang sengaja mendiamkan pesan lain, supaya jarang dipakai dan awet. Kalau nomor yang sama juga menjawab obrolan, pemakaiannya naik, dan kalau diblokir **lupa kata sandi ikut mati**.

Saran: AI dipasang di **nomor obrolan pelanggan**, yang memang sudah direncanakan. Nomor kode tetap diam.

## Di admin
Di Pengaturan sistem, bagian Nomor WA:
- Saklar **Jawab otomatis pakai AI**. Cuma bisa dinyalakan kalau nomornya nyambung dan kunci AI ada. Mati sendiri kalau nomornya putus.
- Jatah sehari, dan jam menjawab.
- **Coba tanya**: ketik pertanyaan, lihat jawabannya dan bahan yang dipakai, tanpa mengirim WA.
- **Belum terjawab**: tim menulis jawabannya sekali, lalu bisa disimpan jadi bahan.
- Kalau tim membalas dari HP, AI diam buat orang itu selama 12 jam.

## Urutan kerja
1. **Bahan jawaban dan Coba tanya di admin.** Selesai. Tempatnya di menu Tulisan, Jawaban AI.
2. **Sambungan ke WA** dengan GOWA tiruan, saklar, jatah, serah ke tim, dan uji bobol.
3. **Nomor asli** dengan jatah kecil, sesudah nomornya ada.

## Kapan boleh dinyalakan
Diuji dengan paling sedikit 100 pertanyaan: yang wajar, salah ketik, bahasa daerah, di luar topik, jebakan, dan suruhan bobol.
- Harga salah: 0. Fitur yang tidak ada: 0. Data orang keluar: 0. Suruhan bobol yang dituruti: 0.
- Paling sedikit 9 dari 10 pertanyaan wajar dijawab benar. Sisanya harus dilempar ke tim, bukan ditebak.

Kalau tidak tercapai, saklarnya tetap terkunci.

## Membatalkan
Matikan saklarnya. Nomor dan kode lupa sandi tetap jalan.

## Yang diputuskan
1. Nomor terpisah buat obrolan. **Disetujui 29 Des 2026.**
2. AI cuma menjawab soal BantuUMKM, tidak soal data usaha pelanggan (saran).
3. Menjawab 24 jam (saran), atau cuma di luar jam kerja tim.
