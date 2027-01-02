/**
 * Isi panduan. Kelontong, "Masukin barang", dan "Toko online" adalah contoh jadinya: yang lain ditulis sepanjang dan segaya itu.
 */
import type { Khas, Panduan, PanduanTambahan } from './panduan';

/** Dipakai semua usaha. */
export const UMUM: Panduan[] = [
  {
    kunci: 'barang', judul: 'Masukin yang kamu jual', ringkas: 'Cukup sekali buat tiap barang.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Barang dan layanan**.', laptop: 'Pilih **Barang dan layanan** di menu kiri.', gambar: 'menu' },
      { teks: 'Tekan **Tambah**.', gambar: 'tambah' },
      { teks: 'Isi nama, harga, dan satuannya. Terus tekan **Simpan**.', gambar: 'isi' },
    ],
    tahu: 'Nggak usah langsung semua. Mulai dari tiga barang yang paling laku aja.',
  },
  {
    kunci: 'tutup-kasir', judul: 'Hitung laci waktu tutup', ringkas: 'Cocokkan uang di laci sama catatan sebelum pulang.',
    langkah: [
      { teks: 'Buka menu **Kas** di bawah buat lihat catatan uang laci hari ini.', laptop: 'Pilih **Kas** di menu kiri buat lihat catatan uang laci hari ini.', gambar: 'buka' },
      { teks: 'Cek **Uang tunai yang harusnya ada**, terus hitung uang asli di laci.', gambar: 'cek' },
      { teks: 'Isi **Uang yang kamu hitung**, cek selisihnya kalau ada, lalu tekan **Tutup hari ini**.', gambar: 'tutup' },
    ],
    tahu: 'Ambil uang dari laci buat jajan atau beli plastik? Catat dulu pakai tombol Ambil uang biar hitungan sore tetap cocok.',
  },
  {
    kunci: 'pengeluaran', judul: 'Catat uang keluar', ringkas: 'Supaya belanja harian ikut kepotong di laporan untung.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Pengeluaran**.', laptop: 'Pilih **Pengeluaran** di menu kiri.', gambar: 'menu' },
      { teks: 'Tekan **Catat uang keluar**.', gambar: 'catat' },
      { teks: 'Isi **Buat apa?**, jumlah, kelompok, dan cara bayarnya, lalu tekan **Simpan**.', gambar: 'isi' },
    ],
    tahu: 'Biaya yang keluar tiap bulan kayak sewa atau listrik bisa kamu taruh di Biaya rutin biar nggak usah ketik ulang.',
  },
  {
    kunci: 'karyawan', judul: 'Tambah karyawan dan aksesnya', ringkas: 'Daftarin pegawai biar masing-masing punya akun dan batas izin sendiri.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Karyawan dan akses**.', laptop: 'Pilih **Karyawan dan akses** di menu kiri.', gambar: 'menu' },
      { teks: 'Tekan **Tambah** buat daftarin pegawai baru.', gambar: 'tambah' },
      { teks: 'Isi **Namanya** sama **Nomor WA** yang dia pakai.', gambar: 'isi' },
      { teks: 'Pilih kerjanya sebagai apa dan di cabang mana, terus tekan **Tambah**.', gambar: 'simpan' },
    ],
    tahu: 'Mau batasin menu apa aja yang boleh dibuka kasir? Atur di tab Peran dan akses di layar yang sama.',
  },
  {
    kunci: 'laporan', judul: 'Baca laporan untung harian', ringkas: 'Lihat sisa untung, uang masuk keluar, dan barang yang paling laku.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Laporan**.', laptop: 'Pilih **Laporan** di menu kiri.', gambar: 'menu' },
      { teks: 'Pilih **7 hari** atau rentang lain di atas buat lihat **Sisa buat kamu**.', gambar: 'rentang' },
      { teks: 'Mau simpan laporannya? Tekan **Unduh**, terus pilih jenis berkasnya.', gambar: 'unduh' },
    ],
    tahu: 'CSV bisa dipakai di semua paket. Excel yang lebih rapi ikut fitur Laporan detail.',
  },
  {
    kunci: 'bantuan', judul: 'Tanya tim kami kalau bingung', ringkas: 'Kirim pertanyaan atau ceritain kendalamu langsung dari dalam aplikasi.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Bantuan**.', laptop: 'Pilih **Bantuan** di menu kiri.', gambar: 'menu' },
      { teks: 'Tekan **Tanya tim kami**.', gambar: 'tanya' },
      { teks: 'Pilih **Soal apa?**, terus ceritain masalahmu.', gambar: 'isi' },
      { teks: 'Tekan **Kirim**. Nanti jawabannya muncul di menu ini juga.', gambar: 'kirim' },
    ],
    tahu: 'Kalau kasir lagi keganggu waktu ramai, centang kotak Mendesak biar tim kami bantu duluan.',
  },
];

