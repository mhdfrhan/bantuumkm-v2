import type { CSSProperties, ReactNode } from 'react';
import { ClockIcon, PlusIcon } from 'lucide-react';
import { fotoPembuka, hargaTampil } from '../../../data/src/toko';
import { rupiah } from '../gerak';
import { cn } from '../lib/utils';
import { Kata, Kosong, LEMBUT, KEJUT, KARTU, TEPI, TombolModul, UTAMA, type IsiModul } from './alat';

/** Ruang buat kepala toko yang mengambang di atasnya. */
const ATAS = 'pt-[clamp(6.25rem,10cqw,8.25rem)]';
const BAYANG = 'shadow-[0_14px_40px_rgb(0_0_0/0.13)]';
const Isi = ({ h, b, aksi, tengah, ukuran = 'tk-besar', className, tombol }: Pick<IsiModul, 'h' | 'b' | 'aksi'> & { tengah?: boolean; ukuran?: string; className?: string; tombol?: string }) => (
  <div className={cn('grid gap-[clamp(1rem,1.8cqw,1.5rem)]', tengah ? 'justify-items-center text-center' : 'justify-items-start', className)}>
    {b.title && <h2 className={cn('tk-judul max-w-[14ch]', ukuran)}><Kata teks={b.title} /></h2>}{b.text && <p className="tk-ringkas max-w-[42ch] whitespace-pre-line opacity-85">{b.text}</p>}<TombolModul {...{ h, b, aksi }} className={tombol} />
  </div>
);

