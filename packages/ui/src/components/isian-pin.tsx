'use client';
import { useId, useRef } from 'react';
import { DeleteIcon } from 'lucide-react';
import { cn } from '@bantu/ui/lib/utils';

/**
 * PIN angka dengan papan tombol sendiri, jadi papan ketik HP nggak nutupin layar. Papan ketik laptop tetap jalan.
 * Begitu angkanya lengkap, `onLengkap` langsung dipanggil.
 */
export function IsianPin({ label, ket, nilai, onUbah, onLengkap, salah, sibuk, panjang = 6 }: { label: string; ket?: string; nilai: string; onUbah: (n: string) => void; onLengkap: (n: string) => void; salah?: string; sibuk?: boolean; panjang?: number }) {
  const id = useId();
  const kolom = useRef<HTMLInputElement>(null);
  const isi = (n: string) => {
    if (sibuk) return;
    const baru = n.replace(/\D/g, '').slice(0, panjang);
    if (baru === nilai) return;
    onUbah(baru);
    if (baru.length === panjang) onLengkap(baru);
  };
  const tombol = 'grid min-h-16 cursor-pointer touch-manipulation place-items-center rounded-3xl text-2xl font-extrabold transition-[scale,background-color] duration-150 ease-pegas active:scale-92 disabled:cursor-default disabled:opacity-45 max-sm:min-h-14';
  return (
    <div className="grid justify-items-center gap-6">
      <div className="text-center"><label htmlFor={id} className="text-xl font-extrabold tracking-[-0.03em]">{label}</label>{ket && <p id={`${id}-ket`} className="pt-1 text-sekunder">{ket}</p>}</div>
      <div className="relative">
        <input ref={kolom} id={id} type="password" inputMode="none" autoComplete="off" autoFocus data-1p-ignore data-lpignore="true" value={nilai} onChange={(e) => isi(e.target.value)} aria-invalid={!!salah} aria-describedby={`${ket ? `${id}-ket ` : ''}${id}-salah`} className="peer absolute inset-0 size-full cursor-default opacity-0" />
        <div key={salah ? `s${salah}` : 'biasa'} aria-hidden className={cn('flex gap-3 rounded-2xl p-3 peer-focus-visible:outline-3 peer-focus-visible:outline-teks', salah && 'animate-goyang')}>
          {Array.from({ length: panjang }, (_, n) => <span key={n} className={cn('size-5 rounded-full transition-[scale,background-color] duration-200 ease-pegas', n < nilai.length ? 'scale-115 bg-hijau' : salah ? 'bg-peach' : 'bg-[#d5ddd8]', sibuk && 'animate-denyut')} />)}
        </div>
      </div>
      <p id={`${id}-salah`} role="alert" className="-mt-3 text-center font-bold text-bahaya empty:hidden">{salah}</p>
      <div className="grid w-full max-w-[19rem] grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'hapus'].map((t) => t === '' ? <span key="kosong" />
          : t === 'hapus' ? <button key={t} type="button" aria-label="Hapus satu angka" disabled={sibuk || !nilai} onClick={() => { isi(nilai.slice(0, -1)); kolom.current?.focus(); }} className={tombol}><DeleteIcon className="size-7" aria-hidden /></button>
            : <button key={t} type="button" disabled={sibuk} onClick={() => { isi(nilai + t); kolom.current?.focus(); }} className={cn(tombol, 'bg-abu hover:bg-mint')}>{t}</button>)}
      </div>
    </div>
  );
}
