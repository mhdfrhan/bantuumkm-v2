/**
 * Semua jam di layar memakai jam setempat cabang yang lagi dibuka: WIB, WITA, atau WIT, bukan jam di HP atau laptopnya.
 * Sebelum ada cabang yang dibuka, dipakai jam perangkatnya.
 */
const SELISIH: Record<string, number> = { 'Asia/Jakarta': 420, 'Asia/Makassar': 480, 'Asia/Jayapura': 540 };
const MENIT = 60000;
let zona: number | null = null;
export const pakaiZona = (z: string | null | undefined) => { zona = z ? SELISIH[z] ?? null : null; };

const TANPA_ZONA = /^\d{4}-\d{2}-\d{2}(T[\d:.]+)?$/;
/** Tanggal yang bagian UTC-nya berisi jam setempat. Yang ditulis tanpa zona, misalnya "2026-12-24", dibaca apa adanya. */
export function setempat(w: string | number | Date = Date.now()): Date {
  if (typeof w === 'string' && TANPA_ZONA.test(w)) return new Date(w.includes('T') ? `${w}Z` : `${w}T00:00:00Z`);
  const d = new Date(w);
  return new Date(+d + (zona ?? -d.getTimezoneOffset()) * MENIT);
}
/** Kebalikannya: dari jam setempat ke waktu yang sebenarnya. */
const kembali = (d: Date): number => {
  if (zona !== null) return +d - zona * MENIT;
  return +new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
};
export const hariIniTeks = (w: string | number | Date = Date.now()) => setempat(w).toISOString().slice(0, 10);
/** Jam ditulis 08:30. */
export const pukul = (w: string | number | Date) => setempat(w).toISOString().slice(11, 16);
/** 0 adalah Minggu. */
export const hariMinggu = (w: string | number | Date) => setempat(w).getUTCDay();
export const tanggalKe = (w: string | number | Date) => setempat(w).getUTCDate();
export const jamKe = (w: string | number | Date = Date.now()) => setempat(w).getUTCHours();
/** Jam 00.00 setempat, `n` hari dari `w`. */
export function awalHari(w: string | number | Date = Date.now(), n = 0): number {
  const d = setempat(w);
  d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n);
  return kembali(d);
}
export const sehari = (a: string | number | Date, b: string | number | Date = Date.now()) => hariIniTeks(a) === hariIniTeks(b);
/** Isi kolom tanggal dan jam, "2026-12-24T08:30", dan kebalikannya. */
export const keKolom = (w: string | null | undefined) => (w ? setempat(w).toISOString().slice(0, 16) : '');
export function dariKolom(n: string): string | null {
  const d = n ? new Date(`${n.length === 10 ? `${n}T00:00` : n}Z`) : null;
  return d && !Number.isNaN(+d) ? new Date(kembali(d)).toISOString() : null;
}

/* Tulisan di layar */
const bentuk = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('id-ID', { ...o, timeZone: 'UTC' }); return (w: string | number) => f.format(setempat(w)); };
export const formatJam = bentuk({ hour: '2-digit', minute: '2-digit' });
export const formatTanggal = bentuk({ day: 'numeric', month: 'short' });
export const formatPanjang = bentuk({ day: 'numeric', month: 'long', year: 'numeric' });
export const formatHari = bentuk({ weekday: 'short' });
export const formatHariPanjang = bentuk({ weekday: 'long', day: 'numeric', month: 'short' });
/** Janji bayar bon, dibaca dari tanggalnya. */
export function kataTempo(tanggal: string): string {
  const beda = Math.round((+setempat(tanggal) - +setempat(hariIniTeks())) / 86400000);
  return beda === 0 ? 'Harus dibayar hari ini' : beda < 0 ? `Lewat ${-beda} hari dari janjinya` : `Janji bayar ${formatTanggal(tanggal)}`;
}
export function kapan(w: string): string {
  const beda = Math.round((awalHari() - awalHari(w)) / 86400000);
  const jam = formatJam(w);
  return beda === 0 ? `Hari ini ${jam}` : beda === 1 ? `Kemarin ${jam}` : beda === -1 ? `Besok ${jam}` : `${formatTanggal(w)} ${jam}`;
}
