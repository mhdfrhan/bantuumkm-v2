/**
 * Alur usaha yang bisa dipilih pemilik. Rinciannya di docs/rancangan/alur-usaha.md.
 *
 * Tiap alur adalah potongan urut dari tahap kategorinya, jadi aturan stok, uang, dan laporan tidak perlu disusun ulang.
 * Alur cuma boleh menambah syarat bayar, tidak pernah melonggarkan yang sudah ada.
 * Kerjaan menyimpan alurnya sendiri. Yang lama tidak ikut berubah waktu pemilik mengganti alurnya.
 */
import { ISIAN_ALUR, PESANAN_APP, type KolomKhas } from './khas';
import { alurModul } from './peta';
import type { Bisnis, Kerjaan, Pola } from './tipe';
import { awalHari, hariIniTeks } from './waktu';

export interface Alur {
  kunci: string; pola: string; nama: string;
  /** Nama pendek untuk pilihan di formulir. */ singkat: string;
  /** Yang dibaca pemilik. Tanda * di depan berarti di situ uangnya diterima. */ urutan: string[];
  bayar: string;
  /** Papan tempat kerjaannya jalan. null berarti beres di kasir. */ papan: string | null;
  /** Tahap kategori yang tidak dipakai alur ini. */ lewati?: string[];
  /** Harus lunas sebelum masuk tahap ini. */ lunas?: string;
  /** Harus ada uang mukanya sebelum masuk tahap ini. */ muka?: string;
  /** Harganya harus sudah diisi sebelum masuk tahap ini. */ harga?: string;
  /** Tahap ini cuma bisa dimasuki sengaja, karena berarti pelanggannya setuju. */ setuju?: string;
  /** Fitur yang ikut nyala. */ modul?: string[];
  /** Kolom rincian yang harus diisi, dengan pesannya. */ wajib?: Record<string, string>;
  isian?: KolomKhas[];
  /** Tanggal yang harus diisi, dengan pertanyaannya. */ kapan?: { kolom: 'mulai' | 'tenggat'; label: string };
  /** Tanpa alamat berarti diambil sendiri, jadi tidak lewat tahap kirim. */ ambil?: boolean;
  /** Dicatat dari antrean, bukan dari formulir janji. */ langsung?: boolean;
  /** Pembeli atau kurir yang ambil sendiri, jadi nggak diantar ke meja. */ diambil?: boolean;
  /** Ditagih sekali sebulan lewat tab Langganan, bukan dicatat satu-satu. */ bulanan?: boolean;
  /** Barangnya dibawa dulu, notanya lahir waktu dicek. */ bawa?: 'sales' | 'warung';
  /** Bahannya milik pelanggan, jadi sisanya harus dihitung sebelum selesai. */ titipan?: boolean;
  /** Buat peserta kelas, jadi dicatatnya dari kelasnya. */ kelas?: boolean;
  /** Beberapa kali datang: jatah dan masa berlakunya disimpan, jam datangnya diisi belakangan. */ paket?: boolean;
  /** Fitur tambahan yang harus dipunya buat nyatet yang baru. Yang lama tetap dilayani. */ tambahan?: string;
  /** Ada sopir yang ikut, jadi tanpa jaminan. */ sopir?: boolean;
}

