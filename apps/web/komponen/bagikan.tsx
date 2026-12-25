'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CheckIcon, LinkIcon, Share2Icon } from 'lucide-react';

const diam = () => () => {};
/** Bagikan artikel lewat tautan biasa, jadi nggak ada kode dari WhatsApp atau sosmed yang ikut jalan di halaman ini. */
export function Bagikan({ judul, alamat }: { judul: string; alamat: string }) {
  const [salin, aturSalin] = useState<'' | 'jadi' | 'gagal'>('');
  const jeda = useRef<ReturnType<typeof setTimeout>>(undefined);
  /* Menu bagikan bawaan HP, di situ Instagram, TikTok, dan lainnya muncul sesuai yang terpasang. */
  const adaMenu = useSyncExternalStore(diam, () => typeof navigator.share === 'function', () => false);
  useEffect(() => () => clearTimeout(jeda.current), []);
  const [u, t] = [encodeURIComponent(alamat), encodeURIComponent(judul)];
  const TUJUAN = [
    ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(`${judul}\n${alamat}`)}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['X', `https://x.com/intent/post?text=${t}&url=${u}`],
    ['Telegram', `https://t.me/share/url?url=${u}&text=${t}`],
  ] as const;
  async function menyalin() {
    try { await navigator.clipboard.writeText(alamat); aturSalin('jadi'); } catch { aturSalin('gagal'); }
    clearTimeout(jeda.current);
    jeda.current = setTimeout(() => aturSalin(''), 2600);
  }
  return (
    <section className="bagikan" aria-labelledby="judul-bagikan">
      <h2 id="judul-bagikan">Bagikan ke temanmu</h2>
      <div>
        <button type="button" onClick={() => void menyalin()} data-jadi={salin === 'jadi' || undefined}>{salin === 'jadi' ? <CheckIcon aria-hidden /> : <LinkIcon aria-hidden />}{salin === 'jadi' ? 'Udah disalin' : 'Salin link'}</button>
        {TUJUAN.map(([nama, href]) => <a key={nama} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Bagikan ke ${nama}, buka tab baru`}>{nama}</a>)}
        {adaMenu && <button type="button" onClick={() => void navigator.share({ title: judul, url: alamat }).catch(() => {})}><Share2Icon aria-hidden />Lainnya</button>}
      </div>
      <p role="status" className={salin === 'gagal' ? undefined : 'sr-only'}>{salin === 'jadi' ? 'Link artikelnya udah disalin.' : salin === 'gagal' && <>Belum bisa disalin otomatis. Ini linknya: <b>{alamat}</b></>}</p>
    </section>
  );
}
