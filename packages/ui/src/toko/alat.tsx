import type { ComponentType, ReactNode } from 'react';
import { ArrowRightIcon, PlusIcon } from 'lucide-react';
import { adaBarang, bukaTautan, hargaTampil, namaTujuan, tautanBarang } from '../../../data/src/toko';
import type { BarangTampil, BlokToko, HalamanToko, TautanToko } from '../../../data/src/tipe';
import { rupiah } from '../gerak';
import { cn } from '../lib/utils';

/** Cara mengambil fotonya beda di halaman pembeli, pengaturan, dan admin, jadi komponennya dititipkan dari luar. */
export type FotoToko = ComponentType<{ id: string; besar?: boolean; alt: string; segera?: boolean; className?: string }>;
export type AksiToko = { barang(b: BarangTampil): void; /** Kosong berarti chatnya nggak dibuka. */ chat?(): void; /** Tombol yang membawa keluar ditekan. */ tekan(tujuan: string): void };
export type IsiModul = { h: HalamanToko; b: BlokToko; Foto: FotoToko; aksi: AksiToko; kelompok: string | null; pilihKelompok(k: string | null): void; /** Bagian pembuka yang kepala tokonya mengambang di atasnya. */ paling?: boolean };

export const TOMBOL = 'inline-flex min-h-12 max-w-full items-center justify-center gap-2 rounded-(--tk-sudut-tombol) px-6 py-2.5 text-center leading-snug font-bold transition-[scale,filter] duration-200 ease-pegas active:scale-95 disabled:opacity-50 pointer-fine:hover:scale-103 [&_svg]:size-5 [&_svg]:shrink-0';
export const UTAMA = 'bg-(--tk-utama) text-(--tk-di-utama)';
export const LEMBUT = 'bg-(--tk-lembut) text-(--tk-di-lembut)';
export const KARTU = 'bg-(--tk-kartu) text-(--tk-di-kartu)';
export const KEJUT = 'bg-(--tk-kejut) text-(--tk-di-kejut)';
export const TEPI = 'px-(--tk-tepi-layar)';
/** Jejeran yang digeser ke samping. Pinggirnya ikut lebar layar, jadi kelihatan kalau masih ada lanjutannya. */
export const GESER = '-mx-(--tk-tepi-layar) flex snap-x snap-mandatory scroll-px-(--tk-tepi-layar) gap-(--tk-sela) overflow-x-auto overscroll-x-contain px-(--tk-tepi-layar) pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
const gulirKe = (dari: HTMLElement) => dari.closest('[data-toko]')?.querySelector('[data-semua-barang]')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
export { gulirKe };
const tengahDi = (h: HalamanToko) => ['center', 'floating'].includes(h.content.theme.header);

export function Bagian({ h, b, children, className }: { h: HalamanToko; b: BlokToko; children: ReactNode; className?: string }) {
  const tengah = tengahDi(h);
  return (
    <section aria-label={b.title || undefined} className={cn('grid gap-[clamp(1.5rem,3cqw,3rem)]', TEPI, className)}>
      {(b.title || b.text) && <div className={cn('tk-muncul grid gap-3', tengah && 'justify-items-center text-center')}>{b.title && <h2 className="tk-judul tk-bagian max-w-[18ch]">{b.title}</h2>}{b.text && <p className="tk-ringkas max-w-[52ch] whitespace-pre-line text-(--tk-redup)">{b.text}</p>}</div>}
      {children}
    </section>
  );
}
/** Yang belum ada fotonya tetap punya wajah: huruf depan besar di alas warna. */
export const Kosong = ({ nama, n = 0, className }: { nama: string; n?: number; className?: string }) => <span aria-hidden className={cn('grid place-items-center overflow-hidden', n % 2 ? KEJUT : LEMBUT, className)}><span className="tk-judul text-[clamp(3rem,14cqw,7rem)] leading-none opacity-90">{nama.trim()[0]?.toUpperCase()}</span></span>;