const ANTAR = { modul: ['kirim'], ambil: true };
const ALAMAT = { kirim: 'Isi dulu alamatnya.' };
const DAFTAR: Alur[] = [
  { kunci: 'T1', pola: 'retail', nama: 'Pilih, bayar, bawa', singkat: 'Langsung', urutan: ['Pembeli pilih barang', 'Kasir hitung', '*Bayar', 'Barang dibawa'], bayar: 'Bayar di kasir', papan: null },
  { kunci: 'T2', pola: 'retail', nama: 'Dilayani dulu, bayar di kasir', singkat: 'Dilayani dulu', urutan: ['Pelayan bantu pilih', 'Catatannya masuk ke kasir', '*Bayar di kasir', 'Barang diserahin'], bayar: 'Bayar di kasir', papan: null },
  { kunci: 'T3', pola: 'retail', nama: 'Pesan dulu, diambil atau diantar', singkat: 'Ambil atau antar', urutan: ['Pesanan masuk', 'Barang disiapin', 'Diambil atau diantar', '*Lunas, beres'], bayar: 'Boleh uang muka, lunas waktu sampai', papan: 'pesanan', lunas: 'Selesai', ...ANTAR },
  { kunci: 'T4', pola: 'retail', nama: 'Pesanan marketplace', singkat: 'Marketplace', urutan: ['Nomor pesanan dicatat', 'Barang dikemas', 'Dikirim', 'Sampai', '*Uangnya cair'], bayar: 'Lewat marketplace', papan: 'pesanan', lunas: 'Selesai', wajib: { [PESANAN_APP]: 'Isi dulu nomor pesanannya.' }, modul: ['kirim'] },

  { kunci: 'M1', pola: 'fnb', nama: 'Bayar dulu, diantar ke meja', singkat: 'Diantar ke meja', urutan: ['Pesan di kasir', '*Bayar', 'Dapat nomor meja', 'Dibikin', 'Diantar ke meja'], bayar: 'Bayar di awal', papan: 'dapur', lunas: 'Siapkan', modul: ['meja'], wajib: { meja: 'Kasih nomor mejanya dulu.' } },
  { kunci: 'M2', pola: 'fnb', nama: 'Bayar dulu, ambil sendiri', singkat: 'Ambil sendiri', urutan: ['Pesan di kasir', '*Bayar', 'Dapat nomor antrean', 'Dibikin', 'Dipanggil, terus diambil'], bayar: 'Bayar di awal', papan: 'dapur', lunas: 'Siapkan', diambil: true },
  { kunci: 'M3', pola: 'fnb', nama: 'Makan dulu, bayar di akhir', singkat: 'Makan dulu', urutan: ['Pilih meja', 'Pesan', 'Dimasak dan diantar', 'Boleh nambah', '*Bayar', 'Meja kosong lagi'], bayar: 'Bayar di akhir', papan: 'dapur', modul: ['meja'] },
  { kunci: 'M4', pola: 'fnb', nama: 'Pilih, bayar, langsung dibawa', singkat: 'Langsung dibawa', urutan: ['Pembeli pilih', 'Kasir hitung', '*Bayar', 'Dibawa'], bayar: 'Bayar langsung', papan: null },
  { kunci: 'M5', pola: 'fnb', nama: 'Pesan buat tanggal tertentu', singkat: 'Buat tanggal tertentu', urutan: ['Pesan jumlah dan tanggalnya', '*Uang muka', 'Belanja dan masak', 'Diambil atau diantar', '*Lunasi'], bayar: 'Uang muka, terus dilunasi', papan: 'pesanan', muka: 'Dikemas', lunas: 'Selesai', kapan: { kolom: 'tenggat', label: 'Buat kapan?' }, ...ANTAR },
  { kunci: 'M6', pola: 'fnb', nama: 'Pesanan aplikasi', singkat: 'Pesanan aplikasi', urutan: ['Pesanan masuk', 'Nomornya dicatat', 'Dibikin', 'Diambil kurir', '*Uangnya masuk'], bayar: 'Lewat aplikasi, atau langsung', papan: 'dapur', diambil: true },
  { kunci: 'M7', pola: 'fnb', nama: 'Isi atau tukar galon di tempat', singkat: 'Isi di tempat', urutan: ['Galon kosong datang', 'Diisi atau ditukar', '*Bayar', 'Dibawa'], bayar: 'Bayar langsung', papan: null },
  { kunci: 'M8', pola: 'fnb', nama: 'Galon diantar', singkat: 'Diantar', urutan: ['Pesan', 'Galon disiapin', 'Diantar', 'Galon kosong diambil', '*Bayar'], bayar: 'Bayar waktu diantar', papan: 'pesanan', lunas: 'Selesai', modul: ['kirim'], wajib: ALAMAT },

  { kunci: 'K1', pola: 'work', nama: 'Tinggal dulu, bayar waktu ambil', singkat: 'Bayar waktu ambil', urutan: ['Barang diterima', 'Biayanya dihitung', 'Dikerjain', 'Siap diambil', '*Bayar', 'Diserahin'], bayar: 'Bayar waktu ambil', papan: 'pekerjaan' },
  { kunci: 'K2', pola: 'work', nama: 'Tinggal dulu, bayar di awal', singkat: 'Bayar di awal', urutan: ['Barang diterima', 'Biayanya dihitung', '*Bayar', 'Dikerjain', 'Siap diambil', 'Diserahin'], bayar: 'Bayar di awal', papan: 'pekerjaan', harga: 'Kerjakan', lunas: 'Kerjakan' },
  { kunci: 'K3', pola: 'work', nama: 'Ditunggu sampai jadi', singkat: 'Ditunggu', urutan: ['Datang, masuk antrean', 'Dikerjain', '*Bayar', 'Beres'], bayar: 'Bayar di akhir', papan: 'pekerjaan', lewati: ['Hitung tarif', 'Konfirmasi', 'Periksa'] },
  { kunci: 'K4', pola: 'work', nama: 'Dijemput dan diantar', singkat: 'Jemput dan antar', urutan: ['Minta dijemput', 'Biayanya dihitung', 'Dikerjain', 'Diantar balik', '*Bayar'], bayar: 'Bayar waktu diantar', papan: 'pekerjaan', modul: ['kirim'], wajib: ALAMAT },
  { kunci: 'K5', pola: 'work', nama: 'Disetujui dulu baru dikerjain', singkat: 'Disetujui dulu', urutan: ['Pesan', 'Diukur atau dibikinin desain', 'Pelanggan setuju', '*Uang muka', 'Dikerjain dan dicoba', '*Lunasi, diserahin'], bayar: 'Uang muka, terus dilunasi', papan: 'pekerjaan', setuju: 'Konfirmasi', muka: 'Kerjakan', harga: 'Konfirmasi', modul: ['uang_muka'] },

  { kunci: 'J1', pola: 'booking', nama: 'Datang langsung, antre', singkat: 'Antre', urutan: ['Datang', 'Dapat nomor', 'Dipanggil', 'Dilayani', '*Bayar'], bayar: 'Bayar di akhir', papan: 'jadwal', lewati: ['Cari slot', 'Tahan sementara'], modul: ['antrean'], langsung: true },
  { kunci: 'J2', pola: 'booking', nama: 'Janji dulu, bayar setelah selesai', singkat: 'Bayar di akhir', urutan: ['Pilih jam', 'Dikonfirmasi', 'Datang', 'Dilayani', '*Bayar'], bayar: 'Bayar di akhir', papan: 'jadwal' },
  { kunci: 'J3', pola: 'booking', nama: 'Janji pakai uang muka', singkat: 'Pakai uang muka', urutan: ['Pilih jam', '*Uang muka', 'Jamnya kekunci', 'Datang dan dilayani', '*Lunasi'], bayar: 'Uang muka, terus dilunasi', papan: 'jadwal', muka: 'Konfirmasi' },
  { kunci: 'J4', pola: 'booking', nama: 'Bayar lunas dulu, baru pakai', singkat: 'Lunas di awal', urutan: ['Pilih jam', '*Bayar lunas', 'Jamnya kekunci', 'Datang dan pakai', 'Beres'], bayar: 'Bayar di awal', papan: 'jadwal', lunas: 'Konfirmasi' },
  { kunci: 'J5', pola: 'booking', nama: 'Dititip, terus dijemput', singkat: 'Dititip', urutan: ['Janji dulu', 'Datang, dititip', 'Dikerjain', 'Siap dijemput', '*Bayar', 'Diserahin'], bayar: 'Bayar waktu dijemput', papan: 'jadwal', lunas: 'Selesai' },
  { kunci: 'J6', pola: 'booking', nama: 'Paket beberapa kali datang', singkat: 'Paket kunjungan', urutan: ['Pilih paket', '*Bayar', 'Tiap datang jatahnya berkurang', 'Habis', 'Beli lagi'], bayar: 'Bayar di awal', papan: 'jadwal', lewati: ['Cari slot', 'Tahan sementara'], lunas: 'Konfirmasi', paket: true, isian: [ISIAN_ALUR.jatah, ISIAN_ALUR.sampai], wajib: { 'khas.jatah': 'Isi dulu berapa kali datangnya.', 'khas.sampai': 'Isi dulu berlaku sampai kapan.' } },
  { kunci: 'J7', pola: 'booking', nama: 'Kelas dengan jadwal tetap', singkat: 'Kelas', urutan: ['Daftar ke kelas', '*Bayar', 'Kursinya kekunci', 'Hadir tiap pertemuan', 'Paket selesai'], bayar: 'Bayar di awal', papan: 'jadwal', lunas: 'Konfirmasi', kelas: true },
  { kunci: 'J8', pola: 'booking', nama: 'Iuran tiap bulan', singkat: 'Iuran bulanan', urutan: ['Daftar', '*Tagihan bulan pertama', 'Ikut kelas', 'Bulan depan ditagih lagi', 'Berhenti kapan aja'], bayar: 'Bayar tiap bulan', papan: 'jadwal', lewati: ['Cari slot', 'Tahan sementara', 'Konfirmasi', 'Hadir'], bulanan: true },

  { kunci: 'B1', pola: 'repair', nama: 'Dicek, disetujui, baru dikerjain', singkat: 'Dicek dulu', urutan: ['Barang diterima', 'Dicek', 'Pelanggan setuju biayanya', 'Dikerjain dan dites', '*Bayar', 'Diserahin'], bayar: 'Bayar waktu ambil', papan: 'servis' },
  { kunci: 'B2', pola: 'repair', nama: 'Servis cepat, ditunggu', singkat: 'Servis cepat', urutan: ['Datang', 'Harga disetujui di tempat', 'Dikerjain', '*Bayar', 'Beres'], bayar: 'Bayar di akhir', papan: 'servis', lewati: ['Periksa', 'Ajukan biaya', 'Disetujui', 'Uji'], harga: 'Perbaiki' },
  { kunci: 'B3', pola: 'repair', nama: 'Teknisi datang ke rumah', singkat: 'Datang ke rumah', urutan: ['Pesan jadwal', 'Teknisi datang', 'Dicek', 'Pelanggan setuju biayanya', 'Diperbaiki', '*Bayar di tempat'], bayar: 'Bayar di tempat', papan: 'servis', wajib: { 'khas.alamat': 'Isi dulu alamatnya.' }, kapan: { kolom: 'mulai', label: 'Teknisi datang kapan?' } },

  { kunci: 'S1', pola: 'rental', nama: 'Pesan tanggal, terus ambil', singkat: 'Pesan dulu', urutan: ['Pesan tanggalnya', '*Bayar sewa dan jaminan', 'Dibawa', 'Dikembaliin', 'Dicek, jaminan balik'], bayar: 'Lunas sebelum dibawa', papan: 'sewa', lunas: 'Dipakai' },
  { kunci: 'S2', pola: 'rental', nama: 'Datang langsung sewa', singkat: 'Langsung', urutan: ['Datang', '*Bayar sewa dan jaminan', 'Langsung dibawa', 'Dikembaliin', 'Dicek, jaminan balik'], bayar: 'Bayar di awal', papan: 'sewa', lewati: ['Reservasi'], lunas: 'Dipakai' },
  { kunci: 'S3', pola: 'rental', nama: 'Diantar, dipasang, dibongkar', singkat: 'Antar dan pasang', urutan: ['Pesan tanggal acara', '*Uang muka', 'Diantar dan dipasang', 'Acara', 'Dibongkar dan dihitung', '*Lunasi'], bayar: 'Uang muka, terus dilunasi', papan: 'sewa', muka: 'Serah keluar', wajib: { 'khas.acara': 'Isi dulu alamat acaranya.' } },
  { kunci: 'S4', pola: 'rental', nama: 'Pakai sopir', singkat: 'Pakai sopir', urutan: ['Pesan tanggal dan tujuan', '*Uang muka', 'Sopir jemput', 'Dipakai', '*Lunasi'], bayar: 'Uang muka, terus dilunasi', papan: 'sewa', muka: 'Serah keluar', sopir: true, isian: [ISIAN_ALUR.tujuan], wajib: { 'khas.tujuan': 'Isi dulu tujuannya.', petugas: 'Pilih dulu sopirnya.' } },

  { kunci: 'G1', pola: 'wholesale', nama: 'Pesan, kirim, bayar tempo', singkat: 'Kirim, tempo', urutan: ['Pesanan masuk', 'Batas utang dicek', 'Barang disiapin', 'Dikirim dan diterima', '*Ditagih sampai lunas'], bayar: 'Bayar sesuai tempo', papan: 'pesanan' },
  { kunci: 'G2', pola: 'wholesale', nama: 'Ambil di gudang, bayar langsung', singkat: 'Ambil di gudang', urutan: ['Pesan di tempat', 'Barang disiapin', '*Bayar', 'Dibawa'], bayar: 'Bayar langsung', papan: 'pesanan', lewati: ['Periksa batas kredit', 'Kirim', 'Tagih'], lunas: 'Terima' },
  { kunci: 'G3', pola: 'wholesale', nama: 'Kiriman rutin', singkat: 'Kiriman rutin', urutan: ['Harinya udah tetap', 'Jumlahnya dipastiin', 'Ditimbang dan dikirim', '*Ditagih sesuai yang diterima'], bayar: 'Bayar sesuai tempo', papan: 'pesanan', isian: [ISIAN_ALUR.rutin], wajib: { 'khas.rutin': 'Isi dulu hari kirimnya.' } },
  { kunci: 'G4', pola: 'wholesale', nama: 'Sales ambil pesanan', singkat: 'Lewat sales', urutan: ['Sales datang ke toko', 'Pesanan dicatat', 'Dimuat per area', 'Dikirim', '*Ditagih per toko'], bayar: 'Bayar sesuai tempo', papan: 'pesanan', wajib: { 'khas.sales': 'Isi dulu nama salesnya.', 'khas.area': 'Isi dulu areanya.' } },
  { kunci: 'G5', pola: 'wholesale', nama: 'Sales bawa barang keliling', singkat: 'Dibawa sales', urutan: ['Barang dimuat', 'Dijual langsung di toko', 'Sisanya dihitung', '*Uangnya disetor'], bayar: 'Disetor waktu sales balik', papan: 'pesanan', bawa: 'sales' },

  { kunci: 'P1', pola: 'production', nama: 'Bikin buat stok', singkat: 'Buat stok', urutan: ['Rencana', 'Bahan dihitung', 'Dibikin', 'Hasilnya dicek', 'Masuk stok', '*Dijual'], bayar: 'Bayar waktu barangnya dijual', papan: 'produksi' },
  { kunci: 'P2', pola: 'production', nama: 'Bikin sesuai pesanan', singkat: 'Sesuai pesanan', urutan: ['Pesanan dan ukurannya', '*Uang muka', 'Dibikin', 'Hasilnya dicek', '*Lunasi', 'Diserahin'], bayar: 'Uang muka, terus dilunasi', papan: 'pesanan', muka: 'Dikemas', lunas: 'Selesai', kapan: { kolom: 'tenggat', label: 'Harus jadi kapan?' }, modul: ['produksi', 'kirim'], ambil: true },
  { kunci: 'P3', pola: 'production', nama: 'Bahan dari pelanggan', singkat: 'Bahan titipan', urutan: ['Bahan titipan diterima', 'Dihitung', 'Dikerjain', 'Sisa bahannya dicek', '*Bayar upah', 'Diserahin'], bayar: 'Upahnya aja, waktu diambil', papan: 'pesanan', harga: 'Dikemas', lunas: 'Selesai', kapan: { kolom: 'tenggat', label: 'Harus jadi kapan?' }, titipan: true, ...ANTAR },
  { kunci: 'P4', pola: 'production', nama: 'Titip jual ke warung', singkat: 'Titip jual', urutan: ['Barang dititip', 'Dicek berkala', '*Yang laku ditagih', 'Sisanya tetap atau diambil'], bayar: 'Setelah laku', papan: 'pesanan', bawa: 'warung' },

  { kunci: 'R1', pola: 'project', nama: 'Penawaran, terus bayar bertahap', singkat: 'Pakai penawaran', urutan: ['Permintaan', 'Penawaran', 'Sepakat', '*Uang muka', 'Dikerjain dan direvisi', '*Tagih sisanya'], bayar: 'Bayar bertahap', papan: 'proyek' },
  { kunci: 'R2', pola: 'project', nama: 'Harga tetap, langsung dikerjain', singkat: 'Harga tetap', urutan: ['Pilih layanan', '*Uang muka atau lunas', 'Dikerjain', 'Revisi sesuai jatah', 'Diserahin'], bayar: 'Bayar di awal, boleh dibagi dua', papan: 'proyek', lewati: ['Penawaran'], harga: 'Disepakati', muka: 'Kerjakan' },
  { kunci: 'R3', pola: 'project', nama: 'Paket buat tanggal acara', singkat: 'Paket acara', urutan: ['Pilih paket dan tanggal', '*Uang muka, tanggal kekunci', 'Acara', 'Pilih dan edit hasil', '*Lunasi', 'Hasil dikirim'], bayar: 'Uang muka, terus dilunasi', papan: 'proyek', lewati: ['Penawaran'], harga: 'Disepakati', muka: 'Disepakati', lunas: 'Serahkan', wajib: { 'khas.acara': 'Isi dulu tanggal acaranya.' } },
  { kunci: 'R4', pola: 'project', nama: 'Datang ke lokasi, sekali selesai', singkat: 'Datang ke lokasi', urutan: ['Pesan jadwal dan alamat', 'Tim datang', 'Dikerjain', 'Dicek bareng', '*Bayar'], bayar: 'Bayar setelah selesai', papan: 'proyek', lewati: ['Penawaran', 'Tinjau'], harga: 'Disepakati', wajib: { 'khas.alamat': 'Isi dulu alamatnya.' }, kapan: { kolom: 'mulai', label: 'Datang kapan?' } },
  { kunci: 'R5', pola: 'project', nama: 'Per sesi', singkat: 'Per sesi', urutan: ['Janji', 'Sesinya jalan', 'Ringkasan ditulis', '*Bayar'], bayar: 'Bayar di akhir', papan: 'proyek', lewati: ['Penawaran', 'Tinjau'], harga: 'Disepakati', kapan: { kolom: 'mulai', label: 'Sesinya kapan?' } },
  { kunci: 'R6', pola: 'project', nama: 'Langganan bulanan', singkat: 'Langganan', urutan: ['Sepakat isi dan harganya', '*Tagihan bulan pertama', 'Dikerjain tiap bulan', 'Bulan depan ditagih lagi', 'Berhenti kapan aja'], bayar: 'Bayar tiap bulan', papan: 'proyek', lewati: ['Penawaran', 'Disepakati', 'Kerjakan', 'Tinjau', 'Serahkan'], bulanan: true },

  { kunci: 'D1', pola: 'digital', nama: 'Bayar dulu, baru diproses', singkat: 'Isi ke nomor', urutan: ['Nomornya dicek', '*Bayar', 'Diproses', 'Hasilnya dicek', 'Beres'], bayar: 'Bayar di awal', papan: 'pesanan' },
  { kunci: 'D2', pola: 'digital', nama: 'Bayar dulu, dapat kode', singkat: 'Dapat kode', urutan: ['Pilih voucher', '*Bayar', 'Satu kode dikasih', 'Beres'], bayar: 'Bayar di awal', papan: 'pesanan', lewati: ['Verifikasi tujuan'] },
];

