import type { ReactNode } from 'react';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';

export const Daftar = ({ children, className }: { children: ReactNode; className?: string }) => (
  <ul className={cn('rounded-[2rem] bg-white p-2.5 sm:p-4', className)}>{children}</ul>
);

/** Satu baris daftar. Kalau `onTekan` diisi, seluruh barisnya jadi tombol. */
export function Baris({ n = 0, depan, judul, ket, kanan, bawah, onTekan }: { n?: number; depan?: ReactNode; judul: ReactNode; ket?: ReactNode; kanan?: ReactNode; bawah?: ReactNode; onTekan?: () => void }) {
  const isi = (
    <>
      {depan}
      <span className="grid min-w-0 flex-1 gap-0.5"><b className="leading-snug">{judul}</b>{ket && <span className="text-base leading-snug text-sekunder">{ket}</span>}</span>
      {kanan && <span className="grid shrink-0 justify-items-end gap-1 text-right tabular-nums">{kanan}</span>}
    </>
  );
  const kelas = 'flex w-full items-center gap-4 rounded-3xl p-3.5 text-left sm:px-4';
  return (
    <li className="animate-samping not-first:mt-1" style={urut(n)}>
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
  <span className="block h-3 overflow-hidden rounded-r-md bg-abu"><span className={cn('block h-full origin-left animate-panjang rounded-r-md transition-[width] duration-700 ease-lepas', warna)} style={{ ...urut(n), width: `${Math.max(bagian * 100, bagian > 0 ? 1.5 : 0)}%` }} /></span>
);
