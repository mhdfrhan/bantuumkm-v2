'use client';
import { useRef, type CSSProperties } from 'react';
import { PENGATURAN } from '@bantu/data/pengaturan';
import { Angka, useTerlihat } from '@bantu/ui/gerak';

export function MasaCoba() {
  const HARI = PENGATURAN.trialHari;
  const kotak = useRef<HTMLDivElement>(null);
  const terlihat = useTerlihat(kotak, 0.6);
  return (
    <section id="coba-gratis" className="trial trial--luar" aria-labelledby="judul-trial">
      <div className="trial__isi">
        <h2 id="judul-trial" data-masuk="naik">Coba <b><Angka nilai={HARI} format={String} lama={1500} /></b> hari, gratis</h2>
        <p data-masuk="naik">Cobain dulu. Cocok? Baru pilih paket.</p>
      </div>
      <div className="trial__hari" aria-hidden="true" ref={kotak} data-jalan={terlihat || undefined}>
        {Array.from({ length: HARI }, (_, i) => <i key={i} style={{ '--h': i / HARI } as CSSProperties} />)}
      </div>
      <ol>
        <li data-masuk="naik"><b>Hari pertama</b>Daftar, terus langsung coba jualan.</li>
        <li data-masuk="naik"><b>Sebelum habis</b>Kami ingetin dulu, jadi nggak kaget.</li>
        <li data-masuk="naik"><b>Hari ke-{HARI}</b>Pilih paket kalau mau lanjut. Kalau nggak, catatannya masih bisa kamu lihat.</li>
      </ol>
    </section>
  );
}