/** Alur yang cocok untuk tiap subkategori. Yang pertama jadi saran. */
const COCOK: Record<string, string> = {
  kelontong: 'T1 T3', minimarket: 'T1 T3', buah: 'T1 T3', kain: 'T1 T2', bangunan: 'T1 T2 T3', fashion: 'T1 T3', kosmetik: 'T1 T3', elektronik: 'T1 T2 T3', frozen: 'T1 T3', parfum: 'T1', petshop: 'T1 T3', pertanian: 'T1 T3', online: 'T4 T3',
  kafe: 'M1 M2 M3', restoran: 'M3 M1 M4', gerobak: 'M4 M2', bakery: 'M4 M5', katering: 'M5', cloud_kitchen: 'M6', depot: 'M7 M8',
  laundry: 'K1 K2 K4', laundry_item: 'K1 K2 K4', shoes: 'K1 K2 K4', print: 'K3 K5', tailor: 'K1 K3 K5', wash: 'K3 K1',
  barber: 'J1 J2 J3', salon: 'J2 J1 J3 J6', studio: 'J3 J4', sport: 'J4 J3', groom: 'J5', course: 'J7 J6 J8',
  moto: 'B2 B1', car: 'B1 B2', phone: 'B1 B2', computer: 'B1', appliance: 'B3 B1',
  vehicle: 'S1 S2 S4', camera: 'S1 S2', camp: 'S1 S2', event: 'S3 S1', costume: 'S1 S2',
  grocery_wh: 'G1 G2', drink: 'G1 G2', b2b: 'G3 G1', distributor: 'G4 G5 G1',
  bread: 'P1 P2 P4', garment: 'P2 P1 P3', craft: 'P1 P2', bottle: 'P1 P4',
  design: 'R1 R2', webdev: 'R1 R6', photo: 'R3', clean: 'R4 R1 R6', consult: 'R5 R1',
  pulsa: 'D1', voucher: 'D2',
};
const ALUR = new Map(DAFTAR.map((a) => [a.kunci, a]));
export const semuaAlur: readonly Alur[] = DAFTAR;
export const cariAlur = (kunci: string | null | undefined): Alur | undefined => (kunci ? ALUR.get(kunci) : undefined);
export const alurSub = (sub: string | null | undefined): Alur[] => (sub && COCOK[sub] ? COCOK[sub].split(' ').map((k) => ALUR.get(k)!) : []);

