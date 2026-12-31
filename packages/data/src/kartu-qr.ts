/* Kartu QR yang bisa disimpan dan dicetak. Ukuran dan bentuknya satu sumber, jadi hasil dari web dan aplikasi sama. */
import { buatQr, jalurQr } from './qr';

export const KARTU = { lebar: 900, tinggi: 1200 } as const;
export const WARNA_KARTU = { alas: '#005c3d', terang: '#13e886', putih: '#ffffff', teks: '#10231c', redup: '#4d5f57' } as const;
/** Lembar putih tempat QR-nya. Pinggir QR sengaja dibiarkan kosong, karena pemindai butuh jarak itu. */
export const LEMBAR = { x: 60, y: 175, lebar: 780, tinggi: 875, sudut: 56 } as const;
export const KOTAK_QR = { x: 190, y: 385, sisi: 520 } as const;
/** Atap toko: garis hijau terang dan putih bergantian. */
export const ATAP = Array.from({ length: 9 }, (_, i) => ({ warna: i % 2 ? WARNA_KARTU.putih : WARNA_KARTU.terang, jalur: `M${i * 100} 0h100v62a50 50 0 0 1-100 0z` }));
export const HIASAN = [{ x: 868, y: 1128, r: 118 }, { x: 22, y: 1010, r: 84 }] as const;
/** Logo dan tulisannya diukur lalu ditengahkan sebagai satu kesatuan: 43 logo, 14 jarak, 302 tulisan. */
export const LOGO_KARTU = { x: 271, y: 1097, skala: 0.27, jalur: [
  { warna: WARNA_KARTU.putih, d: 'M0 130V26a26 26 0 0 1 52 0v29.06A80 80 0 0 1 143.5 81.34L82 142.84 64 124.84a13 13 0 0 0-18.38 18.38L82 179.6 56 206.32A80 80 0 0 1 0 130Z' },
  { warna: WARNA_KARTU.terang, d: 'M56 206.32 155.91 104.75A80 80 0 0 1 56 206.32Z' },
] } as const;
/** Tulisan panjang dikecilkan supaya tetap satu baris. 0,56 itu lebar rata-rata satu huruf tebal. */
const muat = (teks: string, besar: number, lebar: number) => Math.max(20, Math.min(besar, Math.floor(lebar / (Math.max(teks.length, 1) * 0.56))));
export interface TulisanKartu { teks: string; x: number; y: number; besar: number; tebal: boolean; warna: string; kiri?: boolean }
export interface IsiKartu { isi: string; judul: string; ajakan: string; bawah: string }

export function kartuQr({ isi, judul, ajakan, bawah }: IsiKartu): { qr: { jalur: string; skala: number }; tulisan: TulisanKartu[] } | null {
  const m = buatQr(isi);
  return m && {
    qr: { jalur: jalurQr(m), skala: KOTAK_QR.sisi / m.length },
    tulisan: [
      { teks: judul, x: 450, y: 270, besar: muat(judul, 60, 680), tebal: true, warna: WARNA_KARTU.teks },
      { teks: ajakan, x: 450, y: 325, besar: 32, tebal: false, warna: WARNA_KARTU.redup },
      { teks: bawah, x: 450, y: 995, besar: muat(bawah, 38, 700), tebal: true, warna: WARNA_KARTU.alas },
      { teks: 'bantuumkm.id', x: 326, y: 1141, besar: 42, tebal: true, warna: WARNA_KARTU.putih, kiri: true },
    ],
  };
}
