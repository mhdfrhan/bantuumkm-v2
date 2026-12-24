'use client';
import type { ReactNode } from 'react';
import { SearchIcon } from 'lucide-react';
import { cn } from '@bantu/ui/lib/utils';

const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
const tgl = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });
const tglPanjang = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
export const formatJam = (w: string) => jam.format(new Date(w));
export const formatTanggal = (w: string) => tgl.format(new Date(w));
export const formatPanjang = (w: string) => tglPanjang.format(new Date(w));
const hariKe = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
export function kapan(w: string): string {
  const d = new Date(w);
  const beda = hariKe(new Date()) - hariKe(d);
  const jam = formatJam(w);
  return beda === 0 ? `Hari ini ${jam}` : beda === 1 ? `Kemarin ${jam}` : beda === -1 ? `Besok ${jam}` : `${formatTanggal(w)} ${jam}`;
}

export const Cari = ({ nilai, onUbah, teks, className }: { nilai: string; onUbah: (t: string) => void; teks: string; className?: string }) => (
  <div className={cn('relative min-w-0 flex-1 basis-44', className)}>
    <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-sekunder" aria-hidden />
    <input type="search" aria-label={teks} placeholder={teks} value={nilai} onChange={(e) => onUbah(e.target.value)} className="min-h-[52px] w-full rounded-full border-2 border-transparent bg-white pr-4 pl-12 placeholder:text-sekunder focus:border-hijau" />
  </div>
);
/** Satu baris berisi pencarian dan tombol utama halaman. */
export const Bilah = ({ children }: { children: ReactNode }) => <div className="mb-4 flex flex-wrap items-center gap-3">{children}</div>;

/** "Rp12.000" atau "12000" jadi "12000". */
export const angkaSaja = (t: string) => t.replace(/[^\d]/g, '');
/** "2,5" jadi "2.5". */
export const desimal = (t: string) => t.replace(',', '.').replace(/\s/g, '');
