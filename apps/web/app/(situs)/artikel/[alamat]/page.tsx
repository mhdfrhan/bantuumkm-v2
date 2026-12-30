import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ALAMAT } from '@bantu/data/pengaturan';
import { formatPanjang } from '@bantu/data/waktu';
import { Naskah } from '@bantu/ui/components/naskah';
import { alamatGambar, bukaArtikel, daftarArtikel } from '@/isi/artikel';
import { Bagikan } from '@/komponen/bagikan';
import { Judul } from '@/komponen/judul';
import { gambarTopik, KartuArtikel } from '@/komponen/kartu-artikel';
import { Ajak, Sampul } from '@/komponen/sampul';
import gambarBagikan from '../../opengraph-image.png';

type P = { params: Promise<{ alamat: string }> };
const buka = cache(bukaArtikel);
const alamatHalaman = (alamat: string) => `${ALAMAT.web}/artikel/${alamat}`;
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await buka((await params).alamat);
  if (!a) return { title: 'Artikel nggak ketemu' };
  return { title: a.judul, description: a.ringkas, alternates: { canonical: alamatHalaman(a.alamat) }, openGraph: { type: 'article', url: alamatHalaman(a.alamat), title: a.judul, description: a.ringkas, publishedTime: a.terbit, authors: [a.penulis], images: [a.sampul ? { url: alamatGambar(a.sampul), alt: a.sampul_teks } : gambarBagikan.src] }, twitter: { card: 'summary_large_image' } };
}

export default async function Bacaan({ params }: P) {
  const a = await buka((await params).alamat);
  if (!a) notFound();
  const lain = (await daftarArtikel()).isi.filter((x) => x.alamat !== a.alamat).toSorted((x, y) => Number(y.topik === a.topik) - Number(x.topik === a.topik)).slice(0, 3);
  return (
    <>
      <Sampul judul={a.judul} gambar={a.sampul ? undefined : gambarTopik(a.topik)} warna="biru">{a.ringkas}</Sampul>
      <article className="isi bacaan">
        <p className="bacaan__ket"><b>{a.penulis}</b>, {formatPanjang(a.terbit)}. {a.menit} menit baca.</p>
        {a.sampul && <img className="bacaan__sampul" src={alamatGambar(a.sampul)} alt={a.sampul_teks} />}
        <Naskah isi={a.isi} alamat={alamatGambar} />
        <Bagikan judul={a.judul} alamat={alamatHalaman(a.alamat)} />
        <p className="mt-8"><Link className="tautan" href="/artikel">Semua artikel</Link></p>
      </article>
      {lain.length > 0 && <section className="bagian" aria-labelledby="judul-lain"><Judul id="judul-lain" teks="Baca juga" /><KartuArtikel isi={lain} /></section>}
      <Ajak judul="Mau langsung dipraktekin?" tombol="Coba kasirnya" href="/#kasir" />
    </>
  );
}