/** Pilihan yang dikirim layar, dirapikan: cuma yang cocok, tanpa kembar, urutannya tetap. null kalau tidak ada yang sah. */
export function rapikanAlur(sub: string, pilih: readonly string[] | null | undefined): string[] | null {
  const boleh = new Set(alurSub(sub).map((a) => a.kunci));
  const h = [...new Set(pilih ?? [])];
  return h.length && h.every((k) => boleh.has(k)) ? h : null;
}
type Punya = Pick<Bisnis, 'subkategori' | 'alur' | 'alur_cabang'>;
/** Alur di cabang ini. Yang pertama jadi alur utama. Kosong berarti usaha lama yang belum pernah memilih. */
export const alurCabang = (b: Punya, cabang: string): Alur[] => (rapikanAlur(b.subkategori, b.alur_cabang?.[cabang] ?? b.alur) ?? []).map((k) => ALUR.get(k)!);
export const alurPapan = (b: Punya, cabang: string, modul: string | null) => alurCabang(b, cabang).filter((a) => a.papan === modul);
/** Dicatat satu-satu di papan. Langganan dan barang bawaan punya catatannya sendiri. */
export const diPapan = (a: Alur) => !a.bulanan && !a.bawa;
/** Cara tagih bulanan atau cara bawa barang yang dipakai cabang ini. */
export const alurBulanan = (b: Punya, cabang: string, modul: string) => alurPapan(b, cabang, modul).find((a) => a.bulanan);
export const alurBawa = (b: Punya, cabang: string) => alurCabang(b, cabang).find((a) => a.bawa);
/** Alur buat kerjaan baru. Pilihan yang tidak dipakai cabangnya ditolak. undefined berarti memakai urutan lengkap kategorinya. */
export function alurBaru(b: Punya, cabang: string, modul: string, k: { alur?: string; kelas_id?: string | null; rincian?: Record<string, string> }): { ok: true; alur?: Alur } | { ok: false } {
  const semua = alurPapan(b, cabang, modul).filter((a) => diPapan(a) && !!a.kelas === !!k.kelas_id);
  /* Nomor antrean di cabang yang nggak pakai antrean nggak boleh jadi jalan memutar dari syarat bayarnya. */
  const antre = !!k.rincian?.antrean && semua.some((a) => a.langsung);
  const cocok = semua.filter((a) => !!a.langsung === antre);
  const alur = k.alur ? cocok.find((a) => a.kunci === k.alur) : cocok[0];
  return k.alur && !alur ? { ok: false } : { ok: true, alur };
}
/** Cara jualan yang bisa dipilih di kasir. Yang lewat papan Pesanan dicatat di sana. */
export const alurKasir = (b: Punya, cabang: string) => alurCabang(b, cabang).filter((a) => a.papan === null || a.papan === 'dapur');
/** Pesanan boleh dibikin sebelum dibayar. */
export const bolehBelakangan = (a: Alur | undefined) => !a || (a.papan === 'dapur' && a.lunas !== 'Siapkan');
/** Kolom yang cuma dipakai cara tertentu, misalnya alamat antar, nggak ditanya di cara yang lain. */
export const kolomAlur = (b: Punya, cabang: string, a: Alur | undefined, modul: string) => !a || !!a.modul?.includes(modul) || !alurCabang(b, cabang).some((x) => x.modul?.includes(modul));
/** Fitur yang harus nyala supaya alurnya jalan, di cabang mana pun. */
export const modulAlur = (daftar: readonly Alur[]) => [...new Set(daftar.flatMap((a) => [...(a.papan ? [a.papan] : []), ...(a.modul ?? [])]))];
export const alurSemuaCabang = (b: Punya & Pick<Bisnis, 'cabang'>) => [...new Set(b.cabang.flatMap((c) => alurCabang(b, c.id)))];

