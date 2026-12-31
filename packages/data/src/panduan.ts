/**
 * Bentuk panduan dan cara mengambilnya. Isinya di panduan-isi.ts.
 * Aturan menulisnya di docs/panduan-kerja/ATURAN.md. Diperiksa packages/ui/pembuat-panduan/cek.mjs.
 */
import { KHAS, POLA, TAMBAHAN, UMUM } from './panduan-isi';
import { semuaSub } from './peta';

export interface Langkah {
  /** Satu kalimat. Nama tombol dan menu diapit **, dan harus sama persis dengan di layar. */ teks: string;
  /** Diisi kalau letak menunya beda di layar lebar. */ laptop?: string;
  /** Nama gambar di packages/ui/pembuat-panduan/adegan.py. */ gambar?: string;
}
export interface Panduan { kunci: string; judul: string; ringkas: string; langkah: Langkah[]; /** Satu hal yang sering bikin bingung. */ tahu?: string }
export interface PanduanTambahan extends Panduan { sku: string; cocok: string; /** Yang dikerjain sesudah bayar. */ sesudah: Langkah[]; habis: string }
/** Pembuka tiap jenis usaha. Urutan kerjanya dari alur.ts, jadi tidak ditulis lagi di sini. */
export interface Khas { buka: string; mulai: string[]; /** Kunci panduan pola yang dipakai usaha ini, urut. Kosong berarti semua. */ pakai?: string[] }

export const usahaBerpanduan = () => semuaSub.filter((s) => KHAS[s.kunci] && POLA[s.pola]);
export function panduanUsaha(sub: string) {
  const s = usahaBerpanduan().find((x) => x.kunci === sub);
  if (!s) return null;
  const khas = KHAS[s.kunci]!, pola = POLA[s.pola]!;
  return { sub: s, khas, kerja: khas.pakai ? khas.pakai.map((k) => pola.find((p) => p.kunci === k)!) : pola, umum: UMUM };
}
export const panduanTambahan = (kunci: string) => TAMBAHAN.find((t) => t.kunci === kunci) ?? null;
export { TAMBAHAN };
