/* Tulisannya sama dengan packages/data/src/waktu.ts. */
import { awalHari, setempat } from '@bantu/data/waktu';
/* Ditulis sendiri karena Intl berat di mesin Android. Hasilnya sama persis dengan Intl id-ID. */
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const dua = (n: number) => String(n).padStart(2, '0');
export const formatJam = (w: string) => { const d = setempat(w); return `${dua(d.getUTCHours())}.${dua(d.getUTCMinutes())}`; };
export const formatTanggal = (w: string) => { const d = setempat(w); return `${d.getUTCDate()} ${SINGKAT[d.getUTCMonth()]}`; };
export const formatPanjang = (w: string) => { const d = setempat(w); return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const formatHari = (w: string | number) => HARI[setempat(w).getUTCDay()]!.slice(0, 3);
export const formatHariPanjang = (w: string) => `${HARI[setempat(w).getUTCDay()]}, ${formatTanggal(w)}`;
export function kapan(w: string): string {
  const beda = Math.round((awalHari() - awalHari(w)) / 86400000);
  const j = formatJam(w);
  return beda === 0 ? `Hari ini ${j}` : beda === 1 ? `Kemarin ${j}` : beda === -1 ? `Besok ${j}` : `${formatTanggal(w)} ${j}`;
}
/** Untuk di tengah kalimat: "hari ini 08.00", tapi "22 Des" tetap besar. */
export const kapanKecil = (w: string) => kapan(w).replace(/^(Hari|Kemarin|Besok)/, (x) => x.toLowerCase());
/** "Rp12.000" atau "12000" jadi "12000". */
export const angkaSaja = (t: string) => t.replace(/[^\d]/g, '');
/** "2,5" jadi "2.5". */
export const desimal = (t: string) => t.replace(',', '.').replace(/\s/g, '');
/** 2026-12-24 jadi 24/12/2026. */
export const balikTanggal = (t: string) => t.split('-').reverse().join('/');
