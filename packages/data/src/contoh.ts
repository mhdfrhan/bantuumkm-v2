/* Data rekaan untuk sepuluh usaha contoh, satu untuk tiap kategori v2. Semua nama, nomor, dan angka tidak nyata. */
import type { AreaMeja, Barang, Belanja, CaraBayar, Hpp, KunciPeran, Rupiah } from './tipe';

export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

type BarisBarang = [nama: string, jenis: Barang['jenis'], kelompok: string, dasar: string, satuan: [string, string, Rupiah][], stok: string | null, menipis: string | null, modal: Rupiah];
type BarisKerjaan = [judul: string, pelanggan: string | null, tahap: number, total: number, dibayar: number, jam: number, petugas: string | null, lebih?: {
  /** Angka waktunya jam dari sekarang. `langkah` berarti berapa langkah khas yang sudah beres. */
  mulai?: number; dibuat?: number; jejak?: Record<string, number>; langkah?: number; centang?: string[]; revisi?: number; titipan?: number;
  barang?: [nama: string, jumlah: string, catatan?: string][]; rincian?: Record<string, string>; termin?: [nama: string, jumlah: number][]; kiriman?: [jam: number, jumlah: string[]][];
}];
export type UsahaContoh = {
  kunci: string; nama: string; pemilik: string; subkategori: string; /** Cara usahanya jalan, yang pertama jadi alur utama. */ alur: string[]; modul_tambahan: string[]; cabang: string[];
  /** Rata-rata penjualan sehari per cabang dan bagian modalnya, untuk grafik. */
  harian: number[]; bagianModal: number;
  minimum?: Record<string, string>; grosir?: Record<string, [min: string, harga: Rupiah][]>; resep?: Record<string, [bahan: string, jumlah: string][]>;
  /** Rincian modal. `naik` berarti modalnya sudah naik sekian sejak harganya terakhir ditetapkan. */
  hpp?: Record<string, { biaya: [jenis: Hpp['biaya'][number]['jenis'], nama: string, biaya: Rupiah][]; susut?: string; naik?: number }>;
  area_meja?: AreaMeja[];
  kelompok?: { nama: string; asal?: boolean; harga: Record<string, Rupiah>; pelanggan?: string[] }[];
  /** Berlaku seminggu sejak contohnya dibuka. */
  promo?: Record<string, Rupiah>;
  /** Kode di kemasannya, urut sesuai satuannya. */
  kode?: Record<string, string[]>;
  barang: BarisBarang[]; modulKerja: string | null; kerjaan: BarisKerjaan[];
  jualan: [ringkas: string, total: number, bayar: CaraBayar][];
  belanja: [dari: string, ringkas: string, total: number, status: Belanja['status'], hari: number][];
  keluar: [untuk: string, kelompok: string, jumlah: number][];
  pelanggan: [nama: string, wa: string | null, belumBayar: number, batas?: number][];
  karyawan: [nama: string, jabatan: string, peran: KunciPeran, cabang: number, aktif: boolean][];
};

