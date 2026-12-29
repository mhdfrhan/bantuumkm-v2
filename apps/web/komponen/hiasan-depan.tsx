'use client';
import { useRef } from 'react';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { batasi, majuGulir, useGulir } from '@bantu/ui/gerak';

/** Label harga yang berayun saat halaman digulir. */
export function LabelAyun() {
  const el = useRef<HTMLImageElement>(null);
  const ayun = useRef({ sudut: 0, laju: 0 });
  useGulir((beda) => {
    const a = ayun.current;
    a.laju = (a.laju - a.sudut * 0.045 + beda * 0.004) * 0.93;
    a.sudut = Math.max(-22, Math.min(22, a.sudut + a.laju));
    const lanjut = Math.abs(a.sudut) + Math.abs(a.laju) >= 0.02;
    if (!lanjut) { a.sudut = 0; a.laju = 0; }
    const r = el.current!.getBoundingClientRect();
    const kelihatan = r.bottom > -120 && r.top < innerHeight + 120;
    return () => { if (kelihatan) el.current!.style.transform = `rotate(${a.sudut.toFixed(2)}deg)`; return lanjut; };
  }, () => { el.current!.style.transform = ''; });
  return <div className="harga__gambar" aria-hidden="true"><Gambar nama="label" ref={el} /></div>;
}

const BARIS: NamaGambar[] = ['kamera', 'baju', 'kopi', 'toko', 'cuci', 'roti', 'truk'];
/** Semua benda berbaris naik di penutup halaman. */
export function Barisan() {
  const el = useRef<HTMLDivElement>(null);
  const tadi = useRef(-1);
  const isi = () => [...el.current!.children] as HTMLElement[];
  useGulir(() => {
    const b = majuGulir(el.current!, 1.02, 0.5);
    if (b === tadi.current) return;
    tadi.current = b;
    return () => isi().forEach((x, i) => {
      const sisa = (1 - batasi(b * 1.7 - Math.abs(i - 3) * 0.2)) ** 3;
      x.style.transform = `translateY(${(sisa * 85).toFixed(1)}%) rotate(${(sisa * (i - 3) * 12).toFixed(1)}deg)`;
    });
  }, () => { tadi.current = -1; isi().forEach((x) => { x.style.transform = ''; }); });
  return <div className="barisan" aria-hidden="true" ref={el}>{BARIS.map((n) => <div key={n}><Gambar nama={n} sizes="(max-width: 979px) 100px, 25vw" /></div>)}</div>;
}