/** Bagian pembuka. Semua gayanya jalan tanpa foto, dan memakai foto barang kalau pemiliknya belum mengisi fotonya sendiri. */
export function Banner(p: IsiModul) {
  const { h, b, Foto, aksi, paling } = p, foto = fotoPembuka(h, b, 6), satu = foto[0], nama = h.content.title;
  /* Foto pinjaman dari barang boleh ditempeli nama dan harganya. Foto yang diisi pemiliknya nggak. */
  const punya = (n: number) => (b.images.length || !foto[n] ? undefined : [...h.items.filter((x) => x.featured), ...h.items].find((x) => x.images[0] === foto[n]));
  const susul = (n: number) => ({ '--u': n * 4 + 3 }) as CSSProperties;
  const Bingkai = ({ n, className, alas, segera = true, children }: { n: number; className?: string; alas?: string; segera?: boolean; children?: ReactNode }) => (
    <span style={susul(n)} className={cn('relative block animate-naik overflow-hidden [animation-duration:900ms]', alas ?? (n % 2 ? KEJUT : KARTU), className)}>{foto[n] ? <Foto id={foto[n]} besar segera={segera} alt="" className="absolute inset-0 size-full object-cover" /> : <Kosong nama={h.items[n]?.name ?? nama} n={n} className="absolute inset-0" />}{children}</span>
  );
  /** Harga di pojok fotonya. */
  const Harga = ({ n, className }: { n: number; className?: string }) => { const x = punya(n); return x ? <span className={cn('absolute top-3 left-3 rounded-full bg-white px-3.5 py-1.5 text-base font-bold whitespace-nowrap text-[#14261f] tabular-nums', className)}>{rupiah(hargaTampil(x).harga)}</span> : null; };
  /** Kartu kecil berisi nama dan harga, menempel di fotonya. */
  const Papan = ({ n, className }: { n: number; className?: string }) => { const x = punya(n); return x ? <span className={cn('absolute flex items-center gap-3 rounded-(--tk-sudut-kecil) bg-white p-2.5 pl-4 text-left text-[#14261f]', BAYANG, className)}><span className="grid min-w-0 flex-1 leading-snug"><b className="line-clamp-1">{x.name}</b><span className="tabular-nums">{rupiah(hargaTampil(x).harga)}</span></span><span className={cn('grid size-10 shrink-0 place-items-center rounded-(--tk-sudut-tombol)', UTAMA)}><PlusIcon className="size-5" strokeWidth={2.6} /></span></span> : null; };
  switch (b.style) {
    case 'stage': return (
      <section className={cn('grid justify-items-center gap-[clamp(2rem,3.6cqw,3.25rem)] overflow-clip', TEPI, paling ? ATAS : 'pt-(--tk-dalam)')}>
        <Isi {...{ h, b, aksi }} tengah ukuran="tk-raksasa" />
        <div aria-hidden className="grid w-full max-w-[60rem] grid-cols-2 items-end gap-(--tk-sela) @3xl/toko:grid-cols-[1fr_1.22fr_1fr]">
          {[1, 0, 2].map((n) => (n < foto.length || !foto.length) && <Bingkai key={n} n={n} alas={n ? LEMBUT : 'bg-(--tk-di-utama) text-(--tk-utama)'} className={cn('rounded-t-(--tk-sudut)', n ? 'aspect-[5/4] @3xl/toko:aspect-square' : 'order-first col-span-2 aspect-[4/3] rounded-b-(--tk-sudut) @3xl/toko:order-none @3xl/toko:col-span-1 @3xl/toko:aspect-[6/7] @3xl/toko:rounded-b-none', foto.length === 1 && '@3xl/toko:col-span-3 @3xl/toko:aspect-[21/9]')}><Harga n={n} className={n ? undefined : 'bg-[#eef4f0]'} /></Bingkai>)}
        </div>
      </section>
    );
    case 'collage': return (
      <section className={cn('grid items-center gap-[clamp(2rem,4cqw,4rem)] pb-[clamp(1.5rem,4cqw,4rem)] @3xl/toko:grid-cols-[1.1fr_1fr]', TEPI, paling ? ATAS : 'pt-[clamp(2rem,4cqw,4rem)]')}>
        <Isi {...{ h, b, aksi }} ukuran="tk-raksasa" />
        <div aria-hidden className="mx-auto grid w-full max-w-[33rem] grid-cols-2 gap-(--tk-sela)">
          {['rounded-full', 'rounded-t-full rounded-b-(--tk-sudut)', 'rounded-(--tk-sudut)', 'rounded-[42%_58%_60%_40%/52%_44%_56%_48%]'].map((bentuk, n) => <Bingkai key={n} n={foto.length ? n % foto.length : n} alas={['bg-(--tk-kejut) text-(--tk-di-kejut)', 'bg-white text-[#14261f]', 'bg-[#ffd84d] text-[#14261f]', 'bg-[#8df0c0] text-[#14261f]'][n]} className={cn('aspect-square', bentuk)} />)}
        </div>
      </section>
    );
    case 'type': {
      /* Fotonya diselipkan di antara kata, jadi judulnya sekaligus jadi gambar. */
      const kata = b.title.split(/\s+/), sela = [Math.max(0, Math.ceil(kata.length / 3) - 1), Math.max(1, Math.ceil(kata.length * 2 / 3) - 1)];
      return (
        <section className={cn('grid gap-[clamp(1.75rem,3.2cqw,3rem)] overflow-clip pb-[clamp(1.5rem,4cqw,4rem)]', TEPI, paling ? ATAS : 'pt-[clamp(2.25rem,5cqw,4.5rem)]')}>
          <h2 className="tk-judul text-[calc(clamp(3rem,10.4cqw,9.25rem)*var(--tk-skala))]">{kata.map((k, n) => <span key={n}><span className="tk-kata" style={{ '--u': n * 2 } as CSSProperties}>{k}</span> {foto[sela.indexOf(n)] && <span aria-hidden className={cn('tk-kata relative mr-[0.12em] h-[0.76em] w-[1.35em] overflow-hidden rounded-full align-[-0.06em]', sela.indexOf(n) ? 'bg-(--tk-di-latar)' : 'bg-white')} style={{ '--u': n * 2 + 2 } as CSSProperties}><Foto id={foto[sela.indexOf(n)]!} segera alt="" className="absolute inset-0 size-full object-cover" /></span>}{' '}</span>)}</h2>
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">{b.text && <p className="tk-ringkas max-w-[38ch] whitespace-pre-line">{b.text}</p>}<TombolModul {...{ h, b, aksi }} /></div>
        </section>
      );
    }
    case 'layer': return (
      <section className={cn('relative grid justify-items-center overflow-clip', TEPI, paling ? ATAS : 'pt-(--tk-dalam)')}>
        <h2 className="tk-judul max-w-[11ch] text-center text-[calc(clamp(3.25rem,11.2cqw,10rem)*var(--tk-skala))] leading-[0.94]!"><Kata teks={b.title} /></h2>
        <span aria-hidden className="tk-apung relative mt-[clamp(1rem,2.5cqw,2rem)] block w-[min(78cqw,34rem)] @3xl/toko:w-[min(44cqw,34rem)]"><span style={susul(1)} className="relative block aspect-[5/4] animate-naik overflow-hidden rounded-t-(--tk-sudut) [animation-duration:900ms]">{satu ? <Foto id={satu} besar segera alt="" className="absolute inset-0 size-full object-cover" /> : <Kosong nama={nama} className="absolute inset-0" />}</span></span>
        <div className="relative grid w-full justify-items-center gap-5 pb-[clamp(1.75rem,3.6cqw,3rem)] text-center @3xl/toko:absolute @3xl/toko:inset-x-0 @3xl/toko:bottom-0 @3xl/toko:grid-cols-2 @3xl/toko:items-end @3xl/toko:justify-items-stretch @3xl/toko:px-[clamp(2rem,4.5cqw,4.5rem)] @3xl/toko:text-left">
          <div className="grid gap-4">{b.text && <p className="tk-ringkas max-w-[26ch] font-bold whitespace-pre-line @max-3xl/toko:pt-5 @3xl/toko:max-w-[20cqw]">{b.text}</p>}</div><div className="@3xl/toko:justify-self-end"><TombolModul {...{ h, b, aksi }} /></div>
        </div>
      </section>
    );
    case 'arch': return (
      <section className={cn('grid items-center gap-[clamp(2rem,4cqw,4rem)] overflow-clip @3xl/toko:grid-cols-[1.15fr_1fr]', TEPI, paling && ATAS, b.tone === 'plain' && 'pb-5', !paling && b.tone === 'plain' && 'pt-[clamp(0.5rem,2cqw,2rem)]', b.tone !== 'plain' && 'pb-(--tk-dalam)', b.tone !== 'plain' && !paling && 'pt-(--tk-dalam)')}>
        <Isi {...{ h, b, aksi }} ukuran="tk-raksasa" />
        <div aria-hidden className="relative mx-auto w-full max-w-[27rem] pb-6">
          <Bingkai n={0} alas={KEJUT} className="aspect-[5/6] rounded-t-full rounded-b-(--tk-sudut)" />
          {(foto.length > 1 || !foto.length) && <Bingkai n={1} alas={LEMBUT} className="absolute! top-[4%] left-0 aspect-square @3xl/toko:-left-[7%] w-[34%] animate-lompat rounded-full border-[clamp(6px,0.9cqw,11px)] border-(--tk-latar)" />}
          {h.content.hours ? <span className={cn('absolute right-0 bottom-0 flex max-w-[86%] items-center gap-3 rounded-(--tk-sudut-kecil) bg-white p-3 pr-5 text-[#14261f]', BAYANG)}><span className={cn('grid size-11 shrink-0 place-items-center rounded-(--tk-sudut-tombol)', UTAMA)}><ClockIcon className="size-5" /></span><span className="line-clamp-2 leading-snug font-bold whitespace-pre-line">{h.content.hours}</span></span> : <Papan n={0} className="right-0 bottom-0 max-w-[86%]" />}
        </div>
      </section>
    );
    case 'arches': return (
      <section className={cn('grid justify-items-center gap-[clamp(2rem,3.6cqw,3.25rem)] overflow-clip', TEPI, paling ? ATAS : 'pt-(--tk-dalam)')}>
        <Isi {...{ h, b, aksi }} tengah ukuran="tk-raksasa" />
        <div aria-hidden className="flex w-full max-w-[58rem] items-end justify-center gap-(--tk-sela)">
          {[1, 0, 2].map((n) => (n < foto.length || !foto.length) && <Bingkai key={n} n={n} alas={[KARTU, KEJUT, UTAMA][n]} className={cn('min-w-0 rounded-t-full', n ? 'aspect-[3/4] flex-1' : 'aspect-[3/4] flex-[1.3]')} />)}
        </div>
      </section>
    );
    case 'editorial': return (
      <section className={cn('grid gap-[clamp(1.75rem,4cqw,4.5rem)] @3xl/toko:grid-cols-[1.25fr_1fr]', TEPI, paling ? ATAS : 'pt-[clamp(0.5rem,2cqw,2rem)]', b.tone !== 'plain' && 'pb-(--tk-dalam)')}>
        <div className="grid content-between gap-[clamp(1.75rem,4cqw,4rem)]">
          <Isi {...{ h, b, aksi }} ukuran="max-w-[8ch]! text-[calc(clamp(3rem,8.4cqw,7.5rem)*var(--tk-skala))]" className="@3xl/toko:pt-[clamp(0rem,2cqw,2rem)]" />
          {foto.length > 1 && <div aria-hidden className="hidden max-w-[26rem] grid-cols-[9rem_1fr] items-end gap-5 @3xl/toko:grid"><Bingkai n={1} alas={KEJUT} className="aspect-square rounded-(--tk-sudut-isi)" />{punya(1) && <span className="grid gap-0.5 border-t border-(--tk-tepi) pt-3"><b>{punya(1)!.name}</b><span className="text-(--tk-redup) tabular-nums">{rupiah(hargaTampil(punya(1)!).harga)}</span></span>}</div>}
        </div>
        <Bingkai n={0} alas={LEMBUT} className="aspect-[4/5] max-h-[42rem] w-full rounded-(--tk-sudut) [--tk-bawah:4rem]"><Papan n={0} className="inset-x-3 bottom-3" /></Bingkai>
      </section>
    );
    case 'bento': {
      const petak = foto.slice(0, 4), lebar = [['col-span-2 row-span-2'], ['col-span-2', 'col-span-2'], ['col-span-2', '', ''], ['', '', '', '']][Math.max(petak.length, 1) - 1]!;
      return (
        <section className={cn(TEPI, paling && ATAS, b.tone !== 'plain' && 'py-(--tk-sela)')}>
          <div className="grid grid-cols-2 gap-(--tk-sela) @4xl/toko:auto-rows-[clamp(13rem,21cqw,18.5rem)] @4xl/toko:grid-cols-4">
            <div className={cn('col-span-2 grid content-center rounded-(--tk-sudut) p-[clamp(1.75rem,4cqw,3.75rem)] @4xl/toko:row-span-2', b.tone === 'plain' ? UTAMA : KARTU)}><Isi {...{ h, b, aksi }} tombol={b.tone === 'plain' ? KEJUT : undefined} /></div>
            {lebar.map((k, n) => <Bingkai key={n} n={n} alas={[KEJUT, LEMBUT, KARTU, KEJUT][n]} className={cn('min-h-[11rem] rounded-(--tk-sudut)', k)}><Harga n={n} /></Bingkai>)}
          </div>
        </section>
      );
    }
    case 'full': return (
      <section className={cn('relative grid min-h-[clamp(33rem,50cqw,44rem)] items-end overflow-hidden', satu ? 'bg-[#0c0f0e] text-white' : UTAMA)}>
        {satu && <span aria-hidden className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_50%_32%,color-mix(in_srgb,var(--tk-utama)_52%,transparent),transparent_58%)] [--tk-bawah:clamp(13rem,40cqw,18rem)] @3xl/toko:bg-[radial-gradient(circle_at_74%_50%,color-mix(in_srgb,var(--tk-utama)_52%,transparent),transparent_52%)] @3xl/toko:[--tk-bawah:0px]"><Foto id={satu} besar segera alt="" className="tk-dekat size-full object-cover @3xl/toko:object-[84%_50%]" /><span className="absolute inset-0 bg-linear-to-t from-[#0c0f0e]/90 via-[#0c0f0e]/35 to-transparent @3xl/toko:bg-linear-to-r" /></span>}
        <Isi {...{ h, b, aksi }} ukuran="tk-raksasa" tombol={satu ? undefined : LEMBUT} className={cn('relative animate-naik self-end pb-[clamp(1.75rem,4.5cqw,4.5rem)] @3xl/toko:self-center @3xl/toko:pb-0', TEPI, paling && ATAS, '@3xl/toko:pt-0 @3xl/toko:[&>h2]:max-w-[9ch]')} />
      </section>
    );
    case 'slide': return (
      <section className={cn('grid gap-[clamp(1.5rem,3cqw,2.75rem)] pb-(--tk-tepi-layar)', TEPI, paling ? ATAS : 'pt-[clamp(2rem,4.5cqw,4rem)]')}>
        <div className="flex flex-wrap items-end justify-between gap-6"><div className="grid gap-3"><h2 className="tk-judul tk-besar max-w-[14ch]"><Kata teks={b.title} /></h2>{b.text && <p className="tk-ringkas max-w-[42ch] whitespace-pre-line">{b.text}</p>}</div><TombolModul {...{ h, b, aksi }} /></div>
        <div className="-mx-(--tk-tepi-layar) flex snap-x snap-mandatory scroll-px-(--tk-tepi-layar) gap-(--tk-sela) overflow-x-auto px-(--tk-tepi-layar) [scrollbar-width:none]">{(foto.length ? foto : ['']).map((id, n) => <Bingkai key={id} n={n} segera={n < 2} className={cn('h-[clamp(14rem,24cqw,21rem)] shrink-0 snap-start rounded-(--tk-sudut-isi)', foto.length > 1 ? 'aspect-[4/5] @3xl/toko:aspect-square' : 'w-full')}><Harga n={n} /></Bingkai>)}</div>
      </section>
    );
    case 'split': return (
      <section className={cn('grid items-center gap-[clamp(1.75rem,4cqw,4.5rem)] @3xl/toko:grid-cols-[1.1fr_1fr]', TEPI, paling ? ATAS : 'pt-[clamp(0.5rem,2cqw,2rem)]', b.tone !== 'plain' && 'pb-(--tk-dalam)', b.tone !== 'plain' && !paling && 'pt-(--tk-dalam)')}>
        <Isi {...{ h, b, aksi }} ukuran="tk-raksasa" />
        <Bingkai n={0} alas={LEMBUT} className="aspect-square max-h-[35rem] w-full rounded-(--tk-sudut) [--tk-bawah:3.5rem]"><Papan n={0} className="inset-x-4 bottom-4 @3xl/toko:right-auto @3xl/toko:min-w-[17rem]" /></Bingkai>
      </section>
    );
    default: return (
      <section className={cn('grid gap-[clamp(1.75rem,3.6cqw,3.5rem)]', TEPI, paling ? ATAS : 'pt-[clamp(2rem,4.5cqw,4rem)]', b.tone !== 'plain' && 'pb-(--tk-dalam)')}>
        <div className="grid items-end gap-6 @3xl/toko:grid-cols-[1.6fr_1fr]"><h2 className="tk-judul tk-raksasa max-w-[13ch]"><Kata teks={b.title} /></h2><div className="grid justify-items-start gap-5 @3xl/toko:pb-2">{b.text && <p className="tk-ringkas max-w-[36ch] whitespace-pre-line opacity-85">{b.text}</p>}<TombolModul {...{ h, b, aksi }} /></div></div>
        <div aria-hidden className={cn('grid gap-(--tk-sela)', foto.length > 1 && 'grid-cols-2', foto.length > 2 && '@3xl/toko:grid-cols-3')}>{(foto.length ? foto.slice(0, 3) : ['']).map((id, n) => <Bingkai key={id} n={n} alas={[KEJUT, KARTU, LEMBUT][n]} className={cn('rounded-(--tk-sudut)', foto.length > 1 ? 'aspect-square' : 'aspect-[21/9]', n === 2 && '@max-3xl/toko:hidden')} />)}</div>
      </section>
    );
  }
}
