/**
 * Layanan admin yang bicara ke server admin (apps/api/cmd/admin). Satu tindakan satu alamat, daftarnya di contracts/openapi-admin.yaml.
 * Nama dan urutan isiannya sama persis dengan LayananAdmin, jadi di sini nggak ada terjemahan dan nggak ada aturan.
 */
import { buatLayananServer } from './layanan-server';
import type { Hasil, Layanan } from './tipe';
import type { LayananAdmin } from './tipe-admin';

export type KaitAdmin = {
  /** Kode diminta server di tengah membantu usaha. true berarti berhasil. */ mintaKode?: () => Promise<boolean>;
  /** Sesinya habis atau terkunci. */ periksaSesi?: () => void;
};
/** Yang kerjanya lama di server. */
const LAMA = new Set<string>(['buatCadangan', 'cekCadangan', 'rawatSekarang', 'cekBayar', 'unggahGambar', 'unggahPoster', 'siapkanAkun', 'sambungkanWa']);

export const alamatGambarAdmin = (alamat: string, id: string) => `${alamat}/v1/admin/gambar/${encodeURIComponent(id)}`;

export function buatLayananAdminServer(alamat: string, kait: KaitAdmin = {}): LayananAdmin {
  async function panggil(nama: string, isi: unknown[]): Promise<Hasil<unknown>> {
    const putus = (pesan: string): Hasil<never> => ({ ok: false, galat: { kode: 'jaringan', pesan, isian: {}, request_id: '' } });
    try {
      const r = await fetch(`${alamat}/v1/admin/${nama}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isi.map((x) => (x === undefined ? null : x))),
        credentials: 'include', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(LAMA.has(nama) ? 120000 : 25000),
      });
      const h = (await r.json()) as Hasil<unknown>;
      return typeof h?.ok === 'boolean' ? h : putus('Jawaban servernya nggak kebaca. Coba lagi, ya.');
    } catch { return putus(/^(sesi|beranda|semua|daftar|buka|catatan|antrean|sampah|pantau|pendapatan|untung|cara|keadaan)/.test(nama) ? 'Koneksinya lagi bermasalah. Coba lagi, ya.' : 'Koneksinya putus, jadi belum pasti kesimpan. Muat ulang dulu buat ngecek.'); }
  }
  const terbuka = new Map<string, Layanan>();
  /** Layar usahanya sama dengan punya pelanggan, cuma lewat pintu admin yang mencatat semuanya. */
  const data = (usahaId: string): Layanan => {
    let l = terbuka.get(usahaId);
    if (!l) { l = buatLayananServer(`${alamat}/v1/admin/bantu/${encodeURIComponent(usahaId)}`, { mintaKode: async () => (await kait.mintaKode?.()) ?? false, belumMasuk: () => kait.periksaSesi?.() }); terbuka.set(usahaId, l); }
    return l;
  };
  return new Proxy({} as LayananAdmin, {
    get: (_, nama) => (typeof nama !== 'string' || nama === 'then' ? undefined : nama === 'data' ? data : (...isi: unknown[]) => panggil(nama, isi)),
  });
}
