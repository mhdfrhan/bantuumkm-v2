'use client';
import type { CSSProperties } from 'react';
import { cn } from '@bantu/ui/lib/utils';
import { Angka, rupiah } from '@bantu/ui/gerak';

/** Angka uang yang besar. Hurufnya mengecil sendiri mengikuti lebar tempatnya, jadi ratusan juta pun tetap satu baris. */
export function UangBesar({ nilai, paling = 4.25, className }: { nilai: number; /** Ukuran huruf paling besar, dalam rem. */ paling?: number; className?: string }) {
  const lebar = rupiah(nilai).length * 0.58;
  return <span className="@container block"><span className={cn('block leading-[1.12] font-extrabold tracking-[-0.055em] whitespace-nowrap tabular-nums', className)} style={{ fontSize: `min(${paling}rem, ${(100 / lebar).toFixed(2)}cqi)` } as CSSProperties}><Angka nilai={nilai} /></span></span>;
}