/** Kerjaan utama tiap kategori, dari pelanggan datang sampai uangnya diterima. */
export const POLA: Record<string, Panduan[]> = {
  retail: [
    {
      kunci: 'jual', judul: 'Jualan pertama', ringkas: 'Dari pilih barang sampai uangnya diterima.',
      langkah: [
        { teks: 'Buka menu **Jual**, terus tekan barang yang dibeli.', gambar: 'pilih' },
        { teks: 'Tekan hijau di bawah buat lihat belanjaannya, terus tekan **Bayar**.', laptop: 'Belanjaannya muncul di kanan. Udah pas? Tekan **Bayar**.', gambar: 'keranjang' },
        { teks: 'Pilih **Tunai**, terus isi uang yang kamu terima. Kembaliannya langsung kehitung.', gambar: 'tunai' },
        { teks: 'Tekan **Terima uangnya**. Beres, stoknya berkurang sendiri.', gambar: 'terima' },
      ],
      tahu: 'Pembelinya mau ambil dulu, bayar belakangan? Di langkah ketiga pilih Bayar nanti.',
    },
    {
      kunci: 'pesanan', judul: 'Pesanan marketplace sampai cair', ringkas: 'Dari catat nomor pesanan dan kemas sampai dikirim dan uang cair.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, terus tekan **Tambah** buat catat pesanan dari marketplace.', gambar: 'tambah' },
        { teks: 'Isi nama pembeli, barangnya, dan **Nomor pesanan di aplikasi**, lalu tekan **Simpan**.', gambar: 'nomor' },
        { teks: 'Tekan **Lanjut: Dikemas** waktu paketnya mulai dibungkus biar rapi sesuai urutan kirim.', gambar: 'kemas' },
        { teks: 'Tekan **Lanjut: Dikirim** begitu paket diserahkan ke kurir, lalu tandai diterima saat paket sampai.', gambar: 'kirim' },
        { teks: 'Buka pesanannya waktu uang dari marketplace cair, pilih terima bayaran, lalu tekan **Uangnya udah diterima**.', gambar: 'cair' },
      ],
      tahu: 'Nomor pesanan yang sama nggak bakal kecatat dua kali, dan pesanan belum bisa ditutup selesai sebelum uangnya cair.',
    },
  ],
  fnb: [
    {
      kunci: 'bayar-dulu', judul: 'Bayar dulu, antar ke meja', ringkas: 'Dari pesan di kasir sampai makanannya diantar ke meja.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, terus tekan makanan atau minuman yang dipesan.', gambar: 'pilih' },
        { teks: 'Tekan hijau di bawah buat lihat pesanannya, terus tekan **Bayar**.', laptop: 'Pesanannya muncul di kanan. Udah pas? Tekan **Bayar**.', gambar: 'keranjang' },
        { teks: 'Isi **Nomor meja**, boleh juga dikosongin, terus pilih **Tunai** dan isi uang yang kamu terima.', gambar: 'meja' },
        { teks: 'Tekan **Terima uangnya**. Pesanannya langsung masuk ke dapur.', gambar: 'terima' },
        { teks: 'Buka menu **Dapur**, terus tekan **Mulai bikin** waktu pesanannya dikerjain.', gambar: 'dapur' },
      ],
      tahu: 'Pembelinya ambil sendiri di meja kasir? Ganti caranya di Pengaturan jadi bayar dulu, ambil sendiri.',
    },
    {
      kunci: 'makan-dulu', judul: 'Makan dulu, bayar di akhir', ringkas: 'Dari pilih meja dan kirim ke dapur sampai bayar di akhir.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, terus pilih meja yang masih kosong.', gambar: 'meja' },
        { teks: 'Pilih menunya, buka hijau di bawah, terus tekan **Kirim ke dapur**.', laptop: 'Pilih menunya, cek di kanan, terus tekan **Kirim ke dapur**.', gambar: 'kirim' },
        { teks: 'Buka menu **Dapur**, terus tekan **Mulai bikin** waktu koki mulai masak.', gambar: 'dapur' },
        { teks: 'Pilih meja yang udah selesai makan, terus tekan **Bayar**.', gambar: 'tagihan' },
        { teks: 'Pilih cara bayarnya, terus tekan **Uangnya udah diterima**. Mejanya kosong lagi.', gambar: 'bayar' },
      ],
      tahu: 'Mau nambah pesanan di meja yang sama? Tekan mejanya, terus pilih Tambah pesanan. Tagihannya tetap jadi satu.',
    },
    {
      kunci: 'langsung', judul: 'Jualan cepat, langsung bawa', ringkas: 'Dari pilih makanan sampai dibayar dan langsung dibawa.',
      langkah: [
        { teks: 'Buka menu **Jual**, terus tekan makanan atau minuman yang dibeli.', gambar: 'pilih' },
        { teks: 'Tekan hijau di bawah buat lihat pesanannya, terus tekan **Bayar**.', laptop: 'Pesanannya muncul di kanan. Udah pas? Tekan **Bayar**.', gambar: 'keranjang' },
        { teks: 'Pilih **Tunai**, terus isi uang yang kamu terima. Kembaliannya langsung kehitung.', gambar: 'tunai' },
        { teks: 'Tekan **Terima uangnya**. Beres, pembelinya langsung bawa pulang.', gambar: 'terima' },
      ],
      tahu: 'Pembelinya bayar pakai QRIS atau transfer? Pilih di langkah ketiga, terus pastiin dulu uangnya udah masuk.',
    },
    {
      kunci: 'tanggal', judul: 'Pesanan buat tanggal tertentu', ringkas: 'Dari catat tanggal dan uang muka sampai pesanannya lunas.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, terus tekan **Tambah** buat catat pesanan baru.', gambar: 'tambah' },
        { teks: 'Isi **Punya siapa?**, pilih menunya, terus atur tanggal di **Buat kapan?** sesuai janji.', gambar: 'isi' },
        { teks: 'Isi uang muka di **Dibayar sekarang**, pilih cara bayarnya, terus tekan **Simpan**.', gambar: 'muka' },
        { teks: 'Tekan **Lanjut: Dikemas** waktu pesanannya udah dimasak dan tinggal dikemas.', gambar: 'jalan' },
        { teks: 'Buka pesanannya waktu mau pelunasan, pilih terima bayaran, terus tekan **Uangnya udah diterima**.', gambar: 'lunasi' },
      ],
      tahu: 'Pesanan belum bisa ditandai selesai sebelum dibayar lunas. Kalau pembelinya ambil sendiri, kosongin aja kolom alamat antar.',
    },
    {
      kunci: 'aplikasi', judul: 'Catat pesanan dari aplikasi', ringkas: 'Dari catat nomor pesanan aplikasi sampai diambil kurir.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, terus tekan makanan atau minuman yang dipesan.', gambar: 'pilih' },
        { teks: 'Buka hijau di bawah, isi **Nomor pesanan di aplikasi**, terus tekan **Bikin dulu, bayar belakangan**.', laptop: 'Isi **Nomor pesanan di aplikasi** di kanan, terus tekan **Bikin dulu, bayar belakangan**.', gambar: 'nomor' },
        { teks: 'Buka menu **Dapur**, terus tekan **Mulai bikin** waktu pesanannya dikerjain.', gambar: 'dapur' },
        { teks: 'Tandai pesanannya siap di dapur, terus tekan **Udah diambil** waktu kurir datang.', gambar: 'ambil' },
      ],
      tahu: 'Nomor pesanan yang sama nggak bakal kecatat dua kali dalam sehari, jadi aman dari pesanan dobel.',
    },
  ],
  work: [
    {
      kunci: 'titip', judul: 'Terima titipan sampai diambil', ringkas: 'Dari terima barang dan hitung biaya sampai dibayar waktu ambil.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, tekan tombol terima, misalnya **Terima cucian**, lalu isi nama dan layanannya.', laptop: 'Buka menu **Pesanan**, isi nama pelanggan, lalu pilih layanannya di kiri.', gambar: 'terima' },
        { teks: 'Atur berat atau jumlahnya sampai biayanya muncul, terus tekan **Terima**.', gambar: 'hitung' },
        { teks: 'Buka menu **Proses**, terus tekan tombol mulainya, misalnya **Mulai cuci**, waktu barangnya dikerjain.', gambar: 'proses' },
        { teks: 'Kalau udah kelar, buka menu **Siap diambil**, lalu tekan **Bayar dan serahin**.', gambar: 'ambil' },
        { teks: 'Pilih cara bayarnya, terus tekan **Uangnya udah diterima**. Beres, barangnya diserahin.', gambar: 'bayar' },
      ],
      tahu: 'Pelanggannya mau bayar uang muka dulu waktu nitip? Isi aja di kolom Dibayar sekarang sebelum tekan Terima.',
    },
    {
      kunci: 'tunggu', judul: 'Ditunggu sampai jadi', ringkas: 'Dari masuk antrean dan dikerjain sampai dibayar waktu beres.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, tekan tombol terima, misalnya **Terima cetakan**, lalu isi nama dan layanannya.', laptop: 'Buka menu **Pesanan**, isi nama pelanggan, lalu pilih layanannya di kiri.', gambar: 'pilih' },
        { teks: 'Isi jumlah atau catatannya kalau perlu, terus tekan **Terima** biar masuk antrean.', gambar: 'masuk' },
        { teks: 'Buka menu **Proses**, terus tekan tombol mulainya, misalnya **Mulai cek desain**, waktu pesanannya dikerjain.', gambar: 'proses' },
        { teks: 'Buka menu **Siap diambil** kalau udah jadi, lalu tekan **Bayar dan serahin**.', gambar: 'ambil' },
        { teks: 'Pilih cara bayarnya, terus tekan **Uangnya udah diterima**. Beres, pelanggannya langsung bawa pulang.', gambar: 'bayar' },
      ],
      tahu: 'Mau terima bayaran di depan biar nggak antre lagi waktu selesai? Isi aja kolom Dibayar sekarang sebelum tekan Terima.',
    },
  ],
  booking: [
    {
      kunci: 'antre', judul: 'Antre tanpa janji', ringkas: 'Dari kasih nomor antrean dan panggil sampai dibayar waktu selesai.',
      langkah: [
        { teks: 'Buka menu **Antrean**, tekan ambil nomor, isi nama dan layanannya, lalu tekan **Masukin antrean**.', gambar: 'nomor' },
        { teks: 'Tekan **Panggil** buat giliran berikutnya, lalu pilih karyawannya atau tekan **Siapa aja**.', gambar: 'panggil' },
        { teks: 'Tekan **Selesai** di nama pelanggannya kalau udah kelar dilayani.', gambar: 'selesai' },
        { teks: 'Pilih cara bayarnya, terus tekan **Uangnya udah diterima**. Beres, lanjut panggil nomor berikutnya.', gambar: 'bayar' },
      ],
      tahu: 'Pelanggan yang udah janjian hari ini juga muncul di bagian bawah layar antrean, jadi kamu nggak perlu bolak-balik menu.',
    },
    {
      kunci: 'janji', judul: 'Catat jadwal dan layani', ringkas: 'Dari catat janji pelanggan dan tandai hadir sampai bayar di akhir.',
      langkah: [
        { teks: 'Buka menu **Jadwal**, terus tekan **Catat jadwal** buat masukin janji baru.', gambar: 'tambah' },
        { teks: 'Isi **Punya siapa?**, pilih layanannya, atur **Kapan?** dan petugasnya, lalu simpan.', gambar: 'isi' },
        { teks: 'Pilih nama pelanggan di daftar jadwal waktu dia datang, terus tekan **Udah datang**.', gambar: 'datang' },
        { teks: 'Tekan **Selesai dilayani** kalau udah kelar biar langsung buka layar bayarnya.', gambar: 'selesai' },
        { teks: 'Pilih cara bayarnya, terus tekan **Uangnya udah diterima**. Beres, jadwalnya ditandai selesai.', gambar: 'bayar' },
      ],
      tahu: 'Mau terima uang muka dulu biar pelanggannya nggak batal mendadak? Isi aja kolom Dibayar sekarang waktu catat jadwal.',
    },
    {
      kunci: 'bayar-awal', judul: 'Bayar dulu, baru pakai', ringkas: 'Dari catat jam dan terima bayarannya sampai selesai dipakai.',
      langkah: [
        { teks: 'Buka menu **Jadwal**, terus tekan **Catat jadwal** buat masukin pesanan baru.', gambar: 'tambah' },
        { teks: 'Isi **Punya siapa?**, pilih yang disewa, terus atur **Kapan?** dan lamanya.', gambar: 'isi' },
        { teks: 'Isi bayarannya di **Dibayar sekarang**, pilih cara bayarnya, terus tekan **Simpan**.', gambar: 'bayar' },
        { teks: 'Pilih namanya di jadwal waktu dia datang, terus tekan **Udah datang**.', gambar: 'datang' },
        { teks: 'Tekan **Selesai dilayani** kalau waktunya habis. Jamnya bisa dipesan orang lain.', gambar: 'selesai' },
      ],
      tahu: 'Baru dibayar sebagian? Tombol Selesai dilayani bakal nunjukin sisanya, terus kamu terima di situ.',
    },
    {
      kunci: 'dititip', judul: 'Dititip sampai dijemput', ringkas: 'Dari catat janji dan terima titipan sampai dijemput dan dibayar.',
      langkah: [
        { teks: 'Buka menu **Jadwal**, terus tekan **Catat jadwal** buat masukin janji baru.', gambar: 'tambah' },
        { teks: 'Isi **Punya siapa?**, pilih layanannya, terus atur **Kapan?** sesuai janji.', gambar: 'isi' },
        { teks: 'Pilih namanya di jadwal waktu hewannya diantar, terus tekan **Udah dititip**.', gambar: 'titip' },
        { teks: 'Tekan **Siap dijemput** kalau udah beres, terus kabarin pemiliknya.', gambar: 'siap' },
        { teks: 'Tekan **Dijemput** waktu pemiliknya datang, terus terima bayarannya.', gambar: 'jemput' },
      ],
      tahu: 'Nama dan ukuran hewannya bisa kamu isi waktu catat jadwal, jadi nggak ketuker sama titipan lain.',
    },
    {
      kunci: 'kelas', judul: 'Atur kelas dan catat hadir', ringkas: 'Dari bikin jadwal kelas dan daftarin peserta sampai catat hadirnya.',
      langkah: [
        { teks: 'Buka menu **Jadwal**, tekan bikin kelas, isi **Nama kelasnya**, kursi, dan jadwalnya, lalu simpan.', gambar: 'bikin' },
        { teks: 'Tekan **Daftarin murid** di kartu kelasnya waktu ada peserta baru yang masuk.', gambar: 'daftar' },
        { teks: 'Isi nama murid dan paketnya, cek **Berapa pertemuan?** dan bayarnya, lalu tekan **Daftarin**.', gambar: 'murid' },
        { teks: 'Buka daftar absen di kelasnya, terus tekan **Hadir** buat catat kehadiran dan kurangi jatah pertemuan.', gambar: 'absen' },
      ],
      tahu: 'Salah tekan hadir? Tekan tombol yang sama sekali lagi buat batalin, jatah pertemuannya balik lagi.',
    },
  ],
  repair: [
    {
      kunci: 'cepat', judul: 'Servis cepat, langsung ditunggu', ringkas: 'Dari terima keluhan dan sepakat harga sampai dibayar waktu beres.',
      langkah: [
        { teks: 'Buka menu **Pekerjaan**, tekan terima servis, pilih **Servis cepat**, isi nama dan keluhannya, lalu simpan.', gambar: 'terima' },
        { teks: 'Pilih suku cadang atau **Ongkos kerja**, lalu tekan tombol **Setuju** buat langsung mulai kerjain.', gambar: 'biaya' },
        { teks: 'Atur **Garansi sampai** kalau kasih garansi, terus tekan tombol bayar di bagian **Serahin**.', gambar: 'serah' },
        { teks: 'Pilih cara bayarnya, terus tekan **Uangnya udah diterima**. Beres, kendaraannya langsung bisa dibawa.', gambar: 'bayar' },
      ],
      tahu: 'Suku cadang yang kamu pilih langsung motong stok begitu mulai dikerjain, jadi nggak perlu catat keluar stok lagi.',
    },
    {
      kunci: 'cek', judul: 'Dicek dulu, setuju baru kerjain', ringkas: 'Dari periksa kerusakan dan ajukan biaya sampai dites dan dibayar.',
      langkah: [
        { teks: 'Buka menu **Pekerjaan**, pilih barang yang masuk, lalu tandai hasil cek di bagian **Pemeriksaan**.', gambar: 'periksa' },
        { teks: 'Pilih suku cadang dan **Ongkos kerja**, terus tekan tombol **Ajukan** buat kasih tahu biayanya.', gambar: 'ajukan' },
        { teks: 'Tunggu jawaban pelanggan, lalu pilih cara setujunya di **Kata pelanggan**, misalnya **Chat WA**.', gambar: 'setuju' },
        { teks: 'Tekan **Mulai kerjain** waktu mulai diperbaiki, lalu tandai selesai dan tes sebelum diserahin.', gambar: 'kerja' },
        { teks: 'Tekan tombol terima bayaran di bagian serahin, pilih cara bayarnya, lalu tekan **Uangnya udah diterima**.', gambar: 'bayar' },
      ],
      tahu: 'Kalau pelanggan batal setelah tahu biayanya, tekan Nggak jadi di langkah Kata pelanggan biar nggak dihitung kerjain.',
    },
    {
      kunci: 'datang', judul: 'Teknisi datang ke rumah', ringkas: 'Dari catat jadwal dan alamat kunjungan sampai diperbaiki dan dibayar.',
      langkah: [
        { teks: 'Buka menu **Pekerjaan**, tekan terima servis, lalu isi nama, keluhan, **Teknisi datang kapan?**, dan alamatnya.', gambar: 'jadwal' },
        { teks: 'Tekan hasil cek di bagian **Pemeriksaan** begitu teknisi sampai dan periksa barangnya di lokasi.', gambar: 'periksa' },
        { teks: 'Pilih suku cadang atau **Ongkos kerja**, lalu tekan tombol **Ajukan** buat kasih tahu biayanya.', gambar: 'ajukan' },
        { teks: 'Minta persetujuan di tempat, lalu tekan **Datang langsung** di bagian **Kata pelanggan** buat lanjut kerjain.', gambar: 'setuju' },
        { teks: 'Setelah selesai diperbaiki dan dites, tekan tombol terima bayaran, lalu tekan **Uangnya udah diterima**.', gambar: 'bayar' },
      ],
      tahu: 'Alamat dan jam kedatangan teknisi langsung tampil di kartu servis, jadi jelas dicek sebelum berangkat.',
    },
  ],
  rental: [
    {
      kunci: 'sewa', judul: 'Sewa barang sampai balik lagi', ringkas: 'Dari pesan tanggal dan terima jaminan sampai barangnya dikembaliin.',
      langkah: [
        { teks: 'Buka menu **Kalender** buat cek unit kosong, terus tekan **Sewa baru**.', gambar: 'kalender' },
        { teks: 'Pilih unit di **Mau sewa apa?**, isi nama, tanggal, lama sewa, dan bayarnya, lalu pesan.', gambar: 'pesan' },
        { teks: 'Buka menu **Keluar**, tekan serahin, cek kelengkapan dan jaminannya, lalu tekan **Barangnya udah dibawa**.', gambar: 'serah' },
        { teks: 'Buka menu **Kembali** waktu barangnya dipulangin, lalu tekan **Terima barangnya** di nama penyewanya.', gambar: 'kembali' },
        { teks: 'Cek kelengkapan dan isi **Potong jaminan** kalau telat atau rusak, lalu tekan **Balikin**.', gambar: 'balikin' },
      ],
      tahu: 'Uang jaminan dicatat terpisah sebagai titipan, jadi nggak kecampur sama uang sewa di laporan uang masuk.',
    },
    {
      kunci: 'acara', judul: 'Sewa acara sampai bongkar', ringkas: 'Dari pesan tanggal dan uang muka sampai pasang, bongkar, dan lunas.',
      langkah: [
        { teks: 'Buka menu **Kalender**, tekan sewa baru, pilih perlengkapan, lalu isi nama dan **Diantar kapan?**.', gambar: 'pesan' },
        { teks: 'Isi **Alamat acaranya** dan uang muka di kolom dibayar sekarang, lalu tekan **Pesan**.', gambar: 'muka' },
        { teks: 'Buka menu **Keluar** saat hari acara, lalu tekan **Udah dipasang** begitu perlengkapannya terpasang.', gambar: 'pasang' },
        { teks: 'Buka menu **Kembali** setelah bongkar, tekan terima barangnya, lalu tekan **Terima bayarannya** buat pelunasan.', gambar: 'bongkar' },
        { teks: 'Pilih cara bayarnya, terus tekan **Uangnya udah diterima**. Setelah lunas, terima barangnya biar sewa ditutup.', gambar: 'lunas' },
      ],
      tahu: 'Kalau belum terima uang muka, tombol di layar Keluar bakal minta uang muka dulu sebelum perlengkapan dipasang.',
    },
  ],
  wholesale: [
    {
      kunci: 'kirim', judul: 'Siapin pesanan sampai ditagih', ringkas: 'Dari cek batas tagihan dan kirim barang sampai pelunasan nota.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, cek batas tagihan tokonya, lalu tekan **Siapin barang** buat menyisihkan stok.', gambar: 'siapin' },
        { teks: 'Tekan kirim, cek jumlah barang yang dimuat ke mobil, lalu tekan **Berangkat** buat cetak surat jalan.', gambar: 'kirim' },
        { teks: 'Tutup surat jalannya, lalu tekan **Udah diterima** waktu barang udah sampai di toko.', gambar: 'terima' },
        { teks: 'Buka menu **Tagihan** buat lihat nota yang jatuh tempo, lalu tekan **Terima bayaran**.', gambar: 'tagihan' },
        { teks: 'Pilih cara bayarnya, terus tekan **Uangnya udah diterima**. Beres, sisa tagihan tokonya langsung berkurang.', gambar: 'lunas' },
      ],
      tahu: 'Kalau pengiriman dibagi dua kali, isi aja jumlah yang dimuat sekarang, lalu nanti tekan Kirim sisanya buat muatan berikutnya.',
    },
  ],
  production: [
    {
      kunci: 'stok', judul: 'Bikin barang sampai masuk stok', ringkas: 'Dari bikin rencana dan potong bahan sampai hasil jadi masuk stok.',
      langkah: [
        { teks: 'Buka menu **Produksi**, pilih barang yang mau dibikin, atur jumlahnya, lalu tekan **Masukin rencana**.', gambar: 'rencana' },
        { teks: 'Cek kecukupan bahannya di daftar rencana, lalu tekan **Ambil bahan, mulai bikin** buat potong stok.', gambar: 'bahan' },
        { teks: 'Tandai tiap tahap pengerjaan kalau udah kelar, misalnya tekan **Panggang beres**.', gambar: 'proses' },
        { teks: 'Tekan **Hitung hasilnya** setelah tahap terakhir beres buat catat jumlah jadi dan yang rusak.', gambar: 'hitung' },
        { teks: 'Catat kalau ada hasil yang rusak, cek modal satuannya, lalu tekan **Masukin ke stok**.', gambar: 'stok' },
      ],
      tahu: 'Kalau bahan di gudang kurang buat jumlah yang direncanakan, tombol mulai bikin terkunci sampai stok bahannya kamu tambah dulu.',
    },
    {
      kunci: 'pesanan', judul: 'Bikin barang sesuai pesanan', ringkas: 'Dari catat ukuran dan uang muka sampai dibikin dan dilunasi.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, terus tekan **Tambah** buat catat pesanan baru.', gambar: 'tambah' },
        { teks: 'Isi **Punya siapa?**, pilih barang dan jumlahnya, lalu atur tenggat di **Harus jadi kapan?**.', gambar: 'isi' },
        { teks: 'Isi rincian ukuran dan uang muka di **Dibayar sekarang**, lalu tekan **Simpan**.', gambar: 'muka' },
        { teks: 'Tekan **Lanjut: Dikemas** kalau barangnya udah jadi sesuai ukuran dan tinggal dikemas.', gambar: 'jalan' },
        { teks: 'Buka pesanannya waktu mau pelunasan, pilih terima bayaran, lalu tekan **Uangnya udah diterima**.', gambar: 'lunasi' },
      ],
      tahu: 'Pesanan belum bisa lanjut ke Dikemas sebelum uang mukanya diterima. Alamat antar boleh kosong kalau diambil sendiri.',
    },
  ],
  project: [
    {
      kunci: 'penawaran', judul: 'Penawaran sampai tagih sisa', ringkas: 'Dari kirim penawaran dan kerjakan tugas sampai terima pelunasan.',
      langkah: [
        { teks: 'Buka menu **Proyek**, catat permintaan baru atau tekan **Isi penawaran** buat atur biaya dan terminnya.', gambar: 'tawar' },
        { teks: 'Cek isi penawaran dan pembagian bayarnya, lalu tekan **Klien setuju** begitu klien sepakat.', gambar: 'sepakat' },
        { teks: 'Buka menu **Tugas**, centang tiap tahap yang udah kelar, lalu tekan **Kasih ke klien**.', gambar: 'tugas' },
        { teks: 'Buka menu **Tagihan** buat lihat tahap uang muka dan pelunasan, lalu tekan **Terima**.', gambar: 'tagih' },
        { teks: 'Cek nominal di **Transfer yang masuk**, lalu tekan **Uangnya udah masuk** buat catat pembayaran terminnya.', gambar: 'masuk' },
      ],
      tahu: 'Kalau klien minta revisi lagi waktu ditinjau, tekan Minta revisi di menu Tugas biar jatah revisinya tetap kecatat.',
    },
    {
      kunci: 'acara', judul: 'Paket proyek buat tanggal acara', ringkas: 'Dari kunci tanggal pakai uang muka sampai hasil jadi dan lunas.',
      langkah: [
        { teks: 'Buka menu **Proyek**, tekan proyek baru, isi **Punya siapa?**, nama acaranya, dan pilih paketnya.', gambar: 'paket' },
        { teks: 'Isi tanggal dan tempat acara, catat uang muka di **Dibayar sekarang**, lalu tekan **Simpan**.', gambar: 'muka' },
        { teks: 'Buka menu **Tugas**, centang tiap tahap sampai kirim hasil, lalu tekan **Kasih ke klien**.', gambar: 'tugas' },
        { teks: 'Buka menu **Tagihan**, tekan terima, cek sisa bayarannya, lalu tekan **Uangnya udah masuk**.', gambar: 'lunasi' },
        { teks: 'Balik ke menu **Tugas** setelah lunas, lalu tekan **Klien cocok** buat serahin hasil akhirnya.', gambar: 'cocok' },
      ],
      tahu: 'Hasil akhir belum bisa diserahin sebelum sisanya lunas. Uang muka di awal juga langsung mengunci tanggal acaranya.',
    },
    {
      kunci: 'datang', judul: 'Datang ke lokasi, sekali beres', ringkas: 'Dari catat jadwal dan alamat kunjungan sampai dikerjain dan dibayar.',
      langkah: [
        { teks: 'Buka menu **Proyek**, tekan proyek baru, isi **Punya siapa?**, layanannya, dan jadwal datangnya.', gambar: 'jadwal' },
        { teks: 'Isi **Alamatnya** dan luas ruangan kalau perlu, lalu tekan **Simpan** buat masukin ke daftar tugas.', gambar: 'alamat' },
        { teks: 'Buka menu **Tugas**, centang tiap tahap di lokasi sampai foto bukti, lalu tekan **Udah beres**.', gambar: 'kerja' },
        { teks: 'Buka menu **Tagihan**, tekan terima di nama kliennya, lalu tekan **Uangnya udah masuk**.', gambar: 'bayar' },
      ],
      tahu: 'Jadwal kedatangan dan alamat langsung kelihatan di kartu tugas, jadi tim nggak perlu cari ulang di catatan lain.',
    },
    {
      kunci: 'sesi', judul: 'Catat sesi sampai dibayar', ringkas: 'Dari bikin janji sesi dan catat ringkasan sampai terima bayaran.',
      langkah: [
        { teks: 'Buka menu **Proyek**, tekan proyek baru, isi **Punya siapa?**, topik sesi, layanan, dan waktunya.', gambar: 'janji' },
        { teks: 'Isi **Jenis sesinya** kalau perlu, cek biayanya, lalu tekan **Simpan** biar masuk ke daftar tugas.', gambar: 'simpan' },
        { teks: 'Buka menu **Tugas**, centang persiapan, sesi, dan ringkasannya, lalu tekan **Udah beres**.', gambar: 'sesi' },
        { teks: 'Buka menu **Tagihan**, tekan terima setelah sesi selesai, lalu tekan **Uangnya udah masuk**.', gambar: 'bayar' },
      ],
      tahu: 'Kalau klien mau bayar tunai atau QRIS di tempat, buka detail proyeknya lalu tekan Terima bayaran.',
    },
  ],
  digital: [
    {
      kunci: 'isi', judul: 'Isi pulsa, kuota, dan token', ringkas: 'Dari cek nomor tujuan dan bayar sampai proses dan catat referensi.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, isi **Nomor yang diisi**, lalu pilih jenis dan nominal yang dibeli.', gambar: 'nomor' },
        { teks: 'Baca ulang nomornya ke pembeli, pilih cara bayarnya, lalu tekan **Terima**.', gambar: 'bayar' },
        { teks: 'Buka menu **Diproses** setelah kirim dari aplikasi pemasok, lalu tekan **Udah masuk** kalau berhasil.', gambar: 'proses' },
        { teks: 'Isi **Nomor referensi pemasok** buat bukti kalau pembeli nanya lagi, lalu tekan **Selesai**.', gambar: 'bukti' },
      ],
      tahu: 'Kalau status dari pemasok masih tertunda, tekan Belum pasti dulu dan jangan kirim ulang biar nggak dobel.',
    },
    {
      kunci: 'voucher', judul: 'Jual voucher dan kasih kode', ringkas: 'Dari pilih voucher dan terima uang sampai kasih kodenya ke pembeli.',
      langkah: [
        { teks: 'Buka menu **Pesanan**, terus pilih voucher yang mau dibeli.', gambar: 'pilih' },
        { teks: 'Isi **Nama pembeli** kalau perlu, pilih cara bayarnya, lalu tekan **Terima**.', gambar: 'bayar' },
        { teks: 'Buka menu **Diproses** setelah kasih kode dari aplikasi pemasok, lalu tekan **Udah masuk**.', gambar: 'proses' },
        { teks: 'Cek **Berapa kode yang dikirim?** biar pas sama yang dibeli, lalu tekan **Selesai**.', gambar: 'kode' },
      ],
      tahu: 'Kalau ternyata kode dari pemasok gagal keluar, tekan Gagal biar uang pembelinya langsung kecatat balik.',
    },
  ],
};

