import { useEffect, useState } from 'react';
import type { Hasil } from '@bantu/data/tipe';
import { ingatkan } from '@/ui/kabar';

type Lembar<T> = { items: T[]; next?: string };
/** Halaman kedua dan seterusnya. Kembali ke halaman pertama begitu isinya diambil ulang. */
export function useLanjut<T>(awal: Lembar<T> | null, ambil: (lanjut: string) => Promise<Hasil<Lembar<T>>>) {
  const [sisa, atur] = useState<Lembar<T> | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  useEffect(() => { atur(null); }, [awal]);
  const next = sisa ? sisa.next : awal?.next;
  return {
    isi: [...(awal?.items ?? []), ...(sisa?.items ?? [])], sibuk,
    lagi: next ? async () => { aturSibuk(true); const h = await ambil(next); aturSibuk(false); if (h.ok) atur({ items: [...(sisa?.items ?? []), ...h.data.items], ...(h.data.next && { next: h.data.next }) }); else ingatkan(h.galat.pesan); } : null,
  };
}
