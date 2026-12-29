'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type Lenis from 'lenis';
import { useDiam } from '@bantu/ui/gerak';
import 'lenis/dist/lenis.css';

/**
 * Guliran roda mouse dan touchpad dihaluskan Lenis. Layar sentuh tetap memakai guliran bawaan HP, karena itu yang paling lancar,
 * jadi HP nggak perlu mengunduhnya sama sekali. Mati sendiri kalau perangkatnya minta gerak dikurangi.
 */
export function GuliranHalus() {
  const diam = useDiam();
  const jalur = usePathname();
  const lenis = useRef<Lenis | null>(null);
  useEffect(() => {
    if (diam || !matchMedia('(any-pointer: fine)').matches) return;
    let batal = false;
    const pasang = async () => {
      const { default: Mesin } = await import('lenis');
      if (batal) return;
      lenis.current = new Mesin({
        autoRaf: true,
        allowNestedScroll: true,
        /* Selagi panel atau poster terbuka, halaman di belakangnya diam. */
        virtualScroll: () => !document.body.hasAttribute('data-scroll-locked'),
      });
    };
    /* Pindah lewat tautan atau tombol kembali diurus browser, jadi sisa lajunya dibuang dulu. */
    const lepas = (e: Event) => { if (e.type === 'popstate' || (e.target as Element).closest?.('a[href]')) lenis.current?.reset(); };
    /* Safari lama belum punya requestIdleCallback. */
    const adaJeda = 'requestIdleCallback' in window;
    const nanti = adaJeda ? requestIdleCallback(pasang, { timeout: 2000 }) : Number(setTimeout(pasang, 300));
    addEventListener('click', lepas, true);
    addEventListener('popstate', lepas);
    return () => {
      batal = true;
      if (adaJeda) cancelIdleCallback(nanti); else clearTimeout(nanti);
      removeEventListener('click', lepas, true);
      removeEventListener('popstate', lepas);
      lenis.current?.destroy();
      lenis.current = null;
    };
  }, [diam]);
  useEffect(() => { lenis.current?.reset(); }, [jalur]);
  return null;
}
