# Permintaan pemilik: uji menyeluruh
Diminta 31 Des 2026. Isinya disalin utuh dari pemilik. **Baca ini lagi tiap memulai atau melanjutkan ujinya.** Kemajuannya dicatat di [UJI_MENYELURUH](UJI_MENYELURUH.md).

Uji menyeluruh BantuUMKM di D:\Herd\bantuumkm\BantuUMKM, cabang server-berbagi. Pegangannya docs/project/UJI_MENYELURUH.md. Aku pemiliknya dan bukan orang teknis: jawab bahasa Indonesia santai pakai "kamu", pendek, tanpa emoji, tanpa istilah teknis.

Semalam (30 Des 2026) aku mencoba toko online sungguhan dan ketemu banyak yang salah, padahal baru beberapa halaman di satu jenis usaha. Jadi jangan percaya catatan "selesai" begitu saja. Buktikan sendiri.

## YANG KUMINTA
1. Cocokkan daftar uji dengan fitur yang benar-benar ada di kode. Yang kurang ditambah, yang salah dibetulkan.
2. Jalankan ujinya secara detail, toko online dulu.
3. Nilai apakah alurnya masuk akal buat penjual dan pembeli. Kritisi, jangan iya-iyakan aku.
4. Catat semua yang gagal, lalu laporkan. JANGAN diperbaiki sambil jalan. Perbaikan menunggu persetujuanku.

Jangan mengarang. Yang belum dicoba ditulis belum dicoba. Tiap hasil harus ada buktinya: gambar layar, isi data, atau hasil uji.

## BACA DULU
- AGENTS.md, docs/DESIGN.md, docs/project/UJI_MENYELURUH.md, docs/project/PROMPT_LANJUTAN.md, docs/project/ARAHAN_PEMILIK.md, dan bagian atas docs/project/PROGRESS_LOG.md
- docs/rancangan/rencana-alur-toko.md, docs/decisions/0027-toko-online.md, docs/decisions/0037-isi-notifikasi-terkunci.md
- Ingatan: C:\Users\PREDATOR\.claude\projects\D--Herd-bantuumkm\memory\MEMORY.md
- git status dan git log -5

## KEADAAN 31 DES 2026
- Versi terpasang di server 545c285ff80a, migrasi sampai 00066. Commit terakhir 7b3a711.
- Ada sekitar 23 berkas yang belum di-commit dari sesi lain. Jangan dibuang atau ditimpa. docs/promosi/ jangan disentuh.
- UJI_MENYELURUH.md punya 398 baris uji dan semuanya masih kosong.
- Toko percobaan: kopi-percobaan.bantuumkm.id, usahanya "Usaha Percobaan Email". JANGAN DIHAPUS. Sudah pernah menerima 1 pesanan dan chat dua arah.
- Uji penuh server 30 Des: 283 uji. 280 langsung lolos, sisanya salah di ujinya dan sudah dibetulkan. Itu uji di belakang layar, bukan bukti bahwa layarnya rapi dan alurnya masuk akal.
- Belum terbukti: notifikasi pesanan dan chat toko di aplikasi baru di HP asliku, dan satu foto absen asli.
- rencana-alur-toko.md BELUM disetujui dan BELUM ada kodenya. Jangan dianggap fitur yang rusak, tapi kelemahannya tetap dinilai di tahap 4.

## TAHAP 1. COCOKKAN DAFTAR UJI DENGAN KODE
Telusuri semua menu, halaman, tombol, dan jalur server di situs, dashboard, aplikasi HP, admin, dan halaman toko. Bandingkan dengan daftar uji, juga dengan contracts/peta-usaha.json dan packages/data/src/alur.ts (10 kategori, 57 jenis usaha, 49 cara usaha).

Buat tabel: fitur di kode, nomor ujinya, atau "belum ada". Cek juga arah sebaliknya: baris uji yang fiturnya ternyata tidak ada.

