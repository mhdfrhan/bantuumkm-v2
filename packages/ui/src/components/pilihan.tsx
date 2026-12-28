import type { ReactNode } from 'react';
import { cn } from '@bantu/ui/lib/utils';

export type Opsi<T extends string> = { nilai: T; teks: string };

/** Susunan buat empat atau lima pilihan, supaya nggak ada yang turun sendirian: dua-dua, atau tiga lalu dua. */
export const petakPilihan = (banyak: number) => (banyak === 5 ? 'grid-cols-6 [&>label]:col-span-2 [&>label:nth-last-of-type(-n+2)]:col-span-3' : banyak % 2 ? 'grid-cols-3' : 'grid-cols-2');

/** Pilihan satu dari beberapa. Isinya radio asli, jadi tombol panah dan pembaca layar tetap jalan. */
export function Pilihan<T extends string>({
  nama, label, opsi, nilai, onUbah, labelTersembunyi, alas = 'abu', disabled, className, kelasOpsi,
}: {
  nama: string; label: ReactNode; opsi: readonly Opsi<T>[]; nilai: T; onUbah: (nilai: T) => void;
  labelTersembunyi?: boolean; alas?: 'abu' | 'putih'; disabled?: boolean; className?: string; kelasOpsi?: string;
}) {
  return (
    <fieldset disabled={disabled} className={cn('relative grid min-w-0 gap-2', className)}>
      <legend className={labelTersembunyi ? 'sr-only' : 'pb-2.5 font-bold'}>{label}</legend>
      {opsi.map((o) => (
        <label key={o.nilai} className="relative block">
          <input
            type="radio" name={nama} value={o.nilai} checked={o.nilai === nilai} onChange={() => onUbah(o.nilai)}
            className="peer absolute inset-0 z-1 size-full cursor-pointer opacity-0 disabled:cursor-default"
          />
          <span
            className={cn(
              'grid min-h-[50px] place-items-center rounded-2xl px-2 py-1 text-center font-bold whitespace-nowrap transition-[scale,background-color,color] duration-200 ease-pegas',
              'peer-checked:bg-hijau peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-teks peer-active:scale-93 pointer-fine:peer-enabled:peer-hover:scale-103 forced-colors:peer-checked:outline-3',
              alas === 'abu' ? 'bg-abu' : 'bg-white', kelasOpsi,
            )}
          >
            {o.teks}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
