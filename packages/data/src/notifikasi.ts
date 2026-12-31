/** Jenis notifikasi dan siapa yang dapat. Sasarannya dari izin menu, bukan nama peran, jadi peran buatan sendiri ikut benar. Rencana lengkapnya di docs/rancangan/notifikasi.md. */
import { PEMILIK } from './peran';
import { cariModul } from './peta';
import type { BelumNotif, Hak, Notifikasi, Ringkasan } from './tipe';
export type { BelumNotif };
import { formatHariPanjang, formatJam, formatPanjang, hariIniTeks } from './waktu';

export type JenisNotif = {
  kunci: string; nama: string; /** Teks tombol ke halamannya. */ tombol?: string;
  /** Menu yang izinnya dilihat. `papan` berarti menu kerja usaha itu: pesanan, dapur, jadwal, dan lainnya. */
  modul: string | null; hak?: Hak[];
  /** Cuma pemilik, atau semua orang selain pemilik. */
  cuma?: 'pemilik' | 'karyawan';
  /** Kenapa orang ini dapat. */
  sebab: string; penting?: boolean;
};
const UBAH: Hak[] = ['buat', 'kelola'], ATUR: Hak[] = ['kelola'], SENDIRI: Hak[] = ['sendiri'];
export const JENIS_NOTIF: JenisNotif[] = [
  { kunci: 'toko_pesan', nama: 'Pesanan online', tombol: 'Lihat pesanannya', modul: 'toko_online', hak: UBAH, sebab: 'Kamu ngurus toko online.', penting: true },
  { kunci: 'toko_chat', nama: 'Chat pembeli', tombol: 'Baca chatnya', modul: 'toko_online', hak: UBAH, sebab: 'Kamu ngurus toko online.', penting: true },
  { kunci: 'toko_dicek', nama: 'Kabar dari tim soal tokomu', tombol: 'Lihat tokomu', modul: 'toko_online', hak: ATUR, sebab: 'Kamu ngelola toko online.', penting: true },
  { kunci: 'stok_menipis', nama: 'Barang mau habis', tombol: 'Lihat stok', modul: 'stok', hak: UBAH, sebab: 'Kamu ngurus stok.', penting: true },
  { kunci: 'belanja_datang', nama: 'Belanjaan belum datang', tombol: 'Lihat belanjaan', modul: 'pembelian', hak: UBAH, sebab: 'Kamu ngurus belanja.' },
  { kunci: 'kerja_baru', nama: 'Pesanan baru', tombol: 'Lihat pesanannya', modul: 'papan', hak: UBAH, sebab: 'Kamu ngurus pesanan.' },
  { kunci: 'kerja_telat', nama: 'Pesanan lewat waktu', tombol: 'Lihat pesanannya', modul: 'papan', hak: UBAH, sebab: 'Kamu ngurus pesanan.', penting: true },
  { kunci: 'kerja_untukmu', nama: 'Tugas buatmu', tombol: 'Lihat tugasnya', modul: 'papan', hak: SENDIRI, sebab: 'Tugas ini dikasih ke kamu.', penting: true },
  { kunci: 'kas_selisih', nama: 'Uang laci selisih', tombol: 'Lihat kas', modul: 'kas', hak: ATUR, sebab: 'Kamu ngatur kas.', penting: true },
  { kunci: 'kas_belum_tutup', nama: 'Kasir belum ditutup', tombol: 'Tutup kasir', modul: 'kas', hak: SENDIRI, sebab: 'Kasir ini kamu yang buka.' },
  { kunci: 'nota_batal', nama: 'Barang dikembaliin', tombol: 'Lihat transaksi', modul: 'transaksi', hak: ATUR, sebab: 'Kamu ngatur transaksi.', penting: true },
  { kunci: 'bon_tempo', nama: 'Bon jatuh tempo', tombol: 'Lihat pelanggan', modul: 'pelanggan', hak: UBAH, sebab: 'Kamu ngurus pelanggan.' },
  { kunci: 'biaya_besar', nama: 'Pengeluaran besar', tombol: 'Lihat pengeluaran', modul: 'pengeluaran', hak: ATUR, sebab: 'Kamu ngatur pengeluaran.' },
  { kunci: 'ringkas_harian', nama: 'Ringkasan hari ini', tombol: 'Buka laporan', modul: 'laporan', sebab: 'Kamu boleh lihat laporan.' },
  { kunci: 'absen_telat', nama: 'Karyawan telat', tombol: 'Lihat absensi', modul: 'absensi', hak: ATUR, sebab: 'Kamu ngatur absensi.' },
  { kunci: 'izin_minta', nama: 'Minta izin', tombol: 'Jawab izinnya', modul: 'absensi', hak: ATUR, sebab: 'Kamu ngatur absensi.', penting: true },
  { kunci: 'izin_dijawab', nama: 'Izinmu dijawab', tombol: 'Lihat absensi', modul: 'absensi', cuma: 'karyawan', hak: ['sendiri', 'lihat', 'buat'], sebab: 'Ini izin yang kamu ajukan.' },
  { kunci: 'paket_habis', nama: 'Paket mau habis', tombol: 'Lihat paket', modul: null, cuma: 'pemilik', sebab: 'Kamu pemilik usaha ini.', penting: true },
  { kunci: 'harga_naik', nama: 'Harga paket naik', tombol: 'Lihat paket', modul: null, cuma: 'pemilik', sebab: 'Kamu pemilik usaha ini.', penting: true },
  { kunci: 'bantuan_dibalas', nama: 'Bantuan dibalas', tombol: 'Baca jawabannya', modul: null, cuma: 'pemilik', sebab: 'Kamu pemilik usaha ini.' },
  { kunci: 'masuk_baru', nama: 'Masuk dari perangkat baru', modul: null, sebab: 'Ini akunmu sendiri.', penting: true },
  { kunci: 'masuk_salah', nama: 'Ada yang salah kata sandi', modul: null, sebab: 'Ini akunmu sendiri.', penting: true },
  { kunci: 'bantuan_masuk', nama: 'Minta bantuan masuk', modul: null, cuma: 'pemilik', sebab: 'Ini akunmu sendiri.', penting: true },
];
/** Penting tapi bukan masalah, jadi gambarnya lonceng, bukan tanda bahaya. */
const KABAR = new Set(['toko_pesan', 'toko_chat', 'toko_dicek', 'kerja_untukmu', 'izin_minta', 'izin_dijawab', 'bantuan_dibalas']);
export const notifMasalah = (n: Pick<Notifikasi, 'jenis' | 'penting'>) => n.penting && !KABAR.has(n.jenis);
/** Halaman yang dibuka dipilih dari daftar tetap, jadi kiriman dari luar nggak bisa mengarahkan ke tempat lain. */
export const bukaNotif = (kunci: string, modul: string | null | undefined): Notifikasi['buka'] => { const teks = JENIS_NOTIF.find((j) => j.kunci === kunci)?.tombol; return teks && modul && (cariModul(modul)?.halaman || ['paket', 'bantuan'].includes(modul)) ? { modul, teks } : null; };
export type LihatNotif = { peran: string; /** Menu kerja usaha ini, kalau ada. */ papan: string | null; hak: (modul: string) => Hak | null };
/** Aturan yang sama dipakai server, di apps/api/internal/notify/kinds.go. Uji di sana membandingkan keduanya. Menu yang mati atau terkunci paket izinnya kosong, jadi notifikasinya juga nggak ada. */
export function dapatNotif(j: JenisNotif, l: LihatNotif): boolean {
  if (j.cuma && (j.cuma === 'pemilik') !== (l.peran === PEMILIK)) return false;
  if (!j.modul) return true;
  const m = j.modul === 'papan' ? l.papan : j.modul;
  const h = m ? l.hak(m) : null;
  return !!h && (!j.hak || j.hak.includes(h));
}
export const BELUM_KOSONG: BelumNotif = { jumlah: 0, menu: {}, toko: { pesanan: 0, chat: 0, proses: 0, cek: 0 } };
/** Angka di tiap menu. Modul yang dipecah jadi beberapa menu, misalnya cucian, angkanya cuma di menu pertamanya supaya nggak dobel. */
export function angkaMenu(b: BelumNotif, menu: readonly { kunci: string; modul: string }[]): Record<string, number> {
  const isi: Record<string, number> = {}, udah = new Set<string>();
  for (const m of menu) { if (udah.has(m.modul)) continue; udah.add(m.modul); const n = b.menu[m.modul] ?? 0; if (n > 0) isi[m.kunci] = n; }
  return isi;
}
export const teksAngka = (n: number) => (n > 99 ? '99+' : String(n));
/** Yang nunggu di toko online, buat "Perlu dicek" di Beranda. */
export const dicekToko = ({ toko }: BelumNotif): Ringkasan['perlu_dicek'] => [
  ...(toko.pesanan ? [{ id: 'toko-pesanan', modul: 'toko_online', teks: `${toko.pesanan} pesanan online belum dijawab`, tingkat: 'penting' as const, tautan: 'toko_online?bagian=pesanan' }] : []),
  ...(toko.chat ? [{ id: 'toko-chat', modul: 'toko_online', teks: `${toko.chat} chat pembeli belum dibaca`, tingkat: 'penting' as const, tautan: 'toko_online?bagian=chat' }] : []),
  ...(toko.cek ? [{ id: 'toko-cek', modul: 'toko_online', teks: `${toko.cek} pesanan online perlu dicek`, tingkat: 'penting' as const, tautan: 'toko_online?bagian=pesanan' }] : []),
  ...(toko.proses ? [{ id: 'toko-proses', modul: 'pesanan', teks: `${toko.proses} pesanan online tinggal kamu proses`, tingkat: 'penting' as const, tautan: 'pesanan' }] : []),
];
/** Judul kelompok harinya di riwayat. */
export const hariNotif = (w: string) => (hariIniTeks(w) === hariIniTeks() ? 'Hari ini' : hariIniTeks(w) === hariIniTeks(Date.now() - 86400000) ? 'Kemarin' : formatHariPanjang(w));
/** Rincian yang selalu ada: hari, tanggal, jam, cabang, dan kenapa orang ini dapat. */
export const rincianNotif = (x: Notifikasi): Notifikasi['rincian'] => [
  { nama: 'Waktunya', isi: `${formatHariPanjang(x.waktu).split(',')[0]}, ${formatPanjang(x.waktu)}, jam ${formatJam(x.waktu)}` },
  ...(x.cabang ? [{ nama: 'Cabang', isi: x.cabang }] : []), ...x.rincian, { nama: 'Kenapa kamu dapat ini', isi: x.sebab },
];
