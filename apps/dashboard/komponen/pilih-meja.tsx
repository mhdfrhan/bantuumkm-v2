'use client';
import { useState } from 'react';
import { ArmchairIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { areaCabang, areaDari, BUNGKUS, sebutMeja } from '@bantu/data/meja';
import type { Kerjaan } from '@bantu/data/tipe';
import { useRuang } from './ruang';

/** Nomor meja di atas keranjang. Boleh dipilih sebelum atau sesudah menunya, dan boleh dibiarkan kosong. */
export function PilihMeja({ nilai, tagihan, onUbah }: { nilai?: string; tagihan?: Map<number, Kerjaan>; onUbah: (meja: string) => void }) {
  const { bisnis, cabang } = useRuang();
  const [buka, aturBuka] = useState(false);
  const area = areaCabang(bisnis, cabang);
  const pilih = (meja: string) => { onUbah(meja); aturBuka(false); };
  const ikut = tagihan?.get(Number(nilai));
  return (
    <>
      <button type="button" onClick={() => aturBuka(true)} className={cn('mb-2 flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-2 text-left transition-[scale,background-color] active:scale-98', nilai ? 'bg-mint' : 'bg-abu')}>
        <ArmchairIcon className="size-5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 leading-snug"><b className="block">{nilai ? sebutMeja(nilai) : 'Nomor meja'}</b><span className="block text-base text-sekunder">{ikut ? 'Ditambahin ke tagihan meja ini' : nilai ? areaDari(area, Number(nilai)) ?? 'Tekan buat ganti' : 'Boleh kosong'}</span></span>
        <ChevronRightIcon className="size-5 shrink-0" aria-hidden />
      </button>
      <Panel buka={buka} onBuka={aturBuka} tengah judul="Di meja berapa?">
        <div className="grid grid-cols-2 gap-2"><Button type="button" variant="secondary" aria-pressed={!nilai} className="px-3" onClick={() => pilih('')}>Tanpa meja</Button><Button type="button" variant="secondary" aria-pressed={nilai === BUNGKUS} className="px-3" onClick={() => pilih(BUNGKUS)}>Bungkus</Button></div>
        {area.map((a) => <div key={a.nama}>{a.nama && <p className="pb-2 font-bold">{a.nama}</p>}<div className="grid grid-cols-[repeat(auto-fill,minmax(62px,1fr))] gap-2">{a.meja.map((n) => (
          <button key={n} type="button" aria-pressed={nilai === String(n)} aria-label={`Meja ${n}${tagihan?.has(n) ? ', ada tagihannya' : ''}`} onClick={() => pilih(String(n))} className={cn('flex h-16 flex-col items-center justify-center rounded-2xl leading-tight transition-[scale,background-color] active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white', tagihan?.has(n) ? 'bg-krem' : 'bg-abu')}><b className="text-xl tabular-nums">{n}</b>{tagihan?.has(n) && <span className="text-[0.9375rem]">Keisi</span>}</button>
        ))}</div></div>)}
      </Panel>
    </>
  );
}
