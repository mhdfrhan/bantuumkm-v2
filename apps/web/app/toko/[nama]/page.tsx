import { cache } from 'react';
import type { Metadata, Viewport } from 'next';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { HalamanToko } from '@bantu/data/tipe';
import { halamanContoh, tokoContoh } from '@bantu/data/toko-contoh';
import { Belanja } from '@/komponen/toko/belanja';
import { DARI_SERVER } from '@/isi/setelan';

type Isi = { params: Promise<{ nama: string }> };
const NAMA = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
/** Diambil sekali buat isi awal dan pratinjau tautannya. Kalau gagal, halamannya tetap kebuka dan mengambil sendiri dari browser pembelinya. */
const ambil = cache(async (nama: string): Promise<HalamanToko | null> => {
  if (!DARI_SERVER || tokoContoh(nama)) return halamanContoh(nama);
  if (!NAMA.test(nama)) return null;
  try {
    const r = await fetch(`${process.env.ALAMAT_API_DALAM ?? ALAMAT.api}/v1/shops/${nama}`, { signal: AbortSignal.timeout(3000), next: { revalidate: 30 } });
    return r.ok ? ((await r.json()) as HalamanToko) : null;
  } catch { return null; }
});

export async function generateMetadata({ params }: Isi): Promise<Metadata> {
  const { nama } = await params, h = await ambil(nama);
  if (!h) return { title: { absolute: 'Toko online' }, robots: { index: false } };
  const { title, tagline, blocks, logo } = h.content, foto = blocks.find((b) => b.images.length)?.images[0] ?? h.items.find((x) => x.images.length)?.images[0] ?? logo;
  const ket = tagline || `Belanja langsung ke ${title}.`;
  if (tokoContoh(nama)) return { title: `Contoh toko: ${title}`, description: 'Contoh tampilan toko online di BantuUMKM.', robots: { index: false } };
  /* Toko milik pelanggan belum dibuka ke Google, lihat docs/project/SEBELUM_RILIS.md. */
  return { title: { absolute: title }, description: ket, robots: { index: false }, openGraph: { title, description: ket, siteName: title, locale: 'id_ID', type: 'website', ...(foto && DARI_SERVER && { images: [`${ALAMAT.api}/v1/shops/${h.slug}/images/${foto}?size=large`] }) } };
}
export async function generateViewport({ params }: Isi): Promise<Viewport> {
  const h = await ambil((await params).nama);
  return { viewportFit: 'cover', ...(h && /^#[0-9a-f]{6}$/i.test(h.content.theme.background) && { themeColor: h.content.theme.background }) };
}

export default async function Toko({ params }: Isi) {
  const { nama } = await params;
  return <Belanja nama={nama} awal={await ambil(nama)} />;
}
