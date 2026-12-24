import { useSyncExternalStore } from 'react';

/** Catatan kecil yang tinggal di HP ini saja, misalnya antrean kirim dan pilihan printer. */
export function buatSimpanan<T>(kunci: string, awal: T) {
  const nama = `bantuumkm-hp-${kunci}`;
  let isi: T | undefined;
  const pendengar = new Set<() => void>();
  const baca = (): T => {
    if (isi === undefined) { try { const t = localStorage.getItem(nama); isi = t === null ? awal : { ...awal, ...(JSON.parse(t) as T) }; } catch { isi = awal; } }
    return isi;
  };
  return {
    baca,
    /** false berarti penyimpanan HP menolak, jadi pemanggilnya wajib memberi tahu. */
    ubah(f: (lama: T) => T): boolean {
      const baru = f(baca());
      try { localStorage.setItem(nama, JSON.stringify(baru)); } catch { return false; }
      isi = baru; pendengar.forEach((p) => p());
      return true;
    },
    usePakai: () => useSyncExternalStore((f) => { pendengar.add(f); return () => { pendengar.delete(f); }; }, baca, () => awal),
  };
}
