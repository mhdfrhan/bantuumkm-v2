/* Menyusun struk buat printer thermal ESC/POS. Isinya satu sumber dengan struk di layar, jadi angkanya selalu sama. */
export type LebarKertas = '58' | '80';
export interface IsiStruk { nama: string; tagline?: string; ket: string[]; baris: { judul: string; ket?: string; nilai: string }[]; total: [label: string, nilai: string][]; bawah: [label: string, nilai: string][]; penutup: string; /** Sosmed, satu baris satu akun. */ kaki?: string[] }
export interface BarisCetak { teks: string; tengah?: boolean; tebal?: boolean; tinggi?: boolean }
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
export function susunStruk(isi: IsiStruk, kertas: LebarKertas): BarisCetak[] {
  const lebar = KOLOM[kertas];
  const garis = { teks: '-'.repeat(lebar) };
  const tengah = (t: string, lain: Partial<BarisCetak> = {}) => lipat(t, lebar).map((teks) => ({ teks, tengah: true, ...lain }));
  const sisi = (a: string, b: string, lain: Partial<BarisCetak> = {}) => duaSisi(a, b, lebar).map((teks) => ({ teks, ...lain }));
  return [
    ...tengah(isi.nama, { tebal: true, tinggi: true }), ...tengah(isi.tagline ?? ''), ...isi.ket.flatMap((k) => tengah(k)), garis,
    ...isi.baris.flatMap((b) => (b.ket ? [...lipat(b.judul, lebar).map((teks) => ({ teks, tebal: true })), ...sisi(b.ket, b.nilai)] : sisi(b.judul, b.nilai))), garis,
    ...isi.total.flatMap(([a, n]) => sisi(a, n, a === 'Total' ? { tebal: true, tinggi: true } : {})),
    ...(isi.bawah.length ? [garis, ...isi.bawah.flatMap(([a, n]) => sisi(a, n))] : []),
    ...(isi.penutup ? [{ teks: '' }, ...tengah(isi.penutup)] : []),
    ...(isi.kaki?.length ? [{ teks: '' }, ...isi.kaki.flatMap((k) => tengah(k))] : []),
  ];
}
/** Byte yang dikirim ke printer. Printer 58 mm biasanya disobek tangan, jadi pemotong kertas cuma dipanggil di 80 mm. */
export function keEscPos(baris: BarisCetak[], kertas: LebarKertas): Uint8Array {
  const ESC = 0x1b, GS = 0x1d, LF = 0x0a;
  const isi = baris.flatMap((b) => [ESC, 0x61, b.tengah ? 1 : 0, ESC, 0x45, b.tebal ? 1 : 0, GS, 0x21, b.tinggi ? 1 : 0, ...[...b.teks].map((h) => h.charCodeAt(0)), LF]);
  return Uint8Array.from([ESC, 0x40, ...isi, ESC, 0x61, 0, ESC, 0x45, 0, GS, 0x21, 0, ESC, 0x64, 4, ...(kertas === '80' ? [GS, 0x56, 0x42, 0] : [])]);
}
