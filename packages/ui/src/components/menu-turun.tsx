'use client';
import { useRef, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './dropdown-menu';

export interface IsiMenu { judul: string; ket?: string; Ikon?: LucideIcon; /** Tanda kecil di ujung kanan, misalnya paketnya. */ kanan?: ReactNode; onPilih: () => void }
/** Menu pendek yang turun dari tombolnya, buat memilih satu dari beberapa tindakan. `children` satu tombol. */
export function MenuTurun({ isi, children }: { isi: IsiMenu[]; children: ReactNode }) {
  const tombol = useRef<HTMLButtonElement>(null);
  const [sisi, aturSisi] = useState<'start' | 'end'>('start');
  /* Tombol di separuh kanan layar, menunya rata kanan. Kalau nggak, menunya kegeser dan tumbuh dari titik yang salah. */
  const ukur = () => { const k = tombol.current?.getBoundingClientRect(); if (k) aturSisi(k.left + k.width / 2 > document.documentElement.clientWidth / 2 ? 'end' : 'start'); };
  return (
    <DropdownMenu onOpenChange={(b) => { if (b) ukur(); }}>
      <DropdownMenuTrigger ref={tombol} asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={sisi} className="w-[min(21rem,calc(100vw-2rem))]">
        {isi.map(({ judul, ket, Ikon, kanan, onPilih }) => (
          <DropdownMenuItem key={judul} onSelect={onPilih} className="py-3">
            {Ikon && <Ikon aria-hidden />}
            <span className="grid min-w-0 flex-1 leading-snug">{judul}{ket && <span className="text-[0.9375rem] font-medium text-sekunder">{ket}</span>}</span>
            {kanan}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
