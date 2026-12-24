import isi from '../../../contracts/peta-usaha.json' with { type: 'json' };
import type { Modul, PetaUsaha, Pola, Subkategori } from './tipe';

export const peta = isi as unknown as PetaUsaha;
const MODUL = new Map<string, Modul>();
const POLA = new Map<string, Pola>();
const SUB = new Map<string, Subkategori & { kategori: string }>();
export const semuaSub: (Subkategori & { kategori: string })[] = [];
function susun() {
  MODUL.clear(); POLA.clear(); SUB.clear();
  peta.modul.forEach((m) => MODUL.set(m.kunci, m));
  peta.pola.forEach((p) => POLA.set(p.kunci, p));
  peta.kategori.forEach((k) => k.subkategori.forEach((s) => SUB.set(s.kunci, { ...s, kategori: k.kunci })));
  semuaSub.splice(0, semuaSub.length, ...SUB.values());
}
susun();
/** Mengganti katalog yang dipakai semua layar, misalnya setelah diubah dari admin. */
export function pasangPeta(baru: Partial<PetaUsaha>) { Object.assign(peta, baru); susun(); }

export const cariModul = (kunci: string): Modul | undefined => MODUL.get(kunci);
export const cariPola = (kunci: string): Pola => POLA.get(kunci)!;
export const cariSub = (kunci: string | null) => (kunci ? SUB.get(kunci) : undefined);

/** Tahap papan suatu modul. Pola usaha ini didahulukan, sisanya memakai alur pemilik papannya. */
export const alurModul = (pola: string, modul: string): string[] | null =>
  POLA.get(pola)?.papan === modul ? POLA.get(pola)!.alur : MODUL.get(modul)?.alur ?? peta.pola.find((p) => p.papan === modul)?.alur ?? null;

/** Aturannya sama dengan contracts/peta-usaha.mjs: inti, pola, tambahan, lalu semua yang dibutuhkan. */
export function modulAktif(s: Pick<Subkategori, 'pola' | 'modul_tambahan'>, tambahan: string[] = []): string[] {
  const hasil = new Set([...peta.modul_inti, ...cariPola(s.pola).modul, ...s.modul_tambahan, ...tambahan]);
  for (const k of hasil) MODUL.get(k)?.butuh.forEach((b) => hasil.add(b));
  return peta.modul.map((m) => m.kunci).filter((k) => hasil.has(k));
}
