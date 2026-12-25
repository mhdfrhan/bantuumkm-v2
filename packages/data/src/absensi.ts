/** Hitungan absensi. Tanggal dan jam selalu dibaca di zona waktu cabangnya, bukan di HP yang dipakai. */
import type { Absen, IsiAbsensi, JamKerja, OrangAbsen } from './tipe';

const GESER: Record<string, string> = { 'Asia/Jakarta': '+07:00', 'Asia/Makassar': '+08:00', 'Asia/Jayapura': '+09:00' };
const SELISIH: Record<string, number> = { 'Asia/Jakarta': 7, 'Asia/Makassar': 8, 'Asia/Jayapura': 9 };
const geser = (w: string | number | Date, zona: string) => new Date(+new Date(w) + (SELISIH[zona] ?? 7) * 3600000).toISOString();
export const tanggalDi = (zona: string, w: string | number | Date = Date.now()) => geser(w, zona).slice(0, 10);
export const jamDi = (zona: string, w: string) => geser(w, zona).slice(11, 16);
export const keWaktu = (tanggal: string, jam: string, zona: string) => new Date(`${tanggal}T${jam}:00${GESER[zona] ?? '+07:00'}`).toISOString();
export const hariKe = (tanggal: string) => new Date(`${tanggal}T00:00:00Z`).getUTCDay();
const menit = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3, 5));
export const LUPA_PULANG_JAM = 16;
/** Server punya aturan yang sama dan tetap yang menentukan. Di layar dipakai supaya orangnya langsung tahu. */
export const pinGampang = (p: string) => /^(.)\1*$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p) || /^(..)\1\1$|^(...)\2$/.test(p);
export const KATA_PIN = 'Gampang ditebak. Pilih angka lain, ya.';
/** Yang masih jalan didahulukan, supaya yang kerjanya lewat tengah malam tetap bisa absen pulang. */
export const absenKini = (d: Pick<IsiAbsensi, 'isi' | 'aku' | 'hari_ini'>): Absen | null => { const punya = d.isi.filter((x) => x.karyawan_id === d.aku && x.status !== 'ditolak'); return punya.find((x) => x.jenis === 'hadir' && !x.pulang && !lupaPulang(x)) ?? punya.find((x) => x.tanggal === d.hari_ini) ?? null; };

/** Menit telatnya. Yang nggak punya jam kerja tetap nggak pernah dihitung telat. */
export function hitungTelat(jam: JamKerja | null | undefined, tanggal: string, masuk: string, zona: string, toleransi: number): number {
  if (!jam?.hari.includes(hariKe(tanggal))) return 0;
  const lewat = menit(jamDi(zona, masuk)) - menit(jam.mulai);
  return lewat > toleransi ? lewat : 0;
}
export const menitKerja = (a: Pick<Absen, 'masuk' | 'pulang'>) => (a.masuk && a.pulang ? Math.max(0, Math.floor((+new Date(a.pulang) - +new Date(a.masuk)) / 60000)) : 0);
export const tulisLama = (m: number) => (m < 60 ? `${m} menit` : `${Math.floor(m / 60)} jam${m % 60 ? ` ${m % 60} menit` : ''}`);
/** Masuk tapi nggak pernah absen pulang. */
export const lupaPulang = (a: Absen, kini = Date.now()) => !!a.masuk && !a.pulang && kini - +new Date(a.masuk) > LUPA_PULANG_JAM * 3600000;
export type KeadaanAbsen = 'cek' | 'kerja' | 'pulang' | 'izin' | 'sakit' | 'libur' | 'belum' | 'lupa' | 'kosong';
export function keadaan(o: OrangAbsen, isi: Absen[], tanggal: string): { k: KeadaanAbsen; a: Absen | null } {
  const a = isi.find((x) => x.karyawan_id === o.id && x.tanggal === tanggal && (x.status === 'sah' || (x.status === 'menunggu' && x.jenis === 'hadir'))) ?? null;
  if (!a) return { k: o.jam && !o.jam.hari.includes(hariKe(tanggal)) ? 'libur' : tanggal < o.sejak ? 'kosong' : 'belum', a };
  if (a.status === 'menunggu') return { k: 'cek', a };
  return { k: a.jenis !== 'hadir' ? a.jenis : a.pulang ? 'pulang' : lupaPulang(a) ? 'lupa' : 'kerja', a };
}
/** Rekap sebulan. Bolong cuma dihitung buat yang punya jadwal tetap, dan hari ini belum ikut dihitung. */
export function rekap(d: IsiAbsensi, bulan: string) {
  const akhir = new Date(Date.UTC(Number(bulan.slice(0, 4)), Number(bulan.slice(5, 7)), 0)).getUTCDate();
  return d.orang.map((o) => {
    const punya = d.isi.filter((a) => a.karyawan_id === o.id && a.status === 'sah' && a.tanggal.startsWith(bulan));
    const hadir = punya.filter((a) => a.jenis === 'hadir');
    let bolong = 0;
    if (o.jam) for (let n = 1; n <= akhir; n++) { const t = `${bulan}-${String(n).padStart(2, '0')}`; if (t >= o.sejak && t < d.hari_ini && o.jam.hari.includes(hariKe(t)) && !punya.some((a) => a.tanggal === t)) bolong++; }
    return { orang: o, hadir: hadir.length, telat: hadir.filter((a) => a.telat > 0).length, izin: punya.length - hadir.length, bolong, menit: hadir.reduce((n, a) => n + menitKerja(a), 0), perlu: hadir.filter((a) => lupaPulang(a)).length };
  });
}
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const geserHari = (t: string, n: number) => new Date(+new Date(`${t}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const geserBulan = (b: string, n: number) => new Date(Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1 + n, 15)).toISOString().slice(0, 7);
export const namaBulan = (b: string) => `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
/** 2026-12-24 jadi 24 Desember 2026, tanpa kegeser zona waktu. */
export const tulisTanggal = (t: string) => `${Number(t.slice(8, 10))} ${namaBulan(t)}`;
export const bulanSetahun = (b: string) => Array.from({ length: 12 }, (_, i) => `${b.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`);
/** Isi kalender sebulan. `kosong` = kotak kosong sebelum tanggal 1, minggunya mulai Senin. */
export function hariSebulan(b: string): { kosong: number; hari: string[] } {
  const [th, bl] = [Number(b.slice(0, 4)), Number(b.slice(5, 7))];
  return { kosong: (new Date(Date.UTC(th, bl - 1, 1)).getUTCDay() + 6) % 7, hari: Array.from({ length: new Date(Date.UTC(th, bl, 0)).getUTCDate() }, (_, i) => `${b}-${String(i + 1).padStart(2, '0')}`) };
}
