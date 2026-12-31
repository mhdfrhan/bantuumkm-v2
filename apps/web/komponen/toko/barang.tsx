'use client';
import { useState } from 'react';
import { ExternalLinkIcon, MessageCircleIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import type { FotoToko } from '@bantu/ui/toko/alat';
import type { BarangTampil, HalamanToko } from '@bantu/data/tipe';
import { bukaTautan, namaTujuan, tautanBarang, type BarisKeranjang } from '@bantu/data/toko';

/** Jumlah barang. Paling sedikit satu, atau nol kalau `hapus` boleh. */
export const Jumlah = ({ nilai, onUbah, nama, nol }: { nilai: number; onUbah: (n: number) => void; nama: string; nol?: boolean }) => (
  <div role="group" aria-label={`Jumlah ${nama}`} className="flex shrink-0 items-center rounded-full bg-abu">
    <Button type="button" variant="ghost" size="icon" aria-label={nol && nilai === 1 ? `Hapus ${nama}` : 'Kurangi'} disabled={!nol && nilai <= 1} onClick={() => onUbah(nilai - 1)}><MinusIcon /></Button>
    <b aria-live="polite" className="min-w-8 text-center tabular-nums">{nilai}</b>
    <Button type="button" variant="ghost" size="icon" aria-label="Tambah" disabled={nilai >= 99} onClick={() => onUbah(nilai + 1)}><PlusIcon /></Button>
  </div>
);

export function RincianBarang({ h, b, Foto, cara, tekan, onTambah }: { h: HalamanToko; b: BarangTampil; Foto: FotoToko; cara: 'catat' | 'wa' | null; tekan: (t: string) => void; onTambah: (k: BarisKeranjang) => void }) {
  const [satuan, aturSatuan] = useState((b.units.find((u) => u.available) ?? b.units[0])?.id ?? '');
  const [jumlah, aturJumlah] = useState(1);
  const [catatan, aturCatatan] = useState('');
  const u = b.units.find((x) => x.id === satuan);
  /* WA sudah lewat keranjang. Yang di sini tempat beli lainnya. */
  const lain = tautanBarang(h, b).filter((l) => !(cara === 'wa' && l.kind === 'whatsapp' && !b.links.some((x) => x.kind === 'whatsapp')));
  return (
    <div className={cn('grid gap-6', b.images.length > 0 && 'md:grid-cols-2 md:gap-9')}>
      {b.images.length > 0 && <div className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 [scrollbar-width:none] md:mx-0 md:block md:space-y-3 md:overflow-visible md:px-0">{b.images.map((id, n) => <Foto key={id} id={id} besar segera={!n} alt={`${b.name}, foto ${n + 1}`} className={cn('aspect-square shrink-0 snap-center rounded-3xl bg-abu object-cover', b.images.length > 1 ? 'w-[86%] md:w-full' : 'w-full')} />)}</div>}
      <div className="grid content-start gap-6">
        {b.story && <p className="whitespace-pre-line">{b.story}</p>}
        {b.units.length > 1 ? (
          <fieldset className="grid gap-2"><legend className="pb-2.5 font-bold">Pilih ukurannya</legend>{b.units.map((x) => (
            <label key={x.id} className="relative block"><input type="radio" name="satuan" value={x.id} checked={x.id === satuan} disabled={!x.available} onChange={() => aturSatuan(x.id)} className="peer absolute inset-0 z-1 size-full cursor-pointer opacity-0 disabled:cursor-default" />
              <span className="flex min-h-14 items-center justify-between gap-4 rounded-2xl bg-abu px-5 py-2.5 font-bold transition-[background-color,color] peer-checked:bg-hijau peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-teks peer-disabled:text-sekunder">{x.name}<span className="tabular-nums">{x.available ? rupiah(Number(x.price)) : 'Habis'}</span></span></label>
          ))}</fieldset>
        ) : u && <p className="flex items-baseline gap-2"><b className="text-3xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(Number(u.price))}</b><span className="text-sekunder">per {u.name}</span></p>}
        {cara && (u?.available ? <>
          <Isian label="Catatan" opsional maxLength={100} autoComplete="off" value={catatan} onChange={(e) => aturCatatan(e.target.value)} />
          <div className="grid gap-3 sm:flex sm:items-center"><div className="flex items-center justify-between gap-3"><b aria-hidden className="sm:hidden">Jumlahnya</b><Jumlah nama={b.name} nilai={jumlah} onUbah={aturJumlah} /></div><Button size="lg" className="min-w-0 flex-1 px-4 whitespace-nowrap" onClick={() => onTambah({ product_id: b.id, unit_id: u.id, quantity: jumlah, note: catatan.trim() })}>Tambah, {rupiah(Number(u.price) * jumlah)}</Button></div>
        </> : <p className="rounded-3xl bg-krem px-5 py-4 font-bold">Lagi habis. Coba lagi nanti, ya.</p>)}
        {lain.length > 0 && <div className="grid gap-2"><p className="pb-1 font-bold">{cara ? 'Atau beli lewat' : 'Beli lewat'}</p>{lain.map((l) => (
          <Button key={l.kind} asChild variant="secondary" size="lg" className="justify-between px-6"><a href={bukaTautan(l, `Halo ${h.content.title}, aku mau tanya ${b.name}. Masih ada?`)} target="_blank" rel="noopener noreferrer nofollow" onClick={() => tekan(l.kind)}>{namaTujuan(l.kind)}{l.kind === 'whatsapp' ? <MessageCircleIcon aria-hidden /> : <ExternalLinkIcon aria-hidden />}</a></Button>
        ))}</div>}
      </div>
    </div>
  );
}
