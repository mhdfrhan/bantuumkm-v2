'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Gambar } from '@bantu/ui/components/gambar';
import { LEPAS, PEGAS, sedangDiam, useIsoEfek } from '@bantu/ui/gerak';
import { usahaTampil } from '@/isi/usaha';

export function PilihUsaha() {
  const [i, aturI] = useState(0);
  const semua = usahaTampil();
  const u = semua[i]!;
  const daftar = useRef<HTMLDivElement>(null);
  const isi = useRef<HTMLDivElement>(null);
  const pertama = useRef(true);

  useIsoEfek(() => {
    if (pertama.current) { pertama.current = false; return; }
    const diam = sedangDiam();
    const d = daftar.current!;
    const kartu = d.children[i] as HTMLElement;
    if (d.scrollWidth > d.clientWidth) d.scrollTo({ left: kartu.offsetLeft - (d.clientWidth - kartu.offsetWidth) / 2, behavior: diam ? 'instant' : 'smooth' });
    if (diam) return;
    isi.current!.querySelector('img')!.animate([{ transform: 'translateX(-30%) rotate(-26deg) scale(0.55)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 760, easing: PEGAS });
    isi.current!.querySelectorAll('.modul__teks > h3, .modul__teks > p, .modul__teks dl > div').forEach((el, n) => el.animate([{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(34px)' }, { clipPath: 'inset(-10% 0 -20% 0)', transform: 'none' }], { duration: 620, delay: n * 45, easing: LEPAS, fill: 'backwards' }));
  }, [i]);
  return (
    <>
      <fieldset>
        <legend className="sr-only">Jenis usaha</legend>
        <div className="modul__daftar" ref={daftar}>
          {semua.map((x, n) => (
            <label key={x.kunci} className="jenis" data-masuk="muncul">
              <input type="radio" name="jenis" checked={n === i} onChange={() => aturI(n)} />
              <span><Gambar nama={x.gambar} kecil /><b>{x.singkat}</b></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="modul__isi" data-warna={u.warna} ref={isi} data-masuk="naik">
        <div className="modul__gambar" data-melayang="34"><Gambar nama={u.gambar} /></div>
        <div className="modul__teks">
          <h3>{u.nama}</h3>
          <p>{u.ringkas}</p>
          <dl>{u.menu.map(([a, b], n) => <div key={n}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
          <p className="modul__tahap">{u.tahap}</p>
          <Link className="tautan" href={`/jenis-usaha#${u.kunci}`}>Lihat lebih lengkap</Link>
        </div>
        <p className="sr-only" role="status">{i > 0 && `${u.nama}. ${u.ringkas}`}</p>
      </div>
    </>
  );
}
