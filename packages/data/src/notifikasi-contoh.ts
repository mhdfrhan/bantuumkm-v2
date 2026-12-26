/** Notifikasi karangan buat nyoba alurnya. Yang tampil tetap disaring menurut izin yang lagi masuk. */
import { dapatNotif, JENIS_NOTIF, type LihatNotif, type Notifikasi } from './notifikasi';

const MENIT = 60000, JAM = 60 * MENIT, HARI = 24 * JAM;
type Contoh = { lalu: number; judul: string; ringkas: string; rincian: [string, string][]; buka?: [string, string]; /** Bukan kejadian di satu cabang. */ umum?: true };
const ISI: Record<string, Contoh> = {
  kerja_untukmu: { lalu: 6 * MENIT, judul: 'Ada tugas baru buatmu', ringkas: 'Punya Bu Ani, selesai hari ini jam 16.00', rincian: [['Pelanggan', 'Bu Ani'], ['Selesai sebelum', 'Hari ini, jam 16.00'], ['Dikasih oleh', 'Dewi'], ['Catatan', 'Tolong didahulukan']], buka: ['papan', 'Lihat tugasnya'] },
  kerja_baru: { lalu: 12 * MENIT, judul: 'Pesanan baru dari Bu Ani', ringkas: 'Dicatat Rina, diambil hari ini jam 16.00', rincian: [['Pelanggan', 'Bu Ani'], ['Dicatat oleh', 'Rina'], ['Diambil', 'Hari ini, jam 16.00'], ['Bayarnya', 'Uang muka udah masuk']], buka: ['papan', 'Lihat pesanannya'] },
  stok_menipis: { lalu: 48 * MENIT, judul: '3 barang mau habis', ringkas: 'Udah di bawah batas yang kamu pasang', rincian: [['Jumlahnya', '3 barang'], ['Paling sedikit', 'Sisa 2'], ['Saran', 'Belanja sebelum besok']], buka: ['stok', 'Lihat stok'] },
  izin_minta: { lalu: 2 * JAM, judul: 'Doni minta izin', ringkas: 'Buat besok, ada keperluan keluarga', rincian: [['Karyawan', 'Doni'], ['Buat kapan', 'Besok, satu hari'], ['Alasan', 'Ada keperluan keluarga'], ['Status', 'Nunggu jawabanmu']], buka: ['absensi', 'Jawab izinnya'] },
  masuk_baru: { lalu: 3 * JAM, judul: 'Akunmu masuk di perangkat baru', ringkas: 'Chrome di HP Android', rincian: [['Perangkat', 'Chrome di HP Android'], ['Kalau bukan kamu', 'Ganti kata sandimu sekarang']], umum: true },
  absen_telat: { lalu: 5 * JAM, judul: 'Doni telat 21 menit', ringkas: 'Masuk 08.21, harusnya 08.00', rincian: [['Karyawan', 'Doni'], ['Jam masuk', '08.21'], ['Harusnya', '08.00']], buka: ['absensi', 'Lihat absensi'] },
  kas_belum_tutup: { lalu: 13 * JAM, judul: 'Kasirmu belum ditutup', ringkas: 'Udah kebuka lebih dari 12 jam', rincian: [['Lama kebuka', 'Lebih dari 12 jam'], ['Yang perlu dilakuin', 'Hitung uang di laci, lalu tutup kasir']], buka: ['kas', 'Tutup kasir'] },
  kas_selisih: { lalu: 14 * JAM, judul: 'Uang laci kurang Rp15.000', ringkas: 'Waktu Rina tutup kasir', rincian: [['Kasir', 'Rina'], ['Harusnya', 'Rp865.000'], ['Dihitung', 'Rp850.000'], ['Selisih', 'Kurang Rp15.000']], buka: ['kas', 'Lihat kas'] },
  ringkas_harian: { lalu: 15 * JAM, judul: 'Ringkasan jualan kemarin', ringkas: '42 nota, lebih ramai dari hari sebelumnya', rincian: [['Jumlah nota', '42'], ['Dibanding sebelumnya', 'Naik 6 nota'], ['Paling ramai', 'Jam 16 sampai 17']], buka: ['laporan', 'Buka laporan'] },
  nota_batal: { lalu: 20 * JAM, judul: 'Ada barang dikembaliin', ringkas: 'Nota 0128, dicatat Rina', rincian: [['Nota', '0128'], ['Dicatat oleh', 'Rina'], ['Uang kembali', 'Rp18.000'], ['Alasan', 'Salah ambil']], buka: ['transaksi', 'Lihat transaksi'] },
  izin_dijawab: { lalu: 21 * JAM, judul: 'Izinmu disetujui', ringkas: 'Buat hari Senin, satu hari', rincian: [['Dijawab oleh', 'Dewi'], ['Jawabannya', 'Disetujui'], ['Buat kapan', 'Senin, satu hari']], buka: ['absensi', 'Lihat absensi'] },
  bon_tempo: { lalu: 26 * JAM, judul: 'Bon Pak Budi jatuh tempo', ringkas: 'Sisa Rp120.000 belum dibayar', rincian: [['Pelanggan', 'Pak Budi'], ['Sisa bon', 'Rp120.000'], ['Jatuh tempo', 'Hari ini']], buka: ['pelanggan', 'Lihat pelanggan'] },
  kerja_telat: { lalu: 28 * JAM, judul: '2 pesanan lewat waktunya', ringkas: 'Paling lama telat satu hari', rincian: [['Jumlahnya', '2 pesanan'], ['Paling lama', 'Telat satu hari'], ['Saran', 'Kabari pelanggannya dulu']], buka: ['papan', 'Lihat pesanannya'] },
  belanja_datang: { lalu: 2 * HARI, judul: 'Belanjaan belum datang', ringkas: 'Dari Toko Sumber, harusnya kemarin', rincian: [['Pemasok', 'Toko Sumber'], ['Harusnya datang', 'Kemarin'], ['Status', 'Belum dicatat diterima']], buka: ['pembelian', 'Lihat belanjaan'] },
  biaya_besar: { lalu: 2 * HARI + 3 * JAM, judul: 'Pengeluaran Rp750.000 dicatat', ringkas: 'Buat servis kulkas, dicatat Dewi', rincian: [['Buat apa', 'Servis kulkas'], ['Jumlah', 'Rp750.000'], ['Dicatat oleh', 'Dewi']], buka: ['pengeluaran', 'Lihat pengeluaran'] },
  bantuan_dibalas: { lalu: 3 * HARI, judul: 'Pertanyaanmu udah dijawab', ringkas: 'Soal cara cetak struk', rincian: [['Soal', 'Cara cetak struk'], ['Dijawab oleh', 'Tim BantuUMKM']], buka: ['bantuan', 'Baca jawabannya'], umum: true },
  paket_habis: { lalu: 4 * HARI, judul: 'Paketmu habis 3 hari lagi', ringkas: 'Perpanjang biar bisa tetap nyatet', rincian: [['Sisa waktu', '3 hari'], ['Kalau lewat', 'Masih bisa nyatet 3 hari, setelah itu cuma bisa dilihat']], buka: ['paket', 'Lihat paket'], umum: true },
};
const MULAI = Date.now();
const KUNCI = 'bantuumkm-notifikasi';
type Simpan = { dibaca: string[]; ajakan: 'nyala' | 'tolak' | number | null };
const pendengar = new Set<() => void>();
let kini: Simpan | null = null;
const KOSONG: Simpan = { dibaca: [], ajakan: null };
function keadaan(): Simpan {
  if (!kini) try { kini = { ...KOSONG, ...(JSON.parse(localStorage.getItem(KUNCI) ?? '{}') as Partial<Simpan>) }; } catch { kini = KOSONG; }
  return kini;
}
function ubah(baru: Partial<Simpan>) { kini = { ...keadaan(), ...baru }; try { localStorage.setItem(KUNCI, JSON.stringify(kini)); } catch { /* Tetap jalan, cuma nggak keinget. */ } pendengar.forEach((f) => f()); }
export const notifikasiContoh = {
  /** `siapa` membedakan usaha dan peran, jadi yang dibaca pemilik nggak ikut kebaca di kasir. */
  daftar(siapa: string, cabang: string, l: LihatNotif): Notifikasi[] {
    return JENIS_NOTIF.flatMap((j): Notifikasi[] => {
      const c = ISI[j.kunci];
      if (!c || !dapatNotif(j, l)) return [];
      const modul = c.buka?.[0] === 'papan' ? l.papan : c.buka?.[0];
      return [{ id: `${siapa}|${j.kunci}`, jenis: j.kunci, judul: c.judul, ringkas: c.ringkas, waktu: new Date(MULAI - c.lalu).toISOString(), cabang: c.umum ? null : cabang, penting: !!j.penting, sebab: j.sebab, rincian: c.rincian.map(([nama, isi]) => ({ nama, isi })), buka: modul ? { modul, teks: c.buka![1] } : null }];
    }).sort((a, b) => b.waktu.localeCompare(a.waktu));
  },
  keadaan, awal: () => KOSONG,
  pantau(f: () => void) { pendengar.add(f); return () => { pendengar.delete(f); }; },
  baca(id: string[]) { ubah({ dibaca: [...new Set([...keadaan().dibaca, ...id])].slice(-400) }); },
  /** `nanti` ditanya lagi seminggu kemudian. */
  jawab(a: 'nyala' | 'tolak' | 'nanti') { ubah({ ajakan: a === 'nanti' ? Date.now() + 7 * HARI : a }); },
  perluAjak: () => { const a = keadaan().ajakan; return a === null || (typeof a === 'number' && a < Date.now()); },
};
