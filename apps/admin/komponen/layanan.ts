import * as percobaan from '@bantu/data/admin-contoh';
import { alamatGambarAdmin, buatLayananAdminServer, type KaitAdmin } from '@bantu/data/layanan-admin-server';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { Bisnis, Hasil } from '@bantu/data/tipe';
import type { LayananAdmin } from '@bantu/data/tipe-admin';

/** Ditentukan waktu build di next.config.ts. */
export const DARI_SERVER = process.env.NEXT_PUBLIC_SUMBER === 'server';
/** Diisi PenyediaAdmin, supaya server bisa minta kode di tengah membantu usaha. */
export const kait: KaitAdmin = {};
/** Satu-satunya pintu data halaman admin. */
export const layanan: LayananAdmin = DARI_SERVER ? buatLayananAdminServer(ALAMAT.apiAdmin, kait) : percobaan.layananAdminContoh;
/** Alat uji coba. Kosong kalau datanya dari server, jadi semua yang memakainya ikut hilang. */
export const cobaAdmin = DARI_SERVER ? null : percobaan.cobaAdmin;
export const alamatGambar = (id: string) => (DARI_SERVER ? alamatGambarAdmin(ALAMAT.apiAdmin, id) : percobaan.gambarContoh(id));
/* Data contohnya ada di browser, jadi nggak perlu pura-pura nunggu server. */
if (!DARI_SERVER) percobaan.aturJedaAdmin(0);

type IsiUsaha = { bisnis: Bisnis[]; modul: Record<string, string[]> };
/** Semua usaha milik satu pelanggan, plus fitur yang nyala di tiap usahanya. */
export async function bukaDataUsaha(usahaId: string): Promise<Hasil<IsiUsaha>> {
  if (!DARI_SERVER) { const h = await percobaan.bukaDataUsaha(usahaId); return h.ok ? { ok: true, data: { bisnis: [h.data.bisnis], modul: { [h.data.bisnis.id]: h.data.modul } } } : h; }
  const D = layanan.data(usahaId);
  const h = await D.sesi();
  if (!h.ok) return h;
  const modul: IsiUsaha['modul'] = {};
  for (const b of h.data.bisnis) {
    const m = await D.modul(b.id, b.cabang[0]!.id);
    if (!m.ok) return m;
    modul[b.id] = m.data.map((x) => x.kunci);
  }
  return { ok: true, data: { bisnis: h.data.bisnis, modul } };
}
