import type { ReactNode } from 'react';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';

export const Daftar = ({ children, className }: { children: ReactNode; className?: string }) => (
  <ul className={cn('rounded-[2rem] bg-white p-2.5 sm:p-4', className)}>{children}</ul>
);

/* Di HP, keterangan dan lencana turun ke bawah judul dan memakai lebar penuh. Kalau tetap berdampingan dengan angkanya, tulisannya kejepit sampai lima baris. */
const SEMPIT = {
  baris: '@max-[27rem]:grid @max-[27rem]:grid-cols-[auto_minmax(0,1fr)_auto] @max-[27rem]:items-start @max-[27rem]:gap-0',
  depan: '@max-[27rem]:row-span-4 @max-[27rem]:mr-3.5',
  isi: '@max-[27rem]:contents',
  judul: '@max-[27rem]:col-start-2 @max-[27rem]:row-start-1',
  ket: '@max-[27rem]:col-start-2 @max-[27rem]:col-end-4 @max-[27rem]:row-start-2 @max-[27rem]:pt-0.5',
  kanan: '@max-[27rem]:contents @max-[27rem]:text-left @max-[27rem]:*:first:col-start-3 @max-[27rem]:*:first:row-start-1 @max-[27rem]:*:first:ml-3.5 @max-[27rem]:*:first:justify-self-end @max-[27rem]:*:not-first:col-start-2 @max-[27rem]:*:not-first:col-end-4 @max-[27rem]:*:not-first:mt-2 @max-[27rem]:*:not-first:justify-self-start',
};
/* Judul panjang memakai satu baris penuh, angkanya turun ke samping keterangan. */
const PANJANG = {
  judul: '@max-[27rem]:col-end-4',
  ket: '@max-[27rem]:col-end-3 @max-[17rem]:col-end-4',
  kanan: '@max-[27rem]:*:first:row-start-2 @max-[27rem]:*:first:pt-0.5 @max-[17rem]:*:first:row-start-3 @max-[17rem]:*:first:col-start-2 @max-[17rem]:*:first:ml-0 @max-[17rem]:*:first:justify-self-start',
};
/** Satu baris daftar. Kalau `onTekan` diisi, seluruh barisnya jadi tombol. */
export function Baris({ n = 0, depan, judul, ket, kanan, bawah, onTekan, ringkas, lebar }: { n?: number; depan?: ReactNode; judul: ReactNode; ket?: ReactNode; kanan?: ReactNode; bawah?: ReactNode; onTekan?: () => void; /** Sebaris pendek. Gambar dan batangnya disembunyikan, angka dan tandanya tetap ada. */ ringkas?: boolean; /** Judulnya panjang tapi bukan tulisan biasa. */ lebar?: boolean }) {
  if (ringkas) { depan = undefined; bawah = undefined; }
  const turun = !!ket && !!kanan, huruf = typeof judul === 'string' ? judul.length : 0;
  /* Keterangan sependek "per hari" muat di samping angkanya, jadi judulnya boleh sebaris penuh lebih awal. */
  const panjang = turun && (lebar ?? huruf > (typeof ket === 'string' && ket.length <= 12 ? 10 : 20));
  const isi = (
    <>
      {depan && <span className={cn('contents', turun && SEMPIT.depan, turun && '@max-[27rem]:block')}>{depan}</span>}
      <span className={cn('grid min-w-0 flex-1 gap-0.5', turun && SEMPIT.isi)}><b className={cn('leading-snug', turun && SEMPIT.judul, panjang && PANJANG.judul)}>{judul}</b>{ket && <span className={cn('text-base leading-snug text-sekunder', turun && SEMPIT.ket, panjang && PANJANG.ket)}>{ket}</span>}</span>
      {kanan && <span className={cn('grid shrink-0 justify-items-end gap-1 text-right tabular-nums', ringkas && !turun && 'flex max-w-[58%] flex-wrap items-center justify-end gap-x-2.5 gap-y-0.5', turun && SEMPIT.kanan, panjang && PANJANG.kanan)}>{kanan}</span>}
    </>
  );
  const kelas = cn('flex w-full items-center gap-4 rounded-3xl text-left sm:px-4', ringkas ? 'min-h-12 px-3.5 py-2' : 'p-3.5', turun && SEMPIT.baris);
  return (
    <li className={cn('@container animate-samping', ringkas ? 'not-first:border-t not-first:border-garis' : 'not-first:mt-1')} style={urut(n)}>
      {onTekan ? <button type="button" onClick={onTekan} className={cn(kelas, 'transition-[background-color,scale] duration-200 ease-pegas hover:bg-abu active:scale-[0.985]')}>{isi}</button> : <div className={kelas}>{isi}</div>}
      {bawah && <div className="px-3.5 pb-3.5 sm:px-4">{bawah}</div>}
    </li>
  );
}

const NADA = { aman: 'bg-mint', tunggu: 'bg-krem', penting: 'bg-peach', biasa: 'bg-abu' } as const;
export const Lencana = ({ nada = 'biasa', children }: { nada?: keyof typeof NADA; children: ReactNode }) => (
  <span className={cn('inline-flex min-h-7 items-center gap-1.5 rounded-lg px-2.5 text-[0.9375rem] font-bold whitespace-nowrap text-teks [&_svg]:size-4', NADA[nada])}>{children}</span>
);

/** Batang mendatar: panjangnya sebanding dengan nilai, mulai dari 0. */
export const Batang = ({ bagian, n = 0, warna = 'bg-hijau' }: { bagian: number; n?: number; warna?: string }) => (
  <span className="block h-3 overflow-hidden rounded-full bg-abu"><span className={cn('block h-full origin-left animate-panjang rounded-full transition-[width] duration-700 ease-lepas', warna)} style={{ ...urut(n), width: `${Math.max(bagian * 100, bagian > 0 ? 1.5 : 0)}%` }} /></span>
);
