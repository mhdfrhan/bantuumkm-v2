'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { CheckIcon, TriangleAlertIcon } from 'lucide-react';
import { cn } from '@bantu/ui/lib/utils';

type Aksi = { teks: string; jalankan: () => void };
let kini: { id: number; teks: string; aksi?: Aksi; awas?: boolean } | null = null;
const pendengar = new Set<() => void>();
const siarkan = () => pendengar.forEach((f) => f());
/** Kabar singkat setelah tindakan berhasil, di atas layar supaya tidak menutup tombol. Sama dengan di aplikasi HP. `aksi` menambah satu tombol, misalnya Urungkan. */
export function kabari(teks: string, aksi?: Aksi) { kini = { id: (kini?.id ?? 0) + 1, teks, aksi }; siarkan(); }
/** Buat yang gagal atau perlu dibetulin, jadi tandanya bukan centang. */
export function ingatkan(teks: string) { kini = { id: (kini?.id ?? 0) + 1, teks, awas: true }; siarkan(); }

/** `bawah` buat halaman yang judulnya di atas, supaya nggak ketutup. */
export function TempatKabar({ bawah }: { bawah?: boolean } = {}) {
  const k = useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, () => kini, () => null);
  useEffect(() => {
    if (!k) return;
    const t = setTimeout(() => { kini = null; siarkan(); }, k.aksi ? 8000 : k.awas ? 5000 : 3600);
    return () => clearTimeout(t);
  }, [k]);
  return (
    <div role="status" className={cn('pointer-events-none fixed inset-x-4 z-60 grid justify-items-center', bawah ? 'bottom-[calc(6.5rem+env(safe-area-inset-bottom))]' : 'top-[max(0.75rem,env(safe-area-inset-top))]')}>
      {k && (
        <p key={k.id} className="flex max-w-full animate-lompat items-center gap-3 rounded-[1.75rem] bg-teks py-2.5 pr-6 pl-2.5 font-bold text-white">
          <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', k.awas ? 'bg-peach text-bahaya' : 'bg-terang text-teks')}>{k.awas ? <TriangleAlertIcon className="size-5" strokeWidth={2.6} aria-hidden /> : <CheckIcon className="size-5" strokeWidth={3} aria-hidden />}</span><span className="min-w-0">{k.teks}</span>
          {k.aksi && <button type="button" onClick={() => { const { jalankan } = k.aksi!; kini = null; siarkan(); jalankan(); }} className="pointer-events-auto -my-1 -mr-3 min-h-11 rounded-full px-4 text-terang underline underline-offset-4">{k.aksi.teks}</button>}
        </p>
      )}
    </div>
  );
}