Yang sudah kelihatan belum punya baris sendiri, pastikan lalu tambahkan:
- Pengingat chat pembeli yang lama belum dibalas
- Chat otomatis ke bawah sesudah mengirim
- Tombol "Bikin dokumen" dan "Kirim status": jelas gunanya atau tidak
- Sesudah menekan Terima: apakah penjual langsung tahu harus ke mana
- Penjual mencatat bayaran: status lunas berubah sendiri di layar penjual dan pembeli
- Aplikasi penjual sedang offline lalu menekan Terima
- Pesanan toko yang diambil sendiri, diantar kurir toko, dan lewat ekspedisi
- Toko dibuka di luar jam buka
- Pesanan yang tidak dijawab gugur sesudah 24 jam
- Penjual dan pembeli sama-sama lupa menekan Diterima atau Selesai
- Orang iseng: batas per toko, stok yang ditahan, laporan tidak ikut berubah
- Notifikasi dan catatan yang terhapus sendiri sesudah 60 hari
- Masuk dari perangkat baru: kabarnya muncul di layar HP, bukan cuma di lonceng
- Hasil Kemampuan kecil (KC) yang tulisannya sama semua. Ganti dengan hasil yang jelas untuk tiap kemampuan
- Bagian 12, temuanku, belum memuat semua keluhan di tahap 2

Daftar itu dibuat oleh D:\Herd\bantuumkm\uji-sementara\alat\daftar_uji.mjs, jadi ubah lewat skripnya. Cek dulu apakah skripnya menimpa hasil yang sudah diisi. Lengkapi daftarnya SEBELUM mulai mengisi hasil.

Sesudah tahap 1, tunjukkan ringkas apa saja yang ditambah, lalu lanjut ke tahap 2 tanpa menunggu.

## TAHAP 2. TOKO ONLINE, PALING DALAM
Coba dari tiga sisi sekaligus: pembeli, penjual, dan admin. Pakai laptop, HP di browser lebar 360 dan 390, dan aplikasi Android. Jalankan semua TO dan NO, ditambah baris baru dari tahap 1.

Ini keluhanku semalam. Katanya sudah diperbaiki, jadi uji ulang satu per satu, di lebih dari satu jenis usaha:

**Chat**
1. Pesan terbaru harus di bawah, di sisi penjual maupun pembeli
2. Balon chat jangan kepotong
3. Sesudah mengirim, otomatis ke paling bawah. Kalau aku sengaja menggeser ke atas, jangan ditarik ke bawah. Seperti WA
4. Jangan ada ruang kosong di bawah kolom ketik
5. Chat yang lama belum dibalas harus diingatkan
6. Pengirim beruntun disuruh menunggu makin lama: 15 detik, 1, 5, 15, lalu 60 menit. Berlaku buat pembeli dan penjual

**Notifikasi dan angka**

7. Bunyi tiap ada chat atau pesanan, bukan cuma sekali, juga waktu aplikasinya ditutup dan malam hari
8. Langsung menampilkan nama dan isinya seperti WA. Jangan pernah kalimat umum seperti "ada yang perlu dicek"
9. Ditekan harus membuka hal yang dimaksud
10. Bisa dihapus, dan ikut hilang di server
11. "Perlu dicek" di Beranda jangan bilang aman kalau masih ada chat atau pesanan yang belum diurus
12. Ada angka di tombol Lainnya dan di menu yang dimaksud, untuk SEMUA jenis pemberitahuan dan SEMUA kategori, bukan cuma chat

**Pesanan**

13. Halaman pembeli berubah sendiri waktu diterima, dibayar, dikemas, dikirim, dan selesai
14. Penjual menekan Terima bersamaan dengan pembeli menekan Batal: cuma satu yang menang dan dua layarnya sama
15. Waktu internet mati, tombolnya tidak boleh diam-diam bertabrakan atau membuat pesanan dobel
16. Sesudah Terima, jelas harus ngapain dan di mana. Semalam aku bingung, ternyata adanya di menu Pesanan dan uang muka
17. Nomor WA pembeli yang sudah diisi jangan diminta lagi
18. Tautan yang dibagikan harus alamat sungguhan, bukan localhost

