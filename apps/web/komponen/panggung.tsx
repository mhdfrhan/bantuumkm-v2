'use client';
import { useEffect, useRef } from 'react';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { bangunkan, posisiGulir, useGulir } from '@bantu/ui/gerak';
import { PeragaDashboard, PeragaHp, useLakon } from './peraga';

const BENDA: [NamaGambar, number][] = [['toko', 1], ['kopi', 1.5], ['cuci', 1], ['gunting', 0.6], ['kamera', 0.6], ['roti', 1.5]];

/** Aplikasi, dashboard, dan benda di sekelilingnya. Mengambang pelan sendiri, dan ikut bergeser mengikuti guliran dan penunjuk. */
export function Panggung() {
  const panggung = useRef<HTMLDivElement>(null);
  const benda = useRef<(HTMLDivElement | null)[]>([]);
  const hp = useRef<HTMLDivElement>(null);
  const dash = useRef<HTMLDivElement>(null);
  const p = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const adegan = useLakon(panggung);

  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const area = panggung.current!.parentElement!;
    const gerak = (e: PointerEvent) => {
      const r = area.getBoundingClientRect();
      p.current.tx = (e.clientX - r.left) / r.width * 2 - 1;
      p.current.ty = (e.clientY - r.top) / r.height * 2 - 1;
      bangunkan();
    };
    const pulang = () => { p.current.tx = 0; p.current.ty = 0; bangunkan(); };
    area.addEventListener('pointermove', gerak);
    area.addEventListener('pointerleave', pulang);
    return () => { area.removeEventListener('pointermove', gerak); area.removeEventListener('pointerleave', pulang); };
  }, []);
  useGulir(() => {
    const t = p.current;
    t.x += (t.tx - t.x) * 0.09;
    t.y += (t.ty - t.y) * 0.09;
    if (posisiGulir() < innerHeight * 1.5) {
      /* Di ponsel benda bergeser sedikit saja supaya tidak menutupi isi layar HP. */
      const g = posisiGulir() / innerHeight * (innerWidth < 768 ? 0.15 : 1);
      benda.current.forEach((el, i) => {
        const dalam = BENDA[i]![1];
        el!.style.transform = `translate3d(${(t.x * dalam * 26).toFixed(1)}px, ${(t.y * dalam * 18 - g * dalam * 110).toFixed(1)}px, 0) rotate(${(g * (i % 2 ? 1 : -1) * 12 + t.x * 4).toFixed(2)}deg)`;
      });
      hp.current!.style.transform = `translate3d(${(t.x * 16).toFixed(1)}px, ${(t.y * 10 - g * 46).toFixed(1)}px, 0) rotateX(${(-t.y * 5).toFixed(2)}deg) rotateY(${(t.x * 9).toFixed(2)}deg)`;
      dash.current!.style.transform = `translate3d(${(t.x * -12).toFixed(1)}px, ${(t.y * -8 + g * 34).toFixed(1)}px, 0) rotateX(${(-t.y * 3).toFixed(2)}deg) rotateY(${(t.x * 5).toFixed(2)}deg)`;
    }
    return Math.abs(t.tx - t.x) + Math.abs(t.ty - t.y) >= 0.002;
  }, () => { for (const el of [...benda.current, hp.current, dash.current]) if (el) el.style.transform = ''; });
  return (
    <div className="panggung" ref={panggung} role="img" aria-label="Contoh tampilan aplikasi dan dashboard: jualan yang dicatat di HP langsung masuk ke uang hari ini">
      <div className="dash" ref={dash} aria-hidden="true"><div className="dash__masuk"><PeragaDashboard adegan={adegan} /></div></div>
      <div aria-hidden="true">
        {BENDA.map(([n], i) => <div key={n} className={`benda benda--${n}`} ref={(el) => { benda.current[i] = el; }}><Gambar nama={n} sizes="(max-width: 767px) 100px, 27vw" /></div>)}
      </div>
      <div className="hp" ref={hp} aria-hidden="true"><div className="hp__masuk"><PeragaHp adegan={adegan} /></div></div>
    </div>
  );
}
