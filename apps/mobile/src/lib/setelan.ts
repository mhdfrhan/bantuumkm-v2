import { ALAMAT } from '@bantu/data/pengaturan';
import { batasTunggu } from '@bantu/data/sesi-hp';
import { pasangSetelan, type Setelan } from '@bantu/data/setelan';
import { buatSimpanan } from './simpan';
import { DARI_SERVER } from './sumber';

/** Harga, tulisan, dan fitur yang diubah tim dari admin. Yang terakhir didapat dipakai dulu, jadi buka aplikasi nggak nunggu internet. */
const simpan = buatSimpanan<{ isi: Setelan | null }>('setelan', { isi: null });
let sudah = false;
export async function siapkanSetelan(): Promise<void> {
  if (!DARI_SERVER || sudah) return;
  sudah = true;
  const lama = simpan.baca().isi;
  try { pasangSetelan(lama); } catch { /* Bentuknya dari versi lama. Diganti yang baru di bawah. */ }
  const ambil = (async () => {
    const r = await fetch(`${ALAMAT.api}/v1/config`, { cache: 'no-store', credentials: 'omit', signal: batasTunggu(4000) });
    if (!r.ok) return;
    const baru = await r.json() as Setelan;
    pasangSetelan(baru); simpan.ubah(() => ({ isi: baru }));
  })().catch(() => { sudah = false; });
  if (!lama) await ambil;
}
