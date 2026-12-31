import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { panduanTambahan, TAMBAHAN } from '@bantu/data/panduan';
import { cariTambahan, rp, satuanHarga } from '@bantu/data/tambahan';
import { IsiPanduan } from '@/komponen/panduan';
import { Ajak, Sampul } from '@/komponen/sampul';
import { siapkan } from '@/isi/setelan';

type Isi = { params: Promise<{ fitur: string }> };
export const generateStaticParams = () => TAMBAHAN.map((t) => ({ fitur: t.kunci }));
export async function generateMetadata({ params }: Isi): Promise<Metadata> {
  const t = panduanTambahan((await params).fitur);
  return t ? { title: `Panduan ${t.judul}`, description: t.ringkas } : {};
}

export default async function PanduanFitur({ params }: Isi) {
  await siapkan();
  const t = panduanTambahan((await params).fitur);
  if (!t) notFound();
  const harga = cariTambahan(t.sku);
  return (
    <>
      <Sampul judul={t.judul} gambar="dus" warna="krem">{t.ringkas}</Sampul>
      <div className="isi">
        <div className="pandu-awal">
          <section aria-labelledby="judul-cocok"><h2 id="judul-cocok">Buat siapa?</h2><p>{t.cocok}</p></section>
          {harga && <section aria-labelledby="judul-harga"><h2 id="judul-harga">Harganya</h2><p><b>{rp(harga.harga)}</b> {satuanHarga(harga)}</p></section>}
        </div>
        <IsiPanduan bab={[
          { kunci: 'beli', judul: 'Cara belinya', ringkas: 'Belinya lewat web, dan cuma pemilik usaha yang bisa.', langkah: t.langkah, map: 'tambahan', awalan: `${t.kunci}-beli`, tahu: t.tahu },
          { kunci: 'sesudah', judul: 'Sesudah dibeli', ringkas: 'Langsung nyala. Tinggal beresin ini.', langkah: t.sesudah, map: 'tambahan', awalan: `${t.kunci}-sesudah` },
          { kunci: 'habis', judul: 'Kalau masanya habis', ringkas: t.habis, langkah: [], map: '', awalan: '' },
        ]} />
      </div>
      <Ajak judul="Mau lihat yang lain?" tombol="Semua fitur tambahan" href="/tambahan" />
    </>
  );
}
