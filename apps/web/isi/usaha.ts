import { kategoriTampil } from '@bantu/data/sembunyi';
import type { NamaGambar } from '@bantu/ui/components/gambar';
import { DARI_SERVER } from './setelan';

/* Sepuluh kelompok, alur, dan menunya mengikuti docs/blueprint-v2/KATEGORI.md dan contracts/peta-usaha.json. */
const COBA = DARI_SERVER ? 'Udah bisa dipakai sekarang.' : 'Udah bisa kamu coba. Datanya cuma tersimpan di browsermu.';

export type Usaha = {
  kunci: string; gambar: NamaGambar; warna: 'mint' | 'krem' | 'peach' | 'biru'; tahap: string;
  singkat: string; nama: string; ringkas: string; menu: [string, string][];
  lengkap: { nama: string; ringkas: string; langkah: string[]; tambah: string };
};

/** Kelompok yang disembunyiin tim dari admin ikut hilang di sini. */
export const usahaTampil = () => USAHA.filter((u) => kategoriTampil(u.kunci));
const USAHA: Usaha[] = [
  {
    kunci: 'retail', gambar: 'toko', warna: 'mint', tahap: COBA, singkat: 'Toko', nama: 'Toko & retail', ringkas: 'Jual per bungkus, per kilo, atau per ukuran? Bisa semua.',
    menu: [['Jual', 'Belanjaan sama kembalian langsung kehitung.'], ['Stok barang', 'Tahu duluan barang mana yang mau habis.'], ['Kas', 'Uang di laci dicocokin tiap tutup.']],
    lengkap: { nama: 'Toko & retail', ringkas: 'Dari kelontong, toko baju, sampai toko elektronik.', langkah: ['Pilih barang dan jumlahnya', 'Terima bayaran, kasih nota', 'Stok berkurang sendiri'], tambah: 'jual per kilo, ukuran dan warna, nomor seri, dan tanggal kedaluwarsa.' },
  },
  {
    kunci: 'fnb', gambar: 'kopi', warna: 'peach', tahap: COBA, singkat: 'Makanan', nama: 'Makanan & minuman', ringkas: 'Pesanan dicatat di depan, dapur langsung tahu.',
    menu: [['Pesanan', 'Makan di tempat atau bungkus, bebas.'], ['Dapur', 'Pesanan masuk berurutan, nggak ketuker.'], ['Kas', 'Bayar di depan atau belakangan, tetap kecatat.']],
    lengkap: { nama: 'Makanan & minuman', ringkas: 'Rumah makan, kafe, minuman, sampai katering.', langkah: ['Catat pesanannya', 'Dapur menyiapkan', 'Serahin, terus tutup pesanannya'], tambah: 'nomor meja, hitung bahan menu, dan alamat antar.' },
  },
  {
    kunci: 'work', gambar: 'cuci', warna: 'biru', tahap: COBA, singkat: 'Laundry', nama: 'Laundry & pekerjaan', ringkas: 'Cucian siapa, udah sampai mana, udah bayar belum.',
    menu: [['Pesanan', 'Timbang, catat, terus kasih tahu biayanya.'], ['Proses', 'Dari dikerjain sampai diperiksa, kelihatan semua.'], ['Siap diambil', 'Tahu mana yang masih nunggu pemiliknya.']],
    lengkap: { nama: 'Laundry & pekerjaan', ringkas: 'Laundry, cuci sepatu, jahit, sampai percetakan.', langkah: ['Terima barang, hitung biayanya', 'Kerjain, terus periksa', 'Kabarin, serahin, lunas'], tambah: 'uang muka, tanggal selesai, dan alamat antar.' },
  },
  {
    kunci: 'booking', gambar: 'gunting', warna: 'krem', tahap: COBA, singkat: 'Jadwal', nama: 'Jadwal & perawatan', ringkas: 'Jadwal rapi, pelanggan nggak bentrok.',
    menu: [['Jadwal', 'Jam berapa dan siapa yang pegang.'], ['Antrean', 'Tahu siapa giliran berikutnya.'], ['Layanan', 'Daftar layanan dan harganya.']],
    lengkap: { nama: 'Jadwal & perawatan', ringkas: 'Barbershop, salon, studio foto, sampai les.', langkah: ['Pilih layanan dan jamnya', 'Pelanggan datang, layani', 'Selesai, terima bayaran'], tambah: 'pilih pegawai, pesan ruangan, dan nomor antrean.' },
  },
  {
    kunci: 'repair', gambar: 'servis', warna: 'biru', tahap: COBA, singkat: 'Servis', nama: 'Servis & bengkel', ringkas: 'Barang masuk, dicek, dibenerin, terus diambil.',
    menu: [['Pekerjaan', 'Catat barang dan keluhannya.'], ['Suku cadang', 'Stoknya berkurang pas dipakai.'], ['Riwayat', 'Nota dan bayarannya gampang dicari.']],
    lengkap: { nama: 'Servis & bengkel', ringkas: 'Servis HP, elektronik, motor, mobil, sampai AC.', langkah: ['Barang masuk dan dicek', 'Pelanggan setuju sama biayanya', 'Kerjain, periksa, terus serahin'], tambah: 'persetujuan biaya, suku cadang, dan garansi.' },
  },
  {
    kunci: 'rental', gambar: 'kamera', warna: 'krem', tahap: COBA, singkat: 'Rental', nama: 'Rental & penyewaan', ringkas: 'Tahu mana yang kosong dan mana yang belum balik.',
    menu: [['Kalender', 'Tanggal yang bentrok langsung ketahuan.'], ['Keluar', 'Yang lagi dibawa penyewa.'], ['Kembali', 'Cek dulu, baru beresin tagihannya.']],
    lengkap: { nama: 'Rental & penyewaan', ringkas: 'Kendaraan, kamera, kostum, sampai alat pesta.', langkah: ['Cek tanggal yang kosong', 'Catat sewa dan jaminannya', 'Cek barang pas balik'], tambah: 'uang jaminan, lama sewa, dan cek kondisi.' },
  },
  {
    kunci: 'wholesale', gambar: 'truk', warna: 'mint', tahap: COBA, singkat: 'Grosir', nama: 'Grosir & distribusi', ringkas: 'Beli banyak, harganya beda dong.',
    menu: [['Pesanan', 'Dari pesanan masuk sampai dikirim.'], ['Gudang', 'Tahu sisa barang sebelum janji ke pembeli.'], ['Tagihan', 'Siapa yang belum bayar.']],
    lengkap: { nama: 'Grosir & distribusi', ringkas: 'Agen, grosir, sampai distributor.', langkah: ['Terima pesanan', 'Siapin di gudang, terus kirim', 'Tagih sampai lunas'], tambah: 'harga grosir, kirim sebagian, dan bayar nanti.' },
  },
  {
    kunci: 'production', gambar: 'roti', warna: 'peach', tahap: COBA, singkat: 'Produksi', nama: 'Produksi & pabrik kecil', ringkas: 'Dari bahan mentah sampai jadi barang jualan.',
    menu: [['Produksi', 'Lagi bikin apa, sampai tahap mana.'], ['Bahan', 'Berkurang sesuai resepnya.'], ['Hasil', 'Yang jadi langsung masuk stok.']],
    lengkap: { nama: 'Produksi & pabrik kecil', ringkas: 'Roti, camilan, baju, sampai kerajinan.', langkah: ['Cek bahannya cukup', 'Kerjain, terus periksa hasilnya', 'Barang jadi masuk stok'], tambah: 'resep, nomor produksi, dan catatan barang rusak.' },
  },
  {
    kunci: 'project', gambar: 'laptop', warna: 'biru', tahap: COBA, singkat: 'Proyek', nama: 'Proyek & jasa kreatif', ringkas: 'Desain, foto, dan kerjaan lain yang dibayar per proyek.',
    menu: [['Proyek', 'Cek mana yang lagi dikerjain.'], ['Tugas', 'Dari bikin sampai pelanggan setuju.'], ['Tagihan', 'Bisa dibayar bertahap.']],
    lengkap: { nama: 'Proyek & jasa kreatif', ringkas: 'Desain, konten, acara, sampai renovasi.', langkah: ['Sepakati kerjaan dan biayanya', 'Kerjain, terus minta persetujuan', 'Serahin dan lunasi'], tambah: 'penawaran, bayar bertahap, dan batas revisi.' },
  },
  {
    kunci: 'digital', gambar: 'koin', warna: 'krem', tahap: COBA, singkat: 'Digital', nama: 'Produk digital & konter', ringkas: 'Pulsa, token, sampai voucher, statusnya jelas.',
    menu: [['Pesanan', 'Cek nomor tujuan sebelum dibayar.'], ['Diproses', 'Mana yang masih nunggu pemasok.'], ['Riwayat', 'Pelanggan nanya? Tinggal cari notanya.']],
    lengkap: { nama: 'Produk digital & konter', ringkas: 'Konter pulsa, token listrik, voucher, sampai tiket.', langkah: ['Catat produk dan tujuannya', 'Terima bayaran, terus proses', 'Pastiin berhasil, kasih bukti'], tambah: 'nomor tujuan, kode voucher, dan nomor pemasok.' },
  },
];
