import type { Metadata } from 'next';
import Link from 'next/link';
import { TOPIK_ARTIKEL } from '@bantu/data/artikel';
import { daftarArtikel } from '@/isi/artikel';
import { KartuArtikel } from '@/komponen/kartu-artikel';
import { Ajak, Sampul } from '@/komponen/sampul';

export const metadata: Metadata = { title: 'Artikel', description: 'Tips jualan, stok, dan uang usaha, plus cerita dari sesama pemilik UMKM.' };
type P = { searchParams: Promise<{ topik?: string | string[]; hal?: string | string[] }> };
const satu = (x?: string | string[]) => (Array.isArray(x) ? x[0] : x) ?? '';

export default async function Artikel({ searchParams }: P) {
  const cari = await searchParams;
  const topik = satu(cari.topik).slice(0, 40);
  const hal = Math.min(Math.max(Number.parseInt(satu(cari.hal), 10) || 1, 1), 500);
  const { isi, lagi, gagal } = await daftarArtikel(topik, hal);
  const ke = (t: string, h = 1) => { const p = new URLSearchParams({ ...(t && { topik: t }), ...(h > 1 && { hal: String(h) }) }).toString(); return p ? `/artikel?${p}` : '/artikel'; };
  return (
    <>
      <Sampul judul="Baca sebentar, langsung kepakai" gambar="laptop" warna="krem">Tips singkat buat jualan sehari-hari, plus cerita dari sesama pemilik usaha.</Sampul>
      <nav className="topik" aria-label="Pilih topik">{['', ...TOPIK_ARTIKEL].map((t) => <Link key={t} href={ke(t)} scroll={false} aria-current={t === topik ? 'page' : undefined}>{t || 'Semua'}</Link>)}</nav>
      <section className="isi isi--topik" aria-label={topik ? `Artikel ${topik}` : 'Semua artikel'}>
        {isi.length ? <KartuArtikel isi={isi} /> : <p className="kosong">{gagal ? 'Artikelnya lagi nggak bisa dimuat. Coba lagi sebentar lagi, ya.' : <>Belum ada tulisan di sini. <Link className="tautan" href="/artikel">Lihat semua artikel</Link></>}</p>}
        {(hal > 1 || lagi) && <p className="lanjut gap-6">{hal > 1 && <Link className="tautan" href={ke(topik, hal - 1)}>Yang lebih baru</Link>}{lagi && <Link className="tautan" href={ke(topik, hal + 1)}>Yang lebih lama</Link>}</p>}
      </section>
      <Ajak judul="Mau langsung dipraktekin?" tombol="Coba kasirnya" href="/#kasir" />
    </>
  );
}
