'use client';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { BARIS_ISIAN } from '@bantu/ui/components/isian';
import { rupiah } from '@bantu/ui/gerak';
import { contohTingkat, type IsianTingkat, PALING_TINGKAT } from '@bantu/data/hitung';
import { angkaSaja } from './alat';

/** Harga satuan yang turun begitu belinya cukup banyak. */
export function HargaBertingkat({ nilai, onUbah, satuan, salah }: { nilai: IsianTingkat[]; onUbah: (n: IsianTingkat[]) => void; satuan: string; salah?: string }) {
  const nama = satuan || 'satuan';
  const ubah = (i: number, isi: Partial<IsianTingkat>) => onUbah(nilai.map((g, n) => (n === i ? { ...g, ...isi } : g)));
  const kolom = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';
  const contoh = contohTingkat(nilai);
  return (
    <fieldset className="min-w-0"><legend className="font-bold">Beli banyak lebih murah</legend>
      <p className="pb-2.5 text-base text-sekunder">Tulis minimal belinya, terus harga satuannya. Harganya kepakai sendiri di kasir.</p>
      <ul className="grid gap-2">{nilai.map((g, i) => <li key={i} className={BARIS_ISIAN}>
        <input aria-label={`Minimal beli tingkat ${i + 1}`} name={i ? undefined : 'grosir'} placeholder={`Mulai ${[3, 5, 10, 20, 50][i]} ${nama}`} inputMode="decimal" autoComplete="off" value={g.min} onChange={(e) => ubah(i, { min: e.target.value.slice(0, 10) })} className={kolom} />
        <input aria-label={`Harga satuan tingkat ${i + 1}`} placeholder={`Rp0 per ${nama}`} inputMode="numeric" autoComplete="off" value={g.harga ? rupiah(Number(g.harga)) : ''} onChange={(e) => ubah(i, { harga: angkaSaja(e.target.value).slice(0, 11) })} className={kolom} />
        <Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus tingkat ${i + 1}`} onClick={() => onUbah(nilai.filter((_, n) => n !== i))}><Trash2Icon /></Button>
      </li>)}</ul>
      {nilai.length < PALING_TINGKAT && <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => onUbah([...nilai, { min: '', harga: '' }])}><PlusIcon />{nilai.length ? 'Tambah tingkat' : 'Tambah harga grosir'}</Button>}
      {contoh.length > 0 && <p className="pt-2 text-base text-sekunder">{contoh.map((g, n) => `${n ? 'beli' : 'Beli'} ${g.beli} jadi ${rupiah(g.jadi)}`).join(', ')}.</p>}
      <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p>
    </fieldset>
  );
}
