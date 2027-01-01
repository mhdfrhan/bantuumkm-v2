'use client';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { CheckIcon, ChevronDownIcon, SearchIcon } from 'lucide-react';
import { cn } from '@bantu/ui/lib/utils';
import { acuan, Bingkai, KOLOM, type Umum } from './isian';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

/** Pilih satu dari daftar panjang, dengan pencarian. `cari` berisi kata lain yang ikut dicocokkan. Kalau pilihannya sedikit, pakai IsianPilih. */
export function IsianCari({ name, opsi, awal = '', teksCari, ...u }: Umum & { name: string; opsi: readonly { nilai: string; teks: string; cari?: string }[]; awal?: string; teksCari: string }) {
  const id = useId();
  const [isi, aturIsi] = useState(awal);
  const [buka, aturBuka] = useState(false);
  const [cari, aturCari] = useState('');
  const [sorot, aturSorot] = useState(0);
  const daftar = useRef<HTMLUListElement>(null);
  const kata = cari.toLowerCase().split(/\s+/).filter(Boolean);
  const tampil = opsi.filter((o) => { const t = `${o.teks} ${o.cari ?? ''}`.toLowerCase(); return kata.every((k) => t.includes(k)); });
  const kini = opsi.find((o) => o.nilai === isi);
  const ganti = (b: boolean) => { aturBuka(b); if (b) { aturCari(''); aturSorot(Math.max(0, opsi.findIndex((o) => o.nilai === isi))); } };
  const pilih = (n: string) => { aturIsi(n); aturBuka(false); };
  const lihat = (n: number) => { aturSorot(n); daftar.current?.children[n]?.scrollIntoView({ block: 'nearest' }); };
  function tombol(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (tampil.length) lihat(Math.min(tampil.length - 1, Math.max(0, sorot + (e.key === 'ArrowDown' ? 1 : -1)))); }
    /* Enter di sini memilih, bukan mengirim formulirnya. */
    if (e.key === 'Enter') { e.preventDefault(); if (tampil[sorot]) pilih(tampil[sorot].nilai); }
  }
  return (
    <Bingkai {...{ id, ...u }}>
      <input type="hidden" name={name} value={isi} />
      <Popover modal open={buka} onOpenChange={ganti}>
        {/* data-kolom dipakai formulir buat memfokuskan kolom yang ditolak, karena isinya ada di input tersembunyi. */}
        <PopoverTrigger type="button" data-kolom={name} aria-haspopup="listbox" className={cn(KOLOM, 'flex cursor-pointer items-center gap-3 text-left data-[state=open]:border-hijau')} {...acuan(id, u.bantu, u.salah)} aria-label={`${u.label}, ${kini?.teks ?? 'belum dipilih'}`}>
          <span className={cn('min-w-0 flex-1', !kini && 'text-sekunder')}>{kini?.teks ?? 'Pilih dulu'}</span><ChevronDownIcon className="size-5 shrink-0 text-sekunder" aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="start" sideOffset={8} className="flex max-h-[min(26rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) flex-col gap-3 p-3" onOpenAutoFocus={() => setTimeout(() => daftar.current?.children[sorot]?.scrollIntoView({ block: 'nearest' }), 0)}>
          <div className="relative shrink-0">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-sekunder" aria-hidden />
            <input type="search" role="combobox" aria-expanded aria-controls={`${id}-daftar`} aria-activedescendant={tampil[sorot] ? `${id}-${sorot}` : undefined} aria-label={teksCari} placeholder={teksCari} autoComplete="off" value={cari} onKeyDown={tombol} onChange={(e) => { aturCari(e.target.value); aturSorot(0); daftar.current?.scrollTo({ top: 0 }); }} className="min-h-[52px] w-full rounded-full border-2 border-transparent bg-abu pr-4 pl-12 placeholder:text-sekunder focus:border-hijau" />
          </div>
          <ul ref={daftar} id={`${id}-daftar`} role="listbox" aria-label={u.label} className="grid min-h-0 auto-rows-max content-start gap-1 overflow-y-auto overscroll-contain">
            {tampil.map((o, n) => <li key={o.nilai} id={`${id}-${n}`} role="option" aria-selected={o.nilai === isi} onClick={() => pilih(o.nilai)} onPointerMove={() => { if (n !== sorot) aturSorot(n); }} className={cn('flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-2.5 font-bold', n === sorot && 'bg-abu', o.nilai === isi && 'bg-mint')}>{o.teks}{o.nilai === isi && <CheckIcon className="size-5 shrink-0 text-hijau" aria-hidden />}</li>)}
          </ul>
          {!tampil.length && <p className="px-4 pb-4 text-center text-sekunder">Nggak ketemu. Coba kata lain, ya.</p>}
        </PopoverContent>
      </Popover>
    </Bingkai>
  );
}
