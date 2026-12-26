import type { AturanBooking } from './tipe';
import { awalHari, dariKolom, hariIniTeks, hariMinggu, pukul } from './waktu';

/* Hitungannya sama dengan server, di apps/api/internal/orders/booking.go. */
const [JAM, MENIT, LANGKAH] = [3600000, 60000, 30];
export type Rentang = { dari: number; sampai: number };
const menitKe = (j: string) => Number(j.slice(0, 2)) * 60 + Number(j.slice(3, 5));

/** Paling banyak berapa yang dilayani bareng di dalam satu rentang. */
export function palingRamai(semua: Rentang[], r: Rentang): number {
  return Math.max(0, ...[r, ...semua].map((x) => Math.max(x.dari, r.dari)).filter((t) => t < r.sampai).map((t) => semua.filter((y) => y.dari <= t && y.sampai > t).length));
}
/** Harinya bisa dibooking. Yang lewat batas paling jauh dianggap tutup. */
export function hariBuka(a: AturanBooking, tutup: string[], hari: string): boolean {
  return a.hari.includes(hariMinggu(hari)) && hari >= hariIniTeks() && hari <= hariIniTeks(awalHari(Date.now(), a.jauh)) && !tutup.includes(hari);
}
export const daftarHari = (a: AturanBooking, tutup: string[]) => Array.from({ length: a.jauh + 1 }, (_, n) => hariIniTeks(awalHari(Date.now(), n))).filter((h) => hariBuka(a, tutup, h));
/** Satu jam yang boleh dipilih, tanpa melihat isinya. */
export function jamSah(a: AturanBooking, tutup: string[], mulai: string, menit: number): boolean {
  const t = +new Date(mulai);
  if (Number.isNaN(t) || t % MENIT || !hariBuka(a, tutup, hariIniTeks(t))) return false;
  const m = menitKe(pukul(t));
  return m >= menitKe(a.mulai) && (m - menitKe(a.mulai)) % LANGKAH === 0 && m + menit <= menitKe(a.selesai) && t > Date.now() && t >= Date.now() + a.mepet * JAM;
}
export function jamDitawarkan(a: AturanBooking, tutup: string[], hari: string, menit: number): string[] {
  const out: string[] = [];
  for (let m = menitKe(a.mulai); m < menitKe(a.selesai); m += LANGKAH) {
    const w = dariKolom(`${hari}T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    if (w && jamSah(a, tutup, w, menit)) out.push(w);
  }
  return out;
}
export const penuh = (a: AturanBooking, jeda: number, isi: Rentang[], mulai: string, menit: number) =>
  palingRamai(isi.map((x) => ({ dari: x.dari, sampai: x.sampai + jeda * MENIT })), { dari: +new Date(mulai), sampai: +new Date(mulai) + (menit + jeda) * MENIT }) >= a.bareng;
