import { siapkanSetelan } from '@bantu/data/setelan';

/** Ditentukan waktu build di next.config.ts. */
export const DARI_SERVER = process.env.NEXT_PUBLIC_SUMBER === 'server';
/** Dipanggil duluan di tiap halaman yang memakai harga, tulisan, atau jenis usaha, supaya yang tampil sama dengan yang diatur tim. */
export const siapkan = async () => (DARI_SERVER ? siapkanSetelan() : null);
