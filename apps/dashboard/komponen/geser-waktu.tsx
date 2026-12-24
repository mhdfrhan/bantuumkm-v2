'use client';
import { useState } from 'react';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Popover, PopoverContent, PopoverTrigger } from '@bantu/ui/components/popover';
import { cn } from '@bantu/ui/lib/utils';
import { bulanSetahun, geserBulan, geserHari, hariSebulan, namaBulan, tulisTanggal } from '@bantu/data/absensi';

/** Panah buat geser satu-satu, dan tulisan di tengahnya buat lompat langsung ke tanggal atau bulan mana pun. */
export function GeserWaktu({ jenis, nilai, maks, onUbah }: { jenis: 'hari' | 'bulan'; nilai: string; maks: string; onUbah: (n: string) => void }) {
  const [buka, aturBuka] = useState(false);
  const geser = (n: number) => (jenis === 'hari' ? geserHari(nilai, n) : geserBulan(nilai, n));
  return (
    <div className="flex items-center gap-1 rounded-full bg-white p-1 max-sm:w-full">
      <Button variant="ghost" size="icon" aria-label="Sebelumnya" onClick={() => onUbah(geser(-1))}><ChevronLeftIcon /></Button>
      <Popover open={buka} onOpenChange={aturBuka}>
        <PopoverTrigger className="flex min-h-11 min-w-44 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 font-bold transition-colors hover:bg-abu data-[state=open]:bg-mint"><CalendarIcon aria-hidden className="size-4.5 shrink-0" />{jenis === 'bulan' ? namaBulan(nilai) : nilai === maks ? 'Hari ini' : tulisTanggal(nilai)}<span className="sr-only">, tekan buat pilih {jenis === 'hari' ? 'tanggal' : 'bulan'}</span></PopoverTrigger>
        <PopoverContent className="w-88">
          <Kisi jenis={jenis} nilai={nilai} maks={maks} onPilih={(n) => { onUbah(n); aturBuka(false); }} />
        </PopoverContent>
      </Popover>
      <Button variant="ghost" size="icon" aria-label="Berikutnya" disabled={nilai >= maks} onClick={() => onUbah(geser(1))}><ChevronRightIcon /></Button>
    </div>
  );
}
function Kisi({ jenis, nilai, maks, onPilih }: { jenis: 'hari' | 'bulan'; nilai: string; maks: string; onPilih: (n: string) => void }) {
  const [lihat, aturLihat] = useState(nilai.slice(0, 7));
  const langkah = jenis === 'hari' ? 1 : 12;
  const mentok = jenis === 'hari' ? lihat >= maks.slice(0, 7) : lihat.slice(0, 4) >= maks.slice(0, 4);
  const { kosong, hari } = hariSebulan(lihat);
  const satu = (n: string, teks: string, label: string) => <button key={n} type="button" disabled={n > maks} aria-label={label} aria-current={n === nilai ? 'date' : undefined} onClick={() => onPilih(n)} className={cn('min-h-11 cursor-pointer rounded-2xl font-bold transition-colors disabled:cursor-default disabled:font-medium disabled:text-[#8a978f]', n === nilai ? 'bg-hijau text-white' : n === maks ? 'bg-mint hover:bg-terang' : 'enabled:hover:bg-abu')}>{teks}</button>;
  return <>
    <div className="flex items-center justify-between pb-3"><Button variant="ghost" size="icon" aria-label={jenis === 'hari' ? 'Bulan sebelumnya' : 'Tahun sebelumnya'} onClick={() => aturLihat(geserBulan(lihat, -langkah))}><ChevronLeftIcon /></Button><b aria-live="polite" className="text-lg font-extrabold tracking-[-0.03em]">{jenis === 'hari' ? namaBulan(lihat) : lihat.slice(0, 4)}</b><Button variant="ghost" size="icon" disabled={mentok} aria-label={jenis === 'hari' ? 'Bulan berikutnya' : 'Tahun berikutnya'} onClick={() => aturLihat(geserBulan(lihat, langkah))}><ChevronRightIcon /></Button></div>
    {jenis === 'hari' ? <div className="grid grid-cols-7 gap-1 text-center">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((h) => <span key={h} aria-hidden className="py-1 text-[0.9375rem] text-sekunder">{h}</span>)}{kosong > 0 && <span aria-hidden style={{ gridColumn: `span ${kosong}` }} />}{hari.map((t) => satu(t, String(Number(t.slice(8))), tulisTanggal(t)))}</div>
      : <div className="grid grid-cols-3 gap-2">{bulanSetahun(lihat).map((b) => satu(b, namaBulan(b).split(' ')[0]!, namaBulan(b)))}</div>}
    {jenis === 'hari' && nilai !== maks && <Button variant="secondary" className="mt-4 w-full" onClick={() => onPilih(maks)}>Balik ke hari ini</Button>}
  </>;
}
