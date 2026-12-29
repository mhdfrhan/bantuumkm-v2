'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { ArrowRightIcon, ChevronDownIcon, ClockIcon, MapPinIcon, MessageCircleIcon } from 'lucide-react';
import { kelompokToko } from '../../../data/src/toko';
import type { BlokToko, HalamanToko } from '../../../data/src/tipe';
import { cn } from '../lib/utils';
import { KARTU, KEJUT, Kosong, LEMBUT, TOMBOL, UTAMA, type AksiToko, type FotoToko } from './alat';

/** Bagian yang layak jadi menu di kepala toko, dan nama pendeknya. */
export const MENU: Record<string, string> = { products: 'Barang', story: 'Cerita', gallery: 'Foto', steps: 'Cara pesan', faq: 'Tanya', info: 'Alamat' };
const ALAS = [LEMBUT, KEJUT, KARTU];

/** Bagian yang lagi dibaca, supaya menunya ikut menyala. */
function useDibaca(akar: RefObject<HTMLElement | null>, menu: BlokToko[]) {
  const [kini, aturKini] = useState<string | null>(null), kunci = menu.map((b) => b.id).join();
  useEffect(() => {
    if (!akar.current) return;
    const lihat = new Map<string, boolean>(), semua = kunci.split(',');
    const o = new IntersectionObserver((isi) => { for (const x of isi) lihat.set((x.target as HTMLElement).dataset.blok!, x.isIntersecting); aturKini(semua.findLast((id) => lihat.get(id)) ?? null); }, { rootMargin: '-30% 0px -60% 0px' });
    akar.current.querySelectorAll<HTMLElement>('[data-blok]').forEach((el) => { if (semua.includes(el.dataset.blok!)) o.observe(el); });
    return () => o.disconnect();
  }, [akar, kunci]);
  return kini;
}

type Isi = { h: HalamanToko; Foto: FotoToko; akar: RefObject<HTMLElement | null>; menu: BlokToko[]; ke: (id: string) => void; pilih: (k: string | null) => void };

/** Menu di layar lebar. "Barang" membuka kelompoknya, sisanya langsung ke bagiannya. */
export function MenuLebar({ h, Foto, akar, menu, ke, pilih, kiri, className }: Isi & { /** Menunya di kiri layar, jadi turunannya rata kiri. */ kiri?: boolean; className?: string }) {
  const [buka, aturBuka] = useState(false), nav = useRef<HTMLElement>(null), tanda = useRef<HTMLSpanElement>(null), tutup = useRef(0);
  const kini = useDibaca(akar, menu), kelompok = kelompokToko(h.items);
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current]'), t = tanda.current;
    if (!t) return;
    t.style.opacity = el ? '1' : '0';
    if (el) { t.style.width = `${el.offsetWidth}px`; t.style.translate = `${el.offsetLeft}px`; }
  }, [kini]);
  useEffect(() => {
    if (!buka) return;
    const luar = (e: Event) => { if (!nav.current?.contains(e.target as Node)) aturBuka(false); }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { aturBuka(false); nav.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus(); } };
    addEventListener('pointerdown', luar); addEventListener('focusin', luar); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', luar); removeEventListener('focusin', luar); removeEventListener('keydown', esc); };
  }, [buka]);
  useEffect(() => () => clearTimeout(tutup.current), []);
  const tetikus = (nyala: boolean) => (e: { pointerType: string }) => { if (e.pointerType !== 'mouse') return; clearTimeout(tutup.current); tutup.current = window.setTimeout(() => aturBuka(nyala), nyala ? 60 : 180); };
  return (
    <nav ref={nav} aria-label="Isi toko" className={cn('relative flex', className)}>
      <span ref={tanda} aria-hidden className="absolute top-0 left-0 h-full rounded-(--tk-sudut-tombol) bg-(--tk-di-latar)/10 opacity-0 transition-[translate,width,opacity] duration-500 ease-lepas" />
      {menu.map((b) => {
        const kelas = 'relative flex min-h-11 items-center gap-1.5 rounded-(--tk-sudut-tombol) px-4 font-bold whitespace-nowrap', aktif = kini === b.id ? 'true' : undefined, nama = MENU[b.kind]!;
        if (b.kind !== 'products' || kelompok.length < 2) return <button key={b.id} type="button" aria-current={aktif} onClick={() => ke(b.id)} className={kelas}><span className="teks-gulir" data-teks={nama}><span>{nama}</span></span></button>;
        return (
          <span key={b.id} onPointerEnter={tetikus(true)} onPointerLeave={tetikus(false)}>
            <button type="button" aria-current={aktif} aria-expanded={buka} onClick={() => aturBuka(!buka)} className={kelas}>{nama}<ChevronDownIcon aria-hidden className={cn('size-4.5 transition-[rotate] duration-400 ease-lepas', buka && 'rotate-180')} /></button>
            <div className="tk-turun absolute top-full z-20 w-[min(34rem,78cqw)] pt-5" style={kiri ? { left: 0 } : { right: 0 }} data-buka={buka}>
              <div className="min-h-0 overflow-hidden rounded-(--tk-sudut) bg-(--tk-kepala) shadow-[0_24px_70px_rgb(0_0_0/0.2),0_0_0_1px_var(--tk-tepi)]">
                <ul className="grid grid-cols-2 gap-2 p-3">{[null, ...kelompok].map((k, n) => {
                  const isi = k ? h.items.filter((x) => x.category === k) : h.items, foto = isi.find((x) => x.images.length)?.images[0];
                  return <li key={k ?? ''}><button type="button" onClick={() => { aturBuka(false); pilih(k); }} className="group flex w-full items-center gap-3 rounded-(--tk-sudut-isi) p-2 text-left transition-[background-color] duration-200 hover:bg-(--tk-di-latar)/8"><span className={cn('relative block size-14 shrink-0 overflow-hidden rounded-(--tk-sudut-kecil)', ALAS[n % 3])}>{foto ? <Foto id={foto} alt="" className="size-full object-cover transition-[scale] duration-500 ease-lepas group-hover:scale-112" /> : <Kosong nama={k ?? h.content.title} n={n} className="size-full [&>span]:text-2xl" />}</span><span className="min-w-0 leading-snug"><b className="line-clamp-1">{k ?? 'Semua barang'}</b><span className="text-base text-(--tk-redup)">{isi.length} barang</span></span></button></li>;
                })}</ul>
              </div>
            </div>
          </span>
        );
      })}
    </nav>
  );
}

