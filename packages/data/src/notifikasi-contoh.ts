/** Notifikasi karangan buat nyoba alurnya. Yang tampil tetap disaring menurut izin yang lagi masuk. */
import { bukaNotif, dapatNotif, JENIS_NOTIF, type LihatNotif } from './notifikasi';
import type { Notifikasi } from './tipe';

const MENIT = 60000, JAM = 60 * MENIT, HARI = 24 * JAM;
type Contoh = { lalu: number; judul: string; ringkas: string; rincian: [string, string][]; buka?: string; /** Bukan kejadian di satu cabang. */ umum?: true };
const ISI: Record<string, Contoh> = {
  kerja_untukmu: { lalu: 6 * MENIT, judul: 'Ada tugas baru buatmu', ringkas: 'Punya Bu Ani, selesai hari ini jam 16.00', rincian: [['Pelanggan', 'Bu Ani'], ['Selesai sebelum', 'Hari ini, jam 16.00'], ['Dikasih oleh', 'Dewi'], ['Catatan', 'Tolong didahulukan']], buka: 'papan' },
  kerja_baru: { lalu: 12 * MENIT, judul: 'Pesanan baru dari Bu Ani', ringkas: 'Dicatat Rina, diambil hari ini jam 16.00', rincian: [['Pelanggan', 'Bu Ani'], ['Dicatat oleh', 'Rina'], ['Diambil', 'Hari ini, jam 16.00'], ['Bayarnya', 'Uang muka udah masuk']], buka: 'papan' },
  toko_pesan: { lalu: 9 * MENIT, judul: 'Pesanan dari Rani (contoh)', ringkas: 'Nomor T0001, belum dijawab', rincian: [['Nomor', 'T0001'], ['Yang perlu dilakuin', 'Terima atau tolak dulu']], buka: 'toko_online' },
  toko_chat: { lalu: 20 * MENIT, judul: 'Chat dari Rani (contoh)', ringkas: 'Kak, barangnya masih ada?', rincian: [['Dari', 'Rani (contoh)'], ['Yang perlu dilakuin', 'Balas chatnya']], buka: 'toko_online' },
  stok_menipis: { lalu: 48 * MENIT, judul: '3 barang mau habis', ringkas: 'Udah di bawah batas yang kamu pasang', rincian: [['Jumlahnya', '3 barang'], ['Paling sedikit', 'Sisa 2'], ['Saran', 'Belanja sebelum besok']], buka: 'stok' },
  izin_minta: { lalu: 2 * JAM, judul: 'Doni minta izin', ringkas: 'Buat besok, ada keperluan keluarga', rincian: [['Karyawan', 'Doni'], ['Buat kapan', 'Besok, satu hari'], ['Alasan', 'Ada keperluan keluarga'], ['Status', 'Nunggu jawabanmu']], buka: 'absensi' },
  masuk_baru: { lalu: 3 * JAM, judul: 'Akunmu masuk di perangkat baru', ringkas: 'Chrome di HP Android', rincian: [['Perangkat', 'Chrome di HP Android'], ['Kalau bukan kamu', 'Ganti kata sandimu sekarang']], umum: true },
  masuk_salah: { lalu: 26 * JAM, judul: 'Ada yang 5 kali salah kata sandi', ringkas: 'Akunmu masih aman', rincian: [['Hasilnya', 'Belum ada yang berhasil masuk'], ['Kalau bukan kamu', 'Ganti kata sandimu, dan jangan kasih tahu siapa pun']], umum: true },
  bantuan_masuk: { lalu: 50 * JAM, judul: 'Ada yang minta dibantu masuk ke akunmu', ringkas: 'Kalau bukan kamu, tolak sekarang', rincian: [['Dimintain ke', 'Tim BantuUMKM'], ['Kalau bukan kamu', 'Tekan Bukan aku, tolak, di kotak paling atas']], umum: true },
  absen_telat: { lalu: 5 * JAM, judul: 'Doni telat 21 menit', ringkas: 'Masuk 08.21, harusnya 08.00', rincian: [['Karyawan', 'Doni'], ['Jam masuk', '08.21'], ['Harusnya', '08.00']], buka: 'absensi' },
  kas_belum_tutup: { lalu: 13 * JAM, judul: 'Kasirmu belum ditutup', ringkas: 'Udah kebuka lebih dari 12 jam', rincian: [['Lama kebuka', 'Lebih dari 12 jam'], ['Yang perlu dilakuin', 'Hitung uang di laci, lalu tutup kasir']], buka: 'kas' },
  kas_selisih: { lalu: 14 * JAM, judul: 'Uang laci kurang Rp15.000', ringkas: 'Waktu Rina tutup kasir', rincian: [['Kasir', 'Rina'], ['Harusnya', 'Rp865.000'], ['Dihitung', 'Rp850.000'], ['Selisih', 'Kurang Rp15.000']], buka: 'kas' },
  ringkas_harian: { lalu: 15 * JAM, judul: 'Ringkasan jualan kemarin', ringkas: '42 nota, lebih ramai dari hari sebelumnya', rincian: [['Jumlah nota', '42'], ['Dibanding sebelumnya', 'Naik 6 nota'], ['Paling ramai', 'Jam 16 sampai 17']], buka: 'laporan' },
  nota_batal: { lalu: 20 * JAM, judul: 'Ada barang dikembaliin', ringkas: 'Nota 0128, dicatat Rina', rincian: [['Nota', '0128'], ['Dicatat oleh', 'Rina'], ['Uang kembali', 'Rp18.000'], ['Alasan', 'Salah ambil']], buka: 'transaksi' },
  izin_dijawab: { lalu: 21 * JAM, judul: 'Izinmu disetujui', ringkas: 'Buat hari Senin, satu hari', rincian: [['Dijawab oleh', 'Dewi'], ['Jawabannya', 'Disetujui'], ['Buat kapan', 'Senin, satu hari']], buka: 'absensi' },
  bon_tempo: { lalu: 26 * JAM, judul: 'Bon Pak Budi jatuh tempo', ringkas: 'Sisa Rp120.000 belum dibayar', rincian: [['Pelanggan', 'Pak Budi'], ['Sisa bon', 'Rp120.000'], ['Jatuh tempo', 'Hari ini']], buka: 'pelanggan' },
  kerja_telat: { lalu: 28 * JAM, judul: '2 pesanan lewat waktunya', ringkas: 'Paling lama telat satu hari', rincian: [['Jumlahnya', '2 pesanan'], ['Paling lama', 'Telat satu hari'], ['Saran', 'Kabari pelanggannya dulu']], buka: 'papan' },
  belanja_datang: { lalu: 2 * HARI, judul: 'Belanjaan belum datang', ringkas: 'Dari Toko Sumber, harusnya kemarin', rincian: [['Pemasok', 'Toko Sumber'], ['Harusnya datang', 'Kemarin'], ['Status', 'Belum dicatat diterima']], buka: 'pembelian' },
  biaya_besar: { lalu: 2 * HARI + 3 * JAM, judul: 'Pengeluaran Rp750.000 dicatat', ringkas: 'Buat servis kulkas, dicatat Dewi', rincian: [['Buat apa', 'Servis kulkas'], ['Jumlah', 'Rp750.000'], ['Dicatat oleh', 'Dewi']], buka: 'pengeluaran' },
  toko_dicek: { lalu: 2 * HARI + 6 * JAM, judul: 'Toko online-mu udah tampil', ringkas: 'Tinggal bagiin alamatnya ke pembelimu', rincian: [['Dicek oleh', 'Tim BantuUMKM'], ['Hasilnya', 'Disetujui']], buka: 'toko_online' },
  bantuan_dibalas: { lalu: 3 * HARI, judul: 'Pertanyaanmu udah dijawab', ringkas: 'Soal cara cetak struk', rincian: [['Soal', 'Cara cetak struk'], ['Dijawab oleh', 'Tim BantuUMKM']], buka: 'bantuan', umum: true },
  harga_naik: { lalu: 5 * HARI, judul: 'Harga Paket Tumbuh berubah mulai 1 bulan lagi', ringkas: 'Yang udah kamu bayar nggak berubah', rincian: [['Sebulan', 'Rp159.000 jadi Rp169.000'], ['Mulai', 'Satu bulan lagi'], ['Yang udah dibayar', 'Nggak berubah sampai masanya habis']], buka: 'paket', umum: true },
  paket_habis: { lalu: 4 * HARI, judul: 'Paketmu habis 3 hari lagi', ringkas: 'Perpanjang biar bisa tetap nyatet', rincian: [['Sisa waktu', '3 hari'], ['Kalau lewat', 'Masih bisa nyatet 3 hari, setelah itu cuma bisa dilihat']], buka: 'paket', umum: true },
};
const MULAI = Date.now();
const KUNCI = 'bantuumkm-notifikasi';
type Simpan = { dibaca: string[]; dihapus: string[]; mati: Record<string, string[]>; biaya_besar: string };
const baca = (): Simpan => { const kosong = { dibaca: [], dihapus: [], mati: {}, biaya_besar: '500000' }; try { return { ...kosong, ...(JSON.parse(localStorage.getItem(KUNCI) ?? '{}') as Partial<Simpan>) }; } catch { return kosong; } };
const tulis = (baru: Partial<Simpan>) => { try { localStorage.setItem(KUNCI, JSON.stringify({ ...baca(), ...baru })); } catch { /* Tetap jalan, cuma nggak keinget. */ } };
export const notifikasiContoh = {
  /** `siapa` membedakan usaha dan peran, jadi yang dibaca pemilik nggak ikut kebaca di kasir. */
  daftar(siapa: string, cabang: string, l: LihatNotif): Notifikasi[] {
    const simpan = baca(), dibaca = new Set(simpan.dibaca);
    return JENIS_NOTIF.flatMap((j): Notifikasi[] => {
      const c = ISI[j.kunci];
      if (!c || !dapatNotif(j, l)) return [];
      const id = `${siapa}|${j.kunci}`;
      if (simpan.dihapus.includes(id)) return [];
      return [{ id, jenis: j.kunci, judul: c.judul, ringkas: c.ringkas, waktu: new Date(MULAI - c.lalu).toISOString(), cabang: c.umum ? null : cabang, penting: !!j.penting, sebab: j.sebab, dibaca: dibaca.has(id), rincian: c.rincian.map(([nama, isi]) => ({ nama, isi })), buka: bukaNotif(j.kunci, c.buka === 'papan' ? l.papan : c.buka) }];
    }).sort((a, b) => b.waktu.localeCompare(a.waktu));
  },
  tandai(id: string[]) { tulis({ dibaca: [...new Set([...baca().dibaca, ...id])].slice(-400) }); },
  hapus(id: string[]) { tulis({ dihapus: [...new Set([...baca().dihapus, ...id])].slice(-400) }); },
  jenis: (l: LihatNotif) => JENIS_NOTIF.filter((j) => !j.kunci.startsWith('masuk_') && j.kunci !== 'bon_tempo' && dapatNotif(j, l)),
  mati: (siapa: string) => baca().mati[siapa] ?? [],
  batas: () => baca().biaya_besar,
  atur(siapa: string, mati: string[], batas?: string) { tulis({ mati: { ...baca().mati, [siapa]: mati }, ...(batas && { biaya_besar: batas }) }); },
};