/** Paket beberapa kali datang, tanpa kelas. */
/** Harga paket kunjungan berlaku buat semua kedatangannya. Ditulis jelas supaya harga sekali datang nggak kejual jadi harga sepaket. */
export function jelasPaket(total: number, jatah: string, tulis: (n: number) => string): string {
  const n = /^\d{1,3}$/.test(jatah.trim()) ? Number(jatah) : 0;
  if (n < 2 || total <= 0) return 'Harganya buat semua kedatangan, bukan sekali datang.';
  return `${tulis(total)} ini buat ${n} kali datang, jadi sekali datang ${tulis(Math.floor(total / n))}. Kalau itu harga sekali datang, ganti jumlah layanannya jadi ${n}.`;
}
export const berpaket = (k: Pick<Kerjaan, 'alur'>) => !!cariAlur(k.alur)?.paket;
/** Alur kerjaan ini nggak punya tahap itu. */
export const tanpaTahap = (k: Pick<Kerjaan, 'alur'>, tahap: string) => !!cariAlur(k.alur)?.lewati?.includes(tahap);
export const SIAP_DIAMBIL = 'Siap diambil';
/** Kolom yang ditampilkan di papan. Tahap siap diambil cuma muncul kalau ada yang bisa diambil sendiri. */
export const kolomPapan = (b: Punya, cabang: string, modul: string, semua: readonly string[], isi: readonly Pick<Kerjaan, 'tahap' | 'tahapan'>[]) =>
  modul !== 'pesanan' || !semua.includes('Dikirim') || alurPapan(b, cabang, modul).some((a) => a.ambil) || isi.some((k) => k.tahap === SIAP_DIAMBIL || k.tahapan?.includes(SIAP_DIAMBIL)) ? [...semua] : semua.filter((t) => t !== SIAP_DIAMBIL);
