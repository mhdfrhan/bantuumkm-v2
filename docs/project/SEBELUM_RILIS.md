# Yang harus dibereskan sebelum rilis
Daftar ini diminta pemilik pada 22 Des 2026 supaya tidak ada yang terlupa. **Aturan untuk agent:** baca daftar ini setiap kali pemilik menyebut rilis, produksi, domain, atau hosting, lalu ingatkan poin yang masih terbuka. Tambah barisnya setiap kali memakai sesuatu yang sementara. Tandai selesai hanya dengan bukti.

## Perlu keputusan pemilik
| Hal | Sekarang | Yang ditunggu |
|---|---|---|
| Kode untuk lupa kata sandi | Tampilannya lewat email, kodenya pura-pura | Tetap email atau pindah ke WA, lalu pilih penyedia pengirimnya |
| Email belum terbukti milik pendaftar | Diterima apa adanya | Email dicek dulu sebelum boleh dipakai memulihkan akun |
| Harga dan masa coba | Usulan 01 dan 14 hari, tenggang 3 hari | Angka final dan pajak |
| Paket Khusus | Mulai Rp250.000 per bulan, sudah diputuskan | Siapa pemilik modulnya dan lama sewa paling pendek |
| Nama domain | `bantuumkm.co.id` baru contoh | Domain yang benar-benar dibeli |
| Kontak | Nomor dan email rekaan | Kontak asli dan jam balas |
| Kuota gudang | Belum dihitung ke kuota cabang | Dihitung atau tidak |
| Harga add-on dan perangkat | Sengaja kosong di [24](../rancangan/tambahan-perangkat-layanan.md) | Harga setelah biaya penyedia dan pemasok dicek |
| Selisih harga sales | Tiga pilihan sudah dirancang di [22](../rancangan/kasir-dan-untung.md) | Pilihan bawaannya |

## Riset yang dikerjakan di akhir
Diminta pemilik 22 Des 2026. Cek langsung ke sumber resmi waktu itu juga, karena biaya dan syarat berubah.
- [ ] **Payment gateway:** pedagang membayar BantuUMKM sudah diputuskan lewat Midtrans, tinggal cek biaya dan syaratnya. Yang masih dibandingkan: pembeli membayar pedagang, termasuk Midtrans, Xendit, dan DOKU.
- [ ] **Pengiriman:** bandingkan penyedia ongkir, resi, dan kurir instan, termasuk jangkauan kota kecil.
- [ ] **WhatsApp resmi:** biaya per pesan, nomor milik siapa, dan apakah dipakai juga untuk OTP.
- [ ] **Perangkat:** pemasok, uji cetak dan pindai tiap model, garansi, sertifikasi, dan harga set.
- [ ] **Marketplace, pesan antar, peta, dan akuntansi:** cek dulu akses mitranya terbuka atau tidak.
- [ ] **Aturan:** aliran uang pembeli, pajak add-on dan perangkat, serta isi syarat layanan ditinjau pihak yang kompeten.

## Keamanan dan privasi
- [ ] Ganti kunci NVIDIA. Kunci lama pernah dikirim lewat chat. Simpan kunci baru di rahasia server.
- [ ] Cek ketentuan produksi, biaya, batas pemakaian, dan lokasi data NVIDIA NIM.
- [ ] MFA pemilik aktif saat pertama kali membuka ekspor, karyawan, paket, atau perangkat. Lihat [03](../project/ARAHAN_PEMILIK.md).
- [ ] Batas percobaan daftar, masuk, lupa kata sandi, dan cerita AI.
- [ ] Jalur sengketa nomor WA yang dipakai orang lain.
- [ ] Kebijakan privasi dan syarat ditinjau pihak yang kompeten.
- [ ] CSP dengan nonce, HSTS, dan cookie sesi khusus tiap alamat.

## Yang masih pura-pura
- [ ] `layananContoh` diganti `layananServer` di aplikasi dashboard.
- [ ] AI tiruan diganti sambungan server ke NVIDIA, lalu diuji dengan `contoh_cerita`.
- [ ] Formulir kontak benar-benar terkirim.
- [ ] Tombol coba cepat di halaman daftar dan masuk dihapus atau dipindah ke mode demo yang terpisah dari akun asli.
- [ ] Data di localStorage (`bantuumkm-contoh`) berhenti dipakai. Nama, nomor, dan uang pelanggan asli tidak boleh disimpan di sana. Kalimat “cuma tersimpan di browser” di situs dan dashboard ikut diganti.
- [ ] Pilihan “Balikin data contoh” dan “Hapus semua data” di Pengaturan dihapus atau diganti alur asli.
- [ ] Pilihan “Lihat contoh” dan “Lihat sebagai” di dashboard dihapus.
- [ ] Nama, struk, dan angka contoh dihapus dari dashboard. Di halaman publik tetap diberi keterangan contoh.
- [ ] Kategori dan modul yang belum jadi disembunyikan dari pendaftaran, sesuai tahap di [01](../blueprint-v2/docs/01-produk.md).

