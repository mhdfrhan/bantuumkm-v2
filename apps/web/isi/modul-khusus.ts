/* Keputusan pemilik 24 Des 2026: modul khusus disewa bulanan, bukan beli putus. Harganya di PENGATURAN.khusus. */
export const LANGKAH_SEWA = [
  ['Ceritain alurnya', 'Dari pelanggan datang sampai uangnya masuk. Pakai bahasa sehari-hari aja.'],
  ['Kami cocokin dulu', 'Kalau modul yang ada ternyata udah pas, pakai itu aja.'],
  ['Sepakati harga sewanya', 'Kamu tahu fitur dan harga per bulannya sebelum mulai dibuat.'],
  ['Pakai, bayar tiap bulan', 'Nggak ada bayar jutaan di awal.'],
] as const;
export const ALUR_CONTOH = {
  biasa: { nama: 'Modul kafe yang udah ada', isi: ['Catat pesanannya', 'Dapur menyiapkan', 'Serahin, terus tutup pesanannya'] },
  khusus: { nama: 'Kafe yang mejanya disewa per jam', isi: ['Pelanggan datang, jamnya mulai jalan', 'Pesan minum sambil main', 'Sewa meja dan minumnya dibayar bareng'] },
};
export const TANYA_MODUL = [
  { tanya: 'Ini masuk paket Mulai, Tumbuh, atau Maju?', jawab: 'Bukan ketiganya. Paket Khusus berdiri sendiri, jadi kamu nggak perlu beli paket lain dulu.' },
  { tanya: 'Kenapa harganya bisa lebih?', jawab: 'Karena tiap usaha butuh fitur yang beda. Harga pastinya kami kasih tahu dulu, baru modulnya dibuat.' },
  { tanya: 'Bisa dibeli putus?', jawab: 'Nggak. Modul khusus cuma disewa per bulan, jadi kamu nggak perlu keluar uang besar di awal.' },
  { tanya: 'Usaha lain bisa pakai modul yang sama?', jawab: 'Bisa. Kalau alurnya sama, mereka juga boleh nyewa. Yang sama cuma modulnya. Catatan jualan dan pelangganmu nggak ikut kelihatan.' },
  { tanya: 'Modul khusus apa aja yang udah ada?', jawab: 'Belum ada. Nanti daftarnya muncul di halaman ini.' },
];
export const ISIAN_MODUL = [
  { kunci: 'nama', label: 'Nama kamu', kosong: 'Namanya belum diisi nih.', isi: 'name' },
  { kunci: 'balas', label: 'Nomor HP atau email', kosong: 'Isi nomor HP atau email dulu, biar bisa kami balas.' },
  { kunci: 'usaha', label: 'Usahamu apa?', kosong: 'Jenis usahanya belum diisi nih.' },
  { kunci: 'pesan', label: 'Alurnya gimana?', kosong: 'Ceritain dulu alurnya, ya.', panjang: true, bantu: 'Misalnya: pelanggan datang, pilih meja, jamnya mulai dihitung.' },
];
