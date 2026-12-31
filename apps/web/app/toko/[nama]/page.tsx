import type { Metadata, Viewport } from 'next';
import { ALAMAT } from '@bantu/data/pengaturan';
import { tokoContoh } from '@bantu/data/toko-contoh';
import { Belanja } from '@/komponen/toko/belanja';
import { ambilToko as ambil } from '@/isi/ambil-toko';
import { DARI_SERVER } from '@/isi/setelan';

type Isi = { params: Promise<{ nama: string }> };
export async function generateMetadata({ params }: Isi): Promise<Metadata> {
  const { nama } = await params, h = await ambil(nama);
  if (!h) return { title: { absolute: 'Toko online' }, robots: { index: false } };
  const { title, tagline, blocks, logo } = h.content, foto = blocks.find((b) => b.images.length)?.images[0] ?? h.items.find((x) => x.images.length)?.images[0] ?? logo;
  const ket = tagline || `Belanja langsung ke ${title}.`;
  if (tokoContoh(nama)) return { title: `Contoh toko: ${title}`, description: 'Contoh tampilan toko online di BantuUMKM.', robots: { index: false } };
  /* Toko milik pelanggan belum dibuka ke Google, lihat docs/project/SEBELUM_RILIS.md. */
  return { title: { absolute: title }, description: ket, robots: { index: false }, openGraph: { title, description: ket, siteName: title, locale: 'id_ID', type: 'website', images: [foto && DARI_SERVER ? `${ALAMAT.api}/v1/shops/${h.slug}/images/${foto}?size=large` : { url: `${ALAMAT.web}/toko/${h.slug}/sampul`, width: 1200, height: 630 }] } };
}
export async function generateViewport({ params }: Isi): Promise<Viewport> {
  const h = await ambil((await params).nama);
  return { viewportFit: 'cover', ...(h && /^#[0-9a-f]{6}$/i.test(h.content.theme.background) && { themeColor: h.content.theme.background }) };
}

export default async function Toko({ params }: Isi) {
  const { nama } = await params;
  return <Belanja nama={nama} awal={await ambil(nama)} />;
}
