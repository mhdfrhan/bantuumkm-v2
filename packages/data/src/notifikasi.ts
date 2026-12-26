/** Jenis notifikasi dan siapa yang dapat. Sasarannya dari izin menu, bukan nama peran, jadi peran buatan sendiri ikut benar. Rencana lengkapnya di docs/rancangan/notifikasi.md. */
import { PEMILIK } from './peran';
import type { Hak } from './tipe';
import { formatHariPanjang, formatJam, formatPanjang, hariIniTeks } from './waktu';

export type JenisNotif = {
  kunci: string; nama: string;
  /** Menu yang izinnya dilihat. `papan` berarti menu kerja usaha itu: pesanan, dapur, jadwal, dan lainnya. */
  modul: string | null; hak?: Hak[];
  /** Cuma pemilik, atau semua orang selain pemilik. */
  cuma?: 'pemilik' | 'karyawan';
  /** Kenapa orang ini dapat. */
  sebab: string; penting?: boolean;
};
const UBAH: Hak[] = ['buat', 'kelola'], ATUR: Hak[] = ['kelola'], SENDIRI: Hak[] = ['sendiri'];
export const JENIS_NOTIF: JenisNotif[] = [
  { kunci: 'stok_menipis', nama: 'Barang mau habis', modul: 'stok', hak: UBAH, sebab: 'Kamu ngurus stok.', penting: true },
  { kunci: 'belanja_datang', nama: 'Belanjaan belum datang', modul: 'pembelian', hak: UBAH, sebab: 'Kamu ngurus belanja.' },
  { kunci: 'kerja_baru', nama: 'Pesanan baru', modul: 'papan', hak: UBAH, sebab: 'Kamu ngurus pesanan.' },
  { kunci: 'kerja_telat', nama: 'Pesanan lewat waktu', modul: 'papan', hak: UBAH, sebab: 'Kamu ngurus pesanan.', penting: true },
  { kunci: 'kerja_untukmu', nama: 'Tugas buatmu', modul: 'papan', hak: SENDIRI, sebab: 'Tugas ini dikasih ke kamu.', penting: true },
  { kunci: 'kas_selisih', nama: 'Uang laci selisih', modul: 'kas', hak: ATUR, sebab: 'Kamu ngatur kas.', penting: true },
  { kunci: 'kas_belum_tutup', nama: 'Kasir belum ditutup', modul: 'kas', hak: SENDIRI, sebab: 'Kasir ini kamu yang buka.' },
  { kunci: 'nota_batal', nama: 'Barang dikembaliin', modul: 'transaksi', hak: ATUR, sebab: 'Kamu ngatur transaksi.', penting: true },
  { kunci: 'bon_tempo', nama: 'Bon jatuh tempo', modul: 'pelanggan', hak: UBAH, sebab: 'Kamu ngurus pelanggan.' },
  { kunci: 'biaya_besar', nama: 'Pengeluaran besar', modul: 'pengeluaran', hak: ATUR, sebab: 'Kamu ngatur pengeluaran.' },
  { kunci: 'ringkas_harian', nama: 'Ringkasan hari ini', modul: 'laporan', sebab: 'Kamu boleh lihat laporan.' },
  { kunci: 'absen_telat', nama: 'Karyawan telat', modul: 'absensi', hak: ATUR, sebab: 'Kamu ngatur absensi.' },
  { kunci: 'izin_minta', nama: 'Minta izin', modul: 'absensi', hak: ATUR, sebab: 'Kamu ngatur absensi.', penting: true },
  { kunci: 'izin_dijawab', nama: 'Izinmu dijawab', modul: 'absensi', cuma: 'karyawan', hak: ['sendiri', 'lihat', 'buat'], sebab: 'Ini izin yang kamu ajukan.' },
  { kunci: 'paket_habis', nama: 'Paket mau habis', modul: null, cuma: 'pemilik', sebab: 'Kamu pemilik usaha ini.', penting: true },
  { kunci: 'bantuan_dibalas', nama: 'Bantuan dibalas', modul: null, cuma: 'pemilik', sebab: 'Kamu pemilik usaha ini.' },
  { kunci: 'masuk_baru', nama: 'Masuk dari perangkat baru', modul: null, sebab: 'Ini akunmu sendiri.', penting: true },
];
export type LihatNotif = { peran: string; /** Menu kerja usaha ini, kalau ada. */ papan: string | null; hak: (modul: string) => Hak | null };
/** Aturan yang sama dipakai server nanti. Menu yang mati atau terkunci paket izinnya kosong, jadi notifikasinya juga nggak ada. */
export function dapatNotif(j: JenisNotif, l: LihatNotif): boolean {
  if (j.cuma && (j.cuma === 'pemilik') !== (l.peran === PEMILIK)) return false;
  if (!j.modul) return true;
  const m = j.modul === 'papan' ? l.papan : j.modul;
  const h = m ? l.hak(m) : null;
  return !!h && (!j.hak || j.hak.includes(h));
}
export type Notifikasi = {
  id: string; jenis: string; judul: string; ringkas: string; waktu: string; cabang: string | null; penting: boolean; sebab: string;
  rincian: { nama: string; isi: string }[];
  /** Halaman yang dibuka dari tombolnya. */
  buka: { modul: string; teks: string } | null;
};
/** Judul kelompok harinya di riwayat. */
export const hariNotif = (w: string) => (hariIniTeks(w) === hariIniTeks() ? 'Hari ini' : hariIniTeks(w) === hariIniTeks(Date.now() - 86400000) ? 'Kemarin' : formatHariPanjang(w));
/** Rincian yang selalu ada: hari, tanggal, jam, cabang, dan kenapa orang ini dapat. */
export const rincianNotif = (x: Notifikasi): Notifikasi['rincian'] => [
  { nama: 'Waktunya', isi: `${formatHariPanjang(x.waktu).split(',')[0]}, ${formatPanjang(x.waktu)}, jam ${formatJam(x.waktu)}` },
  ...(x.cabang ? [{ nama: 'Cabang', isi: x.cabang }] : []), ...x.rincian, { nama: 'Kenapa kamu dapat ini', isi: x.sebab },
];
