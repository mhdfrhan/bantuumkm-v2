import { Kotak, T } from '@/ui/dasar';
import { Gambar } from '@/ui/gambar';
import type { Warna } from '@/ui/warna';
import { gambarBarang } from './tema';

export function FotoBarang({ nama }: { nama: string }) {
  const g = gambarBarang(nama);
  return <Kotak tengah alas="krem" r={16} aria-hidden style={{ width: 54, height: 54 }}>{g ? <Gambar nama={g} u={46} /> : <T x s={18}>{nama.slice(0, 2)}</T>}</Kotak>;
}
const ALAS: Warna[] = ['mint', 'krem', 'peach', 'biru'];
/** Huruf pertama namanya, tanpa sapaan di depan. */
export const Inisial = ({ nama, n = nama.length, kotak }: { nama: string; n?: number; kotak?: boolean }) => <Kotak tengah aria-hidden alas={ALAS[n % 4]} r={kotak ? 16 : 24} style={{ width: 48, height: 48 }}><T x s={19}>{nama.replace(/^(Bu|Pak|Mas|Mbak) /, '').slice(0, 1).toUpperCase()}</T></Kotak>;
/** Nomor disamarkan. Yang lengkap nanti butuh izin khusus dari server. */
export const samarkan = (n: string | null) => (n ? `${n.slice(0, 6)}••••${n.slice(-3)}` : 'Tanpa nomor');
