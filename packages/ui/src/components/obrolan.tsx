'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react';
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './button';

/** Satu balon obrolan. Muncul dari ujung yang dekat pengirimnya. `alas` buat balon kami: putih di atas latar abu, abu di atas putih. */
export const Gelembung = ({ dari, alas = 'bg-abu', className, children, ...sisa }: { dari: 'kami' | 'kamu'; alas?: string; className?: string; role?: 'alert' | 'status'; children: ReactNode }) => (
  <div {...sisa} className={cn('w-fit max-w-[88%] animate-lompat rounded-3xl px-5 py-3.5 [overflow-wrap:anywhere]', dari === 'kamu' ? 'ml-auto origin-bottom-right rounded-br-lg bg-hijau text-white' : `mr-auto origin-bottom-left rounded-bl-lg ${alas}`, className)}>{children}</div>
);

/** Tanda AI lagi kerja. Tulisannya berganti kalau nunggunya lama, dan berhenti di yang terakhir. */
export function Mikir({ tahap, alas }: { tahap: readonly string[]; alas?: string }) {
  const [n, aturN] = useState(0);
  useEffect(() => { if (n >= tahap.length - 1) return; const t = setTimeout(() => aturN(n + 1), n ? 4500 : 1500); return () => clearTimeout(t); }, [n, tahap.length]);
  return (
    <Gelembung dari="kami" alas={alas} role="status" className="flex items-center gap-3">
      <span className="flex gap-1.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="size-2.5 animate-denyut rounded-full bg-hijau" style={{ animationDelay: `${i * 180}ms` }} />)}</span>
      <span key={n} className="animate-naik">{tahap[n]}</span>
    </Gelembung>
  );
}

const penggulung = (e: HTMLElement | null) => { let p = e?.parentElement ?? null; while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement; return p; };
/**
 * Taruh paling bawah di dalam obrolan. Tiap `kunci` berubah, layarnya ikut turun ke sini.
 * Yang lagi baca pesan lama di atas nggak ditarik turun, kecuali pesan barunya kirimannya sendiri. Gantinya muncul tombol "Pesan baru".
 */
export function UjungObrolan({ kunci, milikku = true }: { kunci: string; milikku?: boolean }) {
  const ujung = useRef<HTMLDivElement>(null);
  const awal = useRef(true), dibawah = useRef(true);
  const [baru, aturBaru] = useState(false);
  const turun = (langsung?: boolean) => { const p = penggulung(ujung.current); dibawah.current = true; aturBaru(false); p?.scrollTo({ top: p.scrollHeight, behavior: langsung || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  useEffect(() => {
    const p = penggulung(ujung.current);
    if (!p) return;
    let lama = p.scrollTop;
    /* Gerakan turun yang belum selesai nggak dihitung sebagai naik. */
    const gulir = () => { const sisa = p.scrollHeight - p.scrollTop - p.clientHeight; if (sisa < 80) { dibawah.current = true; aturBaru(false); } else if (p.scrollTop < lama) dibawah.current = false; lama = p.scrollTop; };
    /* Papan ketik yang muncul atau kotak tulis yang meninggi nggak boleh menutupi pesan terakhir. */
    const ukur = new ResizeObserver(() => { if (dibawah.current) p.scrollTop = p.scrollHeight; });
    p.addEventListener('scroll', gulir, { passive: true }); ukur.observe(p);
    return () => { p.removeEventListener('scroll', gulir); ukur.disconnect(); };
  }, []);
  useEffect(() => { if (awal.current || milikku || dibawah.current) turun(awal.current); else aturBaru(true); awal.current = false; }, [kunci, milikku]);
  return <>
    {baru && <Button type="button" size="sm" className="sticky bottom-1 z-10 animate-lompat justify-self-center" onClick={() => turun()}><ArrowDownIcon />Pesan baru</Button>}
    <div ref={ujung} aria-hidden />
  </>;
}

/** Kolom tulis dan tombol kirim. Enter mengirim, Shift dan Enter pindah baris. */
export function KetikPesan({ label, contoh, nilai, onUbah, onKirim, sibuk, maks, paling = 1, alas = 'bg-white', ref }: { label: string; contoh: string; nilai: string; onUbah: (t: string) => void; onKirim: () => void; sibuk?: boolean; maks: number; /** Paling sedikit berapa huruf. */ paling?: number; alas?: string; ref?: Ref<HTMLTextAreaElement> }) {
  const bisa = !sibuk && nilai.trim().length >= paling;
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (bisa) onKirim(); }} className={cn('flex items-end gap-2 rounded-[28px] p-2 pl-5 has-focus-visible:outline-3 has-focus-visible:outline-teks', alas)}>
      <textarea ref={ref} rows={1} maxLength={maks} aria-label={label} value={nilai} onChange={(e) => onUbah(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (bisa) onKirim(); } }} placeholder={contoh} className="field-sizing-content max-h-36 min-h-12 min-w-0 flex-1 resize-none bg-transparent py-2.5 outline-none" />
      <Button type="submit" size="icon" className="size-12" disabled={!bisa} aria-label="Kirim"><ArrowUpIcon className="size-6" /></Button>
    </form>
  );
}
