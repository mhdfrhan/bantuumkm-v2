'use client';
import { useState } from 'react';
import { LinkIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { TombolYakin } from './alat';
import { layanan } from './layanan';
import { useRuang } from './ruang';

/** Tautan nota atau status pesanan buat pembeli. */
export function KirimNota({ jenis, id, teks, bisaMatiin }: { jenis: 'transaksi' | 'kerjaan'; id: string; teks: string; /** Buat tautan yang terlanjur nyasar ke orang lain. */ bisaMatiin?: boolean }) {
  const { cabang, bisnis } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  async function kirim() {
    aturSibuk(true);
    const h = await layanan.bagikanNota(cabang, jenis, id);
    aturSibuk(false);
    if (!h.ok) { ingatkan(h.galat.pesan); return; }
    const url = `${location.origin}/nota#${h.data.kode}`;
    // Ada browser yang menolak membuka menu bagikan sesudah menunggu server. Tautannya tetap harus sampai ke tangan orangnya.
    try { if (navigator.share) return await navigator.share({ title: `Nota ${bisnis.nama}`, url }); } catch (g) { if ((g as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); kabari('Tautannya udah disalin'); } catch { ingatkan('Belum bisa dibagikan dari browser ini.'); }
  }
  const tombol = <Button type="button" variant="secondary" disabled={sibuk} onClick={() => void kirim()}><LinkIcon />{teks}</Button>;
  if (!bisaMatiin) return tombol;
  return <>{tombol}<TombolYakin teks="Matiin tautan lama" yakin="Yakin? Yang udah kekirim nggak bisa dibuka lagi" onYakin={async () => { const h = await layanan.cabutNota(cabang, jenis, id); if (h.ok) kabari('Tautan lamanya udah mati'); else ingatkan(h.galat.pesan); }} /></>;
}
