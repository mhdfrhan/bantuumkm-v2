import { tanyaDi } from '@bantu/data/tulisan';
import type { Tanya } from '@/komponen/tanya-jawab';

/* Dibaca waktu halamannya digambar, karena isinya bisa diganti tim dari admin. */
const ambil = (halaman: string): Tanya[] => tanyaDi(halaman).map(({ tanya, jawab }) => ({ tanya, jawab }));
export const tanyaDepan = () => ambil('Halaman depan');
export const tanyaBayar = () => ambil('Harga');
export function bantuan(): { judul: string; isi: Tanya[] }[] {
  const jadi = new Map<string, Tanya[]>();
  for (const { kelompok, tanya, jawab } of tanyaDi('Bantuan')) jadi.set(kelompok, [...(jadi.get(kelompok) ?? []), { tanya, jawab }]);
  return [...jadi].map(([judul, isi]) => ({ judul, isi }));
}
