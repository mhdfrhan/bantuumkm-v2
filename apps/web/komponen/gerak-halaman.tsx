'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { atasLayar, bangunkan, useDiam, useGulir } from '@bantu/ui/gerak';

/**
 * Menandai elemen saat pertama kali terlihat, lalu CSS yang menggerakkannya:
 * data-tampak untuk judul dan kartu besar, data-masuk untuk isi yang masuk bergantian,
 * data-melayang untuk gambar yang bergeser pelan mengikuti guliran.
 */
export function GerakHalaman() {
  const jalur = usePathname();
  const diam = useDiam();
  const melayang = useRef<{ el: HTMLElement; jauh: number }[]>([]);

  useEffect(() => { document.documentElement.classList.toggle('gerak', !diam); }, [diam]);
  useEffect(() => {
    const tandai = (el: Element, o: IntersectionObserver) => { el.setAttribute('data-tiba', ''); o.unobserve(el); };
    const besar = new IntersectionObserver((d, o) => d.forEach((x) => x.isIntersecting && tandai(x.target, o)), { rootMargin: '0px 0px -14% 0px' });
    const isi = new IntersectionObserver((d, o) => {
      d.filter((x) => x.isIntersecting).forEach(({ target }, i) => {
        (target as HTMLElement).style.setProperty('--u', String(Math.min(i, 9)));
        tandai(target, o);
      });
    }, { rootMargin: '0px 0px -7% 0px' });
    document.querySelectorAll('[data-tampak]:not([data-tiba])').forEach((el) => besar.observe(el));
    document.querySelectorAll('[data-masuk]:not([data-tiba])').forEach((el) => isi.observe(el));
    melayang.current = [...document.querySelectorAll<HTMLElement>('[data-melayang]')].map((el) => ({ el, jauh: Number(el.dataset.melayang) || 34 }));
    bangunkan();
    return () => { besar.disconnect(); isi.disconnect(); };
  }, [jalur]);
  useGulir(() => {
    for (const { el, jauh } of melayang.current) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -120 || r.top > innerHeight + 120) continue;
      const letak = (atasLayar(el) + r.height / 2) / innerHeight - 0.5;
      el.style.translate = `0 ${(Math.max(-0.7, Math.min(0.7, letak)) * jauh).toFixed(1)}px`;
    }
  }, () => melayang.current.forEach(({ el }) => { el.style.translate = ''; }));
  return null;
}
