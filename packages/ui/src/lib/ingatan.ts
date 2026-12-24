/**
 * Jawaban terakhir tiap halaman, cuma di memori tab ini. Balik ke halaman yang sama langsung tampil, lalu dicek lagi di belakang layar.
 * Kuncinya harus memuat usaha, peran, dan orangnya. Dikosongkan saat ganti akun, ganti peran, keluar, atau layar dikunci.
 */
const isi = new Map<string, unknown>();
const PALING_BANYAK = 60;
export const ingatan = {
  ambil: <T>(kunci: string) => isi.get(kunci) as T | undefined,
  simpan(kunci: string, nilai: unknown) {
    isi.delete(kunci);
    isi.set(kunci, nilai);
    if (isi.size > PALING_BANYAK) isi.delete(isi.keys().next().value!);
  },
  buang: (kunci: string) => { isi.delete(kunci); },
  kosongkan: () => isi.clear(),
};
export const sama = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Mengambil potongan kode halaman satu per satu waktu browser lagi senggang, jadi menu yang diklik tinggal tampil. */
export function siapkan(daftar: (() => Promise<unknown>)[]): () => void {
  let hidup = true;
  const nanti = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 200));
  const maju = (i: number) => { if (hidup && i < daftar.length) nanti(() => void daftar[i]!().catch(() => undefined).then(() => maju(i + 1))); };
  maju(0);
  return () => { hidup = false; };
}
