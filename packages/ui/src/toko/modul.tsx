'use client';
import { useState, type ComponentType, type CSSProperties } from 'react';
import { ArrowUpRightIcon, CheckIcon, ClockIcon, MapPinIcon, MessageCircleIcon, PlusIcon, SearchIcon } from 'lucide-react';
import { fotoPembuka, hargaTampil, kelompokToko, namaTujuan, pilihanToko } from '../../../data/src/toko';
import { cn } from '../lib/utils';
import { rupiah } from '../gerak';
import { Bagian, GESER, halus, KARTU, KartuBarang, KEJUT, Kosong, LEMBUT, TEPI, TOMBOL, TombolModul, Tujuan, UTAMA, type IsiModul } from './alat';
import { Banner } from './pembuka';

const PETAK = 'tk-deret grid grid-cols-2 gap-(--tk-sela) gap-y-[clamp(1.25rem,2.6cqw,2.25rem)] @3xl/toko:grid-cols-3 @5xl/toko:grid-cols-4';
/** Tiga alas yang bergantian, supaya jejeran kartu nggak seragam. */
const GANTI = [LEMBUT, KEJUT, KARTU];
/** Petak yang nggak seragam. Yang pertama besar, lalu beberapa dilebarkan supaya barisnya selalu penuh. */
const Bento = ({ isi, ...k }: Pick<IsiModul, 'h' | 'Foto' | 'aksi'> & { isi: IsiModul['h']['items'] }) => {
  const banyak = isi.length, kurang = (4 - ((banyak - 1) % 4)) % 4, sisaHp = (banyak - 1) % 2;
  const melebar = (n: number) => n > 0 && (n >= banyak - Math.min(kurang, 2) || (kurang === 3 && n === 1));
  return (
    <ul className="tk-deret grid auto-rows-[minmax(15rem,auto)] grid-cols-2 gap-(--tk-sela) @4xl/toko:auto-rows-[clamp(15rem,21cqw,18rem)] @4xl/toko:grid-cols-4">{isi.map((x, n) => (
      <li key={x.id} className={cn('tk-muncul', !n && 'col-span-2 min-h-[21rem] @4xl/toko:row-span-2', !n && banyak === 1 && '@4xl/toko:col-span-4', n > 0 && (melebar(n) ? '@4xl/toko:col-span-2' : '@4xl/toko:col-span-1'), banyak === 2 && n === 1 && '@4xl/toko:row-span-2', sisaHp > 0 && n > 0 && n === banyak - 1 && '@max-4xl/toko:col-span-2')}><KartuBarang {...k} b={x} n={n} bentuk="penuh" /></li>
    ))}</ul>
  );
};
/** Mengisi sisa baris terakhir, jadi petaknya nggak pernah bolong. Isinya ajakan bertanya, atau cap nama tokonya kalau chatnya ditutup. */
const SISA = [['@max-3xl/toko:hidden', 'col-span-1'], ['@3xl/toko:@max-5xl/toko:hidden', '@3xl/toko:@max-5xl/toko:col-span-2', '@3xl/toko:@max-5xl/toko:col-span-1'], ['@5xl/toko:hidden', '@5xl/toko:col-span-3', '@5xl/toko:col-span-2', '@5xl/toko:col-span-1']] as const;
const LEBAR3 = ['@3xl/toko:hidden', '@3xl/toko:col-span-2', '@3xl/toko:col-span-1'];
function Penutup({ h, aksi, banyak, tiga }: Pick<IsiModul, 'h' | 'aksi'> & { banyak: number; /** Paling lebar tiga kolom. */ tiga?: boolean }) {
  if (banyak < 3) return null;
  const kelas = cn('tk-muncul', SISA[0][banyak % 2], tiga ? LEBAR3[banyak % 3] : cn(SISA[1][banyak % 3], SISA[2][banyak % 4]));
  const dalam = 'flex h-full min-h-[12rem] w-full flex-col justify-between gap-6 rounded-(--tk-sudut-isi) p-[clamp(1rem,2cqw,1.75rem)] text-left';
  return aksi.chat
    ? <li className={kelas}><button type="button" onClick={aksi.chat} className={cn(dalam, UTAMA, 'tk-tekan transition-[scale] duration-300 ease-pegas active:scale-[0.98]')}><span className="tk-panah size-12 rounded-(--tk-sudut-tombol) bg-current/15"><MessageCircleIcon className="size-5.5" /><ArrowUpRightIcon className="size-5.5" /></span><span className="grid gap-1.5"><b className="tk-judul max-w-[9ch] text-[clamp(1.375rem,2.7cqw,2.25rem)]">Nyari yang lain?</b><span className="max-w-[26ch] leading-snug">Tanya aja, nanti dibantu cariin.</span></span></button></li>
    : <li aria-hidden className={cn(kelas, '@max-3xl/toko:hidden')}><span className={cn(dalam, LEMBUT, 'justify-end')}><b className="tk-judul tk-sedang">{h.content.title}</b></span></li>;
}
/** Barang pilihan sebagai kartu besar yang bertumpuk waktu digulir. */
const Tumpuk = ({ isi, Foto, aksi }: Pick<IsiModul, 'Foto' | 'aksi'> & { isi: IsiModul['h']['items'] }) => (
  <ol className="grid gap-(--tk-sela)">{isi.map((x, n) => { const { harga, mulai } = hargaTampil(x), foto = x.images[0]; return (
    <li key={x.id} className="sticky" style={{ top: `calc(5.75rem + ${Math.min(n, 5) * 12}px)` }}>
      <button type="button" onClick={() => aksi.barang(x)} className={cn('group grid w-full overflow-hidden rounded-(--tk-sudut) text-left transition-[scale] duration-300 ease-pegas active:scale-[0.985] @3xl/toko:min-h-[clamp(22rem,34cqw,29rem)] @3xl/toko:grid-cols-2', [KEJUT, UTAMA, LEMBUT][n % 3])}>
        <span className="order-2 grid content-between gap-6 p-[clamp(1.25rem,3.6cqw,3.25rem)] @3xl/toko:order-1"><span className="grid gap-3"><b className="tk-judul tk-besar max-w-[11ch]">{x.name}</b>{x.story && <span className="tk-ringkas line-clamp-3 max-w-[34ch]">{x.story}</span>}</span><span className="flex items-center justify-between gap-4"><span className="tk-judul tk-bagian whitespace-nowrap tabular-nums">{mulai && <span className="block pb-1 font-(family-name:--tk-huruf) text-base font-medium tracking-normal">mulai</span>}{rupiah(harga)}</span><span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-(--tk-sudut-tombol) bg-current/14 transition-[rotate] duration-500 ease-lepas pointer-fine:group-hover:rotate-90"><PlusIcon className="size-6" strokeWidth={2.6} /></span></span></span>
        <span className="relative order-1 block aspect-[5/4] overflow-hidden @3xl/toko:order-2 @3xl/toko:aspect-auto">{foto ? <Foto id={foto} besar alt="" className="absolute inset-0 size-full object-cover transition-[scale] duration-700 ease-lepas pointer-fine:group-hover:scale-106" /> : <Kosong nama={x.name} n={n} className="absolute inset-0" />}</span>
      </button>
    </li>
  ); })}</ol>
);
const Jejer = ({ isi, ...k }: Pick<IsiModul, 'h' | 'Foto' | 'aksi'> & { isi: IsiModul['h']['items'] }) => <ul className={GESER}>{isi.map((x, n) => <li key={x.id} className="w-[68%] max-w-[17.5rem] shrink-0 snap-start"><KartuBarang {...k} b={x} n={n} bentuk="besar" /></li>)}</ul>;

