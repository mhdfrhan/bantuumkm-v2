'use client';
/** Urutan minggu mulai Senin, nilainya ikut hitungan tanggal di peramban. */
const HARI = [[1, 'Sen'], [2, 'Sel'], [3, 'Rab'], [4, 'Kam'], [5, 'Jum'], [6, 'Sab'], [0, 'Min']] as const;
export const namaHari = (h: number[]) => (h.length === 7 ? 'Tiap hari' : HARI.filter(([n]) => h.includes(n)).map(([, t]) => t).join(', '));
export const PilihHari = ({ label, nilai, onUbah, salah }: { label: string; nilai: number[]; onUbah: (h: number[]) => void; salah?: string }) => (
  <fieldset className="min-w-0"><legend className="pb-2 font-bold">{label}</legend>
    <div className="grid grid-cols-4 gap-1.5">{HARI.map(([n, t]) => <button key={n} type="button" aria-pressed={nilai.includes(n)} onClick={() => onUbah(nilai.includes(n) ? nilai.filter((x) => x !== n) : [...nilai, n])} className="min-h-12 rounded-xl bg-white font-bold transition-[background-color,color,scale] active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white">{t}</button>)}</div>
    <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p></fieldset>
);
