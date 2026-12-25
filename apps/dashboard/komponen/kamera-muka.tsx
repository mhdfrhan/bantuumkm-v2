'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@bantu/ui/lib/utils';
import { KATA_MUKA, type HasilMuka } from '@bantu/data/muka';

const [LEBAR, TINGGI] = [120, 160];
/** Mukanya harus pas terus selama ini, supaya fotonya nggak goyang. */
const TAHAN = 750;
/** Tanda centangnya sempat kelihatan dulu, baru pindah ke PIN. */
const PAMIT = 560;
const OVAL = { cx: 150, cy: 192, rx: 108, ry: 144, fill: 'none' } as const;
/** Setengah kanan dan setengah kiri oval, dua-duanya dari atas ke bawah. */
const SISI = ['M150 48A108 144 0 0 1 150 336', 'M150 48A108 144 0 0 0 150 336'];
const PALING_BESAR = 58000;
type Gagal = 'izin' | 'rusak';

/** Bagian tengah video, 3 banding 4. Sama persis dengan yang kelihatan di layar. */
function potong(v: HTMLVideoElement): [number, number, number, number] {
  const w = Math.min(v.videoWidth, v.videoHeight * 0.75);
  const h = w / 0.75;
  return [(v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h];
}
function jepret(v: HTMLVideoElement): string {
  const k = document.createElement('canvas');
  [k.width, k.height] = [360, 480];
  k.getContext('2d')!.drawImage(v, ...potong(v), 0, 0, 360, 480);
  for (let mutu = 0.8; ; mutu -= 0.12) {
    const isi = k.toDataURL('image/jpeg', mutu).split(',')[1]!;
    if (isi.length <= PALING_BESAR || mutu < 0.3) return isi;
  }
}

/** Kamera depan yang memotret sendiri begitu mukanya pas di tengah. Gambarnya diperiksa di perangkat ini, nggak dikirim ke mana pun. */
export function KameraMuka({ onFoto, onGagal }: { onFoto: (jpeg: string) => void; onGagal: (kenapa: Gagal) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [nyala, aturNyala] = useState(false);
  const [hasil, aturHasil] = useState<HasilMuka>('cari');
  const [jadi, aturJadi] = useState(false);
  const panggil = useRef({ onFoto, onGagal });
  useEffect(() => { panggil.current = { onFoto, onGagal }; });
  useEffect(() => {
    let hidup = true;
    let aliran: MediaStream | null = null;
    let jam = 0;
    const gagal = (k: Gagal) => { if (hidup) panggil.current.onGagal(k); };
    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { gagal('rusak'); return; }
      try {
        const [s, { nilaiMuka }] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } }), import('@bantu/data/muka')]);
        aliran = s;
        const v = video.current;
        if (!hidup || !v) { s.getTracks().forEach((t) => t.stop()); return; }
        s.getVideoTracks()[0]?.addEventListener('ended', () => gagal('rusak'));
        v.srcObject = s;
        await v.play();
        if (!hidup) return;
        aturNyala(true);
        const k = document.createElement('canvas');
        [k.width, k.height] = [LEBAR, TINGGI];
        const g = k.getContext('2d', { willReadFrequently: true })!;
        const abu = new Uint8Array(LEBAR * TINGGI);
        let pas = 0;
        const periksa = () => {
          if (!hidup) return;
          const mulai = performance.now();
          let h: HasilMuka = 'cari';
          if (v.videoWidth) {
            g.drawImage(v, ...potong(v), 0, 0, LEBAR, TINGGI);
            const d = g.getImageData(0, 0, LEBAR, TINGGI).data;
            for (let n = 0; n < abu.length; n += 1) abu[n] = (d[n * 4]! * 77 + d[n * 4 + 1]! * 150 + d[n * 4 + 2]! * 29) >> 8;
            h = nilaiMuka(abu, LEBAR, TINGGI);
          }
          aturHasil(h);
          if (h !== 'pas') pas = 0; else if (!pas) pas = mulai;
          if (pas && mulai - pas >= TAHAN) { const isi = jepret(v); hidup = false; v.pause(); aturJadi(true); jam = window.setTimeout(() => panggil.current.onFoto(isi), PAMIT); return; }
          /* HP yang lambat dikasih jeda lebih panjang, jadi videonya tetap mulus. */
          jam = window.setTimeout(periksa, Math.max(110, (performance.now() - mulai) * 2));
        };
        periksa();
      } catch (e) { gagal(e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'izin' : 'rusak'); }
    })();
    return () => { hidup = false; clearTimeout(jam); aliran?.getTracks().forEach((t) => t.stop()); };
  }, []);
  const pas = jadi || hasil === 'pas';
  return (
    <div className="grid justify-items-center gap-5">
      <div className="relative aspect-[3/4] w-full max-w-[17.5rem] overflow-hidden rounded-[2.5rem] bg-hijau/10">
        <video ref={video} muted playsInline aria-label="Kamera depan" className={cn('size-full -scale-x-100 object-cover transition-opacity duration-500', !nyala && 'opacity-0')} />
        <svg viewBox="0 0 300 400" className="absolute inset-0 size-full" aria-hidden>
          <path fillRule="evenodd" d="M0 0H300V400H0Z M150 48a108 144 0 1 0 0 288a108 144 0 1 0 0-288Z" className={cn('transition-colors duration-500 ease-lepas', jadi ? 'fill-mint/90' : 'fill-white/75')} />
          <g className={cn('origin-[150px_192px] transition-transform duration-500 ease-pegas motion-reduce:transition-none', pas ? 'scale-100' : 'scale-[1.03]')}>
            <ellipse {...OVAL} strokeWidth="7" className="stroke-white" />
            {nyala && <ellipse {...OVAL} strokeWidth="7" strokeLinecap="round" pathLength={1} strokeDasharray=".14 .86" className={cn('animate-keliling stroke-terang transition-opacity duration-300 motion-reduce:hidden', pas && 'opacity-0')} />}
            {SISI.map((d) => <path key={d} d={d} fill="none" strokeWidth="9" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" className="stroke-hijau motion-reduce:transition-none" style={{ strokeDashoffset: pas ? 0 : 1, opacity: pas ? 1 : 0, transition: pas ? `stroke-dashoffset ${TAHAN}ms cubic-bezier(.45,.05,.55,.95), opacity 80ms` : 'stroke-dashoffset 320ms var(--lepas), opacity 160ms 160ms' }} />)}
          </g>
          {jadi && <g className="origin-[150px_336px] animate-lompat motion-reduce:animate-none"><circle cx="150" cy="336" r="28" className="fill-hijau stroke-white" strokeWidth="6" /><path d="m138 337 8 8 16-17" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" className="stroke-white" /></g>}
        </svg>
      </div>
      <p role="status" className={cn('min-h-14 max-w-[20rem] text-center text-xl leading-snug font-extrabold tracking-[-0.03em] transition-colors', pas && 'text-hijau')}>{jadi ? 'Fotonya udah pas' : nyala ? KATA_MUKA[hasil] : 'Lagi buka kamera'}</p>
    </div>
  );
}
