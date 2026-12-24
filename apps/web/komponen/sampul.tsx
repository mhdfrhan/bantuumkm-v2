import type { ReactNode } from 'react';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { TombolTautan } from '@bantu/ui/components/tombol';
import { cn } from '@bantu/ui/lib/utils';
import { Judul } from './judul';

export function Sampul({ judul, gambar, warna, children }: { judul: string; gambar?: NamaGambar; warna?: 'krem' | 'peach' | 'biru' | 'terang'; children: ReactNode }) {
  return (
    <section className={cn('sampul', warna && `sampul--${warna}`, !gambar && 'sampul--polos')} aria-labelledby="judul-utama">
      <div><Judul tingkat="h1" id="judul-utama" teks={judul} /><p>{children}</p></div>
      {gambar && <div className="sampul__gambar"><Gambar nama={gambar} segera data-melayang="34" /></div>}
    </section>
  );
}

export function Ajak({ judul, tombol, href }: { judul: string; tombol: string; href: string }) {
  return (
    <section className="ajak" aria-labelledby="judul-ajak">
      <Judul id="judul-ajak" teks={judul} />
      <p className="mt-7" data-masuk="naik"><TombolTautan teks={tombol} href={href} size="lg" variant="terang" /></p>
    </section>
  );
}
