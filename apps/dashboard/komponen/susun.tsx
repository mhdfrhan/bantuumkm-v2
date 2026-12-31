'use client';
import { useLayoutEffect, useRef, type ComponentProps } from 'react';

const BARIS = 4, JARAK = 12;
/**
 * Petak yang kartunya setinggi isinya masing-masing. Kartu berikutnya naik ke kolom yang paling pendek, jadi nggak ada ruang kosong.
 * Jumlah kolomnya tetap diatur lewat grid-cols, dan urutan bacanya tetap urutan daftarnya. Tiap li berisi satu kartu.
 */
export function Susun({ className = '', ...sisa }: ComponentProps<'ul'>) {
  const wadah = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const ukur = (kartu: Element) => { (kartu.parentElement as HTMLElement).style.gridRowEnd = `span ${Math.ceil((kartu.getBoundingClientRect().height + JARAK) / BARIS)}`; };
    const pantau = new ResizeObserver((semua) => semua.forEach((x) => ukur(x.target)));
    for (const li of wadah.current!.children) if (li.firstElementChild) pantau.observe(li.firstElementChild);
    return () => pantau.disconnect();
  }, [sisa.children]);
  return <ul ref={wadah} {...sisa} className={`grid items-start gap-x-3 ${className}`} style={{ gridAutoRows: BARIS }} />;
}
