'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { IsiToko, TokoKu } from '@bantu/data/tipe';

/** Rancangan toko yang lagi diutak-atik. Belum dikirim sebelum disimpan, dan tiap langkahnya bisa diurungkan. */
export function useRancangan(t: TokoKu) {
  const [isi, aturIsi] = useState(t.draft);
  const [lama, aturLama] = useState<IsiToko[]>([]);
  const [kotor, aturKotor] = useState(false);
  const terakhir = useRef(0), kini = useRef(isi);
  useEffect(() => { kini.current = isi; });
  /* Yang datang dari server cuma dipakai kalau nggak ada yang lagi diubah di sini. */
  const versi = useRef(t.version);
  useEffect(() => { if (t.version === versi.current) return; versi.current = t.version; if (!kotor) { aturIsi(t.draft); aturLama([]); } }, [t, kotor]);
  useEffect(() => {
    if (!kotor) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', f);
    return () => removeEventListener('beforeunload', f);
  }, [kotor]);
  const ubah = useCallback((f: (x: IsiToko) => IsiToko) => {
    /* Ketikan yang berurutan dihitung satu langkah. */
    const sebelum = kini.current, baru = f(sebelum), jeda = Date.now() - terakhir.current;
    if (baru === sebelum) return;
    terakhir.current = Date.now();
    if (jeda > 700) aturLama((x) => [...x, sebelum].slice(-40));
    kini.current = baru; aturIsi(baru); aturKotor(true);
  }, []);
  return {
    isi, ubah, kotor, bisaUrung: lama.length > 0,
    urung: () => { const x = lama.at(-1); if (!x) return; kini.current = x; aturIsi(x); aturLama(lama.slice(0, -1)); aturKotor(true); terakhir.current = 0; },
    tersimpan: (x: TokoKu) => { versi.current = x.version; kini.current = x.draft; aturIsi(x.draft); aturKotor(false); },
  };
}
export type Rancangan = ReturnType<typeof useRancangan>;