/** Menu samping di HP. Pakai dialog bawaan browser, jadi Escape, fokus, dan pembaca layar jalan sendiri. */
export function MenuSamping({ h, akar, menu, ke, pilih, aksi, className }: Omit<Isi, 'Foto'> & { aksi: AksiToko; className?: string }) {
  const laci = useRef<HTMLDialogElement>(null), { title, hours, address, tagline } = h.content, kelompok = kelompokToko(h.items);
  function buka() {
    const d = laci.current, el = akar.current;
    if (!d || !el) return;
    /* Di dalam bingkai contoh, menunya ikut ukuran bingkainya, bukan seluruh layar. */
    let induk: HTMLElement | null = el.parentElement;
    while (induk && !/auto|scroll/.test(getComputedStyle(induk).overflowY)) induk = induk.parentElement;
    const r = induk && induk !== document.documentElement && induk !== document.body ? induk.getBoundingClientRect() : { top: 0, right: document.documentElement.clientWidth, height: innerHeight, width: document.documentElement.clientWidth };
    const z = (d.parentElement as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1, s = d.style;
    s.top = `${r.top / z + 10}px`; s.right = `${(document.documentElement.clientWidth - r.right) / z + 10}px`; s.height = `${r.height / z - 20}px`; s.width = `min(25rem, ${r.width / z - 20}px)`;
    d.showModal();
  }
  const tutup = (sesudah?: () => void) => { laci.current?.close(); if (sesudah) setTimeout(sesudah, 180); };
  return (
    <div className={className}>
      <button type="button" aria-label="Buka menu" onClick={buka} className={cn(TOMBOL, LEMBUT, 'size-12 px-0')}><span aria-hidden className="tk-garis"><span /><span /></span></button>
      <dialog ref={laci} aria-label={`Menu ${title}`} onClick={(e) => { if (e.target === e.currentTarget) tutup(); }} className="tk-laci overflow-hidden rounded-(--tk-sudut) bg-(--tk-kepala) p-0 text-(--tk-di-latar)">
        <div className="flex h-full flex-col overflow-y-auto overscroll-contain p-5">
          <div className="flex items-center justify-between gap-4"><b className="tk-judul line-clamp-1 pb-[0.1em] text-xl">{title}</b><button type="button" aria-label="Tutup menu" onClick={() => tutup()} className={cn(TOMBOL, LEMBUT, 'size-12 shrink-0 px-0')}><span aria-hidden className="tk-garis"><span /><span /></span></button></div>
          <ul className="grid pt-7">{menu.map((b, n) => <li key={b.id} className="tk-susul border-b border-(--tk-tepi)" style={{ '--u': n } as CSSProperties}><button type="button" onClick={() => tutup(() => ke(b.id))} className="group tk-judul flex min-h-17 w-full items-center justify-between gap-4 text-left text-[2rem] active:opacity-60">{MENU[b.kind]}<ArrowRightIcon aria-hidden className="size-6 -rotate-45 text-(--tk-aksen) transition-[rotate] duration-300 ease-lepas group-active:rotate-0" /></button></li>)}</ul>
          {kelompok.length > 1 && <div className="tk-susul flex flex-wrap gap-2 pt-6" style={{ '--u': menu.length } as CSSProperties}>{kelompok.map((k, n) => <button key={k} type="button" onClick={() => tutup(() => pilih(k))} className={cn(TOMBOL, 'px-4.5', ALAS[n % 3])}>{k}</button>)}</div>}
          <div className="tk-susul mt-auto grid gap-5 pt-8" style={{ '--u': menu.length + 1 } as CSSProperties}>
            {hours || address ? <dl className="grid gap-3 text-base text-(--tk-redup)">{hours && <div className="flex gap-3"><dt><ClockIcon className="mt-0.5 size-5" /><span className="sr-only">Jam buka</span></dt><dd className="whitespace-pre-line">{hours}</dd></div>}{address && <div className="flex gap-3"><dt><MapPinIcon className="mt-0.5 size-5" /><span className="sr-only">Alamat</span></dt><dd className="whitespace-pre-line">{address}</dd></div>}</dl> : tagline && <p className="text-(--tk-redup)">{tagline}</p>}
            {aksi.chat && <button type="button" onClick={() => tutup(aksi.chat)} className={cn(TOMBOL, UTAMA, 'min-h-14 w-full text-lg')}><MessageCircleIcon aria-hidden />Chat tokonya</button>}
          </div>
        </div>
      </dialog>
    </div>
  );
}

/** Kepala toko. Selalu ikut waktu digulir, mengambang atau menempel di atas. */
export function Kepala({ h, Foto, aksi, akar, menu, ke, pilih, atas, melayang, pembuka }: Isi & { aksi: AksiToko; atas?: ReactNode; melayang: boolean; pembuka: boolean }) {
  const { content: t } = h, tengah = t.theme.header === 'center' && !melayang, isi = { h, akar, menu, ke, pilih };
  return (
    <>
      <header className={cn('sticky z-10', melayang ? 'top-(--tk-sela) mb-[-4.75rem] px-[calc(var(--tk-sela)*2)] pt-(--tk-sela)' : 'top-0 bg-(--tk-latar)/88 px-(--tk-tepi-layar) backdrop-blur-xl')}>
        <div className={cn('mx-auto flex min-h-16 items-center gap-3', melayang ? 'max-w-[68rem] rounded-(--tk-sudut-tombol) bg-(--tk-kepala) py-2 pr-2 pl-3 text-(--tk-di-latar) shadow-[0_8px_30px_rgb(0_0_0/0.14)]' : 'py-3', tengah && '@4xl/toko:grid @4xl/toko:grid-cols-[1fr_auto_1fr]')}>
          <div className={cn('mr-auto flex min-w-0 items-center gap-3', tengah && '@4xl/toko:col-start-2 @4xl/toko:row-start-1 @4xl/toko:mr-0')}>
            {t.logo && <Foto id={t.logo} segera alt="" className="size-11 shrink-0 rounded-(--tk-sudut-kecil) object-cover" />}
            <h1 className={cn('tk-judul line-clamp-2 pb-[0.12em] leading-[1.05]! tracking-[-0.03em]!', melayang ? 'text-xl' : 'text-[clamp(1.375rem,2.2cqw,1.75rem)]', !t.logo && melayang && 'pl-2')}>{t.title}</h1>
          </div>
          {menu.length > 1 && <MenuLebar {...isi} Foto={Foto} kiri={tengah} className={cn('hidden @4xl/toko:flex', tengah && '@4xl/toko:col-start-1 @4xl/toko:row-start-1 @4xl/toko:-ml-4 @4xl/toko:justify-self-start')} />}
          <div className={cn('flex shrink-0 gap-1.5', tengah && '@4xl/toko:col-start-3 @4xl/toko:row-start-1 @4xl/toko:justify-self-end')}>{atas}{menu.length > 1 && <MenuSamping {...isi} aksi={aksi} className="@4xl/toko:hidden" />}</div>
        </div>
      </header>
      {!pembuka && t.tagline && <p className={cn('tk-ringkas px-(--tk-tepi-layar) pt-1 pb-6 text-(--tk-redup)', tengah && 'text-center')}>{t.tagline}</p>}
    </>
  );
}