**Tampilan**

19. Tombol ke atas di kaki halaman toko harus rapi
20. Jangan ada ruang kosong besar di antara kartu, kartu kejepit, tulisan terpotong, atau label yang tidak sejajar, di web dan aplikasi
21. Tombol cepat di Beranda ada empat dan pas

Lalu cari yang belum pernah kusebut. Coba semua template, warna, dan modul, foto kosong, nama barang sangat panjang, harga besar, stok habis, barang berubah waktu di keranjang, tombol ditekan dua kali, halaman dimuat ulang di tengah jalan, tombol kembali, internet lambat, layar kecil, dan huruf besar. Coba juga toko dari tiap kategori, termasuk yang pesanannya belum tercatat dan cuma mengarah ke WA.

## BUG BARU DARIKU
(kosong, 31 Des 2026)

## TAHAP 2B. KEAMANAN DAN SAMBUNGAN ANTAR FITUR
Wajib, sama pentingnya dengan toko online. Kerjakan sesudah tahap 2 dan sebelum tahap 3. Tujuannya satu: jangan sampai ada yang merugikan pemilik usaha, pembeli, atau BantuUMKM.

Aturan hemat token diubah untuk bagian ini: uji lama yang sudah lolos dan berdiri sendiri boleh dilewati, tapi SAMBUNGAN antar fitur tetap diuji ulang dari ujung ke ujung.

**A. Buat peta sambungannya dulu dari kode.** Untuk tiap kejadian, tulis apa saja yang ikut berubah: stok, kas, laporan, utang pelanggan, poin, komisi, gaji, notifikasi, angka di menu, dan jatah paket. Kejadiannya minimal: jual, terima pesanan toko, bayar, bayar sebagian, uang muka, diskon, batal, retur, uang balik, ubah pesanan, tutup kas, belanja stok, produksi, dan pindah cabang.

**B. Jalankan tiap kejadian, lalu cocokkan semua angkanya**
- Catat angka sebelum dan sesudah. Total, bayaran, sisa, kas, stok, dan laporan harus cocok sampai rupiah terakhir.
- Batalkan atau kembalikan: semua yang tadi berubah harus balik tepat sekali, termasuk poin dan komisi.
- Coba urutan yang aneh: retur sesudah tutup kas, batal sesudah dibayar sebagian, hapus barang yang masih ada di pesanan, ubah harga di tengah pesanan, karyawan dikeluarkan waktu masih punya komisi, dan paket habis waktu masih ada pesanan berjalan.
- Coba bersamaan: dua kasir menjual barang terakhir, kasir dan toko online berebut stok yang sama, dan tombol bayar atau terima ditekan dua kali.
- Coba internet putus di tengah menyimpan, lalu dikirim ulang. Tidak boleh ada nota, bayaran, atau pesanan dobel.

**C. Yang bisa merugikan PEMILIK USAHA**
- Harga, diskon, ongkir, jumlah, atau total diubah dari layar pembeli
- Jumlah nol, minus, pecahan, atau sangat besar
- Pembeli mengaku sudah transfer, padahal belum: tidak boleh jadi lunas sendiri
- Pembeli membuka, mengubah, atau membatalkan pesanan orang lain
- Pesanan iseng menghabiskan stok atau mengotori laporan
- Karyawan memberi diskon, membatalkan nota, melihat laporan, mengubah harga, atau mengubah kas tanpa hak, termasuk lewat alamat langsung
- Karyawan yang sudah dikeluarkan atau diganti perannya masih bisa masuk
- Menghapus jejak supaya selisih kas tidak ketahuan
- Data, foto, chat, atau pelanggan satu usaha terbuka di usaha lain
- Tulisan berbahaya di nama barang, catatan pesanan, atau chat ikut dijalankan di layar penjual atau admin

