'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pilihan } from '../components/pilihan';
import { cn } from '../lib/utils';

const LEBAR = { hp: 390, laptop: 1240 };
/** Tempat melihat toko seukuran HP atau laptop asli, lalu dikecilkan supaya muat. Isinya bisa digulir sendiri. */
export function BingkaiToko({ nama, label, kunci, sorot, tinggi = 'h-[clamp(26rem,70dvh,40rem)]', kanan, children }: { /** Nama grup pilihannya, harus beda tiap bingkai di satu halaman. */ nama: string; label: string; /** Berubah berarti kembali ke atas. */ kunci?: string; /** Digulir ke bagian ini. */ sorot?: string | null; tinggi?: string; kanan?: ReactNode; children: ReactNode }) {
  const [layar, aturLayar] = useState<keyof typeof LEBAR>('hp');
  const [ruang, aturRuang] = useState(0);
  const bingkai = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bingkai.current;
    if (!el) return;
    const o = new ResizeObserver(([x]) => aturRuang(x!.contentRect.width));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { bingkai.current?.scrollTo(0, 0); }, [kunci, layar]);
  useEffect(() => {
    const el = bingkai.current, tuju = sorot && el?.querySelector(`[data-blok="${sorot}"]`);
    if (!el || !tuju) return;
    el.scrollTo({ top: el.scrollTop + tuju.getBoundingClientRect().top - el.getBoundingClientRect().top - 60, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [sorot]);
  const lebar = layar === 'hp' ? Math.min(LEBAR.hp, ruang || LEBAR.hp) : LEBAR.laptop, skala = ruang ? Math.min(1, ruang / lebar) : 1;
  return (
    <div className="grid min-w-0 gap-4">
      <div className={cn('mx-auto w-full overflow-hidden rounded-[1.75rem] bg-white shadow-[0_0_0_6px_rgb(0_0_0/0.06)]', layar === 'hp' && 'max-w-[24.375rem]')}>
        <div ref={bingkai} tabIndex={0} role="region" aria-label={label} className={cn('overflow-x-clip overflow-y-auto overscroll-contain', tinggi)}><div style={{ width: lebar, zoom: skala }}>{children}</div></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pilihan nama={nama} label="Ukuran layar" labelTersembunyi alas="putih" opsi={[{ nilai: 'hp', teks: 'HP' }, { nilai: 'laptop', teks: 'Laptop' }]} nilai={layar} onUbah={aturLayar} className="grid-cols-2" kelasOpsi="px-5" />{kanan}
      </div>
    </div>
  );
}
