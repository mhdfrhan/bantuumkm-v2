/* Menyusun struk buat printer thermal ESC/POS. Isinya satu sumber dengan struk di layar, jadi angkanya selalu sama. */
import type { Kerjaan } from './tipe';
import { hariIniTeks, pukul } from './waktu';

export type LebarKertas = '58' | '80';
export interface IsiStruk { /** Digambar jadi kode batang di bawah namanya. */ kode?: string; nama: string; tagline?: string; ket: string[]; baris: { judul: string; ket?: string; nilai: string }[]; total: [label: string, nilai: string][]; bawah: [label: string, nilai: string][]; penutup: string; /** Sosmed, satu baris satu akun. */ kaki?: string[] }
export interface BarisCetak { kode?: string; teks: string; tengah?: boolean; tebal?: boolean; tinggi?: boolean }
/** Huruf standar lebarnya 12 titik: 384 titik di kertas 58 mm muat 32 huruf, 576 titik di kertas 80 mm muat 48. */
export const KOLOM: Record<LebarKertas, number> = { '58': 32, '80': 48 };

const GANTI: Record<string, string> = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', '−': '-', '×': 'x', '•': '-', '…': '...' };
/** Printer murah cuma kenal huruf dasar. Kode kendali ikut dibuang, jadi nama barang nggak bisa menyuruh printernya. */
export const hurufCetak = (t: string) => t.replace(/[‘’“”–—−×•…]/g, (x) => GANTI[x]!).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').replace(/[\x00-\x1f\x7f]/g, '').replace(/[^\x20-\x7e]/gu, '?').trim();

function lipat(teks: string, lebar: number): string[] {
  const hasil: string[] = [];
  let kini = '';
  for (let kata of hurufCetak(teks).split(' ')) {
    if (kini && kini.length + 1 + kata.length <= lebar) { kini += ` ${kata}`; continue; }
    if (kini) hasil.push(kini);
    while (kata.length > lebar) { hasil.push(kata.slice(0, lebar)); kata = kata.slice(lebar); }
    kini = kata;
  }
  return kini ? [...hasil, kini] : hasil;
}
/** Tulisan di kiri, angka di kanan. Kalau nggak muat sebaris, angkanya turun utuh, nggak pernah kepotong. */
function duaSisi(kiri: string, kanan: string, lebar: number): string[] {
  const nilai = lipat(kanan, lebar);
  if (!nilai.length) return lipat(kiri, lebar);
  const label = lipat(kiri, lebar);
  const akhir = label.at(-1) ?? '';
  if (nilai.length === 1 && akhir.length + 1 + nilai[0]!.length <= lebar) return [...label.slice(0, -1), akhir + nilai[0]!.padStart(lebar - akhir.length)];
  return [...label, ...nilai.map((n) => n.padStart(lebar))];
}
/** Nomor kerjaan cuma huruf besar, angka, dan strip, jadi isinya nggak bisa jadi perintah printer. */
export const KODE_CETAK = /^[0-9A-Z-]{1,16}$/;
export function susunStruk(isi: IsiStruk, kertas: LebarKertas): BarisCetak[] {
  const lebar = KOLOM[kertas];
  const garis = { teks: '-'.repeat(lebar) };
  const tengah = (t: string, lain: Partial<BarisCetak> = {}) => lipat(t, lebar).map((teks) => ({ teks, tengah: true, ...lain }));
  const sisi = (a: string, b: string, lain: Partial<BarisCetak> = {}) => duaSisi(a, b, lebar).map((teks) => ({ teks, ...lain }));
  return [
    ...tengah(isi.nama, { tebal: true, tinggi: true }), ...(isi.kode && KODE_CETAK.test(isi.kode) ? [{ teks: '', kode: isi.kode, tengah: true }] : []), ...tengah(isi.tagline ?? ''), ...isi.ket.flatMap((k) => tengah(k)), garis,
    ...isi.baris.flatMap((b) => (b.ket ? [...lipat(b.judul, lebar).map((teks) => ({ teks, tebal: true })), ...sisi(b.ket, b.nilai)] : sisi(b.judul, b.nilai))), garis,
    ...isi.total.flatMap(([a, n]) => sisi(a, n, a === 'Total' ? { tebal: true, tinggi: true } : {})),
    ...(isi.bawah.length ? [garis, ...isi.bawah.flatMap(([a, n]) => sisi(a, n))] : []),
    ...(isi.penutup ? [{ teks: '' }, ...tengah(isi.penutup)] : []),
    ...(isi.kaki?.length ? [{ teks: '' }, ...isi.kaki.flatMap((k) => tengah(k))] : []),
  ];
}
/** Ukuran logo di kertas, dalam titik. Lebarnya wajib kelipatan 8. */
export const LOGO_CETAK = { lebar: 192, tinggi: 128 } as const;
/**
 * Gambar abu-abu jadi titik hitam putih. Sisa terang gelapnya disebar ke titik sebelahnya, jadi logo berwarna tetap kebaca di printer yang cuma punya hitam.
 * Baris putih di bawah dibuang supaya kertasnya nggak kebuang. Kosong kalau gambarnya putih semua atau ukurannya nggak cocok.
 */
