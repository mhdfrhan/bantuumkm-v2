'use client';
import { useState } from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { areaCabang, drafArea, drafBanyak, drafNomor, MAKS_AREA, periksaDraf, SARAN_AREA, tambahDraf } from '@bantu/data/meja';
import { areaAI } from '@bantu/data/isi-ai';
import type { Hasil } from '@bantu/data/tipe';
import { Formulir } from '@/komponen/alat';
import { PakaiAI } from '@/komponen/isi-ai';
import { layanan } from '@/komponen/layanan';
import { useRuang } from '@/komponen/ruang';

/** Semua area diisi di satu layar dan disimpan sekali. */
export function AturMeja({ terpakai, onBeres }: { terpakai: number[]; onBeres: () => void }) {
  const { bisnis, cabang } = useRuang();
  const [isi, atur] = useState(() => drafArea(areaCabang(bisnis, cabang)));
  const jumlah = isi.reduce((a, x) => a + x.meja.length, 0);
  const kirim = async (): Promise<Hasil<unknown>> => {
    const isian = periksaDraf(isi, terpakai);
    if (Object.keys(isian).length) return { ok: false, galat: { kode: 'isian_salah', pesan: isian.areas ?? 'Cek lagi isiannya.', isian, request_id: '' } };
    return layanan.aturMeja(cabang, isi.map((x) => ({ nama: x.nama.trim(), meja: x.meja })));
  };
  return (
    <Formulir tombol={`Simpan ${jumlah} meja`} kirim={kirim} onBeres={onBeres}>{(salah) => <>
      <PakaiAI form="meja" onHasil={(h) => atur(areaAI(h.area))} />
      <ul className="grid gap-3">{isi.map((x, i) => (
        <li key={i} className="grid gap-4 rounded-3xl bg-abu p-4">
          <div className="flex items-start gap-2">
            <Isian className="min-w-0 flex-1" label={isi.length > 1 ? 'Nama area' : 'Nama area, kalau ada'} name={`areas.${i}.name`} maxLength={30} autoComplete="off" placeholder="Misalnya: Teras" value={x.nama} onChange={(e) => atur(isi.map((y, j) => (j === i ? { ...y, nama: e.target.value } : y)))} salah={salah[`areas.${i}.name`]} />
            {isi.length > 1 && <Button type="button" variant="putih" size="icon" className="mt-8 size-[60px] shrink-0 rounded-[20px]" aria-label={`Hapus area ${x.nama || i + 1}`} onClick={() => atur(isi.filter((_, j) => j !== i))}><Trash2Icon /></Button>}
          </div>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
            <Isian label="Jumlah" inputMode="numeric" autoComplete="off" placeholder="8" value={x.banyak} onChange={(e) => atur(drafBanyak(isi, i, e.target.value))} />
            <Isian label="Nomornya" name={`areas.${i}.tables`} autoComplete="off" placeholder="1-8" value={x.nomor} onChange={(e) => atur(drafNomor(isi, i, e.target.value))} />
          </div>
          {salah[`areas.${i}.tables`] && <p role="alert" className="-mt-2 text-base font-bold text-bahaya">{salah[`areas.${i}.tables`]}</p>}
        </li>
      ))}</ul>
      {isi.length < MAKS_AREA && <div><p className="pb-2.5 font-bold">Tambah area</p><div className="flex flex-wrap gap-2">{[...SARAN_AREA.filter((s) => !isi.some((x) => x.nama.trim().toLowerCase() === s.toLowerCase())), ''].map((s) => <Button key={s} type="button" variant="ghost" className="bg-abu" onClick={() => atur(tambahDraf(isi, s))}><PlusIcon />{s || 'Area lain'}</Button>)}</div></div>}
    </>}</Formulir>
  );
}
