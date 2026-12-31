import { cache } from 'react';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { HalamanToko } from '@bantu/data/tipe';
import { halamanContoh, tokoContoh } from '@bantu/data/toko-contoh';
import { DARI_SERVER } from './setelan';

const NAMA = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
/** Diambil sekali buat isi awal dan pratinjau tautannya. Kalau gagal, halamannya tetap kebuka dan mengambil sendiri dari browser pembelinya. */
export const ambilToko = cache(async (nama: string): Promise<HalamanToko | null> => {
  if (!DARI_SERVER || tokoContoh(nama)) return halamanContoh(nama);
  if (!NAMA.test(nama)) return null;
  try {
    const r = await fetch(`${process.env.ALAMAT_API_DALAM ?? ALAMAT.api}/v1/shops/${nama}`, { signal: AbortSignal.timeout(3000), next: { revalidate: 30 } });
    return r.ok ? ((await r.json()) as HalamanToko) : null;
  } catch { return null; }
});
