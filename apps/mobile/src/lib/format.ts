/* Sama dengan packages/ui/src/components/alat.tsx. */
/* Ditulis sendiri karena Intl berat di mesin Android. Hasilnya sama persis dengan Intl id-ID. */
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const dua = (n: number) => String(n).padStart(2, '0');
export const formatJam = (w: string) => { const d = new Date(w); return `${dua(d.getHours())}.${dua(d.getMinutes())}`; };
export const formatTanggal = (w: string) => { const d = new Date(w); return `${d.getDate()} ${SINGKAT[d.getMonth()]}`; };
export const formatPanjang = (w: string) => { const d = new Date(w); return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };
const hariKe = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
export function kapan(w: string): string {
  const beda = hariKe(new Date()) - hariKe(new Date(w));
  const j = formatJam(w);
  return beda === 0 ? `Hari ini ${j}` : beda === 1 ? `Kemarin ${j}` : beda === -1 ? `Besok ${j}` : `${formatTanggal(w)} ${j}`;
}
/** Untuk di tengah kalimat: "hari ini 08.00", tapi "22 Des" tetap besar. */
export const kapanKecil = (w: string) => kapan(w).replace(/^(Hari|Kemarin|Besok)/, (x) => x.toLowerCase());
/** "Rp12.000" atau "12000" jadi "12000". */
export const angkaSaja = (t: string) => t.replace(/[^\d]/g, '');
/** "2,5" jadi "2.5". */
export const desimal = (t: string) => t.replace(',', '.').replace(/\s/g, '');
