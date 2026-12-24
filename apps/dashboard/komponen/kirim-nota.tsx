'use client';
import { useState } from 'react';
import { LinkIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { kabari } from '@bantu/ui/components/kabar';
import { layanan } from './layanan';
import { useRuang } from './ruang';

/** Tautan nota atau status pesanan buat pembeli. */
export function KirimNota({ jenis, id, teks }: { jenis: 'transaksi' | 'kerjaan'; id: string; teks: string }) {
  const { cabang, bisnis } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  async function kirim() {
    aturSibuk(true);
    const h = await layanan.bagikanNota(cabang, jenis, id);
    aturSibuk(false);
    if (!h.ok) { kabari(h.galat.pesan); return; }
    const url = `${location.origin}/nota#${h.data.kode}`;
    try {
      if (navigator.share) await navigator.share({ title: `Nota ${bisnis.nama}`, url });
      else { await navigator.clipboard.writeText(url); kabari('Tautannya udah disalin'); }
    } catch (g) { if ((g as Error).name !== 'AbortError') kabari('Belum bisa dibagikan dari browser ini.'); }
  }
  return <Button type="button" variant="secondary" disabled={sibuk} onClick={() => void kirim()}><LinkIcon />{teks}</Button>;
}
