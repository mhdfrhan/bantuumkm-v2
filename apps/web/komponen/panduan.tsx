'use client';
import { Fragment, useEffect, useState } from 'react';
import { PrinterIcon } from 'lucide-react';
import type { Langkah, Panduan } from '@bantu/data/panduan';
import { Button } from '@bantu/ui/components/button';
import { Pilihan } from '@bantu/ui/components/pilihan';

type Alat = 'hp' | 'laptop';
/** `map` adalah folder gambarnya di public/panduan. */
export interface Bab extends Omit<Panduan, 'kunci'> { kunci: string; map: string; awalan: string; nada?: 'krem' }

const UKURAN = { hp: [780, 1560], laptop: [1920, 1200] } as const;
/** Nama tombol diapit ** di isinya, supaya di sini jadi tebal. */
const tebal = (teks: string) => teks.split('**').map((t, n) => (n % 2 ? <b key={n}>{t}</b> : <Fragment key={n}>{t}</Fragment>));

/** Semua langkah satu halaman, dengan gambar HP atau laptop. Bawaannya ikut perangkat yang dipakai membaca. */
export function IsiPanduan({ bab }: { bab: Bab[] }) {
  const [alat, aturAlat] = useState<Alat>('hp');
  useEffect(() => { if (matchMedia('(min-width: 1024px) and (pointer: fine)').matches) aturAlat('laptop'); }, []);
  return (
    <div className="pandu" data-alat={alat}>
      <div className="pandu__atur">
        <Pilihan nama="alat" label="Kamu pakai apa?" labelTersembunyi opsi={[{ nilai: 'hp', teks: 'Di HP' }, { nilai: 'laptop', teks: 'Di laptop' }]} nilai={alat} onUbah={aturAlat} className="grid-cols-2" kelasOpsi="px-6" />
        <Button variant="secondary" size="lg" onClick={() => print()}><PrinterIcon aria-hidden />Simpan jadi PDF</Button>
      </div>
      {bab.map((b) => (
        <section key={b.kunci} id={b.kunci} className="pandu__bab" aria-labelledby={`p-${b.kunci}`}>
          <h2 id={`p-${b.kunci}`}>{b.judul}</h2><p className="pandu__ringkas">{b.ringkas}</p>
          <ol className="pandu__langkah">{b.langkah.map((l) => <Satu key={l.teks} l={l} b={b} alat={alat} />)}</ol>
          {b.tahu && <p className="pandu__tahu"><b>Biar nggak bingung.</b> {b.tahu}</p>}
        </section>
      ))}
    </div>
  );
}

function Satu({ l, b, alat }: { l: Langkah; b: Bab; alat: Alat }) {
  const [lebar, tinggi] = UKURAN[alat];
  return (
    <li className={l.gambar ? undefined : 'pandu__polos'}>
      <p><span>{tebal((alat === 'laptop' && l.laptop) || l.teks)}</span></p>
      {l.gambar && <div className="pandu__gambar"><img src={`/panduan/${b.map}/${b.awalan}-${l.gambar}-${alat}.webp`} width={lebar} height={tinggi} loading="lazy" decoding="async" alt="" /></div>}
    </li>
  );
}
