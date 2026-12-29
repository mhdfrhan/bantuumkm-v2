'use client';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { ContohFitur } from '@bantu/ui/components/contoh-fitur';
import { Panel } from '@bantu/ui/components/panel';

/** Isi fitur tambahan sebelum daftar atau masuk, sama dengan yang dilihat pemilik di aplikasinya. */
export function LihatContoh({ kunci, nama, guna, rinci }: { kunci: string; nama: string; guna: string; rinci: [label: string, isi: string][] }) {
  const [buka, atur] = useState(false);
  return (
    <>
      <Button variant="putih" className="mt-4" aria-label={`Lihat contoh ${nama}`} onClick={() => atur(true)}>Lihat contohnya</Button>
      <Panel buka={buka} onBuka={atur} judul={nama} ket={guna}>
        <ContohFitur kunci={kunci} />
        <dl className="grid gap-5">{rinci.map(([l, n]) => <div key={l}><dt className="text-base text-sekunder">{l}</dt><dd className="font-bold">{n}</dd></div>)}</dl>
      </Panel>
    </>
  );
}