- [ ] Kode `123456` untuk lupa sandi dan autentikator (`KODE_CONTOH`) dihapus, diganti kode asli dan QR.
- [ ] Belanja datang, retur, bayar nanti, dan pembatalan sudah jalan di browser. Server harus menghitung ulang semuanya.
- [ ] Peran buatan pemilik baru tersimpan di browser. Server harus memeriksa ulang semua pagar di [03](../project/ARAHAN_PEMILIK.md), mencatat perubahan, dan mencabut sesi lama.
- [ ] Undangan karyawan terkirim, perangkat bisa dipasang, dan foto barang bisa diunggah.
- [ ] QRIS dan transfer masih dicek manual oleh kasir.
- [ ] Cetak struk dan surat jalan ke printer asli. Di web lewat cetak browser, di aplikasi baru contoh hasilnya.
- [ ] Aplikasi: jual tanpa internet, pindai kamera, dan PIN ganti petugas masih simulasi. PIN `123456` dihapus dan tiap orang punya PIN sendiri yang diperiksa server.
- [ ] Tombol coba usaha contoh di halaman masuk aplikasi dihapus dari versi rilis.
- [ ] Server menegakkan aturan MOB-02: unit sewa tidak dobel, pesanan grosir tidak diterima sebelum lengkap, jaminan kembali sebelum sewa ditutup, bahan terpakai masuk barang rusak, dan pulsa tidak dikirim ulang selama statusnya belum pasti.
- [ ] Pemilik memutuskan apakah karyawan yang tidak memegang uang boleh melihat nilai tagihan di menu Pesanan, Proyek, dan Tagihan.
- [ ] Aplikasi: antrean nota dan data contoh di HP belum dienkripsi. Data asli tidak boleh disimpan di sana sebelum ini beres.
- [ ] Server menegakkan yang sekarang baru dijaga aplikasi: cabang penugasan, nomor kirim supaya nota tidak dobel, harga yang ditagih, stok, isi laci, batas utang, dan batas salah PIN.
- [ ] Waktu jual tanpa internet disimpan terpisah dari waktu terkirim. Sekarang waktu jualnya ada di catatan nota.
- [ ] Kalau jawaban server hilang lalu panel bayar ditutup dan dibuka lagi, nomor kirimnya baru. Nota yang sama harus tetap dikenali.
- [ ] Modal disimpan rupiah bulat per satuan dasar, jadi barang yang satuan dasarnya gram bisa meleset. Aplikasi baru mengingatkan supaya memakai kg.
- [ ] Retur paket memakai isi paket sekarang. Kalau isinya sudah diubah, stoknya bisa beda.
- [ ] Batas diskon awal tiap peran (kasir 5%, manajer 20%) disetujui pemilik.
- [ ] Persetujuan harga, retur, nomor seri, dan catatan aktivitas diperiksa ulang di server.
- [x] Catat uang yang dikembalikan pemasok setelah retur belanja yang sudah lunas. 24 Des 2026, di browser.
- [ ] Aturan meja, jaminan, batas utang, termin, dan stok bahan baru diperiksa di browser. Server harus memeriksa ulang.
- [ ] Pelayan bisa mencatat pesanan tanpa hak menerima uang. Sekarang masih butuh hak kasir.

- [ ] Admin: tombol coba per peran dan kode `123456` di halaman masuk dihapus, `layananAdminContoh` diganti layanan server.
- [ ] Admin: data contoh di localStorage (`bantuumkm-admin`) berhenti dipakai.
- [ ] Jenis usaha, menu, paket, harga, tulisan, pengumuman, dan pengaturan dari admin dibaca situs, dashboard, dan aplikasi lewat server. Sekarang belum tersambung.
- [ ] Balasan tiket, undangan tim, tagihan, dan pesan otomatis benar-benar terkirim.
- [ ] Penghentian usaha, masa aktif, jatah cabang, dan pencabutan sesi dari admin ditegakkan server.
- [ ] Pengaturan sistem (perawatan, batas sandi, umur kode, versi aplikasi) dijalankan server.
- [ ] Admin punya akun, sesi, dan pembatasan jaringan sendiri. Kode berlaku dan kunci layar diperiksa server.
- [ ] Hak fitur tambahan, kuota, syarat, dan jatah diperiksa server di tiap permintaan. Harga diambil dari katalog server.
- [ ] Fitur tambahan dibuka ke umum hanya kalau cara kerjanya sudah jadi di aplikasi. Harga perangkat diisi pemilik, sekarang kosong.
- [ ] Perpanjangan otomatis, pengingat, dan ongkir perangkat disambungkan. Sekarang semuanya manual.
- [ ] Data contoh pembeli fitur tambahan, kuota, dan uang masuk dihapus.
- [ ] Tempat isi kunci layanan luar dibuat di server, terenkripsi, dan tidak pernah ditampilkan lagi.

