'use client';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

export const LEPAS = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const PEGAS = 'cubic-bezier(0.34, 1.5, 0.64, 1)';
export const batasi = (n: number) => Math.min(1, Math.max(0, n));
const angka = new Intl.NumberFormat('id-ID');
export const rupiah = (n: number) => `${n < 0 ? '-' : ''}Rp${angka.format(Math.abs(n))}`;
export const useIsoEfek = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const media = () => matchMedia('(prefers-reduced-motion: reduce)');
const ikutiDiam = (f: () => void) => { const m = media(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
export const sedangDiam = () => media().matches;
/** true bila perangkat meminta gerak dikurangi. */
export const useDiam = () => useSyncExternalStore(ikutiDiam, sedangDiam, () => false);

/* Satu putaran gambar untuk semua gerak yang ikut guliran, supaya halaman tetap ringan. */
type Lanjut = boolean | void;
/* Langkah mengukur dulu, lalu mengembalikan fungsi yang mengubah tampilan. Semua ukuran dibaca sebelum ada yang diubah, supaya browser nggak menata ulang halaman berkali-kali dalam satu bingkai. */
type Langkah = (beda: number) => Lanjut | (() => Lanjut);
const gulir = new Set<Langkah>();
let posisi = 0;
let bingkai = 0;
let terakhir = 0;
export const posisiGulir = () => posisi;
export const atasLayar = (el: Element) => el.getBoundingClientRect().top + scrollY - posisi;
export const majuGulir = (el: Element, dari: number, sampai: number) => batasi((dari * innerHeight - atasLayar(el)) / ((dari - sampai) * innerHeight));
function putar(kini: number) {
  bingkai = 0;
  /* Lajunya dihitung dari waktu, jadi sama di layar 60 Hz maupun 120 Hz. Bingkai pertama sesudah diam dihitung satu bingkai biasa. */
  const lama = Math.min(50, terakhir ? kini - terakhir : 1000 / 60);
  const beda = scrollY - posisi;
  posisi = Math.abs(beda) < 0.3 ? scrollY : posisi + beda * (1 - 0.84 ** (lama * 0.06));
  let lanjut = posisi !== scrollY;
  const hasil = [...gulir].map((f) => f(beda));
  for (const h of hasil) if ((typeof h === 'function' ? h() : h) === true) lanjut = true;
  terakhir = lanjut ? kini : 0;
  if (lanjut) bangunkan();
}
export function bangunkan() { if (!bingkai) bingkai = requestAnimationFrame(putar); }

/** Menjalankan `langkah` tiap bingkai selama halaman bergulir. `bersih` dipanggil saat gerak dimatikan. */
export function useGulir(langkah: Langkah, bersih?: () => void) {
  const diam = useDiam();
  const isi = useRef({ langkah, bersih });
  useIsoEfek(() => { isi.current = { langkah, bersih }; });
  /* Efek tata letak, supaya berhenti bersamaan dengan elemennya dilepas. Kalau lebih lambat, satu bingkai bisa jalan tanpa elemen. */
  useIsoEfek(() => {
    if (diam) { isi.current.bersih?.(); return; }
    const f: Langkah = (b) => isi.current.langkah(b);
    if (!gulir.size) {
      posisi = scrollY;
      addEventListener('scroll', bangunkan, { passive: true });
      addEventListener('resize', bangunkan);
    }
    gulir.add(f);
    bangunkan();
    return () => {
      gulir.delete(f);
      if (gulir.size) return;
      removeEventListener('scroll', bangunkan);
      removeEventListener('resize', bangunkan);
    };
  }, [diam]);
}

/** true setelah elemen pertama kali terlihat. */
export function useTerlihat(ref: RefObject<Element | null>, bagian = 0.35) {
  const [terlihat, atur] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const o = new IntersectionObserver((d) => {
      if (!d.some((x) => x.isIntersecting)) return;
      o.disconnect();
      atur(true);
    }, { threshold: bagian });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [ref, bagian]);
  return terlihat;
}

/**
 * Angka yang berjalan ke nilai baru. Mulai dari 0 saat pertama kali terlihat.
 * Teks diganti langsung di elemennya supaya React tidak menggambar ulang tiap bingkai.
 */
export function Angka({ nilai, format = rupiah, lama = 420, jeda = 0, className }: {
  nilai: number; format?: (n: number) => string; lama?: number; jeda?: number; className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [awal] = useState(() => format(nilai));
  const kini = useRef<number | null>(null);
  const cetak = useRef(format);
  const diam = useDiam();
  const terlihat = useTerlihat(ref, 0.6);
  useIsoEfek(() => { cetak.current = format; });
  useIsoEfek(() => { if (!sedangDiam()) { kini.current = 0; ref.current!.textContent = cetak.current(0); } }, []);
  useEffect(() => {
    const el = ref.current!;
    if (diam) { kini.current = nilai; el.textContent = cetak.current(nilai); return; }
    if (!terlihat) return;
    const dari = kini.current ?? 0;
    let id = 0;
    let t0: number | null = null;
    const maju = (t: number) => {
      t0 ??= t + jeda;
      const p = batasi((t - t0) / lama);
      kini.current = Math.round(dari + (nilai - dari) * (1 - (1 - p) ** 3));
      el.textContent = cetak.current(kini.current);
      if (p < 1) id = requestAnimationFrame(maju);
    };
    id = requestAnimationFrame(maju);
    return () => cancelAnimationFrame(id);
  }, [nilai, terlihat, diam, lama, jeda]);
  return <span ref={ref} className={className}>{awal}</span>;
}
