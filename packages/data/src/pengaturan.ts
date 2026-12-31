/**
 * Angka bawaan. Yang diubah tim dari admin dipasang di atasnya lewat setelan.ts.
 * Harga: usulan docs/blueprint-v2/bisnis/02-harga.md untuk 1, 6, dan 12 bulan.
 */
export const PENGATURAN = {
  trialHari: 14,
  /** Lewat masanya, berapa hari lagi masih bisa nyatet. */
  tenggangHari: 3,
  paket: [
    { kunci: 'mulai', nama: 'Mulai', isi: '1 cabang, sampai 3 karyawan', cabang: 1, karyawan: 3, harga: { 1: 69000, 6: 369000, 12: 649000 } },
    { kunci: 'tumbuh', nama: 'Tumbuh', isi: '3 cabang, sampai 15 karyawan', cabang: 3, karyawan: 15, harga: { 1: 159000, 6: 859000, 12: 1499000 } },
    { kunci: 'maju', nama: 'Maju', isi: '8 cabang, sampai 40 karyawan', cabang: 8, karyawan: 40, harga: { 1: 299000, 6: 1599000, 12: 2799000 } },
  ],
  /**
   * Fitur yang perlu naik paket. Fitur bawaan jenis usaha nggak pernah dikunci, begitu juga kasir, stok, nota, laporan biasa, dan unduh CSV.
   * Keputusan pemilik 24 Des 2026, laporan detail dan tanya AI 26 Des 2026. Yang `modul` ada di menu Fitur, sisanya kemampuan di dalam menu.
   */
  fiturPaket: [
    { kunci: 'absensi', paket: 'Tumbuh', modul: true, nama: 'Absensi karyawan', guna: 'Jam masuk, pulang, izin, dan rekap sebulan.' },
    { kunci: 'komisi', paket: 'Tumbuh', modul: true, nama: 'Komisi karyawan', guna: 'Kehitung sendiri dari kerjaan dan jualannya, tinggal dibayar.' },
    { kunci: 'resep', paket: 'Tumbuh', modul: true, nama: 'Hitung bahan menu', guna: 'Bahan berkurang sendiri tiap menu terjual.' },
    { kunci: 'batch', paket: 'Tumbuh', modul: true, nama: 'Nomor produksi', guna: 'Lacak barang jadi dari satu kali produksi.' },
    { kunci: 'kirim_sebagian', paket: 'Tumbuh', modul: true, nama: 'Kirim sebagian', guna: 'Catat yang udah dikirim dan sisanya.' },
    { kunci: 'termin', paket: 'Tumbuh', modul: true, nama: 'Bayar bertahap', guna: 'Atur pembayaran proyek beberapa kali.' },
    { kunci: 'pesan_meja', paket: 'Tumbuh', modul: false, pola: ['fnb'], nama: 'Pesan dari meja', guna: 'Pembeli scan QR di mejanya, kamu tinggal setujui.' },
    { kunci: 'booking', paket: 'Tumbuh', modul: false, pola: ['booking'], nama: 'Booking online', guna: 'Pelanggan pilih jam kosong sendiri dari tautanmu.' },
    { kunci: 'gaji', paket: 'Tumbuh', modul: false, nama: 'Slip gaji', guna: 'Kehitung dari absen dan komisi, karyawan lihat slipnya sendiri.' },
    { kunci: 'stok_lanjutan', paket: 'Maju', modul: false, stok: true, nama: 'Rencana beli', guna: 'Saran beli dari penjualanmu, lengkap sama persetujuannya.' },
    { kunci: 'dokumen', paket: 'Tumbuh', modul: false, papan: true, nama: 'Dokumen usaha', guna: 'Penawaran, surat kerja, dan serah terima pakai nama usahamu.' },
    { kunci: 'layar_dapur', paket: 'Tumbuh', modul: false, pola: ['fnb'], nama: 'Layar dapur', guna: 'Pesanan tampil di tablet dapur, tanpa perlu akun.' },
    { kunci: 'banding_cabang', paket: 'Tumbuh', modul: false, nama: 'Bandingin cabang', guna: 'Lihat cabang mana yang paling ramai dan untung.' },
    { kunci: 'laporan_detail', paket: 'Maju', modul: false, nama: 'Laporan detail dan Excel', guna: 'Untung tiap barang, jam ramai, sampai barang yang nggak laku. Unduhannya udah rapi.' },
    { kunci: 'tanya_ai', paket: 'Maju', modul: false, nama: 'Tanya AI soal usahamu', guna: 'Nanya apa yang laris dan enaknya ngapain, dijawab dari angka usahamu.' },
    { kunci: 'peran_sendiri', paket: 'Maju', modul: false, nama: 'Bikin peran sendiri', guna: 'Akses karyawan diatur sampai rinci.' },
    { kunci: 'dukungan', paket: 'Maju', modul: false, nama: 'Bantuan didahulukan', guna: 'Pertanyaanmu dijawab lebih dulu.' },
  ],
  /** Ada di semua paket. */
  dasarPaket: [
    { nama: 'Kasir dan nota', guna: 'Terima bayaran, cetak struk, kirim nota ke WA.' },
    { nama: 'Stok dan belanja', guna: 'Stok kepotong sendiri tiap ada yang beli.' },
    { nama: 'Uang, utang, dan pengeluaran', guna: 'Laci kas, bon pelanggan, dan biaya usaha.' },
    { nama: 'Laporan biasa', guna: 'Untung, barang laku, dan unduh CSV.' },
    { nama: 'Fitur khas jenis usahamu', guna: 'Menunya udah cocok dari awal daftar.' },
  ],
  /** Keputusan pemilik 24 Des 2026: paket sendiri buat modul khusus, terpisah dari tiga paket di atas. Disewa per bulan, harga mulainya Rp250.000 dan bisa lebih, tergantung fiturnya. */
  khusus: { kunci: 'khusus', nama: 'Khusus', isi: 'Modul yang dibuat mengikuti alur usahamu', dari: 250000, ket: 'per bulan, bisa lebih sesuai fitur yang kamu butuhin', tawarHari: 14, cobaHari: 7, minBulan: 6 },
  /** Keputusan pemilik 27 Des 2026. Semua angkanya bisa diganti dari admin. */
  balik: { hari: 3, cekHari: 3 },
  saldo: { nyala: false, cairMin: 10000, rekeningJam: 24 },
  alat: { laporHari: 7, sampaiHari: 7, garansiHari: 7 },
  /** Tanggal naskah Syarat. Disimpan di tiap tagihan. */
  syaratVersi: '2026-12-31',
} as const;

