'use client';
import { useRef } from 'react';
import { atasLayar, batasi, useGulir } from '@bantu/ui/gerak';

const HURUF: [number, string][] = [
  [0, 'M0 8Q0 0 8 0H45C83 0 87 34 68 47C92 57 86 100 47 100H8Q0 100 0 92ZM27 23V39H44C56 39 56 23 44 23ZM27 60V77H46C59 77 59 60 46 60Z'],
  [88, 'M54 31Q54 24 61 24H72Q79 24 79 31V93Q79 100 72 100H61Q54 100 54 93C36 112 0 100 0 62C0 25 34 12 54 31ZM26 62C26 84 54 84 54 62C54 40 26 40 26 62Z'],
  [173, 'M0 31Q0 24 7 24H19Q26 24 26 32C43 14 75 21 75 54V93Q75 100 68 100H55Q48 100 48 93V58C48 42 27 42 27 58V93Q27 100 20 100H7Q0 100 0 93Z'],
  [254, 'M10 24V12Q10 5 17 5H30Q37 5 37 12V24H49Q56 24 56 31V41Q56 48 49 48H37V69Q37 79 49 77Q57 76 57 84V93Q57 101 42 101Q10 103 10 72V48H7Q0 48 0 41V31Q0 24 7 24Z'],
  [317, 'M0 31Q0 24 7 24H20Q27 24 27 31V66C27 82 48 82 48 66V31Q48 24 55 24H68Q75 24 75 31V93Q75 100 68 100H56Q49 100 49 92C32 110 0 103 0 70Z'],
  [398, 'M0 8Q0 0 8 0H20Q28 0 28 8V58C28 81 57 81 57 58V8Q57 0 65 0H77Q85 0 85 8V60C85 116 0 116 0 60Z'],
  [489, 'M0 8Q0 0 8 0H19Q25 0 28 5L51 42 74 5Q77 0 83 0H94Q102 0 102 8V92Q102 100 94 100H83Q75 100 75 92V50L60 74Q57 79 51 79Q45 79 42 74L27 50V92Q27 100 19 100H8Q0 100 0 92Z'],
  [597, 'M0 8Q0 0 8 0H20Q28 0 28 8V40L54 5Q58 0 64 0H79Q90 0 83 9L51 49 84 91Q91 100 80 100H62Q56 100 53 95L28 61V92Q28 100 20 100H8Q0 100 0 92Z'],
  [687, 'M0 8Q0 0 8 0H19Q25 0 28 5L51 42 74 5Q77 0 83 0H94Q102 0 102 8V92Q102 100 94 100H83Q75 100 75 92V50L60 74Q57 79 51 79Q45 79 42 74L27 50V92Q27 100 19 100H8Q0 100 0 92Z'],
];

/** Nama BantuUMKM besar di kaki halaman. Hurufnya naik satu per satu mengikuti guliran. */
export function KataBesar() {
  const svg = useRef<SVGSVGElement>(null);
  const huruf = useRef<(SVGPathElement | null)[]>([]);
  const tadi = useRef(-1);
  useGulir(() => {
    const el = svg.current!;
    const w = batasi((innerHeight - atasLayar(el)) / (el.getBoundingClientRect().height + 60));
    if (w === tadi.current) return;
    tadi.current = w;
    return () => huruf.current.forEach((h, i) => { h!.style.transform = `translateY(${((1 - batasi(w * 1.9 - i * 0.1)) ** 3 * 110).toFixed(1)}px)`; });
  }, () => { tadi.current = -1; huruf.current.forEach((h) => { h!.style.transform = ''; }); });
  return (
    <svg className="kata-besar" viewBox="0 -1 790 105" role="img" aria-label="BantuUMKM" ref={svg}>
      <g fill="#005c3d" fillRule="evenodd">
        {HURUF.map(([x, d], i) => <g key={x} transform={`translate(${x} 0)`}><path className="huruf" d={d} ref={(el) => { huruf.current[i] = el; }} /></g>)}
      </g>
    </svg>
  );
}
