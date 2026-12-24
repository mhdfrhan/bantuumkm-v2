import type { CSSProperties } from 'react';
import { cn } from '@bantu/ui/lib/utils';

export const urut = (i: number) => ({ '--i': i }) as CSSProperties;

/** Judul yang katanya naik satu per satu. Tanda | berarti baris baru di layar lebar. */
export function Judul({ teks, id, tingkat: T = 'h2', className }: { teks: string; id: string; tingkat?: 'h1' | 'h2'; className?: string }) {
  return (
    <T id={id} className={cn('judul', className)} {...(T === 'h2' && { 'data-tampak': '' })}>
      {teks.split(' ').map((k, i) => (k === '|' ? <br key={i} className="lebar" /> : <span key={i}><span className="kata"><span style={urut(i)}>{k}</span></span>{' '}</span>))}
    </T>
  );
}
