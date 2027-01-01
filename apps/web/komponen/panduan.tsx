'use client';
import { Fragment, useEffect, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, ExpandIcon, PrinterIcon } from 'lucide-react';
import type { Langkah, Panduan } from '@bantu/data/panduan';
import { Button } from '@bantu/ui/components/button';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';

type Alat = 'hp' | 'laptop';
/** `map` adalah folder gambarnya di public/panduan. */
export interface Bab extends Omit<Panduan, 'kunci'> { kunci: string; map: string; awalan: string; nada?: 'krem' }

const UKURAN = { hp: [780, 1560], laptop: [1920, 1200] } as const;
/** Nama tombol diapit ** di isinya, supaya di sini jadi tebal. */
const tebal = (teks: string) => teks.split('**').map((t, n) => (n % 2 ? <b key={n}>{t}</b> : <Fragment key={n}>{t}</Fragment>));
const teksLangkah = (l: Langkah, alat: Alat) => (alat === 'laptop' && l.laptop) || l.teks;

/** Semua langkah satu halaman, dengan gambar HP atau laptop. Bawaannya ikut perangkat yang dipakai membaca. */
export function IsiPanduan({ bab }: { bab: Bab[] }) {
  const [alat, aturAlat] = useState<Alat>('hp');
  const [lihat, aturLihat] = useState<{ bab: number; indeks: number } | null>(null);
  useEffect(() => { if (matchMedia('(min-width: 1024px) and (pointer: fine)').matches) aturAlat('laptop'); }, []);
  useEffect(() => {
    if (!lihat) return;
    const tekan = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); aturLihat((v) => (v && v.indeks > 0 ? { ...v, indeks: v.indeks - 1 } : v)); }
      if (e.key === 'ArrowRight') { e.preventDefault(); aturLihat((v) => (v && v.indeks < (bab[v.bab]?.langkah.length ?? 0) - 1 ? { ...v, indeks: v.indeks + 1 } : v)); }
    };
    addEventListener('keydown', tekan);
    return () => removeEventListener('keydown', tekan);
  }, [lihat, bab]);

  const b = lihat ? bab[lihat.bab] : null;
  const l = b && lihat ? b.langkah[lihat.indeks] : null;
  const total = b?.langkah.length ?? 0;
  const [lebar, tinggi] = UKURAN[alat];

  return (
    <div className="pandu" data-alat={alat}>
      <div className="pandu__atur">
        <Pilihan nama="alat" label="Kamu pakai apa?" labelTersembunyi opsi={[{ nilai: 'hp', teks: 'Di HP' }, { nilai: 'laptop', teks: 'Di laptop' }]} nilai={alat} onUbah={aturAlat} className="grid-cols-2" kelasOpsi="px-6" />
        <Button variant="secondary" size="lg" onClick={() => print()}><PrinterIcon aria-hidden />Simpan jadi PDF</Button>
      </div>
      {bab.map((x, bi) => (
        <section key={x.kunci} id={x.kunci} className="pandu__bab" aria-labelledby={`p-${x.kunci}`}>
          <h2 id={`p-${x.kunci}`}>{x.judul}</h2><p className="pandu__ringkas">{x.ringkas}</p>
          <ol className="pandu__langkah">{x.langkah.map((item, li) => <Satu key={item.teks} l={item} b={x} alat={alat} nomor={li + 1} onBuka={() => aturLihat({ bab: bi, indeks: li })} />)}</ol>
          {x.tahu && <p className="pandu__tahu"><b>Biar nggak bingung.</b> {x.tahu}</p>}
        </section>
      ))}
      <Panel
        buka={!!b && !!l}
        onBuka={(v) => !v && aturLihat(null)}
        luas
        judul={b?.judul ?? ''}
        ket={b && lihat ? `Langkah ${lihat.indeks + 1} dari ${total}` : undefined}
        kaki={b && lihat && (
          <div className="flex items-center justify-between gap-3 pt-2">
            <Button type="button" variant="secondary" disabled={lihat.indeks === 0} aria-label="Langkah sebelumnya" onClick={() => aturLihat((v) => (v && v.indeks > 0 ? { ...v, indeks: v.indeks - 1 } : v))}>
              <ChevronLeftIcon aria-hidden /><span className="max-sm:hidden">Sebelumnya</span>
            </Button>
            <span className="text-base font-bold text-sekunder tabular-nums">{lihat.indeks + 1} / {total}</span>
            <Button type="button" disabled={lihat.indeks >= total - 1} aria-label="Langkah berikutnya" onClick={() => aturLihat((v) => (v && v.indeks < total - 1 ? { ...v, indeks: v.indeks + 1 } : v))}>
              <span className="max-sm:hidden">Berikutnya</span><ChevronRightIcon aria-hidden />
            </Button>
          </div>
        )}
      >
        {b && l && lihat && (
          <div className="pandu__besar">
            <p className="pandu__besar-teks">
              <span className="pandu__besar-nomor" aria-hidden>{lihat.indeks + 1}</span>
              <span>{tebal(teksLangkah(l, alat))}</span>
            </p>
            {l.gambar && (
              <div className="pandu__besar-gambar" data-alat={alat}>
                <img src={`/panduan/${b.map}/${b.awalan}-${l.gambar}-${alat}.webp`} width={lebar} height={tinggi} decoding="async" alt="" />
              </div>
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}

function Satu({ l, b, alat, nomor, onBuka }: { l: Langkah; b: Bab; alat: Alat; nomor: number; onBuka: () => void }) {
  const [lebar, tinggi] = UKURAN[alat];
  return (
    <li className={l.gambar ? undefined : 'pandu__polos'}>
      <p><span>{tebal(teksLangkah(l, alat))}</span></p>
      {l.gambar && (
        <div className="pandu__gambar">
          <img src={`/panduan/${b.map}/${b.awalan}-${l.gambar}-${alat}.webp`} width={lebar} height={tinggi} loading="lazy" decoding="async" alt="" />
          <span className="pandu__perbesar" aria-hidden><ExpandIcon /></span>
        </div>
      )}
      <button type="button" className="pandu__klik" aria-label={`Perbesar langkah ${nomor}: ${b.judul}`} onClick={onBuka} />
    </li>
  );
}
