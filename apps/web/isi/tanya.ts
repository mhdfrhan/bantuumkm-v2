import { BANTUAN as B, isikan, TANYA_BAYAR as TB, TANYA_DEPAN as TD, type IsiTanya } from '@bantu/data/tulisan';
import type { Tanya } from '@/komponen/tanya-jawab';

const pakai = (isi: IsiTanya[]): Tanya[] => isi.map((x) => ({ tanya: isikan(x.tanya), jawab: isikan(x.jawab) }));
export const TANYA_DEPAN = pakai(TD);
export const TANYA_BAYAR = pakai(TB);
export const BANTUAN = B.map((k) => ({ judul: k.judul, isi: pakai(k.isi) }));
