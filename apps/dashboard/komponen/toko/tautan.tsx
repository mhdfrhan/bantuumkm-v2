'use client';
import { useState } from 'react';
import { PlusIcon, XIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { ATURAN_TOKO, tujuanToko } from '@bantu/data/toko';
import type { TautanToko } from '@bantu/data/tipe';

/** Tempat jualan yang lain: WA, Instagram, marketplace. Dipakai buat tokonya dan buat satu barang. */
export function IsianTautan({ nilai, onUbah, salah, tanpaWa }: { nilai: TautanToko[]; onUbah: (l: TautanToko[]) => void; salah: Record<string, string>; /** WA satu barang selalu ikut tokonya. */ tanpaWa?: boolean }) {
  const [pilih, atur] = useState(false);
  const sisa = ATURAN_TOKO.tautan.filter((t) => !nilai.some((l) => l.kind === t.kunci) && !(tanpaWa && t.kunci === 'whatsapp'));
  return (
    <div className="grid gap-4">
      {nilai.map((l, n) => { const t = tujuanToko(l.kind); return (
        <div key={l.kind} className="flex items-start gap-2"><Isian className="min-w-0 flex-1" label={t?.nama ?? l.kind} name={`links.${l.kind}`} value={l.value} maxLength={300} placeholder={t?.contoh} inputMode={l.kind === 'whatsapp' ? 'tel' : 'url'} autoComplete="off" onChange={(e) => onUbah(nilai.map((x, i) => (i === n ? { ...x, value: e.target.value } : x)))} salah={salah[`links.${l.kind}`]} />
          <Button type="button" variant="ghost" size="icon" className="mt-10 size-12" aria-label={`Hapus ${t?.nama ?? l.kind}`} onClick={() => onUbah(nilai.filter((_, i) => i !== n))}><XIcon /></Button></div>
      ); })}
      {pilih ? <div role="group" aria-label="Pilih tempatnya" className="flex flex-wrap gap-2">{sisa.map((t) => <Button key={t.kunci} type="button" variant="secondary" size="sm" onClick={() => { onUbah([...nilai, { kind: t.kunci, value: '' }]); atur(false); }}>{t.nama}</Button>)}</div>
        : sisa.length > 0 && <Button type="button" variant="secondary" className="justify-self-start" onClick={() => atur(true)}><PlusIcon />Tambah tempat jualan</Button>}
    </div>
  );
}