**D. Yang bisa merugikan BANTUUMKM**
- Paket atau fitur tambahan aktif tanpa bayar, dengan harga yang diubah, atau kabar bayar palsu dan berulang
- Masa coba diulang terus dengan akun atau usaha baru
- Jatah paket ditembus: cabang, karyawan, perangkat, atau foto
- Uang balik diajukan dua kali atau melebihi yang dibayar
- Surat, kode WA, AI, atau unggahan foto dipakai beruntun sampai jatah atau biayanya habis
- Admin dengan izin sedikit melakukan yang bukan haknya, atau tindakannya tidak tercatat
- Toko dipakai untuk menipu atau meniru nama orang lain
- Dua hal yang sudah tercatat, cek keadaannya: harga Kuota WA di bawah biaya aslinya, dan tombol simulasi bayar masih tampil selama masa uji. Simulasi tidak boleh bisa dipakai sesudah pembayaran asli dibuka.

**E. Cara membuktikannya**
- Mencoba membobol cuma di laptop dengan data contoh. JANGAN di server asli, karena servernya dipakai bersama dua proyek lain.
- Pastikan yang menolak itu server, bukan cuma tombol yang disembunyikan.
- Tiap pengaman uang, stok, dan akses harus punya uji yang gagal kalau pengamannya dirusak. Kalau tetap lolos, berarti ujinya lemah dan dicatat. Sesudah merusak, kembalikan kodenya persis seperti semula dan buktikan dengan git diff.
- Baris uji yang belum ada ditambahkan ke daftar lewat daftar_uji.mjs, tanpa menghapus hasil yang sudah diisi.

**F. Kalau ketemu**
- Yang menyangkut uang, stok, atau data bocor diberi tanda PARAH dan langsung dikabarkan ke aku, jangan menunggu laporan akhir. Tetap jangan diperbaiki sebelum kusetujui.
- Tulis siapa yang rugi, kira-kira berapa ruginya, dan cara mengulanginya.
- Celah yang juga ada di server asli jangan ditulis rinci di berkas repo, karena repo-nya publik. Rinciannya cukup di chat.

Di laporan akhir, tambahkan tabel: sambungan yang diuji, cocok atau tidak, siapa yang bisa rugi, dan buktinya. Sebutkan juga sambungan yang belum sempat diuji.

## TAHAP 3. SISANYA
Kerjakan berurutan sampai habis:
1. Tampilan di semua halaman (TA)
2. Tiap kategori dan jenis usaha (K1 sampai K10), dari awal sampai uangnya masuk laporan
3. Tiap menu dan kemampuan kecil (M dan KC)
4. Peran dan data orang lain (PE)
5. Paket, bayar, dan alat (BA)
6. Admin (AD)
7. Situs dan akun (SI dan AK)
8. Dipakai lama dan ramai (RA)

Uang selalu dicek hitungannya: total, diskon, uang muka, sisa, kembalian, kas, dan laporan harus cocok.

## TAHAP 4. APAKAH ALURNYA MASUK AKAL
Untuk toko online dan tiap kategori, jawab dari kacamata orang yang baru pertama memakai:
- Sesudah tiap langkah, apakah jelas langkah berikutnya?
- Siapa yang seharusnya menekan, penjual atau pembeli?
- Apa yang terjadi kalau orangnya lupa, batal, tidak bayar, atau tidak datang?
- Apakah istilahnya dipahami orang warung?
- Adakah langkah yang tidak perlu, atau fitur yang tidak cocok dengan jenis usahanya?
- Bisakah UMKM, pembeli, atau BantuUMKM dirugikan?

Nilai juga kelemahan yang sudah tercatat:
- "Diterima" ditekan penjual, padahal yang tahu itu pembeli
- Ambil sendiri lompat dari Dikemas ke Selesai, tanpa kabar siap diambil
- Pesanan yang lupa diselesaikan menggantung selamanya
- Pembeli tidak bisa membatalkan sesudah diterima toko
- Belum bayar tidak ada batas waktunya
- Pesanan cuma tercatat untuk eceran, makanan, dan produksi
- Pembeli tidak wajib login. Apakah pencegah orang isengnya cukup?