function Kelompok({ h, b, Foto, kelompok, pilihKelompok }: IsiModul) {
  const semua = kelompokToko(h.items);
  const ke = (k: string | null) => () => pilihKelompok(kelompok === k ? null : k);
  const fotoDari = (k: string) => h.items.find((x) => x.category === k && x.images.length)?.images[0];
  if (b.style === 'round') return (
    <Bagian {...{ h, b }}><div role="group" aria-label={b.title || 'Kelompok barang'} className={cn(GESER, 'justify-start gap-[clamp(0.75rem,2.4cqw,2.25rem)]')}><span aria-hidden className="mr-auto" />{semua.map((k, n) => {
      const foto = fotoDari(k);
      return <button key={k} type="button" aria-pressed={kelompok === k} onClick={ke(k)} className="group grid w-[clamp(5.75rem,12cqw,10rem)] shrink-0 snap-start justify-items-center gap-3 text-center leading-snug font-bold transition-[scale] duration-200 ease-pegas active:scale-95"><span className={cn('block aspect-square w-full overflow-hidden rounded-full transition-[box-shadow] group-aria-pressed:shadow-[0_0_0_4px_var(--tk-latar),0_0_0_8px_var(--tk-utama)]', n % 2 ? KEJUT : LEMBUT)}>{foto ? <Foto id={foto} alt="" className="size-full object-cover transition-[scale] duration-500 pointer-fine:group-hover:scale-108" /> : <Kosong nama={k} n={n} className="size-full" />}</span><span className="line-clamp-2">{k}</span></button>;
    })}<span aria-hidden className="ml-auto" /></div></Bagian>
  );
  if (b.style === 'tile') return (
    <Bagian {...{ h, b }}><div className="grid grid-cols-2 gap-(--tk-sela) @3xl/toko:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">{semua.map((k, n) => {
      const foto = fotoDari(k);
      return <button key={k} type="button" aria-pressed={kelompok === k} onClick={ke(k)} className={cn('group relative flex min-h-[clamp(7.5rem,14cqw,11rem)] overflow-hidden rounded-(--tk-sudut-isi) p-3.5 text-left leading-tight font-bold @md/toko:p-4 @md/toko:text-lg transition-[scale] duration-200 ease-pegas active:scale-[0.97] aria-pressed:bg-(--tk-utama) aria-pressed:text-(--tk-di-utama)', GANTI[n % 3], semua.length % 2 && n === semua.length - 1 && 'col-span-2 @3xl/toko:col-span-1')}><span className="relative z-1">{k}</span>{foto && <span className="absolute -right-[8%] -bottom-[16%] block aspect-square h-[78%] overflow-hidden rounded-full"><Foto id={foto} alt="" className="size-full object-cover transition-[scale] duration-500 pointer-fine:group-hover:scale-108" /></span>}</button>;
    })}</div></Bagian>
  );
  return <Bagian {...{ h, b }}><div role="group" aria-label={b.title || 'Kelompok barang'} className={cn(GESER, 'gap-2')}>{[null, ...semua].map((k) => <button key={k ?? ''} type="button" aria-pressed={kelompok === k} onClick={ke(k)} className={cn(TOMBOL, 'shrink-0 snap-start whitespace-nowrap aria-pressed:bg-(--tk-utama) aria-pressed:text-(--tk-di-utama)', KARTU)}>{k ?? 'Semua'}</button>)}</div></Bagian>;
}

