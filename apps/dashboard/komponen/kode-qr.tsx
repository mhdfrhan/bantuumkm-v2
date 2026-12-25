import { useMemo } from 'react';
import { buatQr, jalurQr } from '@bantu/data/qr';
import { cn } from '@bantu/ui/lib/utils';

/** Digambar di perangkat ini. Isinya nggak pernah dikirim ke layanan gambar mana pun. */
export function KodeQr({ isi, label, className }: { isi: string; label: string; className?: string }) {
  const m = useMemo(() => { const q = buatQr(isi); return q && { sisi: q.length + 8, jalur: jalurQr(q) }; }, [isi]);
  return m && <svg viewBox={`-4 -4 ${m.sisi} ${m.sisi}`} role="img" aria-label={label} shapeRendering="crispEdges" className={cn('mx-auto w-full max-w-60 rounded-3xl bg-white', className)}><path d={m.jalur} fill="#000" /></svg>;
}

/** Gambar QRIS buat disimpan, lengkap sama totalnya, supaya bisa dibayar dari HP yang sama. */
export async function simpanQr({ isi, atas, tengah, bawah, nama }: { isi: string; atas: string; tengah: string; bawah: string; nama: string }): Promise<boolean> {
  const m = buatQr(isi);
  const kanvas = document.createElement('canvas');
  const g = kanvas.getContext('2d');
  if (!m || !g) return false;
  const kotak = Math.floor(880 / (m.length + 8)), lebar = kotak * m.length, kiri = Math.round((1080 - lebar) / 2);
  kanvas.width = 1080; kanvas.height = 1440;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1080, 1440);
  g.fillStyle = '#000'; g.textAlign = 'center';
  const huruf = getComputedStyle(document.body).fontFamily;
  g.font = `800 56px ${huruf}`; g.fillText(atas, 540, 130, 960);
  g.font = `800 92px ${huruf}`; g.fillText(tengah, 540, 260, 960);
  m.forEach((b, y) => b.forEach((gelap, x) => gelap && g.fillRect(kiri + x * kotak, 340 + y * kotak, kotak, kotak)));
  g.font = `500 36px ${huruf}`; g.fillText(bawah, 540, 340 + lebar + 90, 960);
  const berkas = await new Promise<Blob | null>((r) => kanvas.toBlob(r, 'image/png'));
  if (!berkas) return false;
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(berkas), download: `${nama}.png` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