export const Tujuan = ({ h, l, aksi, pesan, barang, className, children }: { h: HalamanToko; l: TautanToko; aksi: AksiToko; pesan?: string; barang?: BarangTampil; className?: string; children?: ReactNode }) => (
  <a href={bukaTautan(l, pesan ?? `Halo ${h.content.title}, aku mau tanya${barang ? ` ${barang.name}` : ''}.`)} target="_blank" rel="noopener noreferrer nofollow" onClick={() => aksi.tekan(l.kind)} className={cn(TOMBOL, className)}>{children ?? namaTujuan(l.kind)}</a>
);

/** Tombol sebuah modul. Kalau tujuannya lagi nggak ada, tombolnya ikut hilang, bukan jadi tombol mati. */
export function TombolModul({ h, b, aksi, className = UTAMA }: { h: HalamanToko; b: BlokToko; aksi: AksiToko; className?: string }) {
  if (!b.button) return null;
  const kelas = cn(TOMBOL, 'group min-h-14 pr-2 pl-7 text-lg', className), isi = <>{b.button}<span aria-hidden className="ml-1 grid size-10 place-items-center rounded-[inherit] bg-current/15"><ArrowRightIcon className="transition-[translate] duration-200 group-hover:translate-x-0.5" /></span></>;
  if (b.button_to === 'products') return h.items.length ? <button type="button" className={kelas} onClick={(e) => gulirKe(e.currentTarget)}>{isi}</button> : null;
  if (b.button_to === 'chat') return aksi.chat ? <button type="button" className={kelas} onClick={aksi.chat}>{isi}</button> : null;
  const l = tautanBarang(h).find((x) => x.kind === b.button_to);
  return l ? <Tujuan h={h} l={l} aksi={aksi} className={kelas}>{isi}</Tujuan> : null;
}

export function Harga({ b, className }: { b: BarangTampil; className?: string }) {
  const { harga, mulai } = hargaTampil(b);
  return <span className={cn('block font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums', className)}>{mulai && <span className="text-[0.9375rem] font-medium tracking-normal opacity-80">mulai </span>}{rupiah(harga)}</span>;
}
const Habis = () => <span className="absolute top-3 left-3 rounded-full bg-black/80 px-3 py-1 text-[0.9375rem] font-bold text-white">Habis</span>;
const Tambah = ({ className }: { className?: string }) => <span aria-hidden className={cn('grid size-11 shrink-0 place-items-center rounded-(--tk-sudut-tombol) transition-[rotate,scale] duration-300 ease-pegas pointer-fine:group-hover:scale-108 pointer-fine:group-hover:rotate-90', UTAMA, className)}><PlusIcon className="size-5" strokeWidth={2.6} /></span>;

