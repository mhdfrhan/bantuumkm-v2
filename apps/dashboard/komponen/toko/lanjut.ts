'use client';
import { useEffect, useState } from 'react';
import { ingatkan } from '@bantu/ui/components/kabar';
import type { Hasil } from '@bantu/data/tipe';

/** Halaman kedua dan seterusnya. Kembali ke halaman pertama begitu isinya diambil ulang. */
export function useLanjut<T>(awal: { items: T[]; next?: string } | null, ambil: (lanjut: string) => Promise<Hasil<{ items: T[]; next?: string }>>) {
  const [sisa, atur] = useState<{ items: T[]; next?: string } | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  useEffect(() => { atur(null); }, [awal]);
  const next = sisa ? sisa.next : awal?.next;
  return {
    isi: [...(awal?.items ?? []), ...(sisa?.items ?? [])], sibuk,
    lagi: next ? async () => { aturSibuk(true); const h = await ambil(next); aturSibuk(false); if (h.ok) atur({ items: [...(sisa?.items ?? []), ...h.data.items], ...(h.data.next && { next: h.data.next }) }); else ingatkan(h.galat.pesan); } : null,
  };
}