- [ ] Paket dan tagihan: tombol simulasi “Anggap udah dibayar”, “Anggap gagal”, dan sejenisnya (`contoh.kabarBayar`) dihapus dari dashboard dan aplikasi, diganti Midtrans Snap. Paket aktif hanya dari pemberitahuan yang tanda tangan, nomor tagihan, dan nominalnya cocok di server.
- [ ] Tombol simulasi pesanan alat (`contoh.majukanAlat`) dan modul khusus (`contoh.majukanKhusus`) dihapus.
- [ ] Admin: “Cek ke Midtrans” sekarang selalu menjawab berhasil. Ganti dengan pengecekan status asli lewat server.
- [ ] Kunci fitur per paket, jatah, masa tenggang, dan mode lihat saja diperiksa server di tiap permintaan. Sekarang baru dijaga tampilan dan data contoh.
- [ ] Isi paket, harga Khusus, tawaran, tiket, dan pesanan alat di admin belum sampai ke pelanggan. Alamatnya beda, jadi datanya terpisah sampai ada server.
- [ ] Absensi memakai jam server, bukan jam HP. Data absensi dimasukkan ke kebijakan privasi, dan pemilik memutuskan perlu lokasi atau foto atau tidak.
- [ ] Harga alat kasir diisi, dan nomor kontak serta alamat pengiriman alat disimpan aman di server.

## Teknis
- [ ] `noindex` dilepas hanya di situs publik. Dashboard dan admin tetap `noindex`.
- [ ] Alamat antar aplikasi diisi lewat `NEXT_PUBLIC_ALAMAT_WEB`, `NEXT_PUBLIC_ALAMAT_DASHBOARD`, dan `NEXT_PUBLIC_ALAMAT_ADMIN`.
- [ ] Sitemap, canonical, dan gambar berbagi untuk situs publik.
- [ ] Lint, uji unit, uji E2E, serta uji di tablet Advan A10 dan HP sungguhan, Safari, dan Firefox.
- [ ] Ukur kecepatan sesuai [14](../blueprint-v2/docs/14-performa.md) di server asli dan HP murah. Ukuran di komputer pengembang ada di [status](CURRENT_STATUS.md).
- [ ] Jalankan govulncheck lagi dengan Go terbaru. Terakhir bersih 24 Des 2026 di 1.27.5.
- [ ] Hapus baris `replace` puddle di `apps/api/go.mod`.
- [ ] Ukur biaya Argon2id di server produksi. Angka sekarang usulan awal.
- [ ] Isi `TRUSTED_PROXIES` dan cek batas percobaan memakai IP pengunjung, bukan IP proxy.
- [ ] Bersihkan catatan percobaan masuk, sesi lama, dan nomor kirim lama secara berkala.
- [ ] Isi `pool_max_conns` di `DATABASE_URL` sesuai server. Tiap kategori mendapat seperempatnya, jadi minimal 8.
- [ ] Migrasi rilis berakhir dengan kode 1 kalau ada kategori yang ditahan. Pasang peringatannya di proses rilis.

## Dites ulang setelah server tersambung
Keputusan pemilik 23 Des 2026: selama masih tampilan, cukup dicatat di sini.
- [ ] Semua alur dashboard dan admin, dari daftar sampai laporan, memakai data server.
- [ ] Tablet Advan A10, HP Android, dan iPhone asli. Safari dan Firefox.
- [ ] Printer struk 58 mm dan 80 mm asli, termasuk Codeshop CMT-58 (RPP02N) dan Iware C58BT-PRO.
- [ ] Aplikasi di HP Android dan iPhone asli, termasuk gerakan, papan ketik, dan pembaca layar.
- [ ] Aplikasi yang belum dicoba di layar: daftar dan lupa sandi, keranjang yang disimpan, minta dan setujui harga, QRIS, dua cara bayar, bayar nanti, pindai, simpan peran, dan kirim antar cabang.
- [ ] Dashboard yang belum dicoba di layar: atur tanggal stok, terima belanja bertanggal, sewa hilang, catat wadah sesudah jual, catat rusak per tanggal, "siap lagi" di perawatan, ambil nomor saat jam ramai, ubah dan hapus kelas.
- [ ] Admin yang belum dicoba di layar: tambah dan hapus fitur, simpan tawaran, lepas fitur, tambah hari, perpanjang satu fitur, jual per cabang, jual set komplit, batal pesanan, unduh CSV, persetujuan dua orang, tambah orang dan peran, batal nota, lebar 1440. Aturan datanya sudah diuji, kecuali unduh CSV.
- [ ] Dua orang mengubah data yang sama bersamaan, dan internet putus di tengah jalan.
- [ ] Kebijakan privasi dan syarat menjelaskan bahwa tim BantuUMKM bisa membuka data usaha untuk membantu.
- [ ] Formulir modul khusus benar-benar terkirim ke tim.
