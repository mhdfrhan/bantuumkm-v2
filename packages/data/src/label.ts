/** Label harga buat stiker A4 biasa. Kode batangnya digambar sendiri (Code 128), jadi nggak ada data barang yang dikirim ke layanan gambar. */
import { hariIni, layakJual, batchUrut, lewatTanggal } from './batch';
import type { Barang } from './tipe';

/** Lebar garis dan jaraknya untuk nilai 0 sampai 105, lalu tanda selesai. */
const POLA = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 '
  + '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 '
  + '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 '
  + '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
const MULAI_B = 104, MULAI_C = 105, KE_B = 100, KE_C = 99;

/** Lebar tiap garis dan jarak, bergantian mulai dari garis. Kosong berarti ada huruf yang nggak bisa dijadikan kode batang. */
export function garisKode(isi: string): number[] | null {
  if (!/^[\x20-\x7e]{1,40}$/.test(isi)) return null;
  const angka = (i: number) => /^\d*/.exec(isi.slice(i))![0].length;
  let i = 0, c = angka(0) >= 4 || (angka(0) === isi.length && isi.length === 2);
  const nilai = [c ? MULAI_C : MULAI_B];
  while (i < isi.length) {
    if (c && angka(i) < 2) { nilai.push(KE_B); c = false; }
    else if (!c && angka(i) >= 4 && angka(i) % 2 === 0) { nilai.push(KE_C); c = true; }
    if (c) { nilai.push(Number(isi.slice(i, i + 2))); i += 2; } else { nilai.push(isi.charCodeAt(i) - 32); i += 1; }
  }
  const cek = nilai.reduce((a, n, k) => a + n * Math.max(k, 1), 0) % 103;
  return [...nilai, cek, POLA.length - 1].flatMap((n) => [...POLA[n]!].map(Number));
}
/** Area putih di kiri dan kanannya wajib ada, kalau nggak pemindainya bingung. */
const PINGGIR = 10;
export const lebarKode = (garis: number[]) => garis.reduce((a, n) => a + n, 0) + PINGGIR * 2;
export function jalurKode(garis: number[]): string {
  let x = PINGGIR, jalur = '';
  garis.forEach((n, i) => { if (i % 2 === 0) jalur += `M${x} 0h${n}v1h-${n}z`; x += n; });
  return jalur;
}

export const UKURAN_LABEL = { '3x8': { nama: '3 x 8', kolom: 3, baris: 8 }, '4x10': { nama: '4 x 10', kolom: 4, baris: 10 }, '5x13': { nama: '5 x 13', kolom: 5, baris: 13 } } as const;
export type UkuranLabel = keyof typeof UKURAN_LABEL;
export const A4 = { lebar: 210, tinggi: 297 } as const;
export const PALING_LABEL = 1000, PALING_GESER = 10;
/** Jarak isi dari pinggir stikernya, dalam milimeter. */
export const TEPI_LABEL = 2;
export const besarLabel = (u: UkuranLabel) => ({ lebar: A4.lebar / UKURAN_LABEL[u].kolom, tinggi: A4.tinggi / UKURAN_LABEL[u].baris });
/** Garis paling tipis yang masih kebaca pemindai biasa sesudah dicetak. */
const PALING_TIPIS = 0.19;
export const muatKode = (kode: string, u: UkuranLabel) => { const g = garisKode(kode); return !!g && (besarLabel(u).lebar - TEPI_LABEL * 2) / lebarKode(g) >= PALING_TIPIS; };

export interface Label { nama: string; satuan: string; harga: string; kode: string | null; kedaluwarsa: string | null }
/** Tanggal yang dijual duluan. Yang udah lewat nggak pernah ditulis di label. */
export function tanggalLabel(b: Barang): string | null {
  const urut = batchUrut(b).find((x) => x.kedaluwarsa && !lewatTanggal(x));
  if (urut) return urut.kedaluwarsa;
  return b.stok === null && b.kedaluwarsa && b.kedaluwarsa >= hariIni() ? b.kedaluwarsa : null;
}
/** Satu label untuk tiap jumlahnya, dibagi per lembar. */
export function lembarLabel(pilih: { barang: Barang; satuan_id: string; jumlah: number }[], u: UkuranLabel): Label[][] {
  const semua = pilih.flatMap(({ barang: b, satuan_id, jumlah }) => {
    const s = b.satuan.find((x) => x.id === satuan_id)!;
    return Array<Label>(jumlah).fill({ nama: b.nama, satuan: s.nama, harga: s.harga, kode: s.kode, kedaluwarsa: tanggalLabel(b) });
  });
  const isi = UKURAN_LABEL[u].kolom * UKURAN_LABEL[u].baris;
  return Array.from({ length: Math.ceil(semua.length / isi) }, (_, n) => semua.slice(n * isi, (n + 1) * isi));
}
