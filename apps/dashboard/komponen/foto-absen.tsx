'use client';
import type { ReactNode } from 'react';
import type { Absen } from '@bantu/data/tipe';
import { layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

/** Foto muka waktu masuk dan pulang. Diambil satu-satu waktu dibuka, bukan dari awal. */
export function FotoAbsen({ a }: { a: Absen }) {
  const saat = ['masuk', 'pulang'] as const;
  if (!saat.some((s) => a.foto?.[s] || a.tanpa_foto?.[s])) return null;
  return <div className="grid grid-cols-2 gap-3">{saat.map((s) => a.foto?.[s] ? <Satu key={s} id={a.id} saat={s} /> : <Bingkai key={s} saat={s}><Kosong>{a.tanpa_foto?.[s] ? <><b className="block text-teks">Tanpa foto</b>{a.tanpa_foto[s]}</> : a[s] ? 'Nggak ada fotonya' : 'Belum pulang'}</Kosong></Bingkai>)}</div>;
}
const Bingkai = ({ saat, children }: { saat: 'masuk' | 'pulang'; children: ReactNode }) => <figure className="overflow-hidden rounded-3xl bg-abu">{children}<figcaption className="px-3 py-3 text-center text-base font-bold">{saat === 'masuk' ? 'Foto masuk' : 'Foto pulang'}</figcaption></figure>;
const Kosong = ({ children }: { children: ReactNode }) => <div className="grid aspect-[3/4] place-items-center overflow-y-auto p-4 text-center text-base text-sekunder"><span>{children}</span></div>;
function Satu({ id, saat }: { id: string; saat: 'masuk' | 'pulang' }) {
  const { bisnis } = useRuang();
  const f = useAmbil(`foto-absen|${id}|${saat}`, () => layanan.fotoAbsen(bisnis.id, id, saat));
  return <Bingkai saat={saat}>{f.data ? <img src={f.data} alt={`Foto waktu ${saat}`} className="aspect-[3/4] w-full animate-naik object-cover" /> : <Kosong>{f.galat ? f.galat.pesan : 'Sebentar'}</Kosong>}</Bingkai>;
}
