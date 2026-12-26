import type { OrangGaji, SlipGaji } from './tipe';
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const namaBulan = (b: string) => `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
export const hariSebulan = (b: string) => new Date(Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)), 0)).getUTCDate();
/** Bulan ini sampai setahun ke belakang, dari tanggal di cabangnya. */
export const bulanGaji = (tanggal: string) => Array.from({ length: 13 }, (_, n) => new Date(Date.UTC(Number(tanggal.slice(0, 4)), Number(tanggal.slice(5, 7)) - 1 - n, 1)).toISOString().slice(0, 7));
/** Hitungan yang sama dengan apps/api/internal/payroll. Komisi yang minus nggak memotong gaji. */
export function hitungGaji({ gaji, hari, komisi, baris }: { gaji: NonNullable<OrangGaji['gaji']>; hari: number | null; komisi: string; baris: { jumlah: string; potong: boolean }[] }) {
  const pokok = gaji.jenis === 'harian' ? Number(gaji.jumlah) * (hari ?? 0) : Number(gaji.jumlah);
  const dapat = Math.max(Number(komisi), 0);
  return { pokok, komisi: dapat, total: baris.reduce((a, x) => a + (x.potong ? -1 : 1) * Number(x.jumlah || 0), pokok + dapat) };
}
export const TANPA_PAJAK = 'Pajak dan BPJS nggak dihitung di slip ini.';
export const KATA_CARA = { tunai: 'Tunai', transfer: 'Transfer', qris: 'QRIS', nanti: '' } as const;
export const pokokSlip = (s: SlipGaji) => (s.jenis === 'harian' ? `${s.hari} hari masuk` : 'Gaji pokok');
