import type { CSSProperties, ReactNode } from 'react';
import { ArrowUpIcon, ArrowUpRightIcon } from 'lucide-react';
import { gayaNada, namaTujuan } from '../../../data/src/toko';
import type { HalamanToko } from '../../../data/src/tipe';
import { cn } from '../lib/utils';
import { TOMBOL, Tujuan, UTAMA, type AksiToko } from './alat';

/** Penutup halaman toko. Nama tokonya ditulis selebar halaman, ukurannya ikut panjang namanya. */
export function Kaki({ h, aksi, className, children }: { h: HalamanToko; aksi: AksiToko; className?: string; children?: ReactNode }) {
  const { title, tagline, hours, address, links, theme } = h.content, huruf = Math.max(title.length, 5);
  /* Toko yang infonya masih kosong langsung ke namanya, jadi nggak ada tombol sendirian di baris kosong. */
  const ada = !!(tagline || !h.open || hours || address || links.length);
  const kolom = 'grid content-start gap-3 @max-3xl/toko:col-span-2 [&>h2]:text-base [&>h2]:text-(--tk-redup)';
  return (
    <footer style={gayaNada(theme, 'dark') as CSSProperties} className={cn('mx-(--tk-sela) mb-(--tk-sela) overflow-clip rounded-(--tk-sudut) bg-(--tk-latar) p-[clamp(1.5rem,4cqw,3.5rem)] text-(--tk-di-latar)', className)}>
      {ada && <div className="grid grid-cols-[1fr_auto] gap-x-10 gap-y-9 @3xl/toko:grid-cols-[1.4fr_1fr_1fr_auto]">
        <div className="grid content-start gap-3">{tagline && <p className="tk-judul tk-bagian max-w-[16ch]">{tagline}</p>}{!h.open && <p className="font-bold">Lagi nggak terima pesanan dari sini.</p>}</div>
        {(hours || address) && <div className={kolom}><h2>Mampir</h2><p className="grid gap-2 leading-snug font-bold whitespace-pre-line">{hours && <span>{hours}</span>}{address && <span>{address}</span>}</p></div>}
        {links.length > 0 && <div className={kolom}><h2>Tempat lain</h2><ul className="-my-1.5 grid justify-items-start">{links.map((l) => <li key={l.kind}><Tujuan {...{ h, l, aksi }} className="group min-h-11 rounded-none px-0 pointer-fine:hover:scale-100"><span className="border-b-2 border-transparent transition-[border-color] duration-300 group-hover:border-current">{namaTujuan(l.kind)}</span><ArrowUpRightIcon aria-hidden /></Tujuan></li>)}</ul></div>}
        <button type="button" aria-label="Balik ke atas" onClick={(e) => e.currentTarget.closest('[data-toko]')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })} className={cn(TOMBOL, UTAMA, 'size-14 self-start justify-self-end px-0 row-start-1 @max-3xl/toko:col-start-2 @3xl/toko:col-start-4')}><ArrowUpIcon aria-hidden /></button>
      </div>}
      <p className={cn('tk-judul tk-muncul pb-[0.06em] leading-[0.95]! whitespace-nowrap', ada && 'pt-[clamp(2.5rem,6cqw,5.5rem)]')} style={{ fontSize: `min(${(148 / huruf).toFixed(2)}cqw, 17cqw, 15rem)` }}>{title}</p>
      {children && <div className="mt-[clamp(1rem,2.4cqw,2rem)] flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-(--tk-tepi) pt-6 text-base text-(--tk-redup)">{children}</div>}
    </footer>
  );
}
