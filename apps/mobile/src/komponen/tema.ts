import type { NamaGambar } from '@/ui/gambar';
import type { Warna } from '@/ui/warna';

/* Sama dengan apps/dashboard/komponen/tema.ts. */
type Tema = { gambar: NamaGambar; teman: NamaGambar; alas: Warna };
const TEMA: Record<string, Tema> = {
  retail: { gambar: 'toko', teman: 'beras', alas: 'terang' }, fnb: { gambar: 'kopi', teman: 'roti', alas: 'peach' }, work: { gambar: 'cuci', teman: 'baju', alas: 'biru' }, booking: { gambar: 'gunting', teman: 'label', alas: 'krem' },
  repair: { gambar: 'servis', teman: 'dus', alas: 'krem' }, rental: { gambar: 'kamera', teman: 'label', alas: 'biru' }, wholesale: { gambar: 'truk', teman: 'dus', alas: 'krem' }, production: { gambar: 'pak', teman: 'roti', alas: 'peach' },
  project: { gambar: 'laptop', teman: 'label', alas: 'biru' }, digital: { gambar: 'koin', teman: 'laptop', alas: 'peach' },
};
const GAMBAR: Record<string, NamaGambar> = { print: 'pak', tailor: 'baju', shoes: 'dus', bread: 'roti', bakery: 'roti', garment: 'baju', vehicle: 'servis' };
export const temaPola = (pola: string, sub?: string): Tema => ({ ...(TEMA[pola] ?? TEMA.retail!), ...(sub && GAMBAR[sub] && { gambar: GAMBAR[sub] }) });
const BARANG: [RegExp, NamaGambar][] = [
  [/beras/i, 'beras'], [/^mi /i, 'mi'], [/roti/i, 'roti'], [/kopi|americano|latte/i, 'kopi'], [/jas$/i, 'baju'], [/cuci kering/i, 'cuci'], [/kamera|lensa/i, 'kamera'], [/rambut|jenggot/i, 'gunting'], [/pulsa|kuota|token/i, 'koin'], [/desain|konten/i, 'laptop'], [/servis|mesin|oli|rem|busi/i, 'servis'],
];
export const gambarBarang = (nama: string) => BARANG.find(([p]) => p.test(nama))?.[1];
