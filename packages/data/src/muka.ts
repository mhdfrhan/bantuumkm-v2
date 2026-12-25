/**
 * Mencari wajah di gambar abu-abu kecil, langsung di perangkatnya. Gambarnya nggak dikirim ke mana pun.
 * Ini cuma membantu orang menaruh muka di tengah. Bukan bukti siapa orangnya, jadi server tetap mencocokkan PIN.
 */
import { KOTAK, TAHAP } from './muka-pola';

export type Kotak = { x: number; y: number; sisi: number };
const JENDELA = 24;
const KALI = 1.2;

/** `abu` berisi terang tiap titik, 0 sampai 255. */
export function cariMuka(abu: Uint8Array | Uint8ClampedArray, lebar: number, tinggi: number, terkecil = 0.25): Kotak[] {
  const temuan: Kotak[] = [];
  const pendek = Math.min(lebar, tinggi);
  for (let sisi = Math.max(JENDELA, pendek * terkecil); sisi <= pendek; sisi *= KALI) {
    const skala = sisi / JENDELA;
    const [w, h] = [Math.floor(lebar / skala), Math.floor(tinggi / skala)];
    const jumlah = jumlahkan(abu, lebar, tinggi, w, h, skala);
    for (let y = 0; y + JENDELA <= h; y += 1) for (let x = 0; x + JENDELA <= w; x += 1) if (lolos(jumlah, w + 1, x, y)) temuan.push({ x: x * skala, y: y * skala, sisi });
  }
  return satukan(temuan);
}
/** Gambarnya dikecilkan dengan rata-rata, lalu dijumlah bertahap supaya isi kotak mana pun terbaca dari empat angka. */
function jumlahkan(abu: ArrayLike<number>, lebar: number, tinggi: number, w: number, h: number, skala: number): Int32Array {
  const s = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y += 1) {
    const [a, b] = [Math.floor(y * skala), Math.min(Math.max(Math.floor((y + 1) * skala), Math.floor(y * skala) + 1), tinggi)];
    let baris = 0;
    for (let x = 0; x < w; x += 1) {
      const [c, d] = [Math.floor(x * skala), Math.min(Math.max(Math.floor((x + 1) * skala), Math.floor(x * skala) + 1), lebar)];
      let n = 0;
      for (let j = a; j < b; j += 1) for (let i = c; i < d; i += 1) n += abu[j * lebar + i]!;
      baris += Math.round(n / ((b - a) * (d - c)));
      s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1]! + baris;
    }
  }
  return s;
}
function lolos(s: Int32Array, lebar: number, x: number, y: number): boolean {
  for (const [batas, pohon] of TAHAP) {
    let nilai = 0;
    for (let p = 0; p < pohon.length; p += 11) {
      const k = pohon[p]! * 4;
      const [w, h] = [KOTAK[k + 2]!, KOTAK[k + 3]! * lebar];
      const o = (y + KOTAK[k + 1]!) * lebar + x + KOTAK[k]!;
      const petak = (i: number, j: number) => { const q = o + i * w + j * h; return s[q]! - s[q + w]! - s[q + h]! + s[q + w + h]!; };
      const c = petak(1, 1);
      const kode = (petak(0, 0) >= c ? 128 : 0) | (petak(1, 0) >= c ? 64 : 0) | (petak(2, 0) >= c ? 32 : 0) | (petak(2, 1) >= c ? 16 : 0) | (petak(2, 2) >= c ? 8 : 0) | (petak(1, 2) >= c ? 4 : 0) | (petak(0, 2) >= c ? 2 : 0) | (petak(0, 1) >= c ? 1 : 0);
      nilai += pohon[p + (pohon[p + 1 + (kode >> 5)]! & (1 << (kode & 31)) ? 9 : 10)]!;
    }
    if (nilai < batas) return false;
  }
  return true;
}
/** Satu wajah biasanya ketemu beberapa kali di tempat yang hampir sama. Yang cuma sekali dianggap kebetulan. */
function satukan(semua: Kotak[]): Kotak[] {
  const kelompok: Kotak[][] = [];
  for (const k of semua) {
    const sama = kelompok.find(([a]) => { const dekat = Math.min(a!.sisi, k.sisi) * 0.3; return Math.abs(a!.x + a!.sisi / 2 - k.x - k.sisi / 2) < dekat && Math.abs(a!.y + a!.sisi / 2 - k.y - k.sisi / 2) < dekat && Math.max(a!.sisi, k.sisi) < Math.min(a!.sisi, k.sisi) * 1.8; });
    if (sama) sama.push(k); else kelompok.push([k]);
  }
  const rata = (g: Kotak[], f: (k: Kotak) => number) => g.reduce((n, k) => n + f(k), 0) / g.length;
  return kelompok.filter((g) => g.length >= 3).map((g) => ({ x: rata(g, (k) => k.x), y: rata(g, (k) => k.y), sisi: rata(g, (k) => k.sisi) })).sort((a, b) => b.sisi - a.sisi);
}

export type HasilMuka = 'pas' | 'cari' | 'ramai' | 'jauh' | 'dekat' | 'geser' | 'gelap';
export const KATA_MUKA: Record<HasilMuka, string> = { pas: 'Pas, tahan sebentar', cari: 'Taruh mukamu di dalam lingkaran', ramai: 'Satu orang aja, ya', jauh: 'Maju sedikit', dekat: 'Mundur sedikit', geser: 'Geser ke tengah', gelap: 'Kurang terang. Cari tempat yang lebih terang' };
/** Menilai satu gambar kamera. "pas" berarti satu muka yang kelihatan jelas di tengah. */
export function nilaiMuka(abu: Uint8Array | Uint8ClampedArray, lebar: number, tinggi: number): HasilMuka {
  let terang = 0;
  for (let n = 0; n < abu.length; n += 7) terang += abu[n]!;
  if (terang / Math.ceil(abu.length / 7) < 38) return 'gelap';
  const isi = cariMuka(abu, lebar, tinggi, 0.22);
  const m = isi[0];
  if (!m) return 'cari';
  if (isi.some((k) => k !== m && k.sisi > m.sisi * 0.6 && Math.hypot(k.x + k.sisi / 2 - m.x - m.sisi / 2, k.y + k.sisi / 2 - m.y - m.sisi / 2) > m.sisi * 0.7)) return 'ramai';
  if (m.sisi < lebar * 0.38) return 'jauh';
  if (m.sisi > lebar * 0.86) return 'dekat';
  const [x, y] = [(m.x + m.sisi / 2) / lebar, (m.y + m.sisi / 2) / tinggi];
  return Math.abs(x - 0.5) > 0.13 || Math.abs(y - 0.48) > 0.13 ? 'geser' : 'pas';
}
