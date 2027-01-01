'use client';
import type { ComponentProps, ReactNode } from 'react';
import { Checkbox as Dasar } from 'radix-ui';
import { cn } from '@bantu/ui/lib/utils';

/** Kotak centang. Hijaunya mengembang dari tengah, lalu centangnya tergambar. */
export function Checkbox({ className, ...props }: ComponentProps<typeof Dasar.Root>) {
  return (
    <Dasar.Root data-slot="checkbox" className={cn('group/centang relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-[10px] border-2 border-tepi-isian bg-white text-white transition-[border-color,scale] duration-200 ease-lepas after:absolute after:-inset-2 enabled:hover:border-hijau enabled:active:scale-90 disabled:cursor-default disabled:opacity-60 aria-checked:border-hijau aria-invalid:border-bahaya', className)} {...props}>
      <span aria-hidden className="absolute -inset-0.5 scale-0 rounded-[10px] bg-hijau transition-[scale] duration-300 ease-lepas group-aria-checked/centang:scale-100 group-aria-checked/centang:ease-pegas" />
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" className="relative size-[18px]">
        <path d="M5 12.5 10 17.5 19.5 7" pathLength={1} className="opacity-0 transition-[stroke-dashoffset,opacity] duration-150 ease-lepas [stroke-dasharray:1] [stroke-dashoffset:1] group-aria-checked/centang:opacity-100 group-aria-checked/centang:delay-75 group-aria-checked/centang:duration-300 group-aria-checked/centang:[stroke-dashoffset:0]" />
      </svg>
    </Dasar.Root>
  );
}

/** Satu baris yang bisa dicentang. Seluruh barisnya bisa ditekan. */
export function Centang({ nyala, onUbah, children, ket, coret, mati, className, ...props }: { nyala: boolean; onUbah: (ya: boolean) => void; children: ReactNode; ket?: ReactNode; coret?: boolean; mati?: boolean; className?: string } & Omit<ComponentProps<typeof Checkbox>, 'checked' | 'onCheckedChange' | 'children' | 'disabled' | 'className'>) {
  return (
    <label className={cn('flex min-h-14 items-center gap-4 rounded-2xl bg-abu px-4 py-3 transition-[background-color,scale] duration-300 ease-lepas has-aria-checked:bg-mint', !mati && 'cursor-pointer active:scale-[0.985]', ket && 'items-start', className)}>
      <Checkbox checked={nyala} disabled={mati} onCheckedChange={(v) => onUbah(v === true)} {...props} />
      <span className="min-w-0 flex-1"><b className={cn('bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_2px] bg-[position:0_55%] bg-no-repeat transition-[background-size,color] duration-300 ease-lepas', coret && nyala && 'bg-[length:100%_2px] text-sekunder')}>{children}</b>{ket && <span className="block pt-0.5">{ket}</span>}</span>
    </label>
  );
}