Baca lima keputusan di rencana-alur-toko.md, lalu katakan setuju atau tidak dengan sarannya dan alasannya. Keputusan akhirnya di aku. Jangan dibuat kodenya dulu.

## CARA MENCATAT
- Isi kolomnya di UJI_MENYELURUH.md: L lolos, G gagal, T tidak bisa dicoba beserta alasannya. HP tiruan bukan HP asli, jadi tulis bedanya.
- Yang gagal masuk tabel "Yang gagal": nomor, usaha dan perangkat, langkah mengulanginya, yang terjadi, yang seharusnya, dan seberapa parah (uang atau data, alur macet, membingungkan, tampilan).
- Kalau satu masalah asalnya dari bagian yang dipakai bersama, sebut semua jenis usaha yang kena.
- Simpan catatan tiap selesai satu bagian, supaya bisa dilanjutkan akun lain. Kalau limit hampir habis, berhenti dan buatkan prompt lanjutan di chat.
- Gambar dan hasil besar ditaruh di D:\Herd\bantuumkm\uji-sementara. Disk C hampir penuh, dan disk D tinggal sekitar 18 GB.

## TEMPAT MENGUJI
- Uji di laptop dengan data contoh. Port: 3000 situs, 3001 dashboard, 3002 admin, 3003 aplikasi HP.
- Server asli cuma untuk melihat. Membuat pesanan, chat, atau mengubah data di sana harus izin dulu, dan cuma di toko percobaan.
- Alatnya di D:\Herd\bantuumkm\uji-sementara\alat, baca dulu sebelum dipakai: uji.sh, tiga_layar.sh, coba_toko_asli.py, coba_chat_toko.py, coba_badge.py, coba_gulir.py, rusak_toko.py, hp_potret.py, hp_ketuk.py, hp_notif.py. Jangan bikin alat baru kalau yang ada cukup.
- Matikan HP tiruan sebelum membangun aplikasi, kalau tidak laptopnya kehabisan memori. contoh-x86_64.apk jangan dibagikan.
- Laporan "selesai" dari proses latar pernah salah. Baca isi catatannya.
- iPhone cuma bisa lewat Safari. Aplikasinya belum pernah dibangun.

## ATURAN
- Commit, push, dan pasang ke server cuma kalau aku minta. Vercel, Caddy, Docker, dan firewall jangan disentuh. "masa-uji" jangan pernah dijalankan di server.
- Migrasi 00001 sampai 00066 jangan diubah. Berkas hasil generate jangan diedit tangan.
- Jangan mengirim surat atau WA sungguhan tanpa menyebut dulu berapa. Pakai yang tiruan. Uji 121 pertanyaan AI jangan diulang.
- Jangan memakai uang sungguhan.
- Kata sandi dan kode akunku kuisi sendiri, jangan diminta lewat chat. Kunci, sandi, nomor HP, Gmail, dan alamat IP jangan ditulis di chat, dokumen, atau Git, karena repo-nya publik.
- Jangan matikan program yang bukan kamu nyalakan, jangan keluarkan akunku, dan jangan memasang perangkat baru tanpa izinku.
- Hemat token: uji keamanan di belakang layar yang sudah lolos tidak perlu diulang. Pakai tenagamu untuk mencoba layar dan alurnya. Tampilkan yang gagal saja.
- Kalau catatan beda dengan kode, bilang.

## LAPORAN AKHIR
1. Berapa lolos, gagal, tidak bisa dicoba, dan belum dicoba
2. Sepuluh masalah paling penting, diurutkan dari yang bisa merugikan uang atau data
3. Dari 21 keluhanku: mana yang benar-benar beres, mana yang belum
4. Alur yang tidak masuk akal beserta usulmu
5. Yang harus kucoba sendiri di HP asli, langkahnya singkat
6. Urutan perbaikan yang kamu sarankan, lalu tunggu persetujuanku

Mulai sekarang: baca berkasnya, ceritakan singkat keadaannya, lalu langsung kerjakan tahap 1.
