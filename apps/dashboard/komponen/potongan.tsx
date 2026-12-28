'use client';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { bagianUntung, naikDariModal, nilaiPotongan } from '@bantu/data/harga';
import type { Potongan } from '@bantu/data/tipe';
import { angkaSaja, desimal } from './alat';
import { rapiModal, uangModal } from '@bantu/data/hitung';

const persen = (n: number) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n / 10)}%`;
/** Isian diskon: rupiah atau persen, lengkap dengan hasilnya. */
export function IsianPotongan({ label, dari, nilai, onUbah, salah, cepat = ['5', '10', '20'] }: { label: string; dari: number; nilai: Potongan | null; onUbah: (p: Potongan | null) => void; salah?: string; cepat?: string[] }) {
  const p = nilai ?? { jenis: 'rupiah' as const, nilai: '' };
  const potong = nilaiPotongan({ ...p, nilai: desimal(p.nilai) }, dari);
  return (
    <div className="grid gap-2">
      <div className="flex items-end gap-2">
        <Isian className="min-w-0 flex-1" label={label} inputMode="decimal" autoComplete="off" placeholder={p.jenis === 'rupiah' ? 'Rp0' : '0%'} value={p.jenis === 'rupiah' ? (p.nilai ? rupiah(Number(p.nilai)) : '') : p.nilai} onChange={(e) => { const n = p.jenis === 'rupiah' ? angkaSaja(e.target.value).slice(0, 11) : e.target.value.replace(/[^\d.,]/g, '').slice(0, 6); onUbah(n ? { jenis: p.jenis, nilai: n } : { ...p, nilai: '' }); }} />
        <div role="group" aria-label={`${label} dalam`} className="grid h-[60px] shrink-0 grid-cols-2 gap-1 rounded-[20px] bg-abu p-1">{(['rupiah', 'persen'] as const).map((j) => <button key={j} type="button" aria-pressed={p.jenis === j} onClick={() => onUbah({ jenis: j, nilai: '' })} className="min-w-12 rounded-2xl font-extrabold transition-[scale,background-color,color] duration-150 active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white">{j === 'rupiah' ? 'Rp' : '%'}</button>)}</div>
      </div>
      <div className="flex flex-wrap gap-2">{cepat.map((n) => <button key={n} type="button" aria-pressed={p.jenis === 'persen' && p.nilai === n} onClick={() => onUbah({ jenis: 'persen', nilai: n })} className="min-h-11 rounded-xl bg-abu px-4 font-bold transition-[scale,background-color] active:scale-95 aria-pressed:bg-mint">{n}%</button>)}{p.nilai && <button type="button" onClick={() => onUbah(null)} className="min-h-11 rounded-xl px-4 font-bold underline underline-offset-4">Hapus diskon</button>}</div>
      <p role="status" className={cn('text-base', potong === null || salah ? 'font-bold text-bahaya' : 'text-sekunder')}>{salah ?? (potong === null ? 'Diskonnya kelewat besar.' : potong > 0 ? `Dipotong ${rupiah(potong)}, jadi ${rupiah(dari - potong)}` : '')}</p>
    </div>
  );
}
/** Yang diketik ke bentuk kiriman. Kosong berarti tidak ada diskon. */
export const rapikanPotongan = (p: Potongan | null | undefined): Potongan | null => (p && Number(desimal(p.nilai)) > 0 ? { jenis: p.jenis, nilai: desimal(p.nilai) } : null);

/** Dua angka yang sering tertukar, selalu ditulis berdampingan. */
export function Untung({ harga, modal, label = 'Untung per satuan' }: { harga: number; modal: number | null; label?: string }) {
  if (!modal) return <p className="rounded-2xl bg-krem px-4 py-3 text-base">Modal belum diisi, jadi untungnya belum bisa dihitung.</p>;
  const untung = rapiModal(harga - modal);
  return (
    <dl className={cn('grid grid-cols-3 gap-2 rounded-2xl px-4 py-3 text-[0.9375rem]', untung < 0 ? 'bg-peach' : 'bg-mint')}>
      {([[label, uangModal(untung)], ['Naik dari modal', persen(naikDariModal(harga, modal))], ['Bagian untung', harga > 0 ? persen(bagianUntung(harga, modal)) : '0%']] as const).map(([l, n]) => <div key={l} className="min-w-0"><dt className="leading-tight">{l}</dt><dd className="pt-1 text-lg font-extrabold tracking-[-0.03em] tabular-nums">{n}</dd></div>)}
    </dl>
  );
}
/** Diskon lewat batas: tulis alasannya, lalu atasan yang memutuskan. */
export function MintaIzin({ onKirim, tombol = 'Minta persetujuan' }: { onKirim: (alasan: string) => Promise<string | null>; tombol?: string }) {
  const [alasan, atur] = useState('');
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  return (
    <form className="grid gap-4" noValidate onSubmit={async (e) => { e.preventDefault(); if (!alasan.trim()) { aturSalah('Tulis alasannya dulu.'); return; } aturSibuk(true); const g = await onKirim(alasan); aturSibuk(false); if (g) aturSalah(g); else kabari('Udah dikirim. Tinggal nunggu dicek'); }}>
      <Isian label="Alasannya apa?" value={alasan} maxLength={200} autoComplete="off" placeholder="Misalnya: pelanggan lama, beli banyak" onChange={(e) => { atur(e.target.value); aturSalah(undefined); }} salah={salah} />
      <Button type="submit" size="lg" disabled={sibuk}>{sibuk ? 'Lagi dikirim' : tombol}</Button>
    </form>
  );
}