/** Tahap yang dilewati kerjaan ini. Yang tanpa alur memakai semua tahap kategorinya. */
export function tahapKerja(pola: string, k: Pick<Kerjaan, 'modul' | 'alur' | 'rincian' | 'tahapan'>): string[] {
  if (k.tahapan) return k.tahapan;
  const semua = alurModul(pola, k.modul) ?? [];
  const a = cariAlur(k.alur);
  /* Yang diambil sendiri punya tahap siap diambil. Yang diantar langsung ke tahap kirim. */
  const diambil = !!a?.ambil && !k.rincian.kirim;
  if (!a) return semua.includes('Dikirim') ? semua.filter((t) => t !== SIAP_DIAMBIL) : semua;
  const lewati = new Set([...(a.lewati ?? []), ...(diambil ? ['Dikirim', 'Diterima'] : k.modul === 'pesanan' ? [SIAP_DIAMBIL] : [])]);
  return semua.filter((t) => !lewati.has(t));
}
/** Tahap sebelum dan sesudahnya. Dihitung dari urutan lengkap, jadi tetap benar kalau tahapnya sekarang sudah tidak dipakai. */
export function tetangga(pola: string, k: Pick<Kerjaan, 'modul' | 'alur' | 'rincian' | 'tahap' | 'tahapan'>) {
  const semua = alurModul(pola, k.modul) ?? [];
  const n = semua.indexOf(k.tahap);
  const jalan = tahapKerja(pola, k);
  return { mundur: jalan.filter((t) => semua.indexOf(t) < n).at(-1), lanjut: jalan.find((t) => semua.indexOf(t) > n) };
}
export type TahanAlur = { kode: 'belum_lunas' | 'belum_muka' | 'belum_harga'; pesan: string };
type Uang = Pick<Kerjaan, 'modul' | 'alur' | 'total' | 'dibayar' | 'asal_id' | 'barang'>;
/** Syarat uang dari alurnya sebelum masuk satu tahap. Aturan uang yang lama tetap diperiksa terpisah. */
export function syaratAlur(k: Uang, tahap: string): TahanAlur | null {
  const a = cariAlur(k.alur);
  /* Klaim garansi memang gratis, jadi tidak ditanya harganya. */
  if (!a || (k.asal_id && !Number(k.total))) return null;
  const [total, dibayar] = [Number(k.total), Number(k.dibayar)];
  /* Barangnya ada tapi totalnya nol berarti memang didiskon habis. */
  if ([a.harga, a.muka, a.lunas].includes(tahap) && !total && !k.barang.length) return { kode: 'belum_harga', pesan: 'Isi dulu harganya, biar pelanggannya tahu dari awal.' };
  if (a.muka === tahap && total > 0 && !dibayar) return { kode: 'belum_muka', pesan: 'Terima uang mukanya dulu.' };
  /* Harga yang dinaikin sesudahnya juga harus dilunasi sebelum lanjut. */
  const urut = alurModul(a.pola, k.modul) ?? [];
  if (a.lunas && urut.indexOf(tahap) >= urut.indexOf(a.lunas) && dibayar < total) return { kode: 'belum_lunas', pesan: 'Di cara ini harus lunas dulu. Terima bayarannya, ya.' };
  return null;
}
/** Syarat pertama yang bakal menahan kalau kerjaannya dimajukan sampai tahap tujuan. */
export function tertahan(pola: string, k: Uang & Pick<Kerjaan, 'rincian' | 'tahap' | 'tahapan'>, tujuan: string): TahanAlur | null {
  const semua = alurModul(pola, k.modul) ?? [];
  for (const t of tahapKerja(pola, k)) if (semua.indexOf(t) > semua.indexOf(k.tahap) && semua.indexOf(t) <= semua.indexOf(tujuan)) { const s = syaratAlur(k, t); if (s) return s; }
  return null;
}

