/** Barang yang keluar atau kembali sedikit-sedikit: sewa, laundry, dan wadah titipan. */
import { dariRibu, keRibu } from './hitung';
import type { Desimal, GerakWadah, Kerjaan } from './tipe';

type Gerak = { jumlah: Desimal[] };
const sudah = (isi: Gerak[] | undefined, n: number) => (isi ?? []).reduce((a, x) => a + keRibu(x.jumlah[n] ?? '0'), 0);
/** Sisa tiap baris dalam seperseribu, sesudah dikurangi yang sudah bergerak. */
export const sisaBaris = (k: Pick<Kerjaan, 'barang'>, isi: Gerak[] | undefined) => k.barang.map((b, n) => Math.max(keRibu(b.jumlah) - sudah(isi, n), 0));
/** Yang masih di tangan penyewa. */
export const sisaDiLuar = (k: Kerjaan) => sisaBaris(k, k.kembali);
/** Yang belum bisa disewa orang lain: masih di luar, atau sudah balik tapi dirawat. */
export const sisaTerpakai = (k: Kerjaan) => sisaBaris(k, k.kembali?.filter((x) => !x.rawat));
export const lagiDirawat = (k: Kerjaan) => k.barang.map((_, n) => sudah(k.kembali?.filter((x) => x.rawat), n));
export const sisaDiambil = (k: Kerjaan) => sisaBaris(k, k.diambil);
export const tulisSisa = (k: Pick<Kerjaan, 'barang'>, sisa: number[]) => k.barang.flatMap((b, n) => (sisa[n]! > 0 ? [`${dariRibu(sisa[n]!).replace('.', ',')} ${b.nama}`] : [])).join(', ');

/** Barangnya sudah bergerak, jadi daftarnya nggak boleh diubah lagi. */
export const isiTerkunci = (k: Kerjaan) => k.stok_keluar || !!k.kembali?.length || !!k.diambil?.length || (k.modul === 'sewa' && ['Dipakai', 'Dikembalikan', 'Periksa'].includes(k.tahap));
/** Tebakan awal waktu dibatalin: masakan dan bahan cucian biasanya udah kepakai, suku cadang dan barang kiriman masih bisa balik ke rak. */
export const biasanyaTerpakai = (k: Kerjaan) => k.stok_keluar && (k.modul === 'dapur' ? !['Catat pesanan', 'Konfirmasi'].includes(k.tahap) : k.modul === 'produksi' ? ['Proses', 'Periksa hasil'].includes(k.tahap) : ['pekerjaan', 'proyek'].includes(k.modul));

export type SisaWadah = { nama: string; sisa: number; jaminan: number };
/** Sisanya selalu jumlah semua gerakannya, jadi tidak ada angka kedua yang bisa beda. */
export function hitungWadah(isi: GerakWadah[] | undefined, pelanggan: string): SisaWadah[] {
  const hasil = new Map<string, SisaWadah>();
  for (const x of isi ?? []) if (x.pelanggan_id === pelanggan) {
    const y = hasil.get(x.nama) ?? { nama: x.nama, sisa: 0, jaminan: 0 };
    hasil.set(x.nama, { ...y, sisa: y.sisa + x.keluar - x.kembali - x.hilang, jaminan: y.jaminan + Number(x.jaminan) });
  }
  return [...hasil.values()].filter((x) => x.sisa !== 0 || x.jaminan !== 0);
}
/** Jaminan yang ikut sekian wadah. Kalau wadahnya habis, jaminannya juga harus habis. */
export const bagianJaminan = (w: SisaWadah | undefined, n: number) => (!w || n <= 0 || w.sisa <= 0 ? 0 : n >= w.sisa ? w.jaminan : Math.round((w.jaminan * n) / w.sisa));
