/** Kelas berkapasitas dan tarif jam ramai. Dipakai layanan dan layar, supaya hitungannya sama. */
import { keRibu } from './hitung';
import type { JamRamai, Kelas, Kerjaan } from './tipe';
import { awalHari, hariIniTeks, hariMinggu, setempat } from './waktu';

const MENIT = 60000;
const keMenit = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3));
/** Pertemuan terdekat yang belum selesai, dihitung dari `dari`. */
export function sesiBerikut(k: Pick<Kelas, 'hari' | 'mulai' | 'selesai'>, dari = Date.now()): { mulai: string; tenggat: string } | null {
  for (let n = 0; n < 8; n += 1) {
    const hari = awalHari(dari, n);
    if (!k.hari.includes(hariMinggu(hari))) continue;
    const pada = (jam: string) => new Date(hari + keMenit(jam) * MENIT);
    if (+pada(k.selesai) > dari) return { mulai: pada(k.mulai).toISOString(), tenggat: pada(k.selesai).toISOString() };
  }
  return null;
}
export const jamBeririsan = (a: { mulai: string; selesai: string }, b: { mulai: string; selesai: string }) => a.mulai < b.selesai && b.mulai < a.selesai;
export const JATAH = 'khas.jatah';
export const jatahKelas = (k: Pick<Kerjaan, 'rincian'>) => Math.max(Math.trunc(keRibu(/^\d+$/.test(k.rincian[JATAH] ?? '') ? k.rincian[JATAH]! : '1') / 1000), 1);
/** Paket beberapa kali datang: hari terakhirnya boleh dipakai. */
export const SAMPAI = 'khas.sampai';
export const sisaPaket = (k: Pick<Kerjaan, 'rincian' | 'hadir'>) => Math.max(jatahKelas(k) - (k.hadir?.length ?? 0), 0);
export const paketHangus = (k: Pick<Kerjaan, 'rincian'>) => (k.rincian[SAMPAI] ?? '') < hariIniTeks();
/** Yang masih memegang kursi: belum dibatalkan dan paketnya belum habis. */
export const pesertaKelas = (isi: Kerjaan[], id: string, akhir = 'Selesai') => isi.filter((k) => k.kelas_id === id && !k.dibatalkan && k.tahap !== akhir);

/** Tambahan harga per satuan. Slot yang cuma sebagian kena jam ramai dihitung per menitnya. */
export function tambahanRamai(harga: number, aturan: JamRamai[] | undefined, mulai?: string | null, tenggat?: string | null): number {
  if (!aturan?.length || !mulai || !tenggat) return 0;
  const [a, z] = [+new Date(mulai), +new Date(tenggat)];
  const lama = Math.round((z - a) / MENIT);
  if (!(lama > 0) || lama > 7 * 1440) return 0;
  const nilai = aturan.map((x) => ({ x, n: x.jenis === 'persen' ? Math.round((harga * keRibu(x.nilai)) / 100000) : Number(x.nilai) }));
  let semua = 0;
  for (let m = 0; m < lama; m += 1) {
    const d = setempat(a + m * MENIT); const kini = d.getUTCHours() * 60 + d.getUTCMinutes(); const hari = d.getUTCDay();
    /* Aturan yang bertumpuk dipakai yang paling besar, tidak dijumlah. */
    semua += Math.max(0, ...nilai.filter(({ x }) => x.hari.includes(hari) && kini >= keMenit(x.mulai) && kini < keMenit(x.selesai)).map(({ n }) => n));
  }
  return Math.round(semua / lama);
}