type Bentuk = 'petak' | 'baris' | 'besar' | 'lebar' | 'penuh';
/** Satu barang. Bentuknya ikut pilihan kartu toko. `baris` memanjang, `penuh` mengisi tinggi tempatnya di susunan bento. */
export function KartuBarang({ h, b, Foto, aksi, bentuk = 'petak', n = 0 }: { h: HalamanToko; b: BarangTampil; Foto: FotoToko; aksi: AksiToko; bentuk?: Bentuk; /** Urutannya, buat warna alas yang bergantian. */ n?: number }) {
  const kartu = h.content.theme.product_card, habis = !adaBarang(b), foto = b.images[0], besar = bentuk !== 'petak' && bentuk !== 'baris';
  const dasar = 'group w-full text-left transition-[scale] duration-200 ease-pegas active:scale-[0.98]';
  const gambar = (kelas: string) => (
    <span className={cn('relative block overflow-hidden', kelas)}>
      {foto ? <Foto id={foto} besar={besar} alt="" className={cn('absolute inset-0 size-full object-cover transition-[scale] duration-700 ease-lepas pointer-fine:group-hover:scale-106', habis && 'opacity-55')} /> : <Kosong nama={b.name} n={n} className="absolute inset-0" />}
      {habis && <Habis />}
    </span>
  );
  if (bentuk === 'baris') return (
    <button type="button" onClick={() => aksi.barang(b)} className={cn(dasar, 'flex items-center gap-4 rounded-(--tk-sudut-isi) p-2.5 pr-4', KARTU, kartu === 'raised' && 'shadow-[0_10px_30px_rgb(0_0_0/0.06)]')}>
      {gambar(cn('size-[clamp(6rem,11cqw,8.5rem)] shrink-0 rounded-(--tk-sudut-kecil)', n % 2 ? KEJUT : LEMBUT))}
      <span className="grid min-w-0 flex-1 gap-1"><b className="line-clamp-2 text-lg leading-snug">{b.name}</b>{b.story && <span className="line-clamp-2 text-base leading-snug text-(--tk-redup-kartu)">{b.story}</span>}<Harga b={b} className="pt-0.5 text-lg" /></span>
      <Tambah className="max-[22rem]:hidden" />
    </button>
  );
  const potongan = bentuk === 'penuh' ? 'h-full min-h-[15rem]' : bentuk === 'lebar' ? 'aspect-[4/3] @3xl/toko:aspect-[21/10]' : besar ? 'aspect-[4/5]' : 'aspect-square';
  if (kartu === 'overlay' || (bentuk === 'penuh' && foto)) return (
    <button type="button" onClick={() => aksi.barang(b)} className={cn(dasar, 'relative block h-full overflow-hidden rounded-(--tk-sudut-isi)', n % 2 ? KEJUT : LEMBUT)}>
      {gambar(cn(potongan, bentuk === 'petak' && 'aspect-[4/5]'))}
      <span className="absolute inset-x-0 bottom-0 flex items-end gap-3 bg-linear-to-t from-black/85 via-black/55 to-transparent px-4 pt-20 pb-4 text-white @3xl/toko:px-5 @3xl/toko:pb-5"><span className="grid min-w-0 flex-1 gap-0.5"><b className={cn('line-clamp-2 leading-snug', besar && (bentuk === 'penuh' && n > 0 ? '@3xl/toko:text-xl' : 'text-xl @3xl/toko:text-2xl'))}>{b.name}</b><Harga b={b} /></span><Tambah className={cn(!besar && '@max-3xl/toko:hidden', bentuk === 'penuh' && n > 0 && '@max-3xl/toko:hidden')} /></span>
    </button>
  );
  const timbul = kartu === 'raised', warna = kartu === 'tint' ? (n % 3 === 1 ? KEJUT : n % 3 === 2 ? KARTU : LEMBUT) : KARTU;
  const tulisan = (
    <span className="flex items-end gap-2"><span className="grid min-w-0 flex-1 gap-0.5"><b className={cn('line-clamp-2 leading-snug', besar && 'text-xl @3xl/toko:text-2xl')}>{b.name}</b>{besar && b.story && <span className="line-clamp-2 opacity-80">{b.story}</span>}<Harga b={b} className={besar ? 'text-xl' : undefined} /></span><Tambah className={cn(!besar && '@max-md/toko:hidden')} /></span>
  );
  /* Foto dan tulisannya jadi satu bidang warna, warnanya bergantian. */
  if (kartu === 'tint' || timbul) return (
    <button type="button" onClick={() => aksi.barang(b)} className={cn(dasar, 'flex h-full flex-col overflow-hidden rounded-(--tk-sudut-isi) p-2', warna, timbul && 'shadow-[0_10px_30px_rgb(0_0_0/0.06)]')}>
      {gambar(cn('w-full rounded-[calc(var(--tk-sudut-isi)-6px)]', potongan, bentuk === 'penuh' && 'flex-1', timbul && LEMBUT))}
      <span className="mt-auto block px-2.5 pt-3 pb-2.5">{tulisan}</span>
    </button>
  );
  return (
    <button type="button" onClick={() => aksi.barang(b)} className={cn(dasar, 'flex h-full flex-col')}>
      {gambar(cn('w-full rounded-(--tk-sudut-isi)', potongan, warna, bentuk === 'penuh' && 'flex-1'))}
      <span className="block px-1 pt-3.5">{tulisan}</span>
    </button>
  );
}
