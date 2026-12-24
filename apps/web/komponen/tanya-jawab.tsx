'use client';
import { useId, useState } from 'react';
import { cn } from '@bantu/ui/lib/utils';

export type Tanya = { tanya: string; jawab: string };

/** Hanya satu jawaban yang terbuka. */
export function TanyaJawab({ isi, tampil }: { isi: Tanya[]; tampil?: (t: Tanya) => boolean }) {
  const id = useId();
  const [buka, aturBuka] = useState<string | null>(null);
  return (
    <>
      {isi.map((t, i) => {
        const terbuka = buka === t.tanya;
        return (
          <div key={t.tanya} className={cn('tanya', terbuka && 'tanya--buka')} data-masuk="naik" hidden={tampil ? !tampil(t) : false}>
            <h3><button type="button" id={`${id}t${i}`} aria-expanded={terbuka} aria-controls={`${id}j${i}`} onClick={() => aturBuka(terbuka ? null : t.tanya)}><span>{t.tanya}</span><i aria-hidden="true" /></button></h3>
            <div className="tanya__jawab" id={`${id}j${i}`} role="region" aria-labelledby={`${id}t${i}`}><div><p>{t.jawab}</p></div></div>
          </div>
        );
      })}
    </>
  );
}