export const USAHA_CONTOH: UsahaContoh[] = [
  {
    kunci: 'warung', nama: 'Toko Bu Sari', kode: { 'Mi goreng': ['2000000000015', '2000000000022'], 'Kopi sachet': ['2000000000039'], 'Sabun cuci': ['2000000000046'] }, pemilik: 'Sari', subkategori: 'kelontong', alur: ['T1'], modul_tambahan: ['bayar_nanti', 'harga_bertingkat'], grosir: { Beras: [['10', '15500']], 'Mi goreng': [['3', '3200'], ['5', '3000']] }, promo: { 'Sabun cuci': '5000' }, kelompok: [{ nama: 'Langganan', harga: { Beras: '15700', 'Telur ayam': '28500' }, pelanggan: ['Warung Mbak Ning'] }], cabang: ['Pasar', 'Kampus'], harian: [1850000, 1240000], bagianModal: 0.81,
    barang: [
      ['Beras', 'barang', 'Sembako', 'kg', [['kg', '1', '16000'], ['karung 25 kg', '25', '385000']], '86.5', '20', '14200'],
      ['Telur ayam', 'barang', 'Sembako', 'kg', [['kg', '1', '29000'], ['peti 15 kg', '15', '420000']], '12.25', '15', '26500'],
      ['Mi goreng', 'barang', 'Makanan', 'bungkus', [['bungkus', '1', '3500'], ['pak isi 5', '5', '17000'], ['dus isi 40', '40', '130000']], '153', '40', '3050'],
      ['Minyak goreng', 'barang', 'Sembako', 'liter', [['1 liter', '1', '18500'], ['2 liter', '2', '36500']], '34', '12', '16800'],
      ['Gula pasir', 'barang', 'Sembako', 'kg', [['kg', '1', '17500'], ['setengah kg', '0.5', '9000']], '27.5', '10', '15900'],
      ['Kopi sachet', 'barang', 'Minuman', 'sachet', [['sachet', '1', '2000'], ['renceng isi 10', '10', '18500']], '96', '30', '1650'],
      ['Sabun cuci', 'barang', 'Kebersihan', 'bungkus', [['bungkus', '1', '5500']], '8', '12', '4700'],
      ['Air galon', 'barang', 'Minuman', 'galon', [['isi ulang', '1', '6000']], '18', '6', '4000'],
      ['Gas 3 kg', 'barang', 'Sembako', 'tabung', [['tabung', '1', '22000']], '5', '6', '19500'],
    ],
    modulKerja: null, kerjaan: [],
    jualan: [['Beras 5 kg, Telur ayam 1 kg', 109000, 'tunai'], ['Mi goreng 1 dus', 130000, 'qris'], ['Gas 3 kg, Air galon', 28000, 'tunai'], ['Minyak goreng 2 liter, Gula pasir 1 kg', 54000, 'tunai'], ['Kopi sachet 1 renceng', 18500, 'tunai'], ['Beras 1 karung', 385000, 'transfer'], ['Sabun cuci 2, Mi goreng 5', 28500, 'tunai']],
    belanja: [['Agen Sumber Rejeki', 'Telur ayam 3 peti', 1192500, 'dipesan', 0], ['Grosir Makmur', 'Mi goreng 10 dus, Kopi sachet 20 renceng', 1550000, 'diterima', 2], ['Toko Beras Barokah', 'Beras 8 karung', 2840000, 'diterima', 5]],
    keluar: [['Kantong plastik', 'Perlengkapan', 45000], ['Parkir dan bensin belanja', 'Transport', 30000]],
    pelanggan: [['Bu Wati', '+6281200000101', 64000], ['Pak Joko', '+6281200000102', 0], ['Warung Mbak Ning', '+6281200000103', 215000], ['Pak RT', null, 18500]],
    karyawan: [['Rina', 'Kasir', 'kasir', 0, true], ['Dodi', 'Penjaga stok', 'stok', 0, true], ['Ayu', 'Kasir', 'kasir', 1, true], ['Bayu', 'Kepala toko', 'manajer', 1, true]],
  },
  {
    kunci: 'kafe', nama: 'Kopi Pojok', pemilik: 'Raka', subkategori: 'kafe', alur: ['M3'], modul_tambahan: ['meja', 'resep'], resep: { 'Kopi susu': [['Biji kopi', '0.018'], ['Susu segar', '0.12']], Americano: [['Biji kopi', '0.018']], 'Matcha latte': [['Susu segar', '0.18']] },
    hpp: {
      'Kopi susu': { biaya: [['kemasan', 'Gelas, tutup, sedotan', '900'], ['upah', 'Upah barista', '800']], susut: '2', naik: 350 }, Americano: { biaya: [['kemasan', 'Gelas dan tutup', '800'], ['upah', 'Upah barista', '700']] },
      'Matcha latte': { biaya: [['bahan', 'Bubuk matcha', '4500'], ['kemasan', 'Gelas, tutup, sedotan', '900'], ['upah', 'Upah barista', '800']] },
    },
    kelompok: [{ nama: 'Aplikasi antar', asal: true, harga: { 'Kopi susu': '22000', Americano: '20000', 'Matcha latte': '29000', 'Nasi goreng': '32000' } }], area_meja: [{ nama: 'Dalam', meja: [1, 2, 3, 4, 5] }, { nama: 'Teras', meja: [6, 7, 8] }], cabang: ['Kopi Pojok'], harian: [2150000], bagianModal: 0.41,
    barang: [
      ['Kopi susu', 'barang', 'Kopi', 'gelas', [['gelas', '1', '18000']], null, null, '7200'], ['Americano', 'barang', 'Kopi', 'gelas', [['gelas', '1', '16000']], null, null, '5200'],
      ['Matcha latte', 'barang', 'Bukan kopi', 'gelas', [['gelas', '1', '24000']], null, null, '10500'], ['Es teh lemon', 'barang', 'Bukan kopi', 'gelas', [['gelas', '1', '12000']], null, null, '3500'],
      ['Roti bakar cokelat', 'barang', 'Makanan', 'porsi', [['porsi', '1', '15000']], null, null, '6400'], ['Kentang goreng', 'barang', 'Makanan', 'porsi', [['porsi', '1', '19000']], null, null, '8000'],
      ['Nasi goreng', 'barang', 'Makanan', 'porsi', [['porsi', '1', '26000']], null, null, '12500'],
      ['Biji kopi', 'bahan', 'Bahan', 'kg', [['kg', '1', '145000']], '2.4', '3', '145000'], ['Susu segar', 'bahan', 'Bahan', 'liter', [['liter', '1', '21000']], '14', '8', '21000'],
    ],
    modulKerja: 'dapur',
    kerjaan: [
      ['Kopi susu 2 gelas, Roti bakar cokelat 1 porsi', 'Meja 4', 1, 51000, 0, 0.1, null, { dibuat: -0.05, barang: [['Kopi susu', '2', '1 gula dikit'], ['Roti bakar cokelat', '1']], rincian: { meja: 'Meja 4' } }],
      ['Nasi goreng 1 porsi, Es teh lemon 1 gelas', 'Meja 2', 2, 38000, 0, -0.2, 'Deni', { dibuat: -0.4, centang: ['1'], barang: [['Nasi goreng', '1', 'Nggak pedas'], ['Es teh lemon', '1']], rincian: { meja: 'Meja 2' } }],
      ['Matcha latte 1 gelas', 'Bungkus, Tika', 2, 24000, 24000, -0.3, 'Sinta', { dibuat: -0.2, barang: [['Matcha latte', '1', 'Es dikit']] }],
      ['Americano 2 gelas', 'Meja 6', 3, 32000, 0, -0.3, 'Sinta', { dibuat: -0.3, barang: [['Americano', '2']], rincian: { meja: 'Meja 6' } }],
      ['Kentang goreng 1 porsi', 'Meja 1', 4, 19000, 0, -0.6, 'Deni', { dibuat: -0.9, barang: [['Kentang goreng', '1']], rincian: { meja: 'Meja 1' } }],
    ],
    jualan: [['Kopi susu 2, Roti bakar 1', 51000, 'qris'], ['Americano 1', 16000, 'tunai'], ['Nasi goreng 2, Es teh lemon 2', 76000, 'qris'], ['Matcha latte 1, Kentang goreng 1', 43000, 'qris'], ['Kopi susu 4', 72000, 'tunai']],
    belanja: [['Sangrai Kopi Senja', 'Biji kopi 5 kg', 725000, 'dipesan', 0], ['Pasar pagi', 'Telur, sayur, roti', 268000, 'diterima', 1]],
    keluar: [['Es batu', 'Bahan', 40000], ['Token listrik', 'Listrik dan air', 200000]],
    pelanggan: [['Tika', '+6281200000201', 0], ['Kantor Pak Hadi', '+6281200000202', 180000]],
    karyawan: [['Sinta', 'Koki atau barista', 'pelaksana', 0, true], ['Deni', 'Koki atau barista', 'pelaksana', 0, true], ['Lala', 'Kasir', 'kasir', 0, true], ['Fajar', 'Pelayan', 'pemesan', 0, false]],
  },
  {
    kunci: 'laundry', minimum: { 'Cuci kering setrika': '3', 'Cuci kering lipat': '3' }, nama: 'Laundry Bersih', pemilik: 'Mira', subkategori: 'laundry', alur: ['K1', 'K4'], modul_tambahan: ['kirim', 'uang_muka'], cabang: ['Sudirman', 'Panam'], harian: [780000, 540000], bagianModal: 0.34,
    barang: [
      ['Cuci kering setrika', 'jasa', 'Kiloan', 'kg', [['kg', '1', '7000'], ['kg, sehari jadi', '1', '12000']], null, null, '2400'], ['Cuci kering lipat', 'jasa', 'Kiloan', 'kg', [['kg', '1', '5500']], null, null, '1800'],
      ['Bed cover', 'jasa', 'Satuan', 'lembar', [['lembar', '1', '30000']], null, null, '9000'], ['Jas', 'jasa', 'Satuan', 'potong', [['potong', '1', '25000']], null, null, '8000'],
    ],
    modulKerja: 'pekerjaan',
    kerjaan: [
      ['Cuci kering setrika 5 kg', 'Bu Ani', 0, 35000, 0, 26, null, { dibuat: -0.5, barang: [['Cuci kering setrika', '5']], rincian: { 'khas.potong': '21', 'khas.pesan': 'Yang putih dipisah' } }],
      ['Bed cover 2 lembar', 'Pak Dedi', 2, 60000, 30000, 48, null, { dibuat: -3, barang: [['Bed cover', '2']] }],
      ['Kiloan 3,5 kg, sehari jadi', 'Rio', 3, 42000, 42000, 2, 'Santi', { dibuat: -5, langkah: 2, rincian: { 'khas.potong': '14' } }],
      ['Cuci kering lipat 8 kg', 'Kos Melati', 3, 44000, 0, 20, 'Santi', { dibuat: -9, langkah: 1, barang: [['Cuci kering lipat', '8']], rincian: { 'khas.potong': '38' } }],
      ['Jas 1 potong', 'Pak Hendra', 5, 25000, 25000, -3, 'Yuni', { dibuat: -52, jejak: { 'Siap diambil': -5 }, barang: [['Jas', '1']] }],
      ['Cuci kering setrika 4 kg', 'Mbak Lia', 5, 28000, 0, -30, 'Yuni', { dibuat: -80, jejak: { 'Siap diambil': -54 }, barang: [['Cuci kering setrika', '4']], rincian: { 'khas.potong': '17' } }],
      ['Cuci kering setrika 6 kg', 'Bu Tuti', 6, 42000, 42000, -50, 'Yuni', { dibuat: -90, barang: [['Cuci kering setrika', '6']] }],
    ],
    jualan: [['Kiloan 6 kg, Bu Tuti', 42000, 'tunai'], ['Kiloan 3,5 kg, Rio', 42000, 'qris'], ['Jas 1 potong, Pak Hendra', 25000, 'tunai'], ['Uang muka bed cover, Pak Dedi', 30000, 'transfer']],
    belanja: [['Toko Kimia Jaya', 'Deterjen 20 liter, pewangi 10 liter', 480000, 'diterima', 3]],
    keluar: [['Gas pengering', 'Bahan', 66000], ['Plastik kemasan', 'Perlengkapan', 52000]],
    pelanggan: [['Bu Ani', '+6281200000301', 35000], ['Kos Melati', '+6281200000302', 44000], ['Mbak Lia', '+6281200000303', 28000], ['Rio', '+6281200000304', 0]],
    karyawan: [['Santi', 'Petugas kerja', 'pelaksana', 0, true], ['Yuni', 'Petugas kerja', 'pelaksana', 0, true], ['Eko', 'Kurir', 'pelaksana', 0, true], ['Nanda', 'Kasir', 'kasir', 1, true]],
  },
  {
    kunci: 'bengkel', nama: 'Bengkel Maju Jaya', pemilik: 'Agus', subkategori: 'moto', alur: ['B1', 'B2'], modul_tambahan: ['kasir', 'persetujuan', 'garansi'], cabang: ['Bengkel Maju Jaya'], harian: [1620000], bagianModal: 0.57,
    barang: [
      ['Oli mesin 0,8 liter', 'barang', 'Oli', 'botol', [['botol', '1', '52000']], '24', '10', '43000'], ['Kampas rem depan', 'barang', 'Rem', 'set', [['set', '1', '65000']], '6', '8', '48000'],
      ['Busi', 'barang', 'Mesin', 'buah', [['buah', '1', '22000']], '31', '10', '15500'], ['Ban dalam 17', 'barang', 'Ban', 'buah', [['buah', '1', '38000']], '3', '6', '28000'],
      ['Servis ringan', 'jasa', 'Ongkos kerja', 'kali', [['kali', '1', '60000']], null, null, '0'], ['Ganti oli', 'jasa', 'Ongkos kerja', 'kali', [['kali', '1', '10000']], null, null, '0'], ['Turun mesin', 'jasa', 'Ongkos kerja', 'kali', [['kali', '1', '650000']], null, null, '0'],
    ],
    modulKerja: 'servis',
    kerjaan: [
      ['Rem bunyi waktu ditekan', 'Bu Rini', 0, 0, 0, 3, null, { rincian: { 'khas.polisi': 'BM 2041 RN', 'khas.km': '18400' } }],
      ['Susah hidup pagi hari', 'Pak Tono', 1, 0, 0, 5, 'Wawan', { centang: ['Rem:bagus', 'Oli:ganti', 'Ban:bagus'], rincian: { 'khas.polisi': 'BM 5512 TO', 'khas.km': '41250' } }],
      ['Rem depan bunyi, minta sekalian ganti oli', 'Andi', 2, 187000, 0, 6, 'Wawan', { barang: [['Kampas rem depan', '1'], ['Oli mesin 0,8 liter', '1'], ['Ganti oli', '1'], ['Servis ringan', '1']], centang: ['Rem:ganti', 'Oli:ganti', 'Ban:bagus', 'Lampu:bagus', 'Penggerak:bagus', 'Aki:bagus'], rincian: { 'khas.polisi': 'BM 3307 AN', 'khas.km': '26900' } }],
      ['Mesin kasar, asap putih', 'Pak Bambang', 4, 1240000, 500000, 50, 'Heri', { rincian: { persetujuan: 'Datang langsung', 'khas.polisi': 'BM 8820 BB', 'khas.km': '63700' } }],
      ['Servis ringan dan ganti busi', 'Mas Gilang', 5, 104000, 0, -1, 'Heri', { barang: [['Servis ringan', '1'], ['Busi', '2']], rincian: { persetujuan: 'Telepon', 'khas.polisi': 'BM 4176 GL', 'khas.km': '12050' } }],
      ['Ban belakang bocor', 'Citra', 6, 53000, 53000, -4, 'Wawan', { rincian: { persetujuan: 'Datang langsung', 'khas.polisi': 'BM 6093 CT' } }],
    ],
    jualan: [['Ganti ban dalam, Citra', 53000, 'tunai'], ['Oli mesin 1, Ganti oli', 62000, 'tunai'], ['Uang muka turun mesin, Pak Bambang', 500000, 'transfer'], ['Busi 2', 44000, 'qris']],
    belanja: [['Sentral Suku Cadang', 'Kampas rem 10 set, Ban dalam 12 buah', 816000, 'dipesan', 0], ['Distributor Oli Prima', 'Oli mesin 2 dus', 1032000, 'diterima', 6]],
    keluar: [['Makan siang karyawan', 'Lainnya', 60000]],
    pelanggan: [['Pak Bambang', '+6281200000401', 740000], ['Andi', '+6281200000402', 187000], ['Bu Rini', '+6281200000403', 0]],
    karyawan: [['Wawan', 'Mekanik atau teknisi', 'pelaksana', 0, true], ['Heri', 'Mekanik atau teknisi', 'pelaksana', 0, true], ['Dewi', 'Kasir', 'kasir', 0, true]],
  },
  {
    kunci: 'barbershop', nama: 'Pangkas Rapi', pemilik: 'Dimas', subkategori: 'barber', alur: ['J2', 'J1'], modul_tambahan: ['antrean'], cabang: ['Pangkas Rapi'], harian: [890000], bagianModal: 0.38,
    barang: [['Potong rambut', 'jasa', 'Layanan', 'kali', [['kali', '1', '35000']], null, null, '14000'], ['Cukur jenggot', 'jasa', 'Layanan', 'kali', [['kali', '1', '20000']], null, null, '8000'], ['Potong dan keramas', 'jasa', 'Paket', 'kali', [['kali', '1', '50000']], null, null, '20000'], ['Semir rambut', 'jasa', 'Layanan', 'kali', [['kali', '1', '85000']], null, null, '38000']],
    modulKerja: 'jadwal',
    kerjaan: [
      ['Potong rambut 1 kali', 'Pak Yusuf', 4, 35000, 0, 0.3, 'Reza', { mulai: -0.2, barang: [['Potong rambut', '1']] }],
      ['Potong rambut 1 kali', 'Aldi', 3, 35000, 0, 1.6, 'Ucok', { mulai: 1, barang: [['Potong rambut', '1']] }],
      ['Potong dan keramas 1 kali', 'Bagas', 3, 50000, 0, 0.2, null, { mulai: -0.3, barang: [['Potong dan keramas', '1']], rincian: { antrean: '2' } }],
      ['Cukur jenggot 1 kali', 'Pak Imron', 3, 20000, 0, 0.4, null, { mulai: -0.1, barang: [['Cukur jenggot', '1']], rincian: { antrean: '3' } }],
      ['Semir rambut 1 kali', 'Galih', 3, 85000, 30000, 4.5, 'Reza', { mulai: 3, barang: [['Semir rambut', '1']] }],
      ['Potong rambut 1 kali', 'Hafiz', 0, 35000, 0, 25.5, 'Ucok', { mulai: 25, barang: [['Potong rambut', '1']] }],
      ['Cukur jenggot 1 kali', 'Pak Darto', 5, 20000, 20000, -1, 'Ucok', { mulai: -1.5, barang: [['Cukur jenggot', '1']], rincian: { antrean: '1' } }],
    ],
    jualan: [['Cukur jenggot, Pak Darto', 20000, 'tunai'], ['Uang muka semir rambut, Galih', 30000, 'qris'], ['Potong rambut 2', 70000, 'tunai']],
    belanja: [], keluar: [['Pisau cukur sekali pakai', 'Perlengkapan', 38000]],
    pelanggan: [['Pak Yusuf', '+6281200000501', 0], ['Galih', '+6281200000502', 0]],
    karyawan: [['Ucok', 'Petugas', 'pelaksana', 0, true], ['Reza', 'Petugas', 'pelaksana', 0, true], ['Intan', 'Kasir', 'kasir', 0, true]],
  },
  {
    kunci: 'rental', nama: 'Lensa Sewa', pemilik: 'Bima', subkategori: 'camera', alur: ['S1'], modul_tambahan: ['tarif_jam', 'cek_kondisi'], cabang: ['Lensa Sewa'], harian: [640000], bagianModal: 0.29,
    barang: [['Kamera mirrorless', 'jasa', 'Kamera', 'hari', [['hari', '1', '250000']], '3', null, '60000'], ['Lensa 50 mm', 'jasa', 'Lensa', 'hari', [['hari', '1', '85000']], '2', null, '18000'], ['Tripod', 'jasa', 'Aksesori', 'hari', [['hari', '1', '30000']], '4', null, '5000'], ['Lampu studio', 'jasa', 'Lampu', 'hari', [['hari', '1', '95000']], '2', null, '20000']],
    modulKerja: 'sewa',
    kerjaan: [
      ['Kamera mirrorless 1 hari, Lensa 50 mm 1 hari', 'Nadia', 1, 335000, 100000, 50, null, { mulai: 26, barang: [['Kamera mirrorless', '1'], ['Lensa 50 mm', '1']], rincian: { jaminan: '500000', tarif_jam: '1 hari' } }],
      ['Tripod 2 hari', 'Reno', 1, 60000, 60000, 49, null, { mulai: 1, barang: [['Tripod', '1']], rincian: { jaminan: '100000', tarif_jam: '2 hari' } }],
      ['Lampu studio 2 hari', 'Studio Kita', 3, 190000, 190000, 20, 'Yoga', { mulai: -4, titipan: 300000, barang: [['Lampu studio', '2']], rincian: { jaminan: '300000', tarif_jam: '1 hari', cek_kondisi: 'Dua-duanya nyala, kabel lengkap' } }],
      ['Tripod 1 hari', 'Farhan', 3, 60000, 60000, -3, 'Yoga', { mulai: -51, titipan: 100000, barang: [['Tripod', '1']], rincian: { jaminan: '100000', tarif_jam: '2 hari', cek_kondisi: 'Mulus' } }],
      ['Kamera mirrorless 1 hari', 'Putri', 5, 250000, 250000, -1, 'Yoga', { mulai: -26, barang: [['Kamera mirrorless', '1']], rincian: { tarif_jam: '1 hari', cek_kondisi: 'Mulus, baterai 2' } }],
    ],
    jualan: [['Uang muka kamera, Nadia', 100000, 'transfer'], ['Lampu studio 2, Studio Kita', 190000, 'qris']],
    belanja: [], keluar: [['Baterai cadangan', 'Perlengkapan', 120000]],
    pelanggan: [['Nadia', '+6281200000601', 0], ['Studio Kita', '+6281200000602', 0], ['Farhan', '+6281200000603', 0]],
    karyawan: [['Yoga', 'Petugas barang', 'pelaksana', 0, true], ['Lina', 'Kasir', 'kasir', 0, true]],
  },
  {
    kunci: 'grosir', nama: 'Grosir Sumber Jaya', pemilik: 'Hendra', subkategori: 'grocery_wh', alur: ['G1', 'G2'], modul_tambahan: ['harga_bertingkat', 'bayar_nanti', 'kirim_sebagian', 'kirim'], cabang: ['Gudang utama'], harian: [6800000], bagianModal: 0.9, grosir: { Beras: [['250', '13800']], 'Gula pasir': [['100', '15400']] }, kelompok: [{ nama: 'Toko langganan', harga: { Beras: '14000', 'Gula pasir': '15700' }, pelanggan: ['Toko Berkah'] }, { nama: 'Rumah makan', harga: { Beras: '14200' }, pelanggan: ['RM Sederhana'] }],
    barang: [['Beras', 'barang', 'Sembako', 'kg', [['kg', '1', '14400'], ['karung 25 kg', '25', '352000']], '1850', '500', '13100'], ['Gula pasir', 'barang', 'Sembako', 'kg', [['kg', '1', '16000'], ['karung 50 kg', '50', '785000']], '620', '200', '14700'], ['Minyak goreng', 'barang', 'Sembako', 'dus', [['dus isi 12', '1', '205000']], '74', '30', '191000'], ['Mi instan', 'barang', 'Makanan', 'dus', [['dus isi 40', '1', '112000']], '26', '40', '104500']],
    modulKerja: 'pesanan',
    kerjaan: [
      ['Mi instan 10 dus', 'Warung Mbak Ning', 0, 1120000, 0, 24, null, { barang: [['Mi instan', '10']], rincian: { 'khas.tempo': '7 hari' } }],
      ['Minyak goreng 6 dus', 'Toko Berkah', 1, 1230000, 0, 30, null, { barang: [['Minyak goreng', '6']], rincian: { 'khas.tempo': '14 hari' } }],
      ['Beras 500 kg, Gula pasir 100 kg', 'RM Sederhana', 3, 8440000, 2000000, 6, 'Karyo', { dibuat: -30, barang: [['Beras', '500'], ['Gula pasir', '100']], kiriman: [[-5, ['300', '100']]], rincian: { kirim: 'Jalan Melati 12', 'khas.tempo': '14 hari' } }],
      ['Gula pasir 100 kg', 'Toko Berkah', 5, 1540000, 0, -180, null, { dibuat: -230, jejak: { Terima: -200 }, barang: [['Gula pasir', '100']], kiriman: [[-201, ['100']]], rincian: { 'khas.tempo': '7 hari' } }],
      ['Minyak goreng 4 dus', 'Kantin Sekolah', 5, 820000, 300000, -40, null, { dibuat: -70, jejak: { Terima: -48 }, barang: [['Minyak goreng', '4']], kiriman: [[-49, ['4']]], rincian: { 'khas.tempo': '14 hari' } }],
    ],
    jualan: [['Uang muka beras, RM Sederhana', 2000000, 'transfer'], ['Pesanan 21-004, Kantin Sekolah', 1845000, 'transfer']],
    belanja: [['Pabrik Mi Nusantara', 'Mi instan 100 dus', 10450000, 'dipesan', 0]], keluar: [['Solar mobil antar', 'Transport', 200000]],
    pelanggan: [['Toko Berkah', '+6281200000701', 0, 2500000], ['RM Sederhana', '+6281200000702', 0, 10000000], ['Warung Mbak Ning', '+6281200000703', 0, 2000000], ['Kantin Sekolah', '+6281200000704', 0]],
    karyawan: [['Karyo', 'Sopir', 'pelaksana', 0, true], ['Wulan', 'Admin gudang', 'stok', 0, true]],
  },
  {
    kunci: 'roti', nama: 'Dapur Roti Hana', pemilik: 'Hana', subkategori: 'bread', alur: ['P1'], modul_tambahan: ['batch', 'hasil_rusak'], cabang: ['Dapur Roti Hana'], harian: [1350000], bagianModal: 0.52,
    resep: { 'Roti tawar': [['Tepung terigu', '0.3'], ['Mentega', '0.04']], 'Roti cokelat': [['Tepung terigu', '0.06'], ['Mentega', '0.01'], ['Cokelat', '0.012']] },
    hpp: { 'Roti tawar': { biaya: [['kemasan', 'Plastik dan label', '500'], ['upah', 'Upah pembuat', '1200'], ['lain', 'Gas dan listrik', '600']] }, 'Roti cokelat': { biaya: [['kemasan', 'Plastik', '150'], ['upah', 'Upah pembuat', '300'], ['lain', 'Gas dan listrik', '120']] } },
    barang: [['Roti tawar', 'barang', 'Roti', 'bungkus', [['bungkus', '1', '18000']], '24', '10', '8900'], ['Roti cokelat', 'barang', 'Roti', 'buah', [['buah', '1', '6500']], '60', '20', '3100'], ['Tepung terigu', 'bahan', 'Bahan', 'kg', [['kg', '1', '12500']], '48', '20', '12500'], ['Mentega', 'bahan', 'Bahan', 'kg', [['kg', '1', '68000']], '6.5', '3', '68000'], ['Cokelat', 'bahan', 'Bahan', 'kg', [['kg', '1', '92000']], '2.2', '3', '92000']],
    modulKerja: 'produksi',
    kerjaan: [
      ['Roti tawar 40 bungkus', null, 0, 0, 0, 10, null, { barang: [['Roti tawar', '40']], rincian: { batch: 'TAWAR-02' } }],
      ['Roti cokelat 80 buah', null, 3, 0, 0, 3, 'Sari', { langkah: 2, barang: [['Roti cokelat', '80']], rincian: { batch: 'COKLAT-01' } }],
      ['Roti tawar 30 bungkus', null, 5, 0, 0, -4, 'Tono', { langkah: 5, jejak: { 'Masukkan stok jadi': -1 }, barang: [['Roti tawar', '30']], rincian: { batch: 'TAWAR-01', hasil_rusak: '2' } }],
    ],
    jualan: [['Roti tawar 20 bungkus, Toko Berkah', 360000, 'transfer'], ['Roti cokelat 40 buah', 260000, 'tunai']],
    belanja: [['Toko Bahan Kue Ceria', 'Tepung terigu 50 kg, Cokelat 5 kg', 1085000, 'dipesan', 0]], keluar: [['Gas oven', 'Bahan', 195000]],
    pelanggan: [['Toko Berkah', '+6281200000801', 0], ['Kantin Sekolah', '+6281200000802', 130000]],
    karyawan: [['Sari', 'Petugas produksi', 'pelaksana', 0, true], ['Tono', 'Petugas produksi', 'pelaksana', 0, true], ['Mega', 'Staf bahan', 'stok', 0, true]],
  },
  {
    kunci: 'desain', nama: 'Studio Garis', pemilik: 'Kirana', subkategori: 'design', alur: ['R1'], modul_tambahan: ['penawaran', 'termin', 'revisi'], cabang: ['Studio Garis'], harian: [720000], bagianModal: 0.3,
    barang: [['Desain logo', 'jasa', 'Desain', 'proyek', [['proyek', '1', '1500000']], null, null, '450000'], ['Konten media sosial', 'jasa', 'Desain', 'gambar', [['gambar', '1', '75000']], null, null, '25000'], ['Desain kemasan', 'jasa', 'Desain', 'proyek', [['proyek', '1', '1200000']], null, null, '380000']],
    modulKerja: 'proyek',
    kerjaan: [
      ['Desain kemasan keripik', 'Dapur Bu Nur', 0, 0, 0, 120, null, {}],
      ['Logo kedai kopi', 'Kopi Senja', 1, 1500000, 0, 160, 'Vino', { barang: [['Desain logo', '1']], rincian: { penawaran: '3 konsep, 2 kali revisi', revisi: '2', 'khas.konsep': '3' }, termin: [['Uang muka', 450000], ['Pelunasan', 1050000]] }],
      ['Konten Instagram 20 gambar', 'Toko Hijab Alya', 3, 1500000, 750000, 72, 'Vino', { langkah: 1, revisi: 1, barang: [['Konten media sosial', '20']], rincian: { penawaran: '20 gambar', revisi: '2' }, termin: [['Uang muka', 750000], ['Setelah selesai', 750000]] }],
      ['Logo bengkel', 'Maju Jaya', 6, 1200000, 600000, -24, 'Tasya', { langkah: 4, revisi: 3, rincian: { revisi: '2' }, termin: [['Uang muka', 600000], ['Pelunasan', 600000]] }],
    ],
    jualan: [['Uang muka konten, Toko Hijab Alya', 750000, 'transfer']],
    belanja: [], keluar: [['Langganan aplikasi desain', 'Lainnya', 210000]],
    pelanggan: [['Kopi Senja', '+6281200000901', 0], ['Toko Hijab Alya', '+6281200000902', 0], ['Dapur Bu Nur', '+6281200000903', 0]],
    karyawan: [['Vino', 'Petugas', 'pelaksana', 0, true], ['Tasya', 'Petugas', 'pelaksana', 0, true]],
  },
  {
    kunci: 'konter', nama: 'Konter Jempol', pemilik: 'Rizal', subkategori: 'pulsa', alur: ['D1'], modul_tambahan: ['referensi'], cabang: ['Konter Jempol'], harian: [1120000], bagianModal: 0.94,
    barang: [['Pulsa 25 ribu', 'jasa', 'Pulsa', 'kali', [['kali', '1', '27000']], null, null, '25200'], ['Pulsa 50 ribu', 'jasa', 'Pulsa', 'kali', [['kali', '1', '52000']], null, null, '49900'], ['Kuota 10 GB', 'jasa', 'Kuota', 'kali', [['kali', '1', '62000']], null, null, '56500'], ['Token listrik 100 ribu', 'jasa', 'Token', 'kali', [['kali', '1', '102500']], null, null, '100500']],
    modulKerja: 'pesanan',
    kerjaan: [
      ['Kuota 10 GB', 'Mas Doni', 1, 62000, 0, 0.3, null, { barang: [['Kuota 10 GB', '1']], rincian: { tujuan: '081200009911' } }],
      ['Pulsa 50 ribu', 'Bu Endang', 3, 52000, 52000, 0.2, null, { dibuat: -0.1, barang: [['Pulsa 50 ribu', '1']], rincian: { tujuan: '081200009922' } }],
      ['Token listrik 100 ribu', 'Pak RT', 5, 102500, 102500, -1, null, { barang: [['Token listrik 100 ribu', '1']], rincian: { tujuan: '520000001234', referensi: 'TRX-0098' } }],
    ],
    jualan: [['Pulsa 50 ribu, Bu Endang', 52000, 'tunai'], ['Token listrik 100 ribu, Pak RT', 102500, 'tunai'], ['Pulsa 25 ribu', 27000, 'qris']],
    belanja: [], keluar: [['Listrik kios', 'Listrik dan air', 100000]],
    pelanggan: [['Pak RT', '+6281200001001', 0], ['Mas Doni', '+6281200001002', 27000]],
    karyawan: [['Nisa', 'Kasir', 'kasir', 0, true]],
  },
];
