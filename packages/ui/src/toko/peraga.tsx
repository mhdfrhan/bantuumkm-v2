'use client';
import { useId, useMemo, useState } from 'react';
import { ArrowUpRightIcon, MessageCircleIcon } from 'lucide-react';
import { ALAMAT } from '../../../data/src/pengaturan';
import { ATURAN_TOKO } from '../../../data/src/toko';
import { halamanPeraga } from '../../../data/src/toko-peraga';
import { Button } from '../components/button';
import { cn } from '../lib/utils';
import { TOMBOL, UTAMA } from './alat';
import { BingkaiToko } from './bingkai';
import { Etalase } from './etalase';
import { FotoPeraga } from './foto-peraga';

/** Contoh hidup toko online: semua template bisa dilihat dan digulir sebelum beli. Dipakai di toko fitur dan di situs publik. */
export function PeragaToko({ awal = 'segar', className }: { awal?: string; className?: string }) {
  const [template, pilih] = useState(awal);
  const nama = useId();
  const h = useMemo(() => halamanPeraga(template), [template]);
  const penuh = `${ALAMAT.web}/toko/contoh-${template}`, buka = () => { window.open(penuh, '_blank', 'noopener'); };
  return (
    <div className={cn('grid min-w-0 gap-4 text-teks', className)}>
      <div role="group" aria-label="Template" className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none]">{ATURAN_TOKO.template.map((t) => (
        <button key={t.kunci} type="button" aria-pressed={template === t.kunci} onClick={() => pilih(t.kunci)} className="flex min-h-12 shrink-0 items-center gap-2.5 rounded-full bg-white pr-5 pl-2 font-bold transition-[scale,background-color] duration-200 ease-pegas active:scale-95 aria-pressed:bg-hijau aria-pressed:text-white">
          <span aria-hidden className="grid size-8 grid-cols-2 overflow-hidden rounded-full border-2 border-white"><span style={{ background: t.tema.primary }} /><span style={{ background: t.tema.accent }} /></span>{t.nama}
        </button>
      ))}</div>
      <BingkaiToko nama={nama} label={`Contoh toko ${h.business}`} kunci={template} kanan={<Button asChild variant="putih"><a href={penuh} target="_blank" rel="noopener"><ArrowUpRightIcon aria-hidden />Coba belanja</a></Button>}>
        <Etalase key={template} h={h} Foto={FotoPeraga} aksi={{ barang: buka, chat: buka, tekan: () => undefined }} className="[&_a[target=_blank]]:pointer-events-none" atas={<button type="button" onClick={buka} className={cn(TOMBOL, UTAMA, 'px-5')}><MessageCircleIcon aria-hidden />Chat</button>} />
      </BingkaiToko>
    </div>
  );
}