type Menu = Pola['menu_utama'];
/** Menu utama mengikuti alur utamanya. Papan yang tidak dipakai alur mana pun turun ke Lainnya. */
export function menuAlur(pola: Pola, daftar: readonly Alur[]): Menu {
  /* Yang antre langsung lebih sering buka Antrean daripada kalender. */
  if (daftar[0]?.langsung) return [...pola.menu_utama].sort((a, b) => Number(b.label === 'Antrean') - Number(a.label === 'Antrean'));
  if (!daftar.length || !daftar.some((a) => a.papan !== pola.papan)) return pola.menu_utama;
  const pakai = new Set<string | null>(modulAlur(daftar));
  const papan: Menu = pakai.has('pesanan') && pola.papan !== 'pesanan' ? [{ label: 'Pesanan', modul: 'pesanan' }] : [];
  const lama = pola.menu_utama.filter((m) => m.modul !== pola.papan || pakai.has(pola.papan)).map((m) => ((papan.length || !pakai.has(pola.papan)) && m.modul === 'kasir' ? { ...m, label: 'Jual' } : m));
  const isi = daftar[0]!.papan === 'pesanan' ? [...papan, ...lama] : [...lama.slice(0, 1), ...papan, ...lama.slice(1)];
  return isi.slice(0, Math.max(pola.menu_utama.length, 3));
}
/** Mencari kerjaan pulsa atau voucher dari nomor referensi pemasok, nomor tujuan, nama pembeli, atau barangnya. */
export const cariDigital = (isi: Kerjaan[], kata: string) => isi.filter((k) => [k.rincian.referensi, k.rincian.tujuan, k.pelanggan, k.nomor, k.judul, k.barang[0]?.nama].some((x) => x?.toLowerCase().includes(kata.trim().toLowerCase())));
/** Garansi yang lewat ditandai, supaya nggak ada yang nerima klaim yang udah habis. */
/** Lama garansi yang paling sering dipakai bengkel, dalam hari. Tanggal habisnya dihitung dari hari ini. */
export const LAMA_GARANSI = [7, 30, 90];
/** Janji bayar bon yang paling sering dipakai, dalam hari. */
export const LAMA_BON = [7, 14, 30];
export const habisGaransi = (hari: number) => hariIniTeks(awalHari(Date.now(), hari));
export const kataGaransi = (sampai: string) => (sampai < hariIniTeks() ? `garansi habis ${sampai.split('-').reverse().join('/')}` : `garansi sampai ${sampai.split('-').reverse().join('/')}`);
