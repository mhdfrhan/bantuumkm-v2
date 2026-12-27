/**
 * Contoh tampilan fitur yang belum dimiliki, supaya orang tahu dapat apa sebelum beli. Semuanya angka karangan.
 * Isinya cuma boleh yang memang ada di fiturnya. Fiturnya berubah, contohnya ikut diubah.
 */
export type BagianContoh =
  | { jenis: 'angka'; isi: { nama: string; nilai: string }[] }
  | { jenis: 'batang'; judul?: string; isi: { nama: string; nilai: string; /** 0 sampai 100. */ isi: number }[] }
  | { jenis: 'baris'; judul?: string; isi: { nama: string; ket: string; kanan?: string }[] }
  | { jenis: 'obrolan'; isi: { dari: 'kami' | 'kamu'; teks: string }[] };

const CONTOH: Record<string, BagianContoh[]> = {
  // Fitur paket
  absensi: [
    { jenis: 'baris', judul: 'Hari ini', isi: [{ nama: 'Rina', ket: 'Masuk 07.58', kanan: 'Tepat' }, { nama: 'Doni', ket: 'Masuk 08.21', kanan: 'Telat 21 menit' }, { nama: 'Sari', ket: 'Ada keperluan keluarga', kanan: 'Izin' }] },
    { jenis: 'angka', isi: [{ nama: 'Hadir bulan ini', nilai: '24 hari' }, { nama: 'Telat', nilai: '2 kali' }] },
  ],
  komisi: [
    { jenis: 'baris', judul: 'Belum dibayar', isi: [{ nama: 'Budi', ket: 'Udah dicek Dewi', kanan: 'Rp385.000' }, { nama: 'Tono', ket: 'Dibayar terakhir 1 Desember', kanan: 'Rp212.000' }] },
    { jenis: 'baris', judul: 'Rincian Budi', isi: [{ nama: 'Potong rambut A012', ket: 'Hari ini 14.10', kanan: '+Rp16.000' }, { nama: 'Pomade A013', ket: 'Hari ini 14.10', kanan: '+Rp3.000' }] },
  ],
  resep: [
    { jenis: 'baris', judul: '1 Es Kopi Susu terjual', isi: [{ nama: 'Biji kopi', ket: 'Sisa 2.482 gram', kanan: '-18 gram' }, { nama: 'Susu', ket: 'Sisa 5.850 ml', kanan: '-150 ml' }, { nama: 'Gula aren', ket: 'Sisa 980 ml', kanan: '-20 ml' }] },
    { jenis: 'angka', isi: [{ nama: 'Modal per gelas', nilai: 'Rp7.200' }, { nama: 'Untung per gelas', nilai: 'Rp10.800' }] },
  ],
  batch: [{ jenis: 'baris', judul: 'Produksi terakhir', isi: [{ nama: 'Roti sobek, nomor 0412', ket: 'Dibuat 12 April', kanan: '60 bungkus' }, { nama: 'Roti sobek, nomor 0411', ket: 'Dibuat 11 April', kanan: '48 bungkus' }] }],
  kirim_sebagian: [
    { jenis: 'batang', judul: 'Pesanan Bu Ani, 100 kaos', isi: [{ nama: 'Udah dikirim', nilai: '60', isi: 60 }, { nama: 'Sisanya', nilai: '40', isi: 40 }] },
    { jenis: 'baris', isi: [{ nama: 'Kiriman pertama', ket: 'Senin', kanan: '40 kaos' }, { nama: 'Kiriman kedua', ket: 'Kamis', kanan: '20 kaos' }] },
  ],
  termin: [{ jenis: 'baris', judul: 'Proyek kanopi, Rp12.000.000', isi: [{ nama: 'Uang muka', ket: 'Rp4.000.000', kanan: 'Lunas' }, { nama: 'Setengah jadi', ket: 'Rp4.000.000', kanan: 'Lunas' }, { nama: 'Selesai', ket: 'Rp4.000.000', kanan: 'Belum' }] }],
  laporan_detail: [
    { jenis: 'angka', isi: [{ nama: 'Hasil jualan', nilai: 'Rp18.400.000' }, { nama: 'Untung barang', nilai: 'Rp7.150.000' }] },
    { jenis: 'batang', judul: 'Untung tiap barang', isi: [{ nama: 'Es Kopi Susu', nilai: 'Rp3.420.000', isi: 100 }, { nama: 'Roti Bakar', nilai: 'Rp1.980.000', isi: 58 }, { nama: 'Teh Tarik', nilai: 'Rp640.000', isi: 19 }] },
    { jenis: 'baris', judul: 'Yang perlu kamu tahu', isi: [{ nama: 'Paling ramai jam 16 sampai 17', ket: '86 nota sebulan' }, { nama: 'Keripik nggak laku 30 hari', ket: 'Masih ada 24 bungkus' }] },
  ],
  tanya_ai: [{ jenis: 'obrolan', isi: [{ dari: 'kamu', teks: 'Apa yang paling laku?' }, { dari: 'kami', teks: 'Paling laku Es Kopi Susu, 380 gelas dengan hasil Rp5.700.000.' }, { dari: 'kamu', teks: 'Enaknya minggu depan ngapain?' }, { dari: 'kami', teks: 'Paling ramai jam 16 sampai 17. Siapin stok susu lebih banyak sebelum jam itu.' }] }],
  peran_sendiri: [{ jenis: 'baris', judul: 'Peran: Kasir malam', isi: [{ nama: 'Jualan dan terima bayaran', ket: 'Kasir', kanan: 'Boleh' }, { nama: 'Kasih potongan', ket: 'Kasir', kanan: 'Nggak' }, { nama: 'Lihat laporan', ket: 'Laporan', kanan: 'Nggak' }] }],
  banding_cabang: [{ jenis: 'batang', judul: 'Hasil jualan bulan ini', isi: [{ nama: 'Cabang Pasar', nilai: 'Rp24.300.000', isi: 100 }, { nama: 'Cabang Kampus', nilai: 'Rp17.900.000', isi: 74 }, { nama: 'Cabang Stasiun', nilai: 'Rp9.200.000', isi: 38 }] }],
  pesan_meja: [{ jenis: 'baris', judul: 'Permintaan meja', isi: [{ nama: 'Meja 4', ket: 'Nasi goreng 2, Es teh 2', kanan: 'Rp50.000' }, { nama: 'Meja 7', ket: 'Kopi susu 1, less sugar', kanan: 'Rp18.000' }] }],
  booking: [{ jenis: 'baris', judul: 'Permintaan booking', isi: [{ nama: 'Rian, besok 10.00', ket: 'Potong rambut, 30 menit', kanan: 'Rp35.000' }, { nama: 'Dewi, Sabtu 13.00', ket: 'Cuci dan blow, 1 jam', kanan: 'Rp60.000' }] }],
  gaji: [{ jenis: 'baris', judul: 'Gaji Desember', isi: [{ nama: 'Rina', ket: '24 hari × Rp80.000, komisi Rp185.000', kanan: 'Rp2.105.000' }, { nama: 'Budi', ket: 'Bulanan', kanan: 'Udah dibayar' }] }],
  stok_lanjutan: [{ jenis: 'baris', judul: 'Saran beli', isi: [{ nama: 'Beras 5 kg', ket: 'Laku 3 sehari, cukup 2 hari', kanan: 'Beli 24' }, { nama: 'Minyak goreng', ket: 'Cabang Pasar kelebihan 30', kanan: 'Pindahin 10' }] }, { jenis: 'baris', judul: 'Nunggu disetujui', isi: [{ nama: '3 barang', ket: 'Diajuin Tono', kanan: 'Cek' }] }],
  dokumen: [{ jenis: 'baris', judul: 'Pakai nama usahamu', isi: [{ nama: 'Penawaran PN-0012', ket: 'Buat Bu Ani, 100 kaos', kanan: 'Disetujui' }, { nama: 'Surat kerja SK-0008', ket: 'Kaos reuni, Rp6.000.000' }, { nama: 'Serah terima ST-0005', ket: '100 kaos udah diterima' }] }],
  layar_dapur: [{ jenis: 'baris', judul: 'Tablet dapur', isi: [{ nama: 'Meja 4', ket: '2 Nasi Goreng, satu nggak pedas', kanan: '12 menit' }, { nama: 'Meja 7', ket: '1 Mie Kuah', kanan: 'Baru masuk' }] }, { jenis: 'baris', judul: 'Siap diantar', isi: [{ nama: 'Meja 2', ket: '1 Es Teh, 1 Soto' }] }],
  // Fitur tambahan
  pay_auto: [{ jenis: 'baris', judul: 'Pembayaran masuk', isi: [{ nama: 'Nota 0128', ket: 'QRIS, Rp45.000', kanan: 'Lunas' }, { nama: 'Nota 0129', ket: 'QRIS, Rp18.000', kanan: 'Nunggu dibayar' }] }],
  storefront: [{ jenis: 'baris', judul: 'Pesanan online baru', isi: [{ nama: 'Bu Ani', ket: '2 Kue Lapis, 1 Bolu', kanan: 'Rp135.000' }, { nama: 'Pak Budi', ket: '1 Nastar toples', kanan: 'Rp85.000' }] }],
  multichannel: [{ jenis: 'baris', judul: 'Kaos polos hitam', isi: [{ nama: 'Laku di toko online', ket: '3 potong', kanan: '-3' }, { nama: 'Laku di toko kamu', ket: '2 potong', kanan: '-2' }, { nama: 'Stok di semua tempat', ket: 'Berubah bareng', kanan: '45' }] }],
  delivery: [{ jenis: 'baris', judul: 'Kirim ke Bu Ani', isi: [{ nama: 'Kurir A', ket: 'Sampai hari ini', kanan: 'Rp18.000' }, { nama: 'Kurir B', ket: 'Sampai besok', kanan: 'Rp11.000' }] }],
  wa_auto: [{ jenis: 'obrolan', isi: [{ dari: 'kamu', teks: 'Halo Bu Ani, cucianmu udah selesai dan bisa diambil. Totalnya Rp42.000.' }, { dari: 'kami', teks: 'Oke, nanti sore saya ambil.' }] }],
  ai_message: [{ jenis: 'obrolan', isi: [{ dari: 'kamu', teks: 'Bikinin pesan buat pelanggan yang udah sebulan nggak datang' }, { dari: 'kami', teks: 'Halo Bu Ani, lama nggak mampir. Minggu ini ada menu baru, ditunggu ya.' }] }],
  ai_summary: [{ jenis: 'obrolan', isi: [{ dari: 'kami', teks: 'Minggu ini hasil jualanmu Rp4.600.000 dari 212 nota. Hari paling ramai Sabtu, 48 nota.' }] }],
  loyalty: [{ jenis: 'batang', judul: 'Bu Ani, 80 poin', isi: [{ nama: 'Menuju gratis 1 kopi', nilai: '80 dari 100', isi: 80 }] }, { jenis: 'baris', isi: [{ nama: 'Belanja Rp50.000', ket: 'Kemarin', kanan: '+5 poin' }] }],
  service_plan: [{ jenis: 'batang', judul: 'Bu Ani, paket 10 kali facial', isi: [{ nama: 'Udah dipakai', nilai: '6 dari 10', isi: 60 }] }],
  booking_online: [{ jenis: 'baris', judul: 'Reservasi besok', isi: [{ nama: '09.00, Bu Ani', ket: 'Potong rambut', kanan: 'Dari HP' }, { nama: '10.30, Dina', ket: 'Creambath', kanan: 'Dari HP' }] }],
  qr_order: [{ jenis: 'baris', judul: 'Meja 4 baru pesan', isi: [{ nama: '2 Nasi Goreng', ket: 'Satu nggak pedas', kanan: 'Rp50.000' }, { nama: '2 Es Teh', ket: 'Dipesan dari HP pelanggan', kanan: 'Rp10.000' }] }],
  kds: [{ jenis: 'baris', judul: 'Layar dapur', isi: [{ nama: 'Meja 4', ket: '2 Nasi Goreng, satu nggak pedas', kanan: 'Lagi dimasak' }, { nama: 'Meja 7', ket: '1 Mie Kuah', kanan: 'Baru masuk' }] }],
  commission: [{ jenis: 'baris', judul: 'Komisi bulan ini', isi: [{ nama: 'Rina', ket: '86 layanan', kanan: 'Rp1.290.000' }, { nama: 'Doni', ket: '64 layanan', kanan: 'Rp960.000' }] }],
  advanced_stock: [{ jenis: 'baris', judul: 'Saran belanja', isi: [{ nama: 'Beras 5 kg', ket: 'Sisa 6, habis kira-kira 2 hari', kanan: 'Beli 20' }, { nama: 'Minyak goreng', ket: 'Cabang Pasar masih punya 30', kanan: 'Pindahin 10' }] }],
  labels: [{ jenis: 'baris', judul: 'Siap dicetak', isi: [{ nama: 'Beras Ramos 5 kg', ket: 'Rp78.000, barcode', kanan: '12 label' }, { nama: 'Gula 1 kg', ket: 'Rp18.000, barcode', kanan: '24 label' }] }],
  outlet1: [{ jenis: 'baris', judul: 'Cabangmu', isi: [{ nama: 'Cabang Pasar', ket: 'Dari paketmu' }, { nama: 'Cabang Kampus', ket: 'Dari tambahan ini', kanan: 'Baru' }] }],
  documents: [{ jenis: 'baris', judul: 'Pakai nama usahamu', isi: [{ nama: 'Penawaran', ket: 'Buat Bu Ani, 100 kaos', kanan: 'Rp6.500.000' }, { nama: 'Surat jalan', ket: 'Kiriman pertama, 60 kaos' }, { nama: 'Tanda terima', ket: 'Uang muka', kanan: 'Rp2.000.000' }] }],
};
/** Kosong kalau fiturnya nggak punya tampilan, misalnya bantuan tim atau tambahan jatah. */
export const contohFitur = (kunci: string): BagianContoh[] | null => (Object.hasOwn(CONTOH, kunci) ? CONTOH[kunci]! : null);