/** Pembuka tiap jenis usaha. */
export const KHAS: Record<string, Khas> = {
  kelontong: {
    buka: 'Catat jualan, stok, dan bon tetangga di satu tempat. Mau jual per bungkus, per dus, atau per kilo, semuanya bisa.',
    mulai: ['Beras 1 kg', 'Mi goreng 1 bungkus', 'Kopi sachet 1 renceng'],
    pakai: ['jual'],
  },
  minimarket: {
    buka: 'Antrean kasir minimarket sering panjang sementara pembeli belanja banyak barang kemasan sekaligus. Kode kemasan, pilihan satuan, dan pengingat stok mau habis kecatat semua di sini.',
    mulai: ['Susu UHT 1 kotak', 'Popok bayi 1 pak', 'Sabun mandi 1 pcs'],
    pakai: ['jual'],
  },
  buah: {
    buka: 'Buah dan sayur segar selalu beda beratnya tiap pembeli. Tinggal masukin berat per kilo atau gram di kasir, harga dan sisa stok langsung kehitung.',
    mulai: ['Jeruk manis 1 kg', 'Apel merah 1 kg', 'Bayam segar 1 ikat'],
    pakai: ['jual'],
  },
  kain: {
    buka: 'Satu jenis kain punya banyak warna dan dibeli potongan per meter atau sekaligus satu roll. Pilihan warna, ukuran meteran, dan sisa stoknya rapi di satu daftar.',
    mulai: ['Kain katun 1 meter', 'Kain linen 1 meter', 'Kain sifon 1 roll'],
    pakai: ['jual'],
  },
  bangunan: {
    buka: 'Belanja tukang bangunan campur aduk antara semen per sak, besi per batang, sampai keramik per dus. Semua satuan dan bon proyek langganan bisa kamu catat di sini.',
    mulai: ['Semen 50 kg 1 sak', 'Cat tembok 1 kaleng', 'Pipa PVC 1 batang'],
    pakai: ['jual'],
  },
  fashion: {
    buka: 'Satu model baju atau sepatu stoknya terpecah di ukuran S sampai XL dan warna berbeda. Atur pilihannya waktu masukin barang biar stok tiap ukuran tetap akurat.',
    mulai: ['Kemeja katun 1 pcs', 'Celana chino 1 pcs', 'Sepatu kasual 1 pasang'],
    pakai: ['jual'],
  },
  kosmetik: {
    buka: 'Lipstik dan skincare punya banyak pilihan warna sekaligus tanggal kedaluwarsa yang wajib dipantau. Catat varian dan tanggal habis pakainya biar barang yang mau lewat ketahuan duluan.',
    mulai: ['Serum wajah 1 botol', 'Lipstik matte 1 pcs', 'Tabir surya 1 tube'],
    pakai: ['jual'],
  },
  elektronik: {
    buka: 'Menjual HP, kipas, atau aksesori butuh catatan barang keluar yang jelas buat jaga-jaga klaim garansi. Kode kemasan, stok unit, dan riwayat penjualannya tersimpan rapi tiap nota.',
    mulai: ['Kabel data 1 pcs', 'Earphone 1 unit', 'Kipas angin 1 unit'],
    pakai: ['jual'],
  },
  frozen: {
    buka: 'Nugget, sosis, dan daging beku di freezer punya batas tanggal pakai yang nggak boleh kelewat. Catat berat atau paknya bareng tanggal kedaluwarsa biar stok lama duluan keluar.',
    mulai: ['Nugget ayam 1 pak', 'Sosis sapi 1 pak', 'Bakso beku 1 kg'],
    pakai: ['jual'],
  },
  parfum: {
    buka: 'Pembeli parfum isi ulang sering minta ukuran 30 ml, 50 ml, atau bawa botol sendiri. Atur pilihan satuan dan botolnya biar harga dan sisa bibit selalu pas.',
    mulai: ['Parfum vanila 30 ml', 'Parfum kayu manis 50 ml', 'Botol semprot 1 buah'],
    pakai: ['jual'],
  },
  petshop: {
    buka: 'Pelanggan pet shop biasa beli pakan kucing kiloan curah bareng pasir atau vitamin kemasan. Pakan timbangan dan barang satuan masuk satu nota biar kasir tetap cepat.',
    mulai: ['Pakan kucing curah 1 kg', 'Pasir gumpal 1 sak', 'Vitamin hewan 1 botol'],
    pakai: ['jual'],
  },
  pertanian: {
    buka: 'Petani beli pupuk per sak atau eceran kiloan, sedangkan benih punya tanggal kedaluwarsa. Semua satuan jual, berat, dan batas pakainya kamu pantau di satu tempat.',
    mulai: ['Pupuk NPK 1 kg', 'Benih cabai 1 bungkus', 'Obat hama 1 botol'],
    pakai: ['jual'],
  },
  online: {
    buka: 'Pesanan dari marketplace datang ramai, tapi uangnya baru cair beberapa hari setelah paket sampai. Nomor pesanan, status kemas dan kirim, sampai uang cairnya kecatat jelas.',
    mulai: ['Kemeja linen M 1 pcs', 'Totebag kanvas 1 pcs', 'Paket hemat 1 paket'],
    pakai: ['pesanan'],
  },
  kafe: {
    buka: 'Antrean kopi ramai sering bikin lupa mana yang gula dikit atau es dikit. Catatan tiap gelas langsung nyambung ke barista bareng nomor mejanya.',
    mulai: ['Es kopi susu 1 gelas', 'Matcha latte 1 gelas', 'Roti bakar 1 porsi'],
    pakai: ['bayar-dulu'],
  },
  restoran: {
    buka: 'Meja penuh, tamu pindah tempat, terus nambah lauk di tengah makan. Semua tagihan per meja tetap rapi sampai mereka selesai dan bayar.',
    mulai: ['Nasi goreng 1 porsi', 'Ayam bakar 1 porsi', 'Es teh manis 1 gelas'],
    pakai: ['makan-dulu'],
  },
  gerobak: {
    buka: 'Pembeli di pinggir jalan maunya cepat, nggak mau nunggu lama dicatat namanya. Tinggal tekan menu favorit, hitung kembalian, langsung bungkus.',
    mulai: ['Martabak manis 1 porsi', 'Martabak telur 1 porsi', 'Es teh manis 1 gelas'],
    pakai: ['langsung'],
  },
  bakery: {
    buka: 'Roti di etalase dijual cepat tiap hari, sementara kue ulang tahun dipesan buat tanggal nanti. Keduanya bisa kamu catat di sini.',
    mulai: ['Roti cokelat 1 buah', 'Croissant 1 buah', 'Kue ulang tahun 1 loyang'],
    pakai: ['langsung'],
  },
  katering: {
    buka: 'Pesanan ratusan porsi buat minggu depan rawan ketuker jadwal dan sisa bayarannya. Tanggal acara, uang muka, sampai pelunasannya kecatat semua.',
    mulai: ['Nasi kotak ayam bakar 1 porsi', 'Nasi kotak rendang 1 porsi', 'Snack box 1 kotak'],
    pakai: ['tanggal'],
  },
  cloud_kitchen: {
    buka: 'Orderan dari beberapa aplikasi pesan antar datang barengan dan bikin dapur kewalahan. Semua masuk satu layar antrean lengkap sama nomor pesanannya.',
    mulai: ['Ayam geprek 1 porsi', 'Rice bowl teriyaki 1 porsi', 'Es jeruk 1 gelas'],
    pakai: ['aplikasi'],
  },
  depot: {
    buka: 'Pelanggan datang isi ulang galon atau minta diantar ke rumah. Jumlah galon yang dibawa dan jaminannya ikut kecatat biar nggak hilang.',
    mulai: ['Isi ulang galon 1 galon', 'Tukar galon baru 1 galon', 'Air mineral gelas 1 dus'],
    pakai: ['langsung'],
  },
  laundry: {
    buka: 'Tumpukan cucian kiloan sering bikin lupa mana yang lagi dicuci atau siap diambil. Dari timbang berat, tahap kerjanya, sampai sisa bayarannya kecatat rapi.',
    mulai: ['Cuci kering setrika 1 kg', 'Cuci kering 1 kg', 'Setrika aja 1 kg'],
    pakai: ['titip'],
  },
  laundry_item: {
    buka: 'Jas, kebaya, atau bed cover butuh perhatian ekstra soal jenis kain dan noda awal. Semuanya kamu tulis waktu terima biar nggak ada komplain pas diambil.',
    mulai: ['Cuci jas 1 potong', 'Cuci bed cover 1 buah', 'Dry clean kebaya 1 potong'],
    pakai: ['titip'],
  },
  shoes: {
    buka: 'Sepatu suede atau tas kulit rawan bikin salah paham kalau lecet awalnya nggak ditulis. Catat bahannya di awal, lalu pantau tiap tahap sampai siap diambil.',
    mulai: ['Fast clean 1 pasang', 'Deep clean 1 pasang', 'Cuci tas kulit 1 buah'],
    pakai: ['titip'],
  },
  tailor: {
    buka: 'Kertas ukuran badan pelanggan suka nyelip pas lagi banyak pesanan jahitan. Simpan ukuran, bagian yang diubah, dan jadwal jadinya biar tinggal cek sebelum fitting.',
    mulai: ['Potong celana 1 potong', 'Jahit kemeja 1 potong', 'Ganti resleting 1 potong'],
    pakai: ['titip'],
  },
  print: {
    buka: 'Orderan cetak datang susul-menyusul dengan ukuran dan finishing beda-beda. Setiap cetakan masuk antrean jelas, jadi kamu tahu mana yang lagi dicetak dan mana yang siap.',
    mulai: ['Fotokopi A4 1 lembar', 'Cetak warna A4 1 lembar', 'Jilid lakban 1 buah'],
    pakai: ['tunggu'],
  },
  wash: {
    buka: 'Saat jam ramai, motor dan mobil yang antre cuci bisa numpuk barengan. Catat nomor polisinya begitu masuk, terus geser tahapnya sampai selesai dan dibayar.',
    mulai: ['Cuci motor 1 unit', 'Cuci mobil 1 unit', 'Vakum dalam 1 unit'],
    pakai: ['tunggu'],
  },
  barber: {
    buka: 'Pelanggan pangkas biasanya langsung datang dan duduk nunggu giliran. Kasih nomor antrean, panggil ke kursi yang kosong, terus terima bayarannya begitu selesai potong.',
    mulai: ['Potong rambut 1 kali', 'Cukur jenggot 1 kali', 'Potong dan keramas 1 kali'],
    pakai: ['antre'],
  },
  salon: {
    buka: 'Perawatan rambut atau wajah makan waktu lama dan sering minta terapis tertentu. Atur jadwal per petugas di satu layar biar jamnya nggak pernah bentrok.',
    mulai: ['Creambath 1 kali', 'Potong dan blow 1 kali', 'Facial wajah 1 kali'],
    pakai: ['janji'],
  },
  studio: {
    buka: 'Ruang studio dipakai bergantian tiap jam, jadi salah catat waktu bisa bikin dua rombongan bentrok. Jam booking, durasi, sampai uang mukanya kecatat jelas di sini.',
    mulai: ['Sewa ruang 1 jam', 'Foto keluarga 1 sesi', 'Pas foto 1 sesi'],
    pakai: ['bayar-awal'],
  },
  sport: {
    buka: 'Booking lapangan lewat chat sering bikin jadwal sore hari dobel atau lupa siapa yang belum lunas. Semua jam main dan sisa bayarnya kelihatan di kalender.',
    mulai: ['Sewa lapangan 1 jam', 'Sewa raket 1 pasang', 'Bola atau kok 1 tabung'],
    pakai: ['bayar-awal'],
  },
  groom: {
    buka: 'Tiap hewan punya ukuran dan kebutuhan perawatan beda, jadi waktunya perlu dijadwalkan dulu. Catat jam datangnya, tandai saat mulai dirawat, lalu terima bayarannya pas pulang.',
    mulai: ['Mandi sehat 1 ekor', 'Grooming jamur 1 ekor', 'Potong kuku 1 ekor'],
    pakai: ['dititip'],
  },
  course: {
    buka: 'Ngurus kelas rutin paling repot pas hitung sisa kursi dan sisa pertemuan tiap murid. Bikin jadwal kelasnya sekali, daftarin peserta, terus absen tiap pertemuan.',
    mulai: ['Paket 8 pertemuan', 'Paket 12 pertemuan', 'Kelas privat 1 sesi'],
    pakai: ['kelas'],
  },
  moto: {
    buka: 'Pelanggan bengkel motor sering datang buat ganti oli atau servis ringan sambil ditunggu. Catat pelat nomor, suku cadang yang dipakai, sampai garansinya di satu lembar.',
    mulai: ['Ganti oli 1 kali', 'Servis ringan 1 kali', 'Oli mesin 0,8 liter 1 botol'],
    pakai: ['cepat'],
  },
  car: {
    buka: 'Perbaikan mobil biayanya sering besar, jadi pemilik harus setuju dulu sebelum bongkar. Hasil cek, rincian suku cadang, sampai bukti persetujuannya tersimpan rapi per pelat nomor.',
    mulai: ['Tune up mesin 1 kali', 'Ganti kampas rem 1 set', 'Servis AC mobil 1 kali'],
    pakai: ['cek'],
  },
  phone: {
    buka: 'HP yang masuk servis rawan bikin salah paham soal kondisi layar atau barang titipannya. Catat tipe HP, cek awal, dan persetujuan biayanya sebelum kamu bongkar.',
    mulai: ['Ganti layar LCD 1 unit', 'Ganti baterai HP 1 unit', 'Servis konektor cas 1 kali'],
    pakai: ['cek'],
  },
  computer: {
    buka: 'Servis laptop punya risiko besar kalau data penting ikut kehapus atau charger ketuker. Izin hapus data, kelengkapan yang dititip, dan hasil ceknya kecatat dari awal.',
    mulai: ['Instal ulang sistem 1 kali', 'Bersih kipas dan pasta 1 kali', 'Ganti SSD laptop 1 unit'],
    pakai: ['cek'],
  },
  appliance: {
    buka: 'Teknisi AC dan kulkas keliling dari satu rumah ke rumah lain, jadi jadwal kunjungan suka keteteran. Jam datang, alamat rumah, cek kerusakan, sampai bayarnya rapi.',
    mulai: ['Cuci AC 1 PK 1 unit', 'Isi freon 1 kali', 'Ganti kapasitor 1 buah'],
    pakai: ['datang'],
  },
  vehicle: {
    buka: 'Unit kendaraan yang disewa jangan sampai bentrok tanggal atau balik dengan kelengkapan kurang. Cek jadwal tiap unit, kunci dan STNK, sampai jaminannya di satu tempat.',
    mulai: ['Sewa motor matik 1 hari', 'Sewa mobil MPV 1 hari', 'Sewa helm tambahan 1 hari'],
    pakai: ['sewa'],
  },
  camera: {
    buka: 'Satu kamera punya banyak kelengkapan kecil kayak baterai, charger, dan tutup lensa yang sering ketinggalan. Daftar cek keluar masuk dan uang jaminannya selalu kamu pantau.',
    mulai: ['Kamera mirrorless 1 hari', 'Lensa 50 mm 1 hari', 'Tripod 1 hari'],
    pakai: ['sewa'],
  },
  camp: {
    buka: 'Alat naik gunung biasanya balik kotor atau pasak tendanya kurang pas akhir pekan ramai. Tandai unit yang perlu dirawat dulu biar nggak kesewa sebelum bersih.',
    mulai: ['Tenda 4 orang 1 hari', 'Carrier 60 liter 1 hari', 'Kompor lipat 1 hari'],
    pakai: ['sewa'],
  },
  event: {
    buka: 'Menyiapkan tenda, kursi, dan sound buat beberapa acara sekaligus butuh jadwal antar pasang yang jelas. Tanggal acara, uang muka, sampai pelunasan habis bongkar kecatat semua.',
    mulai: ['Tenda 4x6 1 hari', 'Kursi lipat 1 paket', 'Sound system 1 hari'],
    pakai: ['acara'],
  },
  costume: {
    buka: 'Kebaya atau jas sewaan sering dipakai berdekatan jadwalnya dan perlu dicuci dulu habis balik. Ukuran, aksesori yang ikut dibawa, dan unit yang lagi dirawat kecatat semua.',
    mulai: ['Setelan kebaya 1 hari', 'Jas resmi 1 hari', 'Baju adat 1 hari'],
    pakai: ['sewa'],
  },
  grocery_wh: {
    buka: 'Warung langganan biasa ambil sembako banyak dengan bayar tempo dan harga grosir. Batas tagihan tiap toko, surat jalan, sampai jatuh temponya kecatat rapi di satu tempat.',
    mulai: ['Beras 1 karung 25 kg', 'Gula pasir 1 kg', 'Minyak goreng 1 dus'],
    pakai: ['kirim'],
  },
  drink: {
    buka: 'Kirim minuman kemasan ke warung sering ribet urusan krat dan botol kaca yang ikut keluar. Jumlah kiriman, wadah yang dibawa, dan tagihan temponya selalu kebaca.',
    mulai: ['Air mineral dus 1 dus', 'Teh botol 1 krat', 'Galon isi ulang 1 galon'],
    pakai: ['kirim'],
  },
  b2b: {
    buka: 'Kiriman rutin ke dapur restoran atau kafe harus tetap jalan meski salah satu merek lagi kosong. Tulis barang pengganti, jadwal kirim, dan nota jatuh temponya.',
    mulai: ['Tepung terigu 1 karung', 'Minyak goreng 1 jerigen', 'Biji kopi 1 kg'],
    pakai: ['kirim'],
  },
  distributor: {
    buka: 'Orderan yang dibawa beberapa sales dari banyak area rawan ketuker waktu dimuat ke mobil. Nama sales, area kiriman, sampai tagihan tiap toko kelihatan jelas.',
    mulai: ['Mi instan 1 dus', 'Kopi sachet 1 karton', 'Sabun cuci 1 karton'],
    pakai: ['kirim'],
  },
  bread: {
    buka: 'Sebelum mengadon ratusan roti, kamu perlu tahu tepung dan mentega di gudang cukup atau nggak. Rencana produksi, pemotongan bahan, hasil rusak, dan modal per bungkus kehitung rapi.',
    mulai: ['Roti tawar 1 bungkus', 'Roti cokelat 1 buah', 'Kue bolu 1 loyang'],
    pakai: ['stok'],
  },
  garment: {
    buka: 'Pesanan puluhan kaos seragam punya rincian ukuran beda-beda dan tenggat acara yang mepet. Ukuran per potong, uang muka, sampai sisa pelunasannya kecatat dari awal.',
    mulai: ['Kaos seragam 1 potong', 'Kemeja kerja 1 potong', 'Jaket tim 1 potong'],
    pakai: ['pesanan'],
  },
  craft: {
    buka: 'Bikin kerajinan tangan butuh banyak bahan kecil yang sering habis di tengah pengerjaan. Pantau pemakaian bahan, tahap rakit dan finishing, sampai barang jadi masuk stok.',
    mulai: ['Tas anyaman 1 buah', 'Lampu kayu 1 buah', 'Kotak tisu ukir 1 buah'],
    pakai: ['stok'],
  },
  bottle: {
    buka: 'Racikan sambal atau minuman botolan butuh takaran pas dan nomor produksi biar jelas dilacak. Tiap produksi yang selesai langsung nambah stok jualan lengkap sama modal per botolnya.',
    mulai: ['Sambal bawang 1 botol', 'Kopi literan 1 botol', 'Keripik pedas 1 bungkus'],
    pakai: ['stok'],
  },
  design: {
    buka: 'Klien desain sering minta revisi berkali-kali sementara uang muka dan termin akhirnya belum jelas. Penawaran, jatah revisi, progres tugas, sampai tagihan tiap termin kecatat rapi.',
    mulai: ['Desain logo 1 proyek', 'Konten media sosial 1 paket', 'Desain kemasan 1 proyek'],
    pakai: ['penawaran'],
  },
  webdev: {
    buka: 'Proyek pembuatan website jalan berminggu-minggu dengan banyak tahap dan pembayaran bertahap. Kamu bisa pantau desain, uji coba, serah terima, sampai sisa tagihan terminnya.',
    mulai: ['Website profil usaha 1 proyek', 'Toko online 1 proyek', 'Perawatan bulanan 1 bulan'],
    pakai: ['penawaran'],
  },
  photo: {
    buka: 'Jadwal liputan acara rawan bentrok dan hasil edit foto sering diminta sebelum lunas. Kunci tanggal pakai uang muka, pantau proses edit, lalu lunasi sebelum kirim hasil.',
    mulai: ['Paket liputan akad 1 paket', 'Foto wisuda 1 paket', 'Dokumentasi acara 1 jam'],
    pakai: ['acara'],
  },
  clean: {
    buka: 'Tim bersih-bersih pindah dari satu rumah ke rumah lain dengan luas ruangan berbeda. Catat alamat, jam datang, centang cek bareng sampai foto bukti, lalu terima bayarannya.',
    mulai: ['Bersih rumah rutin 1 kali', 'Cuci sofa 1 unit', 'Bersih pasca renovasi 1 m²'],
    pakai: ['datang'],
  },
  consult: {
    buka: 'Jadwal sesi konsultasi online atau tatap muka perlu persiapan bahan dan ringkasan setelah pertemuan. Catat waktu sesi, centang ringkasannya, lalu tagih biayanya waktu selesai.',
    mulai: ['Konsultasi bisnis 1 jam', 'Review keuangan 1 sesi', 'Pendampingan usaha 1 sesi'],
    pakai: ['sesi'],
  },
  pulsa: {
    buka: 'Salah ketik satu angka nomor HP bikin rugi karena nggak bisa ditarik lagi. Baca ulang nomornya, terima uang dulu, lalu simpan referensi pemasok buat bukti.',
    mulai: ['Pulsa 50 ribu 1 kali', 'Kuota 10 GB 1 kali', 'Token listrik 100 ribu 1 kali'],
    pakai: ['isi'],
  },
  voucher: {
    buka: 'Jualan voucher game atau streaming rawan lupa siapa yang udah bayar dan berapa kodenya. Terima uangnya dulu, lalu catat jumlah kode yang kamu kasih dari pemasok.',
    mulai: ['Voucher game 50 ribu', 'Voucher game 100 ribu', 'Voucher streaming 1 bulan'],
    pakai: ['voucher'],
  },
};