export function logoCetak(abu: Uint8Array, lebar: number): Uint8Array {
  const tinggi = abu.length / lebar, bita = lebar / 8;
  if (!Number.isInteger(tinggi) || !Number.isInteger(bita) || tinggi < 1 || tinggi > 400 || bita > 72) return new Uint8Array();
  const n = Float32Array.from(abu), titik = new Uint8Array(bita * tinggi);
  let akhir = 0;
  for (let y = 0; y < tinggi; y += 1) for (let x = 0; x < lebar; x += 1) {
    const i = y * lebar + x, hitam = n[i]! < 128, sisa = n[i]! - (hitam ? 0 : 255);
    if (hitam) { titik[y * bita + (x >> 3)]! |= 0x80 >> (x & 7); akhir = y + 1; }
    const sebar = (dx: number, dy: number, k: number) => { const p = x + dx; if (p >= 0 && p < lebar && y + dy < tinggi) n[i + dy * lebar + dx]! += sisa * k / 16; };
    sebar(1, 0, 7); sebar(-1, 1, 3); sebar(0, 1, 5); sebar(1, 1, 1);
  }
  return akhir ? Uint8Array.from([0x1d, 0x76, 0x30, 0, bita, 0, akhir & 255, akhir >> 8, ...titik.subarray(0, bita * akhir)]) : new Uint8Array();
}
/** Byte yang dikirim ke printer. Printer 58 mm biasanya disobek tangan, jadi pemotong kertas cuma dipanggil di 80 mm. */
export function keEscPos(baris: BarisCetak[], kertas: LebarKertas, logo?: Uint8Array | null): Uint8Array {
  const ESC = 0x1b, GS = 0x1d, LF = 0x0a;
  const isi = baris.flatMap((b) => (b.kode ? [ESC, 0x61, 1, GS, 0x68, 72, GS, 0x77, 2, GS, 0x48, 0, GS, 0x6b, 73, b.kode.length + 2, 0x7b, 0x42, ...[...b.kode].map((h) => h.charCodeAt(0)), LF] : [ESC, 0x61, b.tengah ? 1 : 0, ESC, 0x45, b.tebal ? 1 : 0, GS, 0x21, b.tinggi ? 1 : 0, ...[...b.teks].map((h) => h.charCodeAt(0)), LF]));
  return Uint8Array.from([ESC, 0x40, ...(logo?.length ? [ESC, 0x61, 1, ...logo, LF] : []), ...isi, ESC, 0x61, 0, ESC, 0x45, 0, GS, 0x21, 0, ESC, 0x64, 4, ...(kertas === '80' ? [GS, 0x56, 0x42, 0] : [])]);
}
/** Label yang ditempel di cucian, sepatu, atau jahitan. Janjinya pakai tanggal, bukan "besok", karena dibacanya berhari-hari kemudian. Nomornya bisa dipindai buat nyari kerjaannya, dan harganya sengaja nggak ikut. */
export const labelKerja = (k: Kerjaan): IsiStruk => ({
  nama: k.nomor, kode: k.nomor, ket: [k.pelanggan, k.judul].filter((t): t is string => !!t),
  baris: k.barang.map((b) => ({ judul: b.nama, nilai: `${String(Number(b.jumlah)).replace('.', ',')} ${b.satuan}` })), total: [], bawah: k.tenggat ? [['Selesai', `${hariIniTeks(k.tenggat).split('-').reverse().join('/')} ${pukul(k.tenggat).replace(':', '.')}`]] : [], penutup: '',
});
