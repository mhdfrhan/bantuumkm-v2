'use client';
import { useRef } from 'react';
import { atasLayar, batasi, majuGulir, useGulir } from '@bantu/ui/gerak';
import { TombolTautan } from '@bantu/ui/components/tombol';
import { Judul } from './judul';

const LANGKAH = [['Ceritain usahamu', 'Pakai bahasa sehari-hari aja.'], ['Cek menunya', 'Udah kami isiin, tinggal dicek.'], ['Bikin akun', 'Nama, nomor WA, sama kata sandi.'], ['Coba jualan', 'Latihan dulu, nggak masuk laporan kok.']];
const DATAR = 'M125 60C200 0 300 0 375 60s175 60 250 0 175-60 250 0';

/** Garisnya tergambar mengikuti guliran. Di layar lebar bagian ini menempel sampai selesai. Kartunya melebar sampai memenuhi layar sebelum garisnya mulai jalan. */
export function LangkahMulai() {
  const luar = useRef<HTMLElement>(null);
  const lekat = useRef<HTMLDivElement>(null);
  const jalan = useRef<HTMLDivElement>(null);
  const tadi = useRef({ b: -1, p: -1 });
  const lebar = (b: number) => { luar.current!.style.clipPath = b === 1 ? 'none' : `inset(0 calc(var(--sela) * ${(1 - b).toFixed(4)}) round calc(var(--bulat) * ${(1 - b).toFixed(4)}))`; };
  const gambar = (b: number, p: number) => {
    if (b !== tadi.current.b) lebar(b);
    const sama = p === tadi.current.p;
    tadi.current = { b, p };
    if (sama) return;
    jalan.current!.style.setProperty('--p', p.toFixed(4));
    jalan.current!.querySelectorAll('.langkah').forEach((l, i) => l.toggleAttribute('data-aktif', p >= 0.12 + i * 0.25));
  };
  useGulir(() => {
    const p = getComputedStyle(lekat.current!).position === 'sticky'
      ? batasi((-atasLayar(luar.current!) / (luar.current!.getBoundingClientRect().height - innerHeight)) * 1.1 + 0.08)
      : majuGulir(jalan.current!, 0.72, 0.12);
    const b = majuGulir(luar.current!, 0.85, 0.4);
    return () => gambar(b, p);
  }, () => gambar(1, 1));
  return (
    <section id="cara-mulai" className="mulai" aria-labelledby="judul-mulai" ref={luar}>
      <div className="mulai__lekat" ref={lekat}>
        <Judul id="judul-mulai" teks="Mulainya cuma empat langkah" />
        <p className="ringkas" data-masuk="naik">Nggak ada kode yang harus ditunggu.</p>
        <div className="jalan" ref={jalan}>
          <svg className="jalan__garis jalan__garis--datar" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true"><path className="samar" d={DATAR} /><path className="terang" d={DATAR} /></svg>
          <svg className="jalan__garis jalan__garis--tegak" viewBox="0 0 40 400" preserveAspectRatio="none" aria-hidden="true"><path className="samar" d="M20 0v400" /><path className="terang" d="M20 0v400" /></svg>
          <ol>{LANGKAH.map(([a, b], i) => <li key={a} className="langkah" data-aktif=""><span className="langkah__nomor" aria-hidden="true">{i + 1}</span><h3>{a}</h3><p>{b}</p></li>)}</ol>
        </div>
        <p className="lanjut" data-masuk="naik"><TombolTautan teks="Lihat cara daftar" href="/cara-daftar" size="lg" variant="putih" /></p>
      </div>
    </section>
  );
}
