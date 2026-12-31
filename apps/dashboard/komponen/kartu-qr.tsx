'use client';
import { useEffect, useRef } from 'react';
import { DownloadIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan } from '@bantu/ui/components/kabar';
import { ATAP, HIASAN, KARTU, kartuQr, KOTAK_QR, LEMBAR, LOGO_KARTU, WARNA_KARTU, type IsiKartu } from '@bantu/data/kartu-qr';

/** Yang tampil di layar persis gambar yang disimpan. Digambar di perangkat ini, isinya nggak dikirim ke layanan mana pun. */
export function KartuQr({ isi, judul, ajakan, bawah, nama }: IsiKartu & { nama: string }) {
  const kanvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let batal = false;
    void document.fonts.ready.then(() => {
      const g = kanvas.current?.getContext('2d'), k = kartuQr({ isi, judul, ajakan, bawah });
      if (batal || !g || !k) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = WARNA_KARTU.alas; g.fillRect(0, 0, KARTU.lebar, KARTU.tinggi);
      g.fillStyle = WARNA_KARTU.terang; g.globalAlpha = 0.18;
      for (const h of HIASAN) { g.beginPath(); g.arc(h.x, h.y, h.r, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      for (const a of ATAP) { g.fillStyle = a.warna; g.fill(new Path2D(a.jalur)); }
      g.fillStyle = WARNA_KARTU.putih; g.beginPath(); g.roundRect(LEMBAR.x, LEMBAR.y, LEMBAR.lebar, LEMBAR.tinggi, LEMBAR.sudut); g.fill();
      g.setTransform(k.qr.skala, 0, 0, k.qr.skala, KOTAK_QR.x, KOTAK_QR.y); g.fillStyle = '#000'; g.fill(new Path2D(k.qr.jalur));
      g.setTransform(LOGO_KARTU.skala, 0, 0, LOGO_KARTU.skala, LOGO_KARTU.x, LOGO_KARTU.y);
      for (const l of LOGO_KARTU.jalur) { g.fillStyle = l.warna; g.fill(new Path2D(l.d)); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      const huruf = getComputedStyle(document.body).fontFamily;
      for (const t of k.tulisan) { g.font = `${t.tebal ? 800 : 500} ${t.besar}px ${huruf}`; g.fillStyle = t.warna; g.textAlign = t.kiri ? 'left' : 'center'; g.fillText(t.teks, t.x, t.y, 700); }
    });
    return () => { batal = true; };
  }, [isi, judul, ajakan, bawah]);
  const simpan = () => kanvas.current?.toBlob((b) => {
    if (!b) return ingatkan('Gambarnya belum bisa disimpan dari browser ini');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: `${nama}.png` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
  return <>
    <canvas ref={kanvas} width={KARTU.lebar} height={KARTU.tinggi} role="img" aria-label={`Kartu QR ${judul}`} className="mx-auto h-auto w-full max-w-[17rem] rounded-3xl" />
    <Button size="lg" onClick={simpan}><DownloadIcon />Simpan gambarnya</Button>
  </>;
}
