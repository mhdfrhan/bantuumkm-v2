import { ALAMAT } from '@bantu/data/pengaturan';
import type { components } from '@bantu/data/server.gen';
import type { ArtikelLengkap, BagianArtikel } from '@bantu/data/tipe-admin';
import { DARI_SERVER } from './setelan';

type S = components['schemas'];
export type Kartu = { alamat: string; judul: string; ringkas: string; topik: string; sampul: string | null; sampul_teks: string; menit: number; penulis: string; terbit: string };
export type Bacaan = Kartu & { isi: BagianArtikel };
export const alamatGambar = (id: string) => `${ALAMAT.api}/v1/article-images/${id}`;

const dariServer = (a: S['ArticleCard']): Kartu => ({ alamat: a.slug, judul: a.title, ringkas: a.summary, topik: a.topic, sampul: a.cover, sampul_teks: a.cover_alt, menit: a.minutes, penulis: a.author, terbit: a.published_at });
const contoh = async (): Promise<ArtikelLengkap[]> => (await import('@bantu/data/artikel-contoh')).ARTIKEL_CONTOH;
const ambil = (jalur: string) => fetch(`${process.env.ALAMAT_API_DALAM ?? ALAMAT.api}/v1/articles${jalur}`, { signal: AbortSignal.timeout(5000), next: { revalidate: 60 } });

/** Kalau servernya lagi nggak bisa dihubungi, daftarnya kosong dan halaman lain tetap tampil. */
export async function daftarArtikel(topik = '', halaman = 1): Promise<{ isi: Kartu[]; lagi: boolean; gagal: boolean }> {
  if (!DARI_SERVER) return { isi: (await contoh()).filter((a) => !topik || a.topik === topik).map((a) => ({ ...a, terbit: a.terbit! })), lagi: false, gagal: false };
  try {
    const r = await ambil(`?${new URLSearchParams({ page: String(halaman), ...(topik && { topic: topik }) })}`);
    if (!r.ok) return { isi: [], lagi: false, gagal: true };
    const d = (await r.json()) as S['ArticleList'];
    return { isi: d.articles.map(dariServer), lagi: d.more, gagal: false };
  } catch { return { isi: [], lagi: false, gagal: true }; }
}
/** null berarti memang nggak ada. Kalau servernya mati, dilempar supaya halamannya nggak kesimpan sebagai nggak ada. */
export async function bukaArtikel(alamat: string): Promise<Bacaan | null> {
  if (!/^[a-z0-9-]{1,90}$/.test(alamat)) return null;
  if (!DARI_SERVER) { const a = (await contoh()).find((x) => x.alamat === alamat); return a ? { ...a, terbit: a.terbit! } : null; }
  const r = await ambil(`/${alamat}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Artikel belum bisa dibuka (${r.status})`);
  const d = (await r.json()) as S['Article'];
  return { ...dariServer(d.card), isi: d.body as unknown as BagianArtikel };
}
