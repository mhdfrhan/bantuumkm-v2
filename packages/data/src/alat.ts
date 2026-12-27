/** Alat kasir yang dijual BantuUMKM: set komplit, satuan, kecocokan, dan garansinya. Dipakai situs publik, pemilik usaha, dan admin. */
import isi from '../../../contracts/tambahan.json' with { type: 'json' };
import { ISI_ALAT, SET_BISA_DIPESAN } from './alat-isi';
import { PENGATURAN } from './pengaturan';
import type { LaporanAlat, PesananAlat } from './tipe';

export const HABIS_PAKAI = /^kertas|papan_qr|dudukan/;
export const GARANSI_BULAN = 12;
export type Alat = { kunci: string; nama: string; guna: string; cocok: string[]; garansi_bulan: number; panduan: string[]; macet: string[]; minta: boolean };
export type SetAlat = { kunci: string; nama: string; untuk: string; isi: Record<string, number>; pola: string[]; minta: boolean };
export const bisaDipesan = (k: string) => isi.set.some((s) => SET_BISA_DIPESAN.includes(s.kunci) && k in s.isi);
export const ALAT: Alat[] = isi.perangkat.map((p) => ({ kunci: p.kunci, nama: p.nama, guna: p.guna, cocok: 'cocok' in p && Array.isArray(p.cocok) ? p.cocok : [], garansi_bulan: HABIS_PAKAI.test(p.kunci) ? 0 : GARANSI_BULAN, panduan: ISI_ALAT[p.kunci]?.panduan ?? [], macet: ISI_ALAT[p.kunci]?.macet ?? [], minta: bisaDipesan(p.kunci) }));
export const SET_ALAT: SetAlat[] = isi.set.map((s) => ({
  kunci: s.kunci, nama: s.nama, untuk: s.untuk, isi: Object.fromEntries(Object.entries(s.isi).filter((x): x is [string, number] => typeof x[1] === 'number')),
  pola: Object.entries(isi.kategori).filter(([, x]) => (x as string[]).includes(s.kunci)).map(([k]) => k), minta: SET_BISA_DIPESAN.includes(s.kunci),
}));
export const cariAlat = (k: string) => ALAT.find((a) => a.kunci === k);
export const cariSet = (k: string) => SET_ALAT.find((s) => s.kunci === k);
/** Set dipecah jadi isinya, lalu dijumlah sama yang satuan. */
export function pecahAlat(pilih: { set: Record<string, number>; barang: Record<string, number> }): Record<string, number> {
  const n: Record<string, number> = {};
  for (const [k, j] of Object.entries(pilih.set)) for (const [a, x] of Object.entries(cariSet(k)?.isi ?? {})) n[a] = (n[a] ?? 0) + x * j;
  for (const [k, j] of Object.entries(pilih.barang)) n[k] = (n[k] ?? 0) + j;
  return n;
}
/** Yang pasangannya nggak ikut dipilih, misalnya kertas 80 mm sama printer 58 mm. */
export const alatNggakCocok = (n: Record<string, number>) => ALAT.filter((a) => n[a.kunci] && a.cocok.length && !a.cocok.some((c) => n[c]));

/** Urutan pesanan dari sisi pemilik usaha. */
export const JALAN_ALAT = [
  ['diminta', 'Pesanan masuk'], ['menunggu', 'Harga dan ongkir dikabarin'], ['dibayar', 'Dibayar'], ['dibeli', 'Lagi kami pesan ke pemasok'], ['disiapkan', 'Lagi disetel dan dites'], ['dikirim', 'Dikirim'], ['diterima', 'Udah sampai'], ['selesai', 'Tes cetak berhasil, garansi jalan'],
] as const;

/** Nama gambar 3D buat set dan alat satuannya. Yang belum punya gambar sendiri pakai dus. */
const GAMBAR_SET = { ringkas: 'setringkas', toko: 'settoko', timbang: 'settimbang', kafe: 'setkafe', laundry: 'settimbang', bengkel: 'setbengkel', gudang: 'setgudang', layanan: 'setkafe' } as const;
const GAMBAR_ALAT = { tablet: 'tablet', hp: 'hp', dudukan: 'dudukan', printer58: 'printer', printer80: 'printer', printer_label: 'printer', kertas58: 'kertas', kertas80: 'kertas', kertas_label: 'kertas', scanner: 'scanner', laci: 'laci', timbangan: 'timbangan', layar_pembeli: 'layar', layar_besar: 'layar', papan_qr: 'papanqr', daya: 'daya' } as const;
export const gambarSet = (k: string) => (k in GAMBAR_SET ? GAMBAR_SET[k as keyof typeof GAMBAR_SET] : 'dus');
export const gambarAlat = (k: string) => (k in GAMBAR_ALAT ? GAMBAR_ALAT[k as keyof typeof GAMBAR_ALAT] : 'dus');

/** Langkah yang beneran dilewati. Yang barangnya udah ada nggak perlu dipesan ke pemasok. */
export const langkahAlat = (p: Pick<PesananAlat, 'status' | 'riwayat'>) => { const beli = p.status === 'dibeli' || p.riwayat.some((r) => r.status === 'dibeli') || ['diminta', 'menunggu', 'dibayar'].includes(p.status); return JALAN_ALAT.filter(([k]) => beli || k !== 'dibeli'); };
export const namaAlatStatus = (s: PesananAlat['status']) => (s === 'batal' ? 'Dibatalin' : JALAN_ALAT.find(([k]) => k === s)![1]);
export const STATUS_LAPOR: Record<LaporanAlat['status'], [string, 'aman' | 'tunggu' | 'penting' | 'biasa']> = { dicek: ['Lagi dicek', 'tunggu'], jauh: ['Coba saran kami', 'tunggu'], kirim: ['Kirim ke kami', 'tunggu'], diperbaiki: ['Udah diperbaiki', 'aman'], diganti: ['Diganti baru', 'aman'], uang: ['Uangnya dibalikin', 'aman'], ditolak: ['Nggak disetujui', 'penting'], selesai: ['Beres', 'aman'] };
/** Batas lapor barang datang rusak. Dihitung dari sampainya, jadi nggak perlu nunggu garansi. */
export function bisaLapor(p: PesananAlat, kini = Date.now()): { datang: boolean; garansi: string[] } {
  const sampai = p.riwayat.find((r) => r.status === 'diterima');
  return { datang: !!sampai && kini <= +new Date(sampai.waktu) + PENGATURAN.alat.laporHari * 86400000, garansi: p.garansi.filter((g) => g.sampai >= new Date(kini).toLocaleDateString('sv')).map((g) => g.alat) };
}
