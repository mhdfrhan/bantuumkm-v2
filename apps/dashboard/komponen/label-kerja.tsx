'use client';
import { useRef } from 'react';
import { TagIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { labelKerja } from '@bantu/data/cetak';
import { garisKode, jalurKode, lebarKode } from '@bantu/data/label';
import type { Kerjaan } from '@bantu/data/tipe';
import { useCetak } from './atur-printer';

/** Ditempel di cucian, sepatu, atau jahitannya. Kode batangnya isi nomor kerjaan, jadi tinggal dipindai di kolom cari. */
export function LabelKerja({ k }: { k: Kerjaan }) {
  const printer = useCetak();
  const kertas = useRef<HTMLDivElement>(null);
  const isi = labelKerja(k);
  const garis = garisKode(isi.kode!);
  return <>
    <Button variant="secondary" disabled={printer.sibuk} onClick={() => void printer.cetak(isi, kertas.current)}><TagIcon />Cetak label</Button>
    <div hidden><div ref={kertas} style={{ color: '#000', background: '#fff', textAlign: 'center', lineHeight: 1.25, fontSize: '3.4mm', padding: '2mm 0' }}>
      <div style={{ fontSize: '9mm', fontWeight: 800, lineHeight: 1.1 }}>{isi.nama}</div>
      {garis && <svg viewBox={`0 0 ${lebarKode(garis)} 1`} preserveAspectRatio="none" shapeRendering="crispEdges" role="img" aria-label={`Kode ${isi.kode}`} style={{ display: 'block', width: '100%', height: '12mm', margin: '1.5mm 0' }}><path d={jalurKode(garis)} fill="#000" /></svg>}
      {isi.ket.map((t, n) => <div key={n} style={{ fontWeight: n ? 400 : 700, overflowWrap: 'anywhere' }}>{t}</div>)}
      {isi.baris.map((b, n) => <div key={n} style={{ display: 'flex', justifyContent: 'space-between', gap: '3mm', textAlign: 'left' }}><span style={{ overflowWrap: 'anywhere' }}>{b.judul}</span><span style={{ whiteSpace: 'nowrap' }}>{b.nilai}</span></div>)}
      {isi.bawah.map(([a, n]) => <div key={a} style={{ paddingTop: '1mm', fontWeight: 700 }}>{a} {n}</div>)}
    </div></div>
  </>;
}
