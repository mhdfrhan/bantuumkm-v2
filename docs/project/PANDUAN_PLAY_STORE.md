# Panduan Play Store buat pemilik
Akun pribadi, diputuskan 31 Des 2026. Kerjakan berurutan. Yang ada tanda **(aku)** dikerjakan asisten.
Jangan kirim sandi, kode, foto KTP, atau nomor kartu lewat chat. Semuanya diketik sendiri di halaman Google.

## 1. Siapkan dulu
- [ ] Akun Google yang bakal dipakai lama, dan verifikasi dua langkahnya menyala. Sebaiknya akun khusus BantuUMKM.
- [ ] KTP yang masih berlaku. Nama di Google harus sama persis.
- [ ] Kartu debit atau kredit yang bisa dipakai belanja luar negeri, atas namamu. Biayanya 25 dolar, sekali seumur hidup. [Kartu prabayar tidak diterima](https://support.google.com/googleplay/android-developer/answer/6112435).
- [ ] HP Android asli. Google minta kamu membuktikan punya HP lewat aplikasi Play Console.
- [ ] Email buat umum. Email ini tampil di Play Store, jadi jangan pakai email pribadi.

## 2. Bikin akunnya
1. Buka https://play.google.com/console/signup dan masuk pakai akun Google tadi.
2. Pilih **Diri sendiri** (akun pribadi). Jenisnya susah diganti belakangan.
3. Isi nama pengembang: **BantuUMKM**. Ini yang tampil di bawah nama aplikasi.
4. Isi nama asli dan alamat sesuai KTP. Kalau ditolak, biasanya karena namanya beda sedikit.
5. Waktu ditanya menjual lewat Google Play atau tidak, jawab tidak. Paket kita tidak dijual di aplikasi.
6. Bayar 25 dolar, lalu kirim KTP kalau diminta. Kalau datanya tidak cocok, uangnya [tidak balik](https://support.google.com/googleplay/android-developer/answer/6112435).
7. Pasang aplikasi **Google Play Console** di HP, masuk, lalu ikuti verifikasi perangkatnya.

Yang tampil ke umum: nama asli, negara, dan email pengembang.

Kalau mentok di satu layar, bilang tulisannya apa. Tutupi dulu nama, nomor, dan alamatnya kalau mengirim foto layar.

## 3. Bikin kunci aplikasi
Boleh dikerjakan sekarang, tidak perlu menunggu akun.
1. Buka folder `BantuUMKM\infrastructure\android`, klik dua kali **buat-kunci.cmd**.
2. Ketik sandi baru, paling sedikit 12 huruf atau angka tanpa spasi. Ketik sekali lagi.
3. Salin berkas `C:\Users\PREDATOR\Kunci-BantuUMKM\unggah.p12` ke flashdisk.
4. Simpan sandinya di tempat kamu biasa menyimpan sandi.

Kalau kuncinya hilang, Google masih bisa menggantinya, tapi urusannya beberapa hari. Sesudah kuncinya ada, **(aku)** membangun kemasan yang siap diunggah.

## 4. Bikin aplikasinya di Play Console
1. **Buat aplikasi**. Nama: BantuUMKM: Kasir dan Stok. Bahasa: Indonesia. Aplikasi, bukan game. Gratis.
2. Isi semua bagian di **Siapkan aplikasi Anda**. Jawabannya sudah ditulis di [naskah](../rancangan/naskah-play-store.md), tinggal disalin.
3. Akun buat pemeriksa: bikin satu usaha percobaan di aplikasi, lalu isi nomor dan sandinya langsung di Play Console.
4. Unggah gambar dari `uji-sementara\rilis\play`.

## 5. Uji internal
1. Menu **Pengujian internal**, buat rilis, unggah berkas `.aab`.
2. Setuju waktu ditawari **Play App Signing**.
3. Tambahkan emailmu sendiri, buka tautannya di HP, pasang dari Play Store.
4. **Hapus dulu aplikasi lama** di HP, karena kuncinya beda. Pastikan tidak ada nota yang belum terkirim.
5. Coba masuk, jual, notifikasi, printer, dan foto absen.

## 6. Uji tertutup, 14 hari
Akun pribadi wajib punya [paling sedikit 12 penguji selama 14 hari berturut-turut](https://support.google.com/googleplay/android-developer/answer/14151465). Yang keluar lalu masuk lagi dihitung dari awal.
- [ ] Kumpulkan 15 sampai 20 orang, buat jaga-jaga. Utamakan yang memang punya usaha.
- [ ] Minta alamat Gmail yang dipakai di HP mereka. Simpan di Play Console, jangan di repo atau chat ini.
- [ ] Mereka buka tautannya, tekan **Jadi penguji**, pasang, dan jangan keluar selama 14 hari.
- [ ] Minta mereka benar-benar memakai, dan tanya apa yang bikin bingung. Google menanyakan ini di akhir.

Pesan buat mengajak:
```
Halo, aku lagi nyiapin aplikasi BantuUMKM buat nyatet jualan dan stok. Boleh bantu nyoba 2 minggu? Gratis. Kirim alamat Gmail yang dipakai di HP Android-mu ke aku ya, nanti aku kasih tautannya. Yang penting jangan keluar dari daftar pengujinya selama 14 hari.
```

## 7. Minta izin terbit
Sesudah 14 hari, tekan **Minta akses produksi** dan jawab pertanyaannya dari catatan penguji. Biasanya dijawab dalam 7 hari. Sesudah lolos, terbit bertahap.

## Yang harus beres sebelum langkah 6
- [ ] Kebijakan privasi masih bertuliskan "Ini masih rancangan". Isinya perlu kamu setujui dulu.
- [ ] Kontak di admin masih kosong, padahal Google melihat halaman Kontak.
- [ ] Uji di HP asli: kamera absen, printer, pemindai, dan notifikasi toko.
