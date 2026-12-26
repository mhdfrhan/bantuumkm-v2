'use client';
import { useSyncExternalStore, type ReactNode } from 'react';
import { AlignJustifyIcon, LayoutListIcon } from 'lucide-react';
import { cn } from '@bantu/ui/lib/utils';

export type Tampilan = 'detail' | 'ringkas';
const KUNCI = 'bantuumkm-tampilan-';
const pendengar = new Set<() => void>();
/* Kalau penyimpanan browser dimatikan, pilihannya tetap berlaku selama halamannya terbuka. */
const sementara = new Map<string, Tampilan>();
function baca(halaman: string): Tampilan {
  const s = sementara.get(halaman);
  if (s) return s;
  try { return localStorage.getItem(KUNCI + halaman) === 'ringkas' ? 'ringkas' : 'detail'; } catch { return 'detail'; }
}
function dengar(f: () => void) {
  pendengar.add(f); window.addEventListener('storage', f);
  return () => { pendengar.delete(f); window.removeEventListener('storage', f); };
}

/** Pilihan detail atau ringkas milik satu halaman. Diingat di perangkat ini, jadi nggak balik ke bawaan waktu dimuat ulang. */
export function useTampilan(halaman: string) {
  const nilai = useSyncExternalStore(dengar, () => baca(halaman), () => 'detail' as const);
  const atur = (t: Tampilan) => {
    try { localStorage.setItem(KUNCI + halaman, t); sementara.delete(halaman); } catch { sementara.set(halaman, t); }
    pendengar.forEach((f) => f());
  };
  return { nilai, atur, ringkas: nilai === 'ringkas' };
}

const OPSI = [['detail', 'Detail', LayoutListIcon], ['ringkas', 'Ringkas', AlignJustifyIcon]] as const;
/** Dua tombol pengganti tampilan. Tempatnya di `KepalaDaftar`, jangan digabung dengan pencarian dan saringan. */
export const PilihTampilan = ({ dari, className }: { dari: ReturnType<typeof useTampilan>; className?: string }) => (
  <div role="group" aria-label="Tampilan" className={cn('flex shrink-0 gap-1 rounded-full bg-white p-1 max-sm:grow-0!', className)}>
    {OPSI.map(([nilai, teks, I]) => (
      <button key={nilai} type="button" title={teks} aria-label={`Tampilan ${teks.toLowerCase()}`} aria-pressed={dari.nilai === nilai} onClick={() => dari.atur(nilai)} className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 font-bold transition-[background-color,color,scale] duration-150 ease-pegas active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white sm:px-4">
        <I className="size-5" aria-hidden /><span className="max-sm:hidden">{teks}</span>
      </button>
    ))}
  </div>
);
/** Baris di atas daftar: jumlah isinya di kiri, pilihan tampilan di kanan. */
export const KepalaDaftar = ({ dari, children }: { dari: ReturnType<typeof useTampilan>; children: ReactNode }) => (
  <div className="flex items-end justify-between gap-4 pt-1 pb-3 pl-3"><div className="min-w-0 pb-2">{children}</div><PilihTampilan dari={dari} /></div>
);
