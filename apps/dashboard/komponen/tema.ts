import type { NamaGambar } from '@bantu/ui/components/gambar';

type Tema = { gambar: NamaGambar; teman: NamaGambar; alas: string };
const TEMA: Record<string, Tema> = {
  retail: { gambar: 'toko', teman: 'beras', alas: 'bg-terang' }, fnb: { gambar: 'kopi', teman: 'roti', alas: 'bg-peach' },
  work: { gambar: 'cuci', teman: 'baju', alas: 'bg-biru' }, booking: { gambar: 'gunting', teman: 'label', alas: 'bg-krem' },
  repair: { gambar: 'servis', teman: 'dus', alas: 'bg-krem' }, rental: { gambar: 'kamera', teman: 'label', alas: 'bg-biru' },
  wholesale: { gambar: 'truk', teman: 'dus', alas: 'bg-krem' }, production: { gambar: 'pak', teman: 'roti', alas: 'bg-peach' },
  project: { gambar: 'laptop', teman: 'label', alas: 'bg-biru' }, digital: { gambar: 'koin', teman: 'laptop', alas: 'bg-peach' },
};
/** Jenis usaha yang bendanya beda dari teman sekategorinya. Konveksi nggak bikin roti, percetakan nggak punya mesin cuci. */
const GAMBAR: Record<string, NamaGambar> = { print: 'pak', tailor: 'baju', shoes: 'dus', bread: 'roti', bakery: 'roti', garment: 'baju', vehicle: 'servis' };
/** Di v2, tiap kategori punya satu pola dengan kunci yang sama. */
export const temaPola = (pola: string, sub?: string): Tema => ({ ...(TEMA[pola] ?? TEMA.retail!), ...(sub && GAMBAR[sub] && { gambar: GAMBAR[sub] }) });

/** Benda 3D untuk barang yang cocok namanya. Sisanya memakai huruf depan. */
const BARANG: [RegExp, NamaGambar][] = [
  [/beras/i, 'beras'], [/^mi /i, 'mi'], [/roti/i, 'roti'], [/kopi|americano|latte/i, 'kopi'], [/jas$/i, 'baju'], [/cuci kering/i, 'cuci'], [/kamera|lensa/i, 'kamera'], [/rambut|jenggot/i, 'gunting'], [/pulsa|kuota|token/i, 'koin'], [/desain|konten/i, 'laptop'], [/servis|mesin|oli|rem|busi/i, 'servis'],
];
export const gambarBarang = (nama: string) => BARANG.find(([p]) => p.test(nama))?.[1];
