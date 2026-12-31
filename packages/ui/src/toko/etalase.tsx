'use client';
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { blokBerisi, gayaNada, gayaToko, kelompokToko } from '../../../data/src/toko';
import type { BlokToko, HalamanToko } from '../../../data/src/tipe';
import { cn } from '../lib/utils';
import { gulirKe, halus, type AksiToko, type FotoToko } from './alat';
import { Kepala, MENU } from './kepala';
import { MODUL_TOKO } from './modul';

const PITA = (b: BlokToko) => b.kind === 'notice' && b.style !== 'card';
/** Titik yang ditekan, dipakai riak tombolnya. */
const catatTitik = (e: PointerEvent<HTMLElement>) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('.tk-tekan');
  if (!el) return;
  const r = el.getBoundingClientRect(), z = el.offsetWidth ? r.width / el.offsetWidth : 1;
  el.style.setProperty('--x', `${(e.clientX - r.left) / z}px`); el.style.setProperty('--y', `${(e.clientY - r.top) / z}px`);
};

/**
 * Halaman toko, dipakai bersama oleh pembeli, pratinjau pemiliknya, dan tim yang mengecek. Ukurannya ikut wadahnya, bukan lebar layar,
 * jadi pratinjau selebar HP di laptop tetap tampil seperti di HP. Modul yang belum dikenal versi ini dilewati.
 */
export function Etalase({ h, Foto, aksi, atas, bawah, tanda, className }: {
  h: HalamanToko; Foto: FotoToko; aksi: AksiToko; /** Tombol di kanan atas. */ atas?: ReactNode; bawah?: ReactNode; /** Modul yang lagi diatur di pratinjau. */ tanda?: string | null; className?: string;
}) {
  const [kelompok, aturKelompok] = useState<string | null>(null), akar = useRef<HTMLDivElement>(null);
  const { content: t } = h, { header } = t.theme, isi = t.blocks.filter((b) => MODUL_TOKO[b.kind] && blokBerisi(h, b));
  /* Pita di paling atas tetap di atas kepala tokonya. */
  const pita = isi[0] && PITA(isi[0]) ? isi[0] : null, bagian = pita ? isi.slice(1) : isi;
  const pembuka = bagian[0]?.kind === 'banner' ? bagian[0] : null;
  const melayang = !!pembuka && (header === 'floating' || header === 'cover');
  const menu = bagian.filter((b, n) => MENU[b.kind] && bagian.findIndex((x) => x.kind === b.kind) === n).slice(0, 4);
  const ke = (id: string) => akar.current?.querySelector(`[data-blok="${id}"]`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const pilih = (k: string | null) => halus(() => aturKelompok(k), () => { if (akar.current) gulirKe(akar.current); });
  const susun = (b: BlokToko, n = -1) => {
    const Modul = MODUL_TOKO[b.kind]!, pembukanya = b.kind === 'banner', rata = PITA(b);
    /* Yang berwarna jadi bidang besar bersudut. Pita tetap penuh selebar layar. */
    const bidang = b.tone !== 'plain' || (pembukanya && b.style === 'full');
    return (
      <div key={b.id} data-blok={b.id} style={(b.tone === 'plain' ? undefined : gayaNada(t.theme, b.tone)) as CSSProperties}
        className={cn('min-w-0 scroll-mt-32', bidang && 'bg-(--tk-latar) text-(--tk-di-latar)', bidang && !rata && 'mx-(--tk-sela) overflow-clip rounded-(--tk-sudut)', b.tone !== 'plain' && !pembukanya && !rata && 'py-(--tk-dalam)', tanda === b.id && 'outline-4 -outline-offset-4 outline-(--tk-aksen)')}>
        <Modul {...{ h, b, Foto, aksi }} paling={melayang && n === 0} kelompok={kelompok && kelompokToko(h.items).includes(kelompok) ? kelompok : null} pilihKelompok={pilih} />
      </div>
    );
  };
  return (
    <div ref={akar} data-toko onPointerDownCapture={catatTitik} style={{ ...gayaToko(t.theme), fontFamily: 'var(--tk-huruf)' } as CSSProperties} className={cn('@container/toko flex min-h-full flex-col bg-(--tk-latar) text-(--tk-di-latar) [&_:focus-visible]:outline-current', className)}>
      <div className="mx-auto flex w-full max-w-[100rem] flex-1 flex-col">
        {pita && susun(pita)}
        {!h.open && <p role="status" style={gayaNada(t.theme, 'accent') as CSSProperties} className="bg-(--tk-latar) px-(--tk-tepi-layar) py-3 text-center font-bold text-(--tk-di-latar)">Tokonya lagi tutup. Lihat-lihat dulu boleh, pesannya nanti kalau udah buka.{h.chat && ' Mau tanya, lewat chat aja.'}</p>}
        <Kepala {...{ h, Foto, aksi, akar, menu, ke, pilih, atas, melayang }} pembuka={!!pembuka} />
        <div className="grid flex-1 content-start gap-(--tk-jarak) pb-(--tk-jarak)">{bagian.map((b, n) => susun(b, n))}</div>
      </div>
      {bawah}
    </div>
  );
}
