/** Rumus saran beli. Sama persis dengan apps/api/internal/purchasing/plan.go, dan diuji dengan angka yang sama. Semuanya bilangan bulat per seribu. */
export const HARI_LIHAT = 30, HARI_CADANGAN = 7, HARI_MUDA = 7, KIRIM_BAWAAN = 2;
export type Laju = { terpakai: number; batas: number; stok: number; datang: number; faktor: number; hari: number; kirim: number };
const naik = (n: number, per: number) => Math.ceil(n / per);
/** Stok yang dibutuhkan supaya cukup sekian hari, di atas batas menipisnya. */
export const butuh = (x: Laju, hari: number) => x.batas + naik(Math.max(x.terpakai, 0) * hari, x.hari);
/** Jumlah yang disarankan dalam satuan dasar, sudah dibulatkan ke atas ke satuan beli. 0 berarti belum perlu. */
export function saranBeli(x: Laju): number {
  if (x.hari < HARI_MUDA || x.terpakai <= 0 || x.stok + x.datang > butuh(x, x.kirim)) return 0;
  const kurang = butuh(x, x.kirim + HARI_CADANGAN) - x.stok - x.datang;
  return kurang > 0 ? naik(kurang, x.faktor) * x.faktor : 0;
}
/** Kelebihan yang boleh dipindah ke cabang lain, cuma satuan utuh. */
export const lebihnya = (x: Laju) => Math.max(Math.trunc((x.stok - butuh(x, x.kirim + HARI_CADANGAN)) / 1000) * 1000, 0);
export const cukupHari = (x: Laju) => Math.floor((x.stok * x.hari) / x.terpakai);
