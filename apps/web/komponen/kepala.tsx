'use client';
import Link from 'next/link';
import { ChevronDownIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type PointerEvent as Penunjuk } from 'react';
import { ALAMAT } from '@bantu/data/pengaturan';
import { Gambar, Logo } from '@bantu/ui/components/gambar';
import { TombolTautan } from '@bantu/ui/components/tombol';
import { MENU } from '@/isi/menu';
import { ajakan } from '@/isi/setelan';
import { urut } from './judul';

export function Kepala() {
  const jalur = usePathname();
  const [buka, aturBuka] = useState(false);
  const [grup, aturGrup] = useState<string | null>(null);
  const tutup = () => { aturBuka(false); aturGrup(null); };
  const kepala = useRef<HTMLElement>(null);
  const tombol = useRef<HTMLButtonElement>(null);
  const alas = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!buka && !grup) return;
    const tekan = (e: KeyboardEvent) => { if (e.key === 'Escape') { (grup ? kepala.current?.querySelector<HTMLElement>('.grup__tombol[aria-expanded="true"]') : tombol.current)?.focus(); if (grup) aturGrup(null); else aturBuka(false); } };
    const luar = (e: PointerEvent) => { if (!kepala.current?.contains(e.target as Node)) { aturBuka(false); aturGrup(null); } };
    document.addEventListener('keydown', tekan);
    document.addEventListener('pointerdown', luar);
    return () => { document.removeEventListener('keydown', tekan); document.removeEventListener('pointerdown', luar); };
  }, [buka, grup]);
  /* Di PC dropdown-nya kebuka begitu diarahkan. Tutupnya ditunda sebentar supaya nggak hilang waktu mouse-nya lewat celah. */
  const nanti = useRef(0);
  const pakaiMouse = (e: Penunjuk) => e.pointerType === 'mouse' && matchMedia('(min-width: 900px)').matches;
  const arahkan = (nama: string) => (e: Penunjuk) => { if (pakaiMouse(e)) { clearTimeout(nanti.current); aturGrup(nama); } };
  const tinggalkan = (e: Penunjuk) => { if (pakaiMouse(e)) { clearTimeout(nanti.current); nanti.current = window.setTimeout(() => aturGrup(null), 180); } };
  useEffect(() => () => clearTimeout(nanti.current), []);
  const lewatMouse = useRef(false);
  const sorot = (a: HTMLElement) => {
    alas.current!.style.width = `${a.offsetWidth}px`;
    alas.current!.style.transform = `translateX(${a.offsetLeft}px)`;
  };
  return (
    <header className="atas" ref={kepala}>
      <div className="atas__isi">
        <Link className="logo" href="/"><Logo /></Link>
        <nav id="menu" className={buka ? 'menu menu--buka' : 'menu'} aria-label="Menu utama">
          {MENU.map((m, i) => {
            if ('href' in m) return (
              <Link key={m.teks} href={m.href} style={urut(i)} aria-current={jalur === m.href ? 'page' : undefined}
                onClick={tutup} onPointerEnter={(e) => sorot(e.currentTarget)} onFocus={(e) => sorot(e.currentTarget)}>{m.teks}</Link>
            );
            const terbuka = grup === m.teks;
            return (
              <div key={m.teks} className="grup" onPointerEnter={arahkan(m.teks)} onPointerLeave={tinggalkan}>
                <button type="button" className="grup__tombol" style={urut(i)} aria-expanded={terbuka} aria-controls={`menu-${i}`} data-kini={m.anak.some((x) => x.href === jalur) || undefined}
                  onPointerDown={(e) => { lewatMouse.current = pakaiMouse(e); }} onClick={() => { aturGrup(terbuka && !lewatMouse.current ? null : m.teks); lewatMouse.current = false; }} onPointerEnter={(e) => sorot(e.currentTarget)} onFocus={(e) => sorot(e.currentTarget)}>{m.teks}<ChevronDownIcon aria-hidden="true" /></button>
                <div id={`menu-${i}`} className={terbuka ? 'anak anak--buka' : 'anak'}><div>
                  {m.anak.map((x) => <Link key={x.href} href={x.href} aria-current={jalur === x.href ? 'page' : undefined} onClick={tutup}><Gambar nama={x.gambar} kecil /><span><b>{x.teks}</b><small>{x.ket}</small></span></Link>)}
                </div></div>
              </div>
            );
          })}
          <a className="menu__masuk" href={`${ALAMAT.dashboard}/masuk`} style={urut(MENU.length)}>Masuk</a>
          <span className="menu__alas" aria-hidden="true" ref={alas} />
        </nav>
        <div className="atas__aksi">
          <a href={`${ALAMAT.dashboard}/masuk`}>Masuk</a>
          <TombolTautan {...ajakan('Coba gratis')} size="sm" className="min-h-[46px] max-[479.98px]:hidden" />
        </div>
        <button className="tombol-menu" type="button" aria-expanded={buka} aria-controls="menu" ref={tombol} onClick={() => { aturBuka(!buka); aturGrup(null); }}>
          <span>{buka ? 'Tutup' : 'Menu'}</span><i aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
