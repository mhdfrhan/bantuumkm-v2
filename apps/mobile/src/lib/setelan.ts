import { ALAMAT } from '@bantu/data/pengaturan';
import { batasTunggu } from '@bantu/data/sesi-hp';
import { pasangSetelan, type Setelan } from '@bantu/data/setelan';
import { buatSimpanan } from './simpan';
import { DARI_SERVER } from './sumber';

/** Harga, tulisan, dan fitur yang diubah tim dari admin. Yang terakhir didapat dipakai dulu, jadi buka aplikasi nggak nunggu internet. */
const simpan = buatSimpanan<{ isi: Setelan | null }>('setelan', { isi: null });
let sudah = false;
const baruDiambil = new Set<() => void>();
/** Dipanggil lagi begitu setelan terbaru masuk, supaya layar yang sudah kebuka ikut berubah. */
export const pantauSetelan = (f: () => void) => { baruDiambil.add(f); return () => { baruDiambil.delete(f); }; };
/** Dipakai layar daftar, karena aplikasinya bisa kebuka berhari-hari. */
export const segarkanSetelan = () => { sudah = false; return siapkanSetelan(); };
export async function siapkanSetelan(): Promise<void> {
  if (!DARI_SERVER || sudah) return;
  sudah = true;
  const lama = simpan.baca().isi;
  try { pasangSetelan(lama); } catch { /* Bentuknya dari versi lama. Diganti yang baru di bawah. */ }
  const ambil = (async () => {
    const r = await fetch(`${ALAMAT.api}/v1/config`, { cache: 'no-store', credentials: 'omit', signal: batasTunggu(4000) });
    if (!r.ok) return;
    const baru = await r.json() as Setelan;
    pasangSetelan(baru); simpan.ubah(() => ({ isi: baru })); baruDiambil.forEach((f) => f());
  })().catch(() => { sudah = false; });
  if (!lama) await ambil;
}