function SemuaBarang({ h, b, Foto, aksi, kelompok, pilihKelompok }: IsiModul) {
  const [cari, aturCari] = useState('');
  const kata = cari.trim().toLowerCase();
  const isi = h.items.filter((x) => (!kelompok || x.category === kelompok) && (!kata || `${x.name} ${x.category}`.toLowerCase().includes(kata)));
  const kartu = { h, Foto, aksi };
  /* Nama buat perpindahan halus waktu disaring. Kebanyakan malah berat, jadi cuma buat daftar yang pendek. */
  const jejak = (id: string) => (h.items.length <= 24 ? { viewTransitionName: `tk-${id}` } : undefined);
  return (
    <div data-semua-barang className="scroll-mt-32">
      <Bagian {...{ h, b }} kanan={<p className="tk-ringkas text-(--tk-redup)">{isi.length} barang{kelompok ? ` di ${kelompok}` : ''}</p>}>
        {(h.items.length > 8 || kelompok) && <div className="flex flex-wrap items-center gap-3">
          {h.items.length > 8 && <label className={cn('flex min-h-14 flex-1 basis-60 items-center gap-3 rounded-(--tk-sudut-tombol) px-6 has-focus-visible:outline-3', KARTU)}><SearchIcon className="size-5 shrink-0" aria-hidden /><span className="sr-only">Cari barang</span><input type="search" value={cari} onChange={(e) => aturCari(e.target.value)} placeholder="Cari barang" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-(--tk-redup-kartu)" /></label>}
          {kelompok && <button type="button" onClick={() => pilihKelompok(null)} className={cn(TOMBOL, UTAMA)}>{kelompok}<PlusIcon aria-hidden className="rotate-45" /><span className="sr-only">, lihat semua lagi</span></button>}
        </div>}
        {!isi.length ? <p className="tk-ringkas py-6 text-(--tk-redup)">Nggak ada yang cocok. Coba kata lain, ya.</p>
          /* Satu atau dua barang ditampilkan lebar, jadi barisnya nggak kosong separuh. */
          : isi.length < 3 && !kata && !kelompok && ['grid', 'magazine', 'slide'].includes(b.style) ? <ul className={cn('tk-deret grid gap-(--tk-sela)', isi.length > 1 && 'grid-cols-2')}>{isi.map((x, n) => <li key={x.id} className="tk-muncul"><KartuBarang {...kartu} b={x} n={n} bentuk="lebar" /></li>)}</ul>
          : b.style === 'bento' ? <Bento {...kartu} isi={isi} />
          : b.style === 'list' ? <ul className="tk-deret grid gap-(--tk-sela) @4xl/toko:grid-cols-2">{isi.map((x, n) => <li key={x.id} style={jejak(x.id)} className={cn('tk-muncul', isi.length % 2 > 0 && n === isi.length - 1 && '@4xl/toko:col-span-2')}><KartuBarang {...kartu} b={x} n={n} bentuk="baris" /></li>)}</ul>
          : b.style === 'magazine' ? <ul className="tk-deret grid grid-cols-2 gap-x-(--tk-sela) gap-y-[clamp(1.75rem,3.4cqw,3rem)] @3xl/toko:grid-cols-3">{isi.map((x, n) => <li key={x.id} className={cn('tk-muncul', isi.length > 1 && '@max-3xl/toko:nth-[even]:pt-8', isi.length > 2 && '@3xl/toko:nth-[3n+2]:pt-[clamp(2.5rem,5cqw,4.5rem)]')}><KartuBarang {...kartu} b={x} n={n} bentuk="besar" /></li>)}{!kelompok && !kata && <Penutup h={h} aksi={aksi} banyak={isi.length} tiga />}</ul>
          : b.style === 'index' ? <ul className="border-b border-(--tk-tepi)">{isi.map((x, n) => <li key={x.id} style={jejak(x.id)} className="tk-muncul"><KartuBarang {...kartu} b={x} n={n} bentuk="nomor" /></li>)}</ul>
          : b.style === 'slide' ? <Jejer {...kartu} isi={isi} />
          : <ul className={PETAK}>{isi.map((x, n) => <li key={x.id} style={jejak(x.id)} className="tk-muncul"><KartuBarang {...kartu} b={x} n={n} /></li>)}{!kelompok && !kata && <Penutup h={h} aksi={aksi} banyak={isi.length} />}</ul>}
      </Bagian>
    </div>
  );
}

function Pilihan({ h, b, Foto, aksi }: IsiModul) {
  const isi = pilihanToko(h, b), kartu = { h, Foto, aksi };
  return (
    <Bagian {...{ h, b }}>
      {b.style === 'spotlight' ? <ul className="grid gap-(--tk-sela) @3xl/toko:grid-cols-2">{isi.map((x, n) => <li key={x.id} className={cn('tk-muncul', !n && isi.length > 1 && 'min-h-[21rem] @3xl/toko:row-span-3', !n && isi.length < 2 && '@3xl/toko:col-span-2')}><KartuBarang {...kartu} b={x} n={n} bentuk={n ? 'baris' : isi.length < 2 ? 'lebar' : 'penuh'} /></li>)}</ul>
        : b.style === 'bento' ? <Bento {...kartu} isi={isi} />
        : b.style === 'stack' ? <Tumpuk {...kartu} isi={isi} />
        : b.style === 'grid' ? <ul className={PETAK}>{isi.map((x, n) => <li key={x.id} className="tk-muncul"><KartuBarang {...kartu} b={x} n={n} /></li>)}</ul>
        : <Jejer {...kartu} isi={isi} />}
    </Bagian>
  );
}

/** Mozaik tiap lima foto. Kelompok terakhir yang nggak genap melebar, dihitung dari foto paling belakang. */
const AKHIR: Record<number, string[]> = { 2: ['col-span-2 row-span-2'], 3: ['col-span-2', 'col-span-2'].map((x) => `@max-3xl/toko:col-span-1 ${x}`), 4: ['col-span-2'] };
function Galeri({ h, b, Foto }: IsiModul) {
  const foto = b.images, alt = (n: number) => `${b.title || 'Foto toko'} ${n + 1}`;
  if (b.style === 'marquee') {
    const jejer = Array.from({ length: Math.max(1, Math.ceil(6 / foto.length)) }, () => foto).flat();
    return <Bagian {...{ h, b }}><div className="-mx-(--tk-tepi-layar) overflow-clip"><div className="tk-jalan" style={{ '--lama': `${jejer.length * 6}s` } as CSSProperties}>{[0, 1].map((k) => <div key={k} aria-hidden={k > 0} className="flex gap-(--tk-sela) pr-(--tk-sela)">{jejer.map((id, n) => <span key={n} className={cn('block h-[clamp(12rem,20cqw,18rem)] shrink-0 overflow-hidden rounded-(--tk-sudut-isi)', n % 2 ? 'aspect-square' : 'aspect-[4/5]', GANTI[n % 3])}><Foto id={id} besar alt={k || n >= foto.length ? '' : alt(n)} className="size-full object-cover" /></span>)}</div>)}</div></div></Bagian>;
  }
  const kelas = 'tk-muncul size-full rounded-(--tk-sudut-isi) object-cover';
  return (
    <Bagian {...{ h, b }}>
      {b.style === 'slide' ? <div className={GESER}>{foto.map((id, n) => <span key={id} className={cn('block aspect-[4/5] w-[70%] max-w-[20rem] shrink-0 snap-start overflow-hidden rounded-(--tk-sudut-isi)', GANTI[n % 3])}><Foto id={id} besar alt={alt(n)} className="size-full object-cover" /></span>)}</div>
        : b.style === 'mosaic' ? <div className="grid auto-rows-[clamp(9.5rem,17cqw,14.5rem)] grid-cols-2 gap-(--tk-sela) [grid-auto-flow:dense] @3xl/toko:grid-cols-4">{foto.map((id, n) => <Foto key={id} id={id} besar={n % 5 === 0} alt={alt(n)} className={cn(kelas, GANTI[n % 3], n % 5 === 0 && (n === foto.length - 1 && n > 0 ? 'col-span-2 @3xl/toko:col-span-4' : 'col-span-2 row-span-2'), !(foto.length % 5 === 0) && n > 0 && AKHIR[foto.length % 5]?.[foto.length - 1 - n])} />)}</div>
        : <div className={cn('grid gap-(--tk-sela)', foto.length === 1 ? 'grid-cols-1' : foto.length % 3 === 1 ? 'grid-cols-2 @3xl/toko:grid-cols-4' : 'grid-cols-2 @3xl/toko:grid-cols-3')}>{foto.map((id, n) => <Foto key={id} id={id} besar={foto.length < 3} alt={alt(n)} className={cn(kelas, GANTI[n % 3], foto.length === 1 ? 'aspect-[16/9] max-h-[34rem]' : 'aspect-square', foto.length % 2 && n === foto.length - 1 && foto.length > 1 && '@max-3xl/toko:col-span-2 @max-3xl/toko:aspect-[2/1]')} />)}</div>}
    </Bagian>
  );
}

function Cerita({ h, b, Foto, aksi }: IsiModul) {
  const foto = b.images[0] ?? (b.style === 'text' ? undefined : fotoPembuka(h, b, 3).at(-1));
  if (b.style === 'text' || !foto) return (
    <section className={cn('tk-muncul grid justify-items-start gap-6', TEPI)}>{b.title && <h2 className="font-bold text-(--tk-aksen)">{b.title}</h2>}<p className={cn('tk-baca tk-judul max-w-[26ch] whitespace-pre-line', b.text.length > 260 ? 'tk-bagian leading-snug!' : 'tk-besar leading-[1.1]!')}>{b.text.split(/(\s+)/).map((k, n, semua) => (k.trim() ? <span key={n} style={{ '--p': n / semua.length } as CSSProperties}>{k}</span> : k))}</p>{b.images[0] && <Foto id={b.images[0]} besar alt="" className="mt-4 aspect-[21/9] max-h-[30rem] w-full rounded-(--tk-sudut) object-cover" />}<TombolModul {...{ h, b, aksi }} /></section>
  );
  const isi = <>{b.title && <h2 className="tk-judul tk-bagian max-w-[14ch]">{b.title}</h2>}<p className="tk-ringkas max-w-[52ch] leading-relaxed whitespace-pre-line">{b.text}</p><TombolModul {...{ h, b, aksi }} /></>;
  if (b.style === 'overlap') return (
    <section className={cn('grid @3xl/toko:grid-cols-12 @3xl/toko:items-end', TEPI)}>
      <span className={cn('block aspect-[4/3] overflow-hidden rounded-(--tk-sudut) @3xl/toko:col-span-12 @3xl/toko:col-start-1 @3xl/toko:row-start-1 @3xl/toko:aspect-auto @3xl/toko:h-[clamp(26rem,38cqw,33rem)]', KEJUT)}><Foto id={foto} besar alt="" className="tk-dekat size-full object-cover @3xl/toko:object-[82%_50%]" /></span>
      <div className={cn('tk-muncul relative z-1 mx-3 -mt-16 grid justify-items-start gap-4 rounded-(--tk-sudut) p-[clamp(1.5rem,3.6cqw,3.25rem)] @3xl/toko:col-span-6 @3xl/toko:col-start-1 @3xl/toko:row-start-1 @3xl/toko:mx-0 @3xl/toko:mt-0 @3xl/toko:mb-(--tk-tepi-layar) @3xl/toko:ml-(--tk-tepi-layar)', KARTU)}>{isi}</div>
    </section>
  );
  return (
    <section className={cn('grid items-center gap-[clamp(1.75rem,6cqw,6rem)] @3xl/toko:grid-cols-2', TEPI)}>
      <span className={cn('block aspect-[4/3] overflow-hidden max-h-[34rem] rounded-(--tk-sudut) @3xl/toko:aspect-square', KEJUT)}><Foto id={foto} besar alt="" className="tk-dekat size-full object-cover" /></span>
      <div className="tk-muncul grid justify-items-start gap-5">{isi}</div>
    </section>
  );
}

function Pengumuman({ h, b, aksi }: IsiModul) {
  const tulis = [b.title, b.text].filter(Boolean).join('. ');
  if (b.style === 'ticker') {
    const kali = Math.max(3, Math.ceil(90 / Math.max(tulis.length, 1)));
    return <section className="mx-[calc(50%-50cqw)] overflow-clip bg-(--tk-latar) py-[clamp(0.75rem,1.6cqw,1.25rem)]"><p className="sr-only">{tulis}</p><div aria-hidden className="tk-jalan" style={{ '--lama': `${Math.max(18, tulis.length * kali * 0.22)}s` } as CSSProperties}>{[0, 1].map((k) => <span key={k} className="flex">{Array.from({ length: kali }, (_, n) => <span key={n} className="tk-judul tk-sedang flex items-center gap-[clamp(1rem,2cqw,2rem)] pr-[clamp(1rem,2cqw,2rem)] whitespace-nowrap">{tulis}<span className={cn('size-[0.6em] shrink-0 rounded-full', UTAMA)} /></span>)}</span>)}</div></section>;
  }
  const isi = <><div className="grid gap-1.5">{b.title && <b className={cn(b.style === 'card' && 'tk-judul tk-bagian')}>{b.title}</b>}{b.text && <p className={cn('whitespace-pre-line', b.style === 'card' && 'tk-ringkas')}>{b.text}</p>}</div><TombolModul {...{ h, b, aksi }} /></>;
  return b.style === 'ribbon' ? <section className={cn('flex flex-wrap items-center justify-center gap-x-6 gap-y-3 py-4 text-center font-bold', TEPI)}>{isi}</section>
    : <section className={TEPI}><div className={cn('tk-muncul flex flex-wrap items-center justify-between gap-6 rounded-(--tk-sudut) p-[clamp(1.5rem,4cqw,3.5rem)]', b.tone === 'plain' ? KEJUT : KARTU)}>{isi}</div></section>;
}

const Keunggulan = ({ h, b }: IsiModul) => (
  <Bagian {...{ h, b }}>{b.style === 'card'
    ? <ul className="tk-deret grid gap-(--tk-sela) @xl/toko:grid-cols-2 @4xl/toko:grid-cols-6">{b.items.map((x, n) => { const sisa = b.items.length % 3, akhir = n >= b.items.length - sisa; return <li key={n} className={cn('tk-muncul flex flex-col gap-[clamp(1.5rem,3cqw,3rem)] rounded-(--tk-sudut) p-[clamp(1.5rem,2.6cqw,2.5rem)]', GANTI[n % 3], akhir && sisa ? (sisa === 1 ? '@4xl/toko:col-span-6' : '@4xl/toko:col-span-3') : '@4xl/toko:col-span-2', b.items.length % 2 && n === b.items.length - 1 && '@xl/toko:col-span-2')}><span aria-hidden className={cn('grid size-12 place-items-center rounded-(--tk-sudut-tombol)', UTAMA)}><CheckIcon className="size-6" strokeWidth={3} /></span><div className="grid gap-1.5"><b className="tk-judul tk-sedang">{x.title}</b>{x.text && <p className="whitespace-pre-line">{x.text}</p>}</div></li>; })}</ul>
    : <ul className="grid gap-x-10 gap-y-6 @2xl/toko:grid-cols-2 @4xl/toko:grid-flow-col @4xl/toko:auto-cols-fr @4xl/toko:grid-cols-none">{b.items.map((x, n) => <li key={n} className="tk-muncul grid content-start gap-1.5 border-t-3 border-(--tk-aksen) pt-5"><b className="tk-judul tk-sedang">{x.title}</b>{x.text && <p className="whitespace-pre-line text-(--tk-redup)">{x.text}</p>}</li>)}</ul>}</Bagian>
);

const Langkah = ({ h, b }: IsiModul) => (
  <Bagian {...{ h, b }}>{b.style === 'card'
    ? <ol className="tk-deret grid gap-(--tk-sela) @3xl/toko:auto-cols-fr @3xl/toko:grid-flow-col">{b.items.map((x, n) => <li key={n} className={cn('tk-muncul flex gap-5 rounded-(--tk-sudut) p-[clamp(1.25rem,2.4cqw,2.25rem)] @3xl/toko:flex-col @3xl/toko:gap-[clamp(1.5rem,3cqw,3rem)]', KARTU)}><span aria-hidden className="tk-judul grid size-14 shrink-0 place-items-center rounded-(--tk-sudut-tombol) bg-(--tk-utama) text-2xl leading-none text-(--tk-di-utama)">{n + 1}</span><div className="grid content-start gap-1"><b className="tk-judul tk-sedang">{x.title}</b>{x.text && <p className="whitespace-pre-line text-(--tk-redup-kartu)">{x.text}</p>}</div></li>)}</ol>
    : <ol className="grid">{b.items.map((x, n) => <li key={n} className="tk-muncul grid grid-cols-[clamp(3rem,9cqw,8rem)_1fr] items-baseline gap-4 border-t border-(--tk-tepi) py-[clamp(1.25rem,2.6cqw,2.25rem)] last:border-b"><span aria-hidden className="tk-judul tk-bagian text-(--tk-aksen)">{n + 1}</span><div className="grid gap-1 @3xl/toko:grid-cols-2 @3xl/toko:gap-8"><b className="tk-judul tk-sedang">{x.title}</b>{x.text && <p className="max-w-[46ch] whitespace-pre-line text-(--tk-redup)">{x.text}</p>}</div></li>)}</ol>}</Bagian>
);

function Tanya({ h, b }: IsiModul) {
  const isi = <div className="grid gap-2.5">{b.items.map((x, n) => (
    <details key={n} name={b.id} className={cn('tk-lipat tk-muncul group rounded-(--tk-sudut-isi)', KARTU)}><summary className="flex min-h-18 tk-tekan list-none items-center justify-between gap-4 rounded-(--tk-sudut-isi) px-[clamp(1.25rem,2.4cqw,2rem)] py-4 text-lg leading-snug font-bold [&::-webkit-details-marker]:hidden">{x.title}<span aria-hidden className={cn('grid size-10 shrink-0 place-items-center rounded-(--tk-sudut-tombol) transition-[rotate] duration-300 ease-pegas group-open:rotate-45', LEMBUT)}><PlusIcon className="size-5" strokeWidth={2.6} /></span></summary><p className="max-w-[60ch] px-[clamp(1.25rem,2.4cqw,2rem)] pb-6 whitespace-pre-line text-(--tk-redup-kartu)">{x.text}</p></details>
  ))}</div>;
  if (b.style === 'split') return <section aria-label={b.title || undefined} className={cn('grid gap-[clamp(1.5rem,5cqw,5rem)] @4xl/toko:grid-cols-[1fr_1.35fr]', TEPI)}>{b.title && <h2 className="tk-judul tk-bagian tk-muncul max-w-[10ch]">{b.title}</h2>}{isi}</section>;
  return <Bagian {...{ h, b }}><div className="mx-auto w-full max-w-[56rem]">{isi}</div></Bagian>;
}

function Info({ h, b }: IsiModul) {
  const { hours, address } = h.content;
  const baris = [...(hours ? [['Jam buka', hours, ClockIcon] as const] : []), ...(address ? [['Alamat', address, MapPinIcon] as const] : [])];
  const besar = b.style === 'big';
  return (
    <Bagian {...{ h, b }}><dl className={cn('grid gap-(--tk-sela)', baris.length > 1 && '@2xl/toko:grid-cols-2')}>{baris.map(([nama, isi, Ikon], n) => (
      <div key={nama} className={cn('tk-muncul', b.style === 'card' ? cn('flex flex-col gap-[clamp(1.25rem,2.4cqw,2.25rem)] rounded-(--tk-sudut) p-[clamp(1.5rem,2.6cqw,2.5rem)]', GANTI[(n + 2) % 3]) : besar ? 'grid content-start gap-2 border-t-3 border-(--tk-aksen) pt-5' : 'flex gap-4')}><Ikon aria-hidden className={cn('shrink-0', b.style === 'card' ? 'size-9' : 'size-7 text-(--tk-aksen)')} /><div className="grid gap-1"><dt className="font-bold">{nama}</dt><dd className={cn('whitespace-pre-line', b.style === 'card' ? 'text-lg' : besar && 'tk-judul tk-sedang')}>{isi}</dd></div></div>
    ))}</dl></Bagian>
  );
}

const Tautan = ({ h, b, aksi }: IsiModul) => {
  const semua = h.content.links, ikon = (k: string) => (k === 'whatsapp' ? <MessageCircleIcon aria-hidden /> : <ArrowUpRightIcon aria-hidden />);
  return (
    <Bagian {...{ h, b }}>{b.style === 'tiles'
      ? <div className="grid grid-cols-2 gap-(--tk-sela) @3xl/toko:auto-cols-fr @3xl/toko:grid-flow-col">{semua.map((l, n) => <Tujuan key={l.kind} {...{ h, l, aksi }} className={cn('tk-judul tk-sedang min-h-[clamp(7.5rem,12cqw,10rem)] flex-col-reverse items-start justify-between rounded-(--tk-sudut-isi) p-[clamp(1.125rem,2cqw,1.75rem)] text-left active:scale-[0.97] pointer-fine:hover:scale-100', GANTI[n % 3], semua.length % 2 && n === semua.length - 1 && 'col-span-2 @3xl/toko:col-span-1')}><span>{namaTujuan(l.kind)}</span><span className="self-end">{ikon(l.kind)}</span></Tujuan>)}</div>
      : b.style === 'list' ? <ul className="grid">{semua.map((l) => <li key={l.kind} className="border-t border-(--tk-tepi) last:border-b"><Tujuan {...{ h, l, aksi }} className="tk-judul tk-sedang min-h-[clamp(4.5rem,8cqw,7rem)] w-full justify-between rounded-none px-1 pointer-fine:hover:scale-100">{namaTujuan(l.kind)}{ikon(l.kind)}</Tujuan></li>)}</ul>
      : <div className="flex flex-wrap justify-center gap-2.5 @max-md/toko:grid @max-md/toko:grid-cols-2 @max-md/toko:[&>a:last-child:nth-child(odd)]:col-span-2">{semua.map((l) => <Tujuan key={l.kind} {...{ h, l, aksi }} className={cn('min-h-14 px-5', KARTU)}>{ikon(l.kind)}{namaTujuan(l.kind)}</Tujuan>)}</div>}</Bagian>
  );
};

function Ajakan({ h, b, Foto, aksi }: IsiModul) {
  const foto = b.images[0], samping = b.style === 'side';
  /* Ajakan di tengah tanpa foto ditemani dua barang di pinggirnya, cuma di layar lebar. */
  const hias = samping || foto ? [] : fotoPembuka(h, b, 3).slice(-2);
  return (
    <section className={cn('relative grid items-center gap-[clamp(2rem,5cqw,5rem)]', TEPI, samping ? 'justify-items-start @3xl/toko:grid-cols-[1fr_auto] @3xl/toko:justify-items-stretch' : 'justify-items-center text-center', samping && foto && '@3xl/toko:grid-cols-2')}>
      {hias.length > 1 && hias.map((id, n) => <span key={id} aria-hidden className={cn('absolute top-1/2 hidden aspect-square w-[17cqw] max-w-[15rem] -translate-y-1/2 overflow-hidden rounded-(--tk-sudut) @4xl/toko:block', KARTU, n ? 'right-(--tk-tepi-layar) rotate-6' : 'left-(--tk-tepi-layar) -rotate-6')}><Foto id={id} alt="" className="size-full object-cover" /></span>)}
      <div className={cn('tk-muncul grid gap-5', !samping && 'justify-items-center', samping && foto && 'justify-items-start')}>{b.title && <h2 className={cn('tk-judul max-w-[12ch]', 'tk-besar')}>{b.title}</h2>}{b.text && <p className="tk-ringkas max-w-[46ch] whitespace-pre-line">{b.text}</p>}{(!samping || foto) && <TombolModul {...{ h, b, aksi }} />}</div>
      {foto ? <Foto id={foto} besar alt="" className="tk-muncul aspect-[4/3] w-full rounded-(--tk-sudut) object-cover" /> : samping && <TombolModul {...{ h, b, aksi }} />}
    </section>
  );
}

/** Satu modul satu komponen. Menambah modul: satu isi di contracts/toko.json, lalu satu baris di sini. */
export const MODUL_TOKO: Record<string, ComponentType<IsiModul>> = { banner: Banner, categories: Kelompok, products: SemuaBarang, featured: Pilihan, gallery: Galeri, story: Cerita, notice: Pengumuman, reasons: Keunggulan, steps: Langkah, faq: Tanya, info: Info, links: Tautan, cta: Ajakan };
