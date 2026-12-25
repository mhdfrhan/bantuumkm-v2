/** Jenis usaha yang disembunyikan tim dari pendaftaran. Yang sudah memakainya tetap jalan seperti biasa. */
const KATEGORI = new Set<string>();
const JENIS = new Set<string>();
export function sembunyikanJenis(kategori: string[], jenis: string[]) {
  KATEGORI.clear(); JENIS.clear();
  kategori.forEach((k) => KATEGORI.add(k)); jenis.forEach((j) => JENIS.add(j));
}
export const kategoriTampil = (kunci: string) => !KATEGORI.has(kunci);
export const jenisTampil = (j: { kunci: string; kategori?: string }) => !JENIS.has(j.kunci) && (!j.kategori || !KATEGORI.has(j.kategori));
