import { fotoPembuka } from '../../../data/src/toko';
import { cn } from '../lib/utils';
import { Kosong, LEMBUT, KEJUT, KARTU, TEPI, TombolModul, UTAMA, type IsiModul } from './alat';

/** Ruang buat kepala toko yang mengambang di atasnya. */
const ATAS = 'pt-[clamp(6.5rem,11cqw,9rem)]';
const Isi = ({ h, b, aksi, tengah, ukuran = 'tk-besar', className, tombol }: Pick<IsiModul, 'h' | 'b' | 'aksi'> & { tengah?: boolean; ukuran?: string; className?: string; tombol?: string }) => (
  <div className={cn('grid gap-[clamp(1rem,2cqw,1.75rem)]', tengah ? 'justify-items-center text-center' : 'justify-items-start', className)}>
    {b.title && <h2 className={cn('tk-judul max-w-[13ch]', ukuran)}>{b.title}</h2>}{b.text && <p className="tk-ringkas max-w-[42ch] whitespace-pre-line">{b.text}</p>}<TombolModul {...{ h, b, aksi }} className={tombol} />
  </div>
);

/** Bagian pembuka. Semua gayanya jalan tanpa foto, dan memakai foto barang kalau pemiliknya belum mengisi fotonya sendiri. */
export function Banner(p: IsiModul) {
  const { h, b, Foto, aksi, paling } = p, foto = fotoPembuka(h, b, 6), satu = foto[0], nama = h.content.title;
  const Bingkai = ({ n, className, segera = true }: { n: number; className?: string; segera?: boolean }) => (
    <span className={cn('relative block overflow-hidden', n % 2 ? KEJUT : KARTU, className)}>{foto[n] ? <Foto id={foto[n]} besar segera={segera} alt="" className="absolute inset-0 size-full object-cover" /> : <Kosong nama={h.items[n]?.name ?? nama} n={n} className="absolute inset-0" />}</span>
  );
  switch (b.style) {
    case 'stage': return (
      <section className={cn('grid justify-items-center gap-[clamp(2.25rem,5cqw,4.5rem)] overflow-clip', TEPI, paling ? ATAS : 'pt-(--tk-dalam)')}>
        <Isi {...{ h, b, aksi }} tengah ukuran="tk-raksasa" />
        <div aria-hidden className="relative h-[clamp(15rem,34cqw,31rem)] w-full max-w-[68rem] animate-naik">
          {[1, 2].map((n) => (n < foto.length || !foto.length) && <Bingkai key={n} n={n} className={cn('absolute! top-[16%] aspect-[4/5] w-[42%] rounded-t-(--tk-sudut) shadow-[0_18px_50px_rgb(0_0_0/0.14)] @3xl/toko:w-[31%]', n === 1 ? '-left-[9%] -rotate-7 @3xl/toko:left-[3%]' : '-right-[9%] rotate-7 @3xl/toko:right-[3%]')} />)}
          <Bingkai n={0} className="absolute! top-0 left-1/2 aspect-[4/5] w-[56%] -translate-x-1/2 rounded-t-(--tk-sudut) shadow-[0_18px_50px_rgb(0_0_0/0.2)] @3xl/toko:w-[36%]" />
        </div>
      </section>
    );
    case 'collage': return (
      <section className={cn('grid gap-(--tk-sela) pb-(--tk-tepi-layar)', TEPI, paling ? ATAS : 'pt-(--tk-tepi-layar)')}>
        <div className="grid grid-cols-2 gap-(--tk-sela) @4xl/toko:grid-cols-12 @4xl/toko:grid-rows-[minmax(0,1fr)_minmax(0,1fr)]">
          <Isi {...{ h, b, aksi }} className="col-span-2 content-center py-[clamp(1.5rem,4cqw,4rem)] @4xl/toko:col-span-6 @4xl/toko:row-span-2 @4xl/toko:pr-6" />
          <Bingkai n={0} className="aspect-[4/5] animate-naik rounded-(--tk-sudut) @4xl/toko:col-span-3 @4xl/toko:row-span-2 @4xl/toko:aspect-auto @4xl/toko:min-h-[34rem]" />
          <div className="grid gap-(--tk-sela) @4xl/toko:col-span-3 @4xl/toko:row-span-2"><Bingkai n={1} className="animate-naik rounded-(--tk-sudut)" /><Bingkai n={2} className="animate-naik rounded-full" /></div>
        </div>
      </section>
    );
    case 'type': return (
      <section className={cn('grid gap-[clamp(1.5rem,3cqw,3rem)] overflow-clip pb-(--tk-tepi-layar)', TEPI, paling ? ATAS : 'pt-[clamp(2rem,5cqw,4.5rem)]')}>
        <h2 className="tk-judul animate-naik text-[calc(clamp(3.25rem,14.5cqw,13rem)*var(--tk-skala))]">{b.title}</h2>
        <div className="flex flex-wrap items-center justify-between gap-5">{b.text && <p className="tk-ringkas max-w-[42ch] whitespace-pre-line">{b.text}</p>}<TombolModul {...{ h, b, aksi }} /></div>
        <div aria-hidden className={cn('grid gap-(--tk-sela)', foto.length > 1 && 'grid-cols-2', foto.length > 2 && '@3xl/toko:grid-cols-[1.6fr_1fr_1fr]')}>{(foto.length ? foto.slice(0, 3) : ['']).map((id, n) => <Bingkai key={id} n={n} className={cn('h-[clamp(13rem,36cqw,32rem)] rounded-(--tk-sudut)', n === 2 && '@max-3xl/toko:hidden', foto.length < 2 && 'h-[clamp(14rem,42cqw,36rem)]')} />)}</div>
      </section>
    );
    case 'arch': return (
      <section className={cn('grid items-center gap-[clamp(2rem,5cqw,5rem)] overflow-clip @3xl/toko:grid-cols-[1.1fr_1fr]', TEPI, paling && ATAS, b.tone !== 'plain' && 'pb-(--tk-dalam)', b.tone !== 'plain' && !paling && 'pt-(--tk-dalam)')}>
        <Isi {...{ h, b, aksi }} ukuran="tk-raksasa text-[calc(clamp(2.75rem,8.4cqw,7rem)*var(--tk-skala))]!" />
        <div aria-hidden className="relative mx-auto w-full max-w-[32rem] pr-[12%] pb-[10%]"><Bingkai n={0} className="aspect-[4/5] animate-naik rounded-t-full rounded-b-(--tk-sudut)" />{(foto.length > 1 || !foto.length) && <Bingkai n={1} className="absolute! right-0 bottom-0 aspect-square w-[44%] animate-lompat rounded-full border-[clamp(8px,1.2cqw,14px)] border-(--tk-latar)" />}</div>
      </section>
    );
    case 'full': return (
      <section className={cn('relative grid min-h-[clamp(34rem,62cqw,50rem)] items-end overflow-hidden', satu ? 'text-white' : UTAMA)}>
        {satu && <span aria-hidden className={cn('absolute inset-0 overflow-hidden', LEMBUT)}><Foto id={satu} besar segera alt="" className="tk-dekat size-full object-cover" /><span className="absolute inset-0 bg-linear-to-t from-black/80 via-black/40 to-black/25" /></span>}
        <Isi {...{ h, b, aksi }} ukuran="tk-raksasa" tombol={satu ? 'bg-white text-[#17211d]' : LEMBUT} className={cn('relative animate-naik pb-(--tk-tepi-layar)', TEPI, paling && ATAS)} />
      </section>
    );
    case 'slide': return (
      <section className={cn('grid gap-[clamp(1.5rem,3cqw,3rem)] pb-(--tk-tepi-layar)', TEPI, paling ? ATAS : 'pt-[clamp(2rem,5cqw,4.5rem)]')}>
        <div className="flex flex-wrap items-end justify-between gap-6"><div className="grid gap-3"><h2 className="tk-judul tk-besar max-w-[14ch]">{b.title}</h2>{b.text && <p className="tk-ringkas max-w-[42ch] whitespace-pre-line">{b.text}</p>}</div><TombolModul {...{ h, b, aksi }} /></div>
        <div className="-mx-(--tk-tepi-layar) flex snap-x snap-mandatory scroll-px-(--tk-tepi-layar) gap-(--tk-sela) overflow-x-auto px-(--tk-tepi-layar) [scrollbar-width:none]">{(foto.length ? foto : ['']).map((id, n) => <Bingkai key={id} n={n} segera={n < 2} className={cn('h-[clamp(15rem,34cqw,28rem)] shrink-0 snap-start rounded-(--tk-sudut-isi)', foto.length > 1 ? (n % 3 ? 'w-[62%] @3xl/toko:w-[27%]' : 'w-[84%] @3xl/toko:w-[48%]') : 'w-full')} />)}</div>
      </section>
    );
    case 'split': return (
      <section className={cn('grid gap-(--tk-sela) p-(--tk-sela) @3xl/toko:grid-cols-2', paling && ATAS)}>
        <Isi {...{ h, b, aksi }} className="content-center px-[clamp(0.75rem,3.5cqw,4rem)] py-[clamp(1.5rem,6cqw,6rem)]" />
        <Bingkai n={0} className="aspect-[4/3] animate-naik rounded-[calc(var(--tk-sudut)-var(--tk-sela)/2)] @3xl/toko:aspect-auto @3xl/toko:min-h-[clamp(26rem,46cqw,40rem)]" />
      </section>
    );
    default: return (
      <section className={cn('grid justify-items-center gap-[clamp(2rem,4cqw,4rem)] p-(--tk-sela)', paling ? ATAS : 'pt-(--tk-dalam)')}>
        <Isi {...{ h, b, aksi }} tengah className="px-4" />
        <Bingkai n={0} className="aspect-[4/3] w-full animate-naik rounded-[calc(var(--tk-sudut)-var(--tk-sela)/2)] @3xl/toko:aspect-[21/9]" />
      </section>
    );
  }
}
