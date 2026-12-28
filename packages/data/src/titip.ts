/** Aturan kecil buat tagihan bulanan, barang yang dibawa atau dititip, dan bahan titipan pelanggan. Dipakai layar dan data contoh. */
import { dariRibu, jumlahBenar, keRibu, kaliRupiah } from './hitung';
import { barisBulat, hitungTambahan, jumlahTambahan, selisihBulat, TANPA_ATURAN } from './biaya-nota';
import { namaBulan } from './gaji';
import type { AturanNota, BahanTitipan, BarisBawaan, Bawaan, Bulanan, Tambahan } from './tipe';

/** Tanggal 31 di bulan yang pendek jatuh di hari terakhirnya. `bulan` ditulis 2026-12. */
export function tagihPada(bulan: string, tanggal: number): string {
  const [t = 0, b = 1] = bulan.split('-').map(Number);
  return `${bulan}-${String(Math.min(tanggal, new Date(Date.UTC(t, b, 0)).getUTCDate())).padStart(2, '0')}`;
}
export function bulanDepan(bulan: string): string {
  const [t = 0, b = 1] = bulan.split('-').map(Number);
  return new Date(Date.UTC(t, b, 1)).toISOString().slice(0, 7);
}
export const judulTagihan = (judul: string, bulan: string) => `${judul}, ${namaBulan(bulan)}`;
export const STATUS_BULANAN: Record<Bulanan['status'], ['aman' | 'tunggu' | 'biasa', string]> = { jalan: ['aman', 'Jalan'], jeda: ['tunggu', 'Dijeda'], berhenti: ['biasa', 'Berhenti'] };

/** Yang belum ketahuan laku, balik, atau hilang. */
export const sisaBawaan = (b: Pick<BarisBawaan, 'jumlah' | 'laku' | 'balik' | 'hilang'>) => keRibu(b.jumlah) - keRibu(b.laku) - keRibu(b.balik) - keRibu(b.hilang);
/** Nilai barang yang masih di luar, memakai harga waktu dibawa. */
export const nilaiBawaan = (b: Pick<Bawaan, 'baris' | 'selesai'>) => (b.selesai ? 0 : b.baris.reduce((a, x) => a + kaliRupiah(x.harga, dariRibu(Math.max(sisaBawaan(x), 0))), 0));

export type HitungBawaan = { laku: string; balik: string; hilang: string };
/** Kosong berarti nol. `habis` berarti sales keliling, jadi semuanya harus dihitung sekaligus. */
export function periksaHitungan(baris: BarisBawaan[], isi: HitungBawaan[], alasan: string, habis: boolean): Record<string, string> {
  let semua = 0, hilang = 0;
  for (const [n, b] of baris.entries()) {
    const x = isi[n];
    if (!x || [x.laku, x.balik, x.hilang].some((j) => !jumlahBenar(j || '0'))) return { baris: 'Isi jumlahnya pakai angka.' };
    const sisa = sisaBawaan(b), kini = keRibu(x.laku || '0') + keRibu(x.balik || '0') + keRibu(x.hilang || '0');
    if (kini > sisa) return { baris: `${b.nama} yang belum dihitung tinggal ${dariRibu(sisa).replace('.', ',')} ${b.satuan}.` };
    if (habis && kini !== sisa) return { baris: `Laku, balik, dan hilang buat ${b.nama} harus pas ${dariRibu(sisa).replace('.', ',')} ${b.satuan}.` };
    semua += kini; hilang += keRibu(x.hilang || '0');
  }
  if (!semua) return { baris: 'Isi dulu yang laku, balik, atau hilang.' };
  return hilang && !alasan.trim() ? { alasan: 'Tulis kenapa hilang atau rusak.' } : {};
}

const isi = (n: string | undefined) => (n ?? '').trim();
const dihitung = (b: BahanTitipan) => !!(isi(b.dipakai) || isi(b.sisa) || isi(b.rusak));
/** Yang dipakai, sisa, dan rusak harus pas dengan yang diterima. */
export function periksaBahan(bahan: BahanTitipan[]): string | null {
  if (!bahan.length || bahan.length > 20) return 'Catat dulu bahan titipannya.';
  const ada = new Set<string>();
  for (const b of bahan) {
    const nama = b.nama.trim(), kunci = nama.toLowerCase();
    if (!nama) return 'Isi nama bahannya.';
    if (!b.satuan.trim()) return 'Isi satuannya, misalnya meter.';
    if (!jumlahBenar(b.diterima) || keRibu(b.diterima) <= 0) return 'Isi jumlah yang diterima.';
    if (ada.has(kunci)) return `${nama} dicatat dua kali.`;
    ada.add(kunci);
    if (!dihitung(b)) continue;
    const bagian = [b.dipakai, b.sisa, b.rusak].map((x) => isi(x) || '0');
    if (bagian.some((x) => !jumlahBenar(x))) return 'Isi yang dipakai dan sisanya pakai angka.';
    if (bagian.reduce((a, x) => a + keRibu(x), 0) !== keRibu(b.diterima)) return `Yang dipakai, sisa, dan rusak buat ${nama} harus pas ${b.diterima.replace('.', ',')} ${b.satuan.trim()}.`;
  }
  return null;
}
export const rapikanBahan = (bahan: BahanTitipan[]): BahanTitipan[] => bahan.map((b) => ({
  nama: b.nama.trim().slice(0, 80), satuan: b.satuan.trim().slice(0, 20), diterima: b.diterima,
  ...(dihitung(b) && { dipakai: isi(b.dipakai) || '0', sisa: isi(b.sisa) || '0', rusak: isi(b.rusak) || '0' }),
}));
export const bahanBelum = (bahan: BahanTitipan[] | undefined) => bahan?.find((b) => b.dipakai === undefined);

/** Yang bakal ditagih dari barang yang laku. Hitungannya sama dengan nota di kasir. */
export function tagihanBawaan(baris: BarisBawaan[], laku: string[], aturan: AturanNota | undefined, semuaTunai: boolean): { harga: number; tambahan: Tambahan[]; total: number } {
  const a = aturan ?? TANPA_ATURAN;
  const harga = baris.reduce((n, b, i) => n + (jumlahBenar(laku[i] || '0') ? kaliRupiah(b.harga, laku[i] || '0') : 0), 0);
  const tambahan = hitungTambahan(harga, a), pas = harga + jumlahTambahan(tambahan);
  if (semuaTunai) tambahan.push(...barisBulat(selisihBulat(pas, a)));
  return { harga, tambahan, total: harga + jumlahTambahan(tambahan) };
}
