/** Aturan kecil buat artikel, dipakai editor di admin dan halaman artikel di situs. Yang memutuskan tetap server. */
import type { BagianArtikel } from './tipe-admin';

export const ARTIKEL_KOSONG: BagianArtikel = { type: 'doc', content: [{ type: 'paragraph' }] };
export const TOPIK_ARTIKEL = ['Jualan', 'Stok', 'Keuangan', 'Karyawan', 'Pelanggan', 'Cerita usaha', 'Kabar BantuUMKM'];

/** Sama dengan SafeLink di server: alamat web, email, telepon, dan halaman di situs sendiri. */
export function tautanAman(s: string): boolean {
  if (s.length > 500 || /[\\\s]/.test(s)) return false;
  if (s.startsWith('/')) return !s.startsWith('//');
  try {
    const u = new URL(s);
    if (u.protocol === 'http:' || u.protocol === 'https:') return !!u.hostname && !u.username && !u.password;
    return (u.protocol === 'mailto:' || u.protocol === 'tel:') && u.pathname.length > 0;
  } catch { return false; }
}
/** Orang jarang ngetik https atau mailto, jadi dilengkapi sendiri. */
export function rapikanTautan(teks: string): string | null {
  const s = teks.trim();
  if (!s) return null;
  const jadi = /^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(s) ? `mailto:${s}` : /^\+?[\d\s-]{8,16}$/.test(s) ? `tel:${s.replace(/[\s-]/g, '')}` : /^(\/|[a-z]+:)/i.test(s) ? s : /^[^\s/]+\.[^\s/]{2,}/.test(s) ? `https://${s}` : '';
  return jadi && tautanAman(jadi) ? jadi : null;
}
export const teksBagian = (b: BagianArtikel): string => b.text ?? (b.type === 'hardBreak' ? ' ' : (b.content ?? []).map(teksBagian).join(b.type === 'doc' || b.type.endsWith('List') || b.type === 'listItem' || b.type === 'blockquote' ? ' ' : ''));
export const jumlahKata = (b: BagianArtikel) => teksBagian(b).split(/\s+/).filter(Boolean).length;
export const lamaBaca = (b: BagianArtikel) => Math.max(1, Math.ceil(jumlahKata(b) / 200));
export const alamatArtikel = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '');
