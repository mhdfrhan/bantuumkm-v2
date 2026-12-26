/** Poin pelanggan. Aturannya bebas diatur pemilik, hitungannya sama dengan server. */
import type { AturanPoin, GerakPoin, KirimJual, Pelanggan, Transaksi } from './tipe';

export const POIN_AWAL: AturanPoin = { belanja: 10_000, poin: 100, nilai: 1, minimal: 1000, bulan: 12 };
/** Belanja yang nggak genap satu kelipatan nggak dihitung. */
export const poinDapat = (dibayar: number, a: Pick<AturanPoin, 'belanja' | 'poin'>) => Math.floor(dibayar / a.belanja) * a.poin;
/** Hadiahnya berapa persen dari belanja, satu angka di belakang koma. */
export const persenHadiah = (a: AturanPoin) => Math.round((a.poin * a.nilai * 1000) / a.belanja) / 10;
/** Yang hangus dibaca nol, walau catatannya baru ditulis waktu orangnya belanja lagi. */
export const sisaPoin = (p: Pick<Pelanggan, 'poin' | 'poin_sampai'>, kini = Date.now()) => (p.poin_sampai && +new Date(p.poin_sampai) <= kini ? Math.min(p.poin ?? 0, 0) : p.poin ?? 0);
/** Banyaknya poin yang bisa dipakai di nota ini. Nol berarti belum bisa. */
export function poinBisa(p: Pick<Pelanggan, 'poin' | 'poin_sampai'> | undefined, aturan: AturanPoin | undefined, total: number): number {
  const a = aturan ?? POIN_AWAL;
  const n = p ? Math.min(sisaPoin(p), Math.floor(total / a.nilai)) : 0;
  return n >= a.minimal ? n : 0;
}
const antara = (n: number, dari: number, sampai: number) => Number.isInteger(n) && n >= dari && n <= sampai;
export function periksaPoin(a: AturanPoin): Record<string, string> {
  const salah = {
    ...(!antara(a.belanja, 1000, 10_000_000) && { belanja: 'Isi antara Rp1.000 dan Rp10.000.000.' }),
    ...(!antara(a.poin, 1, 100_000) && { poin: 'Isi 1 sampai 100.000 poin.' }),
    ...(!antara(a.nilai, 1, 10_000) && { nilai: 'Isi antara Rp1 dan Rp10.000.' }),
    ...(!antara(a.minimal, 1, 1_000_000) && { minimal: 'Isi 1 sampai 1.000.000 poin.' }),
    ...(!antara(a.bulan, 0, 60) && { bulan: 'Paling lama 60 bulan.' }),
  };
  return Object.keys(salah).length || a.poin * a.nilai * 2 <= a.belanja ? salah : { poin: 'Hadiahnya lebih dari separuh belanja. Kecilin poinnya atau nilainya.' };
}
/** Pesan kalau poinnya nggak bisa dipakai di nota ini. */
export function salahPoin(minta: KirimJual['poin'], p: Pelanggan | undefined, aturan: AturanPoin | undefined, total: number): { isian: string; pesan: string } | null {
  const a = aturan ?? POIN_AWAL;
  if (/^0*$/.test(minta ?? '')) return null;
  const n = Number(minta);
  if (!/^\d{1,12}$/.test(minta!)) return { isian: 'poin', pesan: 'Isi poinnya pakai angka.' };
  if (!p) return { isian: 'pelanggan_id', pesan: 'Pilih dulu poin siapa yang dipakai.' };
  if (n < a.minimal) return { isian: 'poin', pesan: `Paling sedikit pakai ${tulisPoin(a.minimal)}.` };
  if (n * a.nilai > total) return { isian: 'poin', pesan: 'Poinnya lebih dari totalnya.' };
  return n > sisaPoin(p) ? { isian: 'poin', pesan: `Poinnya nggak cukup. Sisanya ${tulisPoin(Math.max(sisaPoin(p), 0))}.` } : null;
}
export const tulisPoin = (n: number) => `${n < 0 ? '-' : ''}${String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '.')} poin`;
const KATA: Record<GerakPoin['jenis'], string> = { dapat: 'Dapat dari belanja', tarik: 'Ditarik, belanjaannya dibalikin', pakai: 'Dipakai belanja', balik: 'Balik, belanjaannya dibalikin', hangus: 'Hangus' };
export const kataPoin = (g: GerakPoin) => `${KATA[g.jenis]}${g.nomor ? `, nota ${g.nomor}` : ''}`;
/** Baris di nota. Poin ditulis terpisah dari diskon. */
export const barisPoin = (t: Pick<Transaksi, 'jenis' | 'poin'>): [string, string][] => (Number(t.poin) > 0 ? [[t.jenis === 'retur' ? 'Poin yang balik' : 'Bayar pakai poin', `${t.jenis === 'retur' ? '' : '-'}Rp${String(t.poin).replace(/\B(?=(\d{3})+$)/g, '.')}`]] : []);
