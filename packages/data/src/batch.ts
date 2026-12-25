/**
 * Stok per tanggal kedaluwarsa. Yang tanggalnya paling dekat keluar duluan, yang lewat tidak bisa dijual.
 * Barang yang tidak pernah punya tanggal tidak punya daftar ini, stoknya cukup satu angka.
 */
import { dariRibu, idBaru, keRibu } from './hitung';
import type { Barang, Batch } from './tipe';
import { hariIniTeks } from './waktu';

type Isi = Pick<Barang, 'id' | 'stok' | 'kedaluwarsa' | 'batch'>;
export const hariIni = () => hariIniTeks();
/** Catatan lama yang cuma punya satu tanggal dibaca sebagai satu batch. */
export const batchnya = (b: Isi): Batch[] => b.batch ?? (b.stok !== null && b.kedaluwarsa && keRibu(b.stok) > 0 ? [{ id: b.id, kode: '', kedaluwarsa: b.kedaluwarsa, jumlah: b.stok }] : []);
const urut = (isi: Batch[]) => [...isi].sort((x, y) => (x.kedaluwarsa ?? '9').localeCompare(y.kedaluwarsa ?? '9'));
export const batchUrut = (b: Isi) => urut(batchnya(b));
export const lewatTanggal = (x: Pick<Batch, 'kedaluwarsa'>, hari = hariIni()) => !!x.kedaluwarsa && x.kedaluwarsa < hari;
/** Jumlah yang masih boleh dijual, dalam seperseribu satuan. null berarti stoknya tidak dihitung. */
export function layakJual(b: Isi, hari = hariIni()): number | null {
  if (b.stok === null) return b.kedaluwarsa && b.kedaluwarsa < hari ? 0 : null;
  const lewat = batchnya(b).filter((x) => lewatTanggal(x, hari)).reduce((a, x) => a + keRibu(x.jumlah), 0);
  return Math.max(keRibu(b.stok) - lewat, 0);
}
/** Mengambil `n` dari tanggal terdekat. `layak` melewati yang sudah lewat tanggal, `dari` memaksa satu batch. */
export function ambilBatch(b: Isi, n: number, { layak = false, dari }: { layak?: boolean; dari?: string | null } = {}): Batch[] {
  let sisa = n;
  return batchUrut(b).filter((x) => (dari ? x.id === dari : !layak || !lewatTanggal(x))).flatMap((x) => { const j = Math.min(sisa, keRibu(x.jumlah)); sisa -= j; return j > 0 ? [{ ...x, jumlah: dariRibu(j) }] : []; });
}
/** Menambah atau mengurangi batch. Tanpa tujuan, tambahannya ikut tanggal terdekat supaya paling dulu dicek. */
export function ubahBatch(b: Barang, n: number, isi?: Batch[]): Batch[] {
  const ada = batchnya(b);
  if (!ada.length && !b.batch && !isi?.some((x) => x.kedaluwarsa || x.kode)) return [];
  const semua = ada.map((x) => ({ ...x }));
  /* Stok yang masuk sebelum tanggalnya dicatat tetap ada, tanpa tanggal. */
  const sisanya = keRibu(b.stok ?? '0') - semua.reduce((a, x) => a + keRibu(x.jumlah), 0);
  if (sisanya > 0) semua.push({ id: idBaru(), kode: '', kedaluwarsa: null, jumlah: dariRibu(sisanya) });
  const gerak = isi ?? (n < 0 ? ambilBatch({ ...b, batch: semua }, -n) : [{ ...(urut(semua)[0] ?? { id: idBaru(), kode: '', kedaluwarsa: null }), jumlah: dariRibu(n) }]);
  for (const g of gerak) {
    const x = semua.find((y) => y.id === g.id) ?? (n > 0 ? semua.find((y) => y.kode === g.kode && y.kedaluwarsa === g.kedaluwarsa) : undefined);
    if (x) x.jumlah = dariRibu(keRibu(x.jumlah) + Math.sign(n) * keRibu(g.jumlah)); else if (n > 0) semua.push({ ...g });
  }
  b.batch = semua.filter((x) => keRibu(x.jumlah) > 0);
  b.kedaluwarsa = urut(b.batch)[0]?.kedaluwarsa ?? null;
  return gerak;
}
