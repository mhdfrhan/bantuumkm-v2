/** Harga yang sudah dijual naik paling cepat 30 hari sesudah diumumkan. Aturan aslinya di apps/api/internal/backoffice/notice.go, ini buat layar dan data contoh. */
import { setelanKini } from './setelan';
import { rp } from './tambahan';
import { formatPanjang } from './waktu';

export const HARI_KABAR = 30;
const HARI = 86400000;
type Paket = { harga: Record<string, string | number>; dijual?: boolean };
type Fitur = { harga: string | number; isi?: number; tagihan: string; lingkup: string; dijual?: boolean; rilis?: string };

/** Pemakainya jadi bayar lebih mahal. Isi yang dikecilkan atau cakupan yang dipersempit dihitung naik juga. */
export function naikHarga(koleksi: string, lama: unknown, baru: unknown): boolean {
  if (!lama || !baru) return false;
  if (koleksi === 'paket') { const [a, b] = [lama as Paket, baru as Paket]; return ['1', '6', '12'].some((k) => Number(b.harga[k]) > Number(a.harga[k])); }
  if (koleksi !== 'tambahan') return false;
  const [a, b] = [lama as Fitur, baru as Fitur];
  if (a.tagihan === 'jasa' || a.tagihan === 'sekali') return false;
  return Number(b.harga) * Math.max(a.isi ?? 1, 1) > Number(a.harga) * Math.max(b.isi ?? 1, 1) || (Number(b.harga) > 0 && (a.tagihan !== b.tagihan || a.lingkup !== b.lingkup));
}
export const palingCepat = (dari: number | string = Date.now()) => +new Date(dari) + HARI_KABAR * HARI;
export const kabarTerlaluCepat = () => `Harga yang udah dijual cuma bisa naik paling cepat ${HARI_KABAR} hari lagi, biar pemakainya sempat siap-siap. Nyalain Berlaku nanti, lalu pilih mulai ${formatPanjang(new Date(palingCepat() + HARI).toISOString())} atau sesudahnya.`;

/** Kalimat di halaman Paket dan Fitur tambahan kalau harganya sudah diumumkan berubah. */
export function kabarHargaPaket(kunci: string): string | null {
  const n = setelanKini()?.plans.find((p) => p.id === kunci)?.next;
  return n ? `Mulai ${formatPanjang(n.starts_at)} jadi ${rp(Number(n.price_1))} sebulan, ${rp(Number(n.price_6))} per 6 bulan, dan ${rp(Number(n.price_12))} setahun.` : null;
}
export function kabarHargaFitur(kunci: string): string | null {
  const n = setelanKini()?.addons.find((p) => p.id === kunci)?.next;
  return n ? `Mulai ${formatPanjang(n.starts_at)} harganya jadi ${rp(Number(n.price))}.` : null;
}
