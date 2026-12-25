/**
 * Pembuat kode QR (ISO 18004, isi byte, koreksi tingkat M, versi 1 sampai 18, paling panjang 560 byte). Isi QRIS sendiri paling panjang 512.
 * Dibuat sendiri karena yang digambar adalah kunci keamanan akun: tidak boleh lewat layanan gambar milik orang lain.
 * Hasilnya disamakan dengan pustaka lain di uji-qr.mjs.
 */
/** Per versi: isi data, koreksi per blok, jumlah blok. */
const SUSUNAN = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4], [124, 18, 4], [154, 22, 4], [182, 22, 5], [216, 26, 5],
  [254, 30, 5], [290, 22, 8], [334, 22, 9], [365, 24, 9], [415, 24, 10], [453, 28, 10], [507, 28, 11], [563, 26, 13]] as const;
/** Isinya muat digambar. Yang nggak muat jangan sampai jadi kotak kosong di layar. */
export const muatQr = (isi: string) => new TextEncoder().encode(isi).length <= SUSUNAN.at(-1)![0] - 3;
const kali = (a: number, b: number) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((b >>> i) & 1) * a; } return z; };
function koreksi(data: number[], n: number): number[] {
  const pembagi = Array<number>(n).fill(0); pembagi[n - 1] = 1;
  for (let i = 0, akar = 1; i < n; i++, akar = kali(akar, 2)) for (let j = 0; j < n; j++) pembagi[j] = kali(pembagi[j]!, akar) ^ (pembagi[j + 1] ?? 0);
  const sisa = Array<number>(n).fill(0);
  for (const b of data) { const f = b ^ sisa.shift()!; sisa.push(0); pembagi.forEach((p, i) => { sisa[i]! ^= kali(p, f); }); }
  return sisa;
}
const TOPENG: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
function nilaiBuruk(m: boolean[][]): number {
  const n = m.length;
  let total = 0, gelap = 0;
  for (const tegak of [false, true]) for (let a = 0; a < n; a++) {
    const baris = Array.from({ length: n }, (_, b) => (tegak ? m[b]![a]! : m[a]![b]!));
    for (let i = 0, j = 0; i < n; i = j) { while (j < n && baris[j] === baris[i]) j++; if (j - i >= 5) total += j - i - 2; }
    const teks = `0000${baris.map(Number).join('')}0000`;
    for (let i = 0; i + 11 <= teks.length; i++) { const s = teks.slice(i, i + 11); if (s === '10111010000' || s === '00001011101') total += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y]![x]) gelap++; if (x && y && m[y]![x] === m[y - 1]![x] && m[y]![x] === m[y]![x - 1] && m[y]![x] === m[y - 1]![x - 1]) total += 3; }
  return total + Math.floor(Math.abs(gelap * 20 - n * n * 10) / (n * n)) * 10;
}
/** Kotak-kotaknya per baris, true berarti gelap. null kalau isinya kepanjangan. `topeng` cuma buat diuji. */
export function buatQr(isi: string, topeng?: number): boolean[][] | null {
  const byte = [...new TextEncoder().encode(isi)];
  const versi = SUSUNAN.findIndex(([d], i) => byte.length <= d - (i < 9 ? 2 : 3)) + 1;
  if (!versi) return null;
  const [muat, nKoreksi, nBlok] = SUSUNAN[versi - 1]!;
  const bit: number[] = [];
  const tulis = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bit.push((v >>> i) & 1); };
  tulis(4, 4); tulis(byte.length, versi < 10 ? 8 : 16); byte.forEach((b) => tulis(b, 8));
  tulis(0, Math.min(4, muat * 8 - bit.length)); while (bit.length % 8) bit.push(0);
  const data = Array.from({ length: bit.length / 8 }, (_, i) => bit.slice(i * 8, i * 8 + 8).reduce((a, b) => a * 2 + b, 0));
  for (let p = 0xec; data.length < muat; p ^= 0xfd) data.push(p);
  const pendek = Math.floor(muat / nBlok), panjang = muat % nBlok;
  const blok = Array.from({ length: nBlok }, (_, i) => { const awal = i * pendek + Math.max(0, i - (nBlok - panjang)); return data.slice(awal, awal + pendek + (i >= nBlok - panjang ? 1 : 0)); });
  const susul = blok.map((b) => koreksi(b, nKoreksi));
  const kata = [...Array.from({ length: pendek + 1 }, (_, i) => blok.flatMap((b) => (i < b.length ? [b[i]!] : []))).flat(), ...Array.from({ length: nKoreksi }, (_, i) => susul.map((b) => b[i]!)).flat()];

  const n = versi * 4 + 17;
  const m = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const tetap = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const pasang = (x: number, y: number, g: boolean) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y]![x] = g; tetap[y]![x] = true; } };
  for (let i = 0; i < n; i++) { pasang(6, i, i % 2 === 0); pasang(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]] as const) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const j = Math.max(Math.abs(dx), Math.abs(dy)); pasang(cx + dx, cy + dy, j !== 2 && j !== 4); }
  const letak = versi === 1 ? [] : versi < 7 ? [6, n - 7] : versi < 14 ? [6, (6 + n - 7) / 2, n - 7] : [6, ...[2, 1, 0].map((i) => n - 7 - i * Math.floor((versi * 8 + 17) / 12) * 2)];
  letak.forEach((x, i) => letak.forEach((y, j) => {
    const akhir = letak.length - 1;
    if ((i === 0 && j === 0) || (i === 0 && j === akhir) || (i === akhir && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) pasang(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const format = (t: number) => {
    let sisa = t; /* Tingkat M ditulis 00. */
    for (let i = 0; i < 10; i++) sisa = (sisa << 1) ^ ((sisa >>> 9) * 0x537);
    const b = ((t << 10) | sisa) ^ 0x5412, ke = (i: number) => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) pasang(8, i, ke(i));
    pasang(8, 7, ke(6)); pasang(8, 8, ke(7)); pasang(7, 8, ke(8));
    for (let i = 9; i < 15; i++) pasang(14 - i, 8, ke(i));
    for (let i = 0; i < 8; i++) pasang(n - 1 - i, 8, ke(i));
    for (let i = 8; i < 15; i++) pasang(8, n - 15 + i, ke(i));
    pasang(8, n - 8, true);
  };
  format(0);
  if (versi >= 7) {
    let sisa = versi;
    for (let i = 0; i < 12; i++) sisa = (sisa << 1) ^ ((sisa >>> 11) * 0x1f25);
    const b = (versi << 12) | sisa;
    for (let i = 0; i < 18; i++) { const g = ((b >>> i) & 1) === 1, x = n - 11 + (i % 3), y = Math.floor(i / 3); pasang(x, y, g); pasang(y, x, g); }
  }
  let k = 0;
  for (let kanan = n - 1; kanan >= 1; kanan -= 2) {
    if (kanan === 6) kanan = 5;
    for (let v = 0; v < n; v++) for (const x of [kanan, kanan - 1]) {
      const y = ((kanan + 1) & 2) === 0 ? n - 1 - v : v;
      if (!tetap[y]![x] && k < kata.length * 8) { m[y]![x] = ((kata[k >>> 3]! >>> (7 - (k & 7))) & 1) === 1; k++; }
    }
  }
  const balik = (t: number) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!tetap[y]![x] && TOPENG[t]!(x, y)) m[y]![x] = !m[y]![x]; };
  let pilih = topeng ?? 0;
  if (topeng === undefined) { let paling = Infinity; for (let t = 0; t < 8; t++) { balik(t); format(t); const j = nilaiBuruk(m); if (j < paling) { paling = j; pilih = t; } balik(t); } }
  balik(pilih); format(pilih);
  return m;
}
/** Satu garis SVG untuk semua kotak gelap, satu kotak satu satuan. */
export const jalurQr = (m: boolean[][]) => m.flatMap((b, y) => b.flatMap((g, x) => (g ? [`M${x} ${y}h1v1h-1z`] : []))).join('');