/** Yang masih bisa dibeli. Paket yang berhenti dijual tetap dikenal, karena ada yang masih memakainya. */
export const paketDijual = () => PENGATURAN.paket.filter((p) => (p as { dijual?: boolean }).dijual !== false);

declare const process: { env: Record<string, string | undefined> };
/** Tiap aplikasi punya alamat sendiri. Lihat docs/decisions/0001-aplikasi-dan-alamat.md. */
export const ALAMAT = {
  /* Aplikasi HP pakai awalan EXPO_PUBLIC. */
  web: process.env.NEXT_PUBLIC_ALAMAT_WEB ?? process.env.EXPO_PUBLIC_ALAMAT_WEB ?? 'http://localhost:3000',
  dashboard: process.env.NEXT_PUBLIC_ALAMAT_DASHBOARD ?? process.env.EXPO_PUBLIC_ALAMAT_DASHBOARD ?? 'http://localhost:3001',
  admin: process.env.NEXT_PUBLIC_ALAMAT_ADMIN ?? 'http://localhost:3002',
  api: process.env.NEXT_PUBLIC_ALAMAT_API ?? process.env.EXPO_PUBLIC_ALAMAT_API ?? 'http://localhost:8080',
  /** Pembuka usaha contoh di alamat dashboard, diurus Caddy. Kosong berarti tidak ditayangkan, jadi pilihannya tidak tampil. */
  contoh: process.env.NEXT_PUBLIC_ALAMAT_CONTOH ?? '',
  /** Server admin jalan sendiri, terpisah dari server pelanggan. */
  apiAdmin: process.env.NEXT_PUBLIC_ALAMAT_API_ADMIN ?? 'http://localhost:8081',
};
export const KELOMPOK_BANTUAN = ['Cara pakai', 'Data usaha', 'Tagihan', 'Perangkat', 'Akun', 'Modul khusus', 'Lainnya'];
