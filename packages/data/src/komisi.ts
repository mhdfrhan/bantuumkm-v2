/** Komisi karyawan. Server punya hitungan yang sama dan tetap yang menentukan. */
import type { AturanKomisi, GerakKomisi, IsiAturanKomisi } from './tipe';

export const MAKS_ATURAN = 100;
/** `barang_id` kosong berarti kerjaan yang cuma diisi totalnya. `jumlah` dalam perseribu. */
export type BarisKomisi = { barang_id: string | null; jumlah: number; dibayar: number };
type Pakai = Pick<AturanKomisi, 'karyawan_id' | 'barang_id' | 'jenis' | 'nilai'>;

/** Yang paling khusus dipakai, dan nggak pernah numpuk: orang dan barangnya, barangnya, orangnya, baru yang buat semua. */
export function pilihAturan<T extends Pakai>(aturan: T[], karyawan: string, barang: string | null): T | null {
  const cocok = aturan.filter((a) => (!a.karyawan_id || a.karyawan_id === karyawan) && (!a.barang_id || a.barang_id === barang));
  const khusus = (a: T) => (a.karyawan_id ? 1 : 0) + (a.barang_id ? 2 : 0);
  return cocok.reduce<T | null>((x, a) => (!x || khusus(a) > khusus(x) ? a : x), null);
}
/** 2,5 persen ditulis "2.5" dan dihitung sebagai 250 per sepuluh ribu, jadi nggak ada pecahan. */
export const perSepuluhRibu = (persen: string) => { const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(persen.trim()); return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : NaN; };
/** Komisi satu orang dari satu nota atau kerjaan. Semuanya dibulatkan ke bawah, dan nggak pernah lebih dari harga barangnya. */
export function hitungKomisi(aturan: Pakai[], karyawan: string, persen: number, baris: BarisKomisi[]): number {
  return baris.reduce((n, b) => {
    const a = pilihAturan(aturan, karyawan, b.barang_id);
    if (!a || b.dibayar <= 0 || b.jumlah <= 0) return n;
    const penuh = a.jenis === 'persen' ? Math.floor((b.dibayar * perSepuluhRibu(a.nilai)) / 10_000) : Math.min(Math.floor((Number(a.nilai) * b.jumlah) / 1000), b.dibayar);
    return n + Math.floor((penuh * persen) / 100);
  }, 0);
}
/** Pesan buat tiap aturan yang salah, kuncinya urutan di daftarnya. */
export function periksaAturan(isi: IsiAturanKomisi[]): Record<number, string> {
  const ada = new Set<string>();
  return Object.fromEntries(isi.flatMap((a, n): [number, string][] => {
    const siapa = `${a.dari}|${a.karyawan_id ?? ''}|${a.barang_id ?? ''}`;
    if (ada.has(siapa)) return [[n, 'Aturan buat orang dan barang ini udah ada.']];
    ada.add(siapa);
    if (a.jenis === 'persen') { const p = perSepuluhRibu(a.nilai); return p >= 1 && p <= 10_000 ? [] : [[n, 'Isi antara 0,01% dan 100%.']]; }
    return /^\d{1,8}$/.test(a.nilai) && Number(a.nilai) >= 1 && Number(a.nilai) <= 10_000_000 ? [] : [[n, 'Isi antara Rp1 dan Rp10.000.000.']];
  }));
}
/** "10% dari jualan" atau "Rp5.000 tiap satuan". */
export const tulisAturan = (a: Pick<AturanKomisi, 'dari' | 'jenis' | 'nilai'>) => (a.jenis === 'persen' ? `${a.nilai.replace('.', ',')}% dari harganya` : `Rp${Number(a.nilai).toLocaleString('id-ID')} tiap satuan`);
export const siapaAturan = (a: Pick<AturanKomisi, 'karyawan' | 'barang'>) => `${a.barang ?? 'Semua barang dan jasa'}, ${a.karyawan ?? 'semua karyawan'}`;
export const DARI_KOMISI: Record<AturanKomisi['dari'], string> = { kerjaan: 'Yang ngerjain', jualan: 'Yang jualan' };
export function kataKomisi(g: Pick<GerakKomisi, 'jenis' | 'nomor' | 'judul' | 'cara'>): string {
  if (g.jenis === 'bayar') return `Dibayar${g.cara ? `, ${{ tunai: 'tunai', qris: 'QRIS', transfer: 'transfer', nanti: '' }[g.cara]}` : ''}`;
  if (g.jenis === 'batal') return 'Pembayarannya dibatalin';
  return `${g.jenis === 'dapat' ? '' : 'Dikurangi, '}${g.judul || 'nota'}${g.nomor ? ` ${g.nomor}` : ''}`;
}
/** Persen bagian yang rata, sisanya ke orang pertama. */
export const bagiRataPersen = (banyak: number) => Array.from({ length: banyak }, (_, n) => Math.floor(100 / banyak) + (n === 0 ? 100 % banyak : 0));
