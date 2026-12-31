import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { alurSub } from '@bantu/data/alur';
import { panduanUsaha, usahaBerpanduan } from '@bantu/data/panduan';
import { IsiPanduan } from '@/komponen/panduan';
import { Ajak, Sampul } from '@/komponen/sampul';
import { ajakan, siapkan } from '@/isi/setelan';
import { usahaTampil } from '@/isi/usaha';

type Isi = { params: Promise<{ usaha: string }> };
export const generateStaticParams = () => usahaBerpanduan().map((s) => ({ usaha: s.kunci }));
export async function generateMetadata({ params }: Isi): Promise<Metadata> {
  const p = panduanUsaha((await params).usaha);
  return p ? { title: `Panduan ${p.sub.nama}`, description: p.khas.buka } : {};
}

export default async function PanduanUsaha({ params }: Isi) {
  await siapkan();
  const p = panduanUsaha((await params).usaha);
  if (!p) notFound();
  const u = usahaTampil().find((x) => x.kunci === p.sub.pola);
  const [alur] = alurSub(p.sub.kunci);
  const mulai = ajakan('Coba sekarang');
  return (
    <>
      <Sampul judul={p.sub.nama} gambar={u?.gambar ?? 'toko'} warna={u && u.warna !== 'mint' ? u.warna : undefined}>{p.khas.buka}</Sampul>
      <div className="isi">
        <div className="pandu-awal">
          {alur && <section aria-labelledby="judul-alur"><h2 id="judul-alur">Urutan kerjanya</h2><ol>{alur.urutan.map((t) => <li key={t} data-bayar={t.startsWith('*') || undefined}>{t.replace(/^\*/, '')}</li>)}</ol></section>}
          <section aria-labelledby="judul-isi"><h2 id="judul-isi">Isi ini dulu</h2><ul>{p.khas.mulai.map((t) => <li key={t}>{t}</li>)}</ul></section>
        </div>
        <IsiPanduan bab={[...p.umum.slice(0, 1).map((x) => ({ ...x, map: 'umum', awalan: x.kunci })), ...p.kerja.map((x) => ({ ...x, map: p.sub.pola, awalan: x.kunci })), ...p.umum.slice(1).map((x) => ({ ...x, map: 'umum', awalan: x.kunci }))]} />
      </div>
      <Ajak judul="Udah kebayang?" tombol={mulai.teks} href={mulai.href} />
    </>
  );
}
