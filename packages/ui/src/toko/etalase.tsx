'use client';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { blokBerisi, gayaNada, gayaToko, kelompokToko } from '../../../data/src/toko';
import type { BlokToko, HalamanToko } from '../../../data/src/tipe';
import { cn } from '../lib/utils';
import type { AksiToko, FotoToko } from './alat';
import { MODUL_TOKO } from './modul';

/** Bagian yang layak jadi menu di kepala toko, dan nama pendeknya. */
const MENU: Record<string, string> = { products: 'Barang', story: 'Cerita', gallery: 'Foto', steps: 'Cara pesan', faq: 'Tanya', info: 'Alamat' };
const PITA = (b: BlokToko) => b.kind === 'notice' && b.style !== 'card';

/**
 * Halaman toko, dipakai bersama oleh pembeli, pratinjau pemiliknya, dan tim yang mengecek. Ukurannya ikut wadahnya, bukan lebar layar,
 * jadi pratinjau selebar HP di laptop tetap tampil seperti di HP. Modul yang belum dikenal versi ini dilewati.
 */
export function Etalase({ h, Foto, aksi, atas, bawah, tanda, className }: {
  h: HalamanToko; Foto: FotoToko; aksi: AksiToko; /** Tombol di kanan atas. */ atas?: ReactNode; bawah?: ReactNode; /** Modul yang lagi diatur di pratinjau. */ tanda?: string | null; className?: string;
}) {
  const [kelompok, pilih] = useState<string | null>(null);
  const { content: t } = h, { header } = t.theme, isi = t.blocks.filter((b) => MODUL_TOKO[b.kind] && blokBerisi(h, b));
  /* Pita di paling atas tetap di atas kepala tokonya. */
  const pita = isi[0] && PITA(isi[0]) ? isi[0] : null, bagian = pita ? isi.slice(1) : isi;
  const pembuka = bagian[0]?.kind === 'banner' ? bagian[0] : null;
  const melayang = !!pembuka && (header === 'floating' || header === 'cover');
  const menu = bagian.filter((b, n) => MENU[b.kind] && bagian.findIndex((x) => x.kind === b.kind) === n).slice(0, 4);
  const ke = (id: string) => (e: { currentTarget: HTMLElement }) => e.currentTarget.closest('[data-toko]')?.querySelector(`[data-blok="${id}"]`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const susun = (b: BlokToko, n = -1) => {
    const Modul = MODUL_TOKO[b.kind]!, pembukanya = b.kind === 'banner', rata = PITA(b);
    /* Yang berwarna jadi bidang besar bersudut. Pita tetap penuh selebar layar. */
    const bidang = b.tone !== 'plain' || (pembukanya && b.style === 'full');
    return (
      <div key={b.id} data-blok={b.id} style={(b.tone === 'plain' ? undefined : gayaNada(t.theme, b.tone)) as CSSProperties}
        className={cn('min-w-0 scroll-mt-20', bidang && 'bg-(--tk-latar) text-(--tk-di-latar)', bidang && !rata && 'mx-(--tk-sela) overflow-clip rounded-(--tk-sudut)', b.tone !== 'plain' && !pembukanya && !rata && 'py-(--tk-dalam)', tanda === b.id && 'outline-4 -outline-offset-4 outline-(--tk-aksen)')}>
        <Modul {...{ h, b, Foto, aksi }} paling={melayang && n === 0} kelompok={kelompok && kelompokToko(h.items).includes(kelompok) ? kelompok : null} pilihKelompok={pilih} />
      </div>
    );
  };
  const tengah = header === 'center';
  return (
    <div data-toko style={{ ...gayaToko(t.theme), fontFamily: 'var(--tk-huruf)' } as CSSProperties} className={cn('@container/toko flex min-h-full flex-col bg-(--tk-latar) text-(--tk-di-latar) [&_:focus-visible]:outline-current', className)}>
      <div className="mx-auto flex w-full max-w-[100rem] flex-1 flex-col">
        {pita && susun(pita)}
        <header className={cn('z-10', melayang ? 'sticky top-(--tk-sela) mb-[-4.75rem] px-[calc(var(--tk-sela)*2)] pt-(--tk-sela)' : cn('px-(--tk-tepi-layar) pt-4', !pembuka && 'pb-6', pembuka && 'pb-4'))}>
          <div className={cn('mx-auto flex min-h-16 items-center gap-3', melayang && 'max-w-[68rem] rounded-(--tk-sudut-tombol) bg-(--tk-latar) py-2 pr-2 pl-3 text-(--tk-di-latar) shadow-[0_8px_30px_rgb(0_0_0/0.12)]', tengah && !melayang && '@3xl/toko:grid @3xl/toko:grid-cols-[1fr_auto_1fr]')}>
            <div className={cn('flex min-w-0 items-center gap-3', tengah && '@3xl/toko:col-start-2 @3xl/toko:row-start-1', !tengah && 'mr-auto', tengah && 'mr-auto @3xl/toko:mr-0')}>
              {t.logo && <Foto id={t.logo} segera alt="" className="size-11 shrink-0 rounded-(--tk-sudut-kecil) object-cover" />}
              <h1 className={cn('tk-judul line-clamp-2 pb-[0.12em] leading-[1.05]! tracking-[-0.03em]!', melayang ? 'text-xl' : 'text-[clamp(1.375rem,2.6cqw,2rem)]', !t.logo && melayang && 'pl-2')}>{t.title}</h1>
            </div>
            {menu.length > 1 && <nav aria-label="Isi toko" className={cn('hidden @4xl/toko:flex', tengah && '@3xl/toko:col-start-1 @3xl/toko:row-start-1 @3xl/toko:-ml-4')}>{menu.map((b) => <button key={b.id} type="button" onClick={ke(b.id)} className="min-h-11 rounded-(--tk-sudut-tombol) px-4 font-bold transition-[background-color] hover:bg-(--tk-lembut)">{MENU[b.kind]}</button>)}</nav>}
            {atas && <div className={cn('flex shrink-0 gap-1.5', tengah && '@3xl/toko:col-start-3 @3xl/toko:row-start-1 @3xl/toko:justify-self-end')}>{atas}</div>}
          </div>
          {!pembuka && t.tagline && <p className={cn('tk-ringkas pt-2 text-(--tk-redup)', tengah && 'text-center')}>{t.tagline}</p>}
        </header>
        <div className="grid flex-1 content-start gap-(--tk-jarak) pb-(--tk-jarak)">{bagian.map((b, n) => susun(b, n))}</div>
      </div>
      {bawah}
    </div>
  );
}
