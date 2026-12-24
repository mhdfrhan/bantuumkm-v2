'use client';
import { useState } from 'react';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';

export type TitikTren = { label: string; panjang: string; nilai: number };

/** Grafik batang satu rangkaian. Batang tertinggi diberi angka, sisanya muncul saat disentuh, diarahkan, atau difokus. */
export function Tren({ judul, titik }: { judul: string; titik: TitikTren[] }) {
  const atas = Math.max(...titik.map((t) => t.nilai), 1);
  const puncak = titik.findIndex((t) => t.nilai === atas);
  const [dipilih, pilih] = useState<number | null>(null);
  const kini = dipilih ?? puncak;
  return (
    <figure className="flex h-full flex-1 flex-col" onPointerLeave={() => pilih(null)}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="text-xl font-extrabold tracking-[-0.03em]">{judul}</span>
        <span className="text-base text-sekunder tabular-nums" aria-hidden>{titik[kini] ? <>{titik[kini].panjang} <b className="text-teks">{rupiah(titik[kini].nilai)}</b></> : 'Belum ada jualan'}</span>
      </figcaption>
      <ul className="mt-6 flex min-h-52 flex-1 items-stretch gap-0.5 border-b-2 border-garis">
        {titik.map((t, i) => (
          <li key={t.label} className="min-w-0 flex-1">
            <button type="button" aria-label={`${t.panjang}, ${rupiah(t.nilai)}`} onPointerEnter={() => pilih(i)} onFocus={() => pilih(i)} onBlur={() => pilih(null)} onClick={() => pilih(i)} className="flex h-full w-full items-end justify-center rounded-t-xl px-[6%] focus-visible:-outline-offset-3">
              <span style={{ ...urut(i), height: `${(t.nilai / atas) * 100}%` }} className={cn('block w-full max-w-14 origin-bottom animate-tumbuh rounded-t-lg transition-[height,background-color] duration-500 ease-lepas', i === kini ? 'bg-hijau' : 'bg-[#9fbcac]')} />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-0.5 pt-2" aria-hidden>{titik.map((t, i) => <span key={t.label} className={cn('min-w-0 flex-1 text-center text-[0.9375rem] whitespace-nowrap', i === kini ? 'font-bold text-teks' : 'text-sekunder')}>{t.label}</span>)}</div>
    </figure>
  );
}