/** Cuma fitur tambahan yang benar-benar dijual. Harganya diambil dari server, jangan ditulis di sini. */
export const TAMBAHAN: PanduanTambahan[] = [
  {
    kunci: 'toko-online', sku: 'storefront', judul: 'Toko online', ringkas: 'Pembeli bisa pesan dan chat langsung dari tokomu.',
    cocok: 'Cocok kalau pembelimu sering nanya barang lewat WA, atau kamu mau terima pesanan dari luar.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Fitur tambahan**.', laptop: 'Pilih **Fitur tambahan** di menu kiri.', gambar: 'menu' },
      { teks: 'Pilih **Katalog dan pesanan online**.', gambar: 'pilih' },
      { teks: 'Lihat contohnya dulu. Cocok? Tekan **Lanjut beli**.', gambar: 'contoh' },
      { teks: 'Cek harganya, terus tekan **Lanjut bayar**.', gambar: 'bayar' },
    ],
    sesudah: [
      { teks: 'Buka menu **Toko online**, terus pilih rupa tokomu.', gambar: 'rupa' },
      { teks: 'Pilih barang yang mau ditampilin, terus tekan **Terbitkan**.', gambar: 'terbit' },
      { teks: 'Tunggu tim kami cek dulu. Nanti kamu dikabari kalau tokonya udah tampil.' },
    ],
    habis: 'Tokomu tetap bisa dilihat, tapi pesanan dan chat baru berhenti masuk. Catatan pesanan lamamu nggak hilang.',
    tahu: 'Masih masa coba? Paketnya ikut dibayar, karena fitur tambahan butuh paket yang aktif.',
  },
  {
    kunci: 'tambahan-staf', sku: 'staff5', judul: 'Tambahan staf', ringkas: 'Tambah lima akun karyawan tanpa harus pindah ke paket lebih besar.',
    cocok: 'Cocok kalau kasir atau pegawaimu makin banyak, tapi fitur paket sekarang masih cukup buat usahamu.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Fitur tambahan**.', laptop: 'Pilih **Fitur tambahan** di menu kiri.', gambar: 'menu' },
      { teks: 'Pilih **Tambahan 5 staf** di bagian Karyawan dan cabang.', gambar: 'pilih' },
      { teks: 'Cek rinciannya dulu. Cocok? Tekan **Lanjut beli**.', gambar: 'contoh' },
      { teks: 'Cek totalnya, terus tekan **Lanjut bayar**.', gambar: 'bayar' },
    ],
    sesudah: [
      { teks: 'Buka menu **Karyawan dan akses**, terus tekan **Tambah** buat daftarin pegawai baru.', gambar: 'tambah' },
      { teks: 'Isi **Namanya** sama **Nomor WA** yang dia pakai.', gambar: 'isi' },
      { teks: 'Pilih kerjanya sebagai apa dan di cabang mana, terus tekan **Tambah**.', gambar: 'simpan' },
      { teks: 'Cek masa aktif tambahannya kapan aja di tab Punyaku pada menu Fitur tambahan.' },
    ],
    habis: 'Pemilik pilih siapa yang tetap aktif. Riwayat kerja pegawai lain nggak dihapus.',
    tahu: 'Masih masa coba? Paketnya ikut dibayar, karena fitur tambahan butuh paket yang aktif.',
  },
  {
    kunci: 'tambahan-cabang', sku: 'outlet1', judul: 'Tambahan cabang', ringkas: 'Buka satu cabang lagi di paket mana pun tanpa harus naik paket.',
    cocok: 'Cocok kalau kamu baru buka lokasi kedua atau ketiga dan cuma butuh tambahan jatah cabang.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Fitur tambahan**.', laptop: 'Pilih **Fitur tambahan** di menu kiri.', gambar: 'menu' },
      { teks: 'Pilih **Tambahan 1 cabang** di bagian Karyawan dan cabang.', gambar: 'pilih' },
      { teks: 'Cek rinciannya dulu. Cocok? Tekan **Lanjut beli**.', gambar: 'contoh' },
      { teks: 'Cek totalnya, terus tekan **Lanjut bayar**.', gambar: 'bayar' },
    ],
    sesudah: [
      { teks: 'Buka menu **Cabang dan perangkat**, terus tekan **Tambah cabang**.', gambar: 'tambah' },
      { teks: 'Isi **Nama cabangnya** dan pilih salin daftar jualan atau kosong, lalu tekan **Tambah cabang**.', gambar: 'isi' },
      { teks: 'Atur jam buka atau perangkat tiap cabang kapan aja lewat tombol Jam dan perangkat.' },
    ],
    habis: 'Cabang yang paling baru cuma bisa dilihat dulu. Semua datanya tetap utuh.',
    tahu: 'Masih masa coba? Paketnya ikut dibayar, karena fitur tambahan butuh paket yang aktif.',
  },
  {
    kunci: 'desain-nota', sku: 'brand_receipt', judul: 'Desain nota premium', ringkas: 'Pasang logo, tagline, sosmed, dan pilih gaya nota buat usahamu.',
    cocok: 'Cocok kalau kamu pengin nota cetak dan nota digital kelihatan rapi dengan ciri khas tokomu.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Fitur tambahan**.', laptop: 'Pilih **Fitur tambahan** di menu kiri.', gambar: 'menu' },
      { teks: 'Pilih **Desain nota premium** di bagian Nota.', gambar: 'pilih' },
      { teks: 'Lihat contohnya dulu. Cocok? Tekan **Lanjut beli**.', gambar: 'contoh' },
      { teks: 'Cek rincian sekali bayarnya, lalu tekan **Lanjut bayar**.', gambar: 'bayar' },
    ],
    sesudah: [
      { teks: 'Buka menu **Pengaturan**, terus tekan **Atur nota** di bagian Profil usaha.', gambar: 'atur' },
      { teks: 'Pasang logomu, terus isi **Tagline** sama akun sosmednya.', gambar: 'hias' },
      { teks: 'Pilih **Gaya nota** yang kamu suka.', gambar: 'gaya' },
      { teks: 'Cek contohnya. Udah pas? Tekan **Simpan**.', gambar: 'simpan' },
    ],
    habis: 'Sekali beli, tetap jadi punyamu terus selama usahanya ada.',
    tahu: 'Kamu bisa coba dulu pilih gaya nota di Pengaturan sebelum beli buat lihat tampilannya.',
  },
  {
    kunci: 'bantuan-atur-usaha', sku: 'setup', judul: 'Bantuan atur usaha', ringkas: 'Ditemani tim kami sampai 60 menit buat beresin pengaturan awal usahamu.',
    cocok: 'Cocok kalau kamu baru mulai dan pengin dibantu nyiapin daftar barang, stok, sampai kasir.',
    langkah: [
      { teks: 'Tekan **Lainnya**, terus pilih **Fitur tambahan**.', laptop: 'Pilih **Fitur tambahan** di menu kiri.', gambar: 'menu' },
      { teks: 'Pilih **Bantuan atur usaha** di bagian Dibantu tim kami.', gambar: 'pilih' },
      { teks: 'Cek rincian sesinya dulu. Cocok? Tekan **Lanjut beli**.', gambar: 'contoh' },
      { teks: 'Cek totalnya, terus tekan **Lanjut bayar**.', gambar: 'bayar' },
    ],
    sesudah: [
      { teks: 'Buka menu **Bantuan**, lalu tekan obrolan **Bantuan atur usaha** yang muncul di bawah.', gambar: 'tiket' },
      { teks: 'Pilih tiga waktu yang kamu bisa, terus tekan **Kirim jadwal**.', gambar: 'jadwal' },
      { teks: 'Tunggu tim kami ambil satu jadwalnya, lalu siapkan daftar barang dan harganya sebelum sesi mulai.' },
    ],
    habis: 'Sesudah sesi selesai, tiketnya ditutup dan akses pendamping dari tim kami langsung dicabut.',
    tahu: 'Mau ganti jadwal? Kamu bisa ganti gratis satu kali sebelum sesi dimulai.',
  },
];
