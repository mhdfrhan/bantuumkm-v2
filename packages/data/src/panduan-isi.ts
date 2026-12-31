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
  ],
};

/** Pembuka tiap jenis usaha. */
export const KHAS: Record<string, Khas> = {
  kelontong: {
    buka: 'Catat jualan, stok, dan bon tetangga di satu tempat. Mau jual per bungkus, per dus, atau per kilo, semuanya bisa.',
    mulai: ['Beras 1 kg', 'Mi goreng 1 bungkus', 'Kopi sachet 1 renceng'],
    pakai: ['jual'],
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
];
