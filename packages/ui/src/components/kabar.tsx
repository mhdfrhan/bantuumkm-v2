'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { CheckIcon } from 'lucide-react';

type Aksi = { teks: string; jalankan: () => void };
let kini: { id: number; teks: string; aksi?: Aksi } | null = null;
const pendengar = new Set<() => void>();
const siarkan = () => pendengar.forEach((f) => f());
/** Kabar singkat setelah tindakan berhasil. `aksi` menambah satu tombol, misalnya Urungkan. */
export function kabari(teks: string, aksi?: Aksi) { kini = { id: (kini?.id ?? 0) + 1, teks, aksi }; siarkan(); }

export function TempatKabar() {
  const k = useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, () => kini, () => null);
  useEffect(() => {
    if (!k) return;
    const t = setTimeout(() => { kini = null; siarkan(); }, k.aksi ? 8000 : 3600);
    return () => clearTimeout(t);
  }, [k]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-28 z-60 grid justify-items-center lg:bottom-8">
      {k && (
        <p key={k.id} className="flex animate-lompat items-center gap-3 rounded-full bg-teks py-2.5 pr-6 pl-2.5 font-bold text-white">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-terang text-teks"><CheckIcon className="size-5" strokeWidth={3} aria-hidden /></span>{k.teks}
          {k.aksi && <button type="button" onClick={() => { const { jalankan } = k.aksi!; kini = null; siarkan(); jalankan(); }} className="pointer-events-auto -my-1 -mr-3 min-h-11 rounded-full px-4 text-terang underline underline-offset-4">{k.aksi.teks}</button>}
        </p>
      )}
    </div>
  );
}
