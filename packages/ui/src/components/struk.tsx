import type { ReactNode } from 'react';

/* Bawah selalu bergerigi. Atasnya ikut kalau kertasnya nggak keluar dari celah printer. */
const GIGI_BAWAH = 'conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg)';
const GERIGI = `${GIGI_BAWAH} 50% / 12px 100%`;
const GERIGI_DUA = `conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top / 12px 51% repeat-x, ${GIGI_BAWAH} bottom / 12px 51% repeat-x`;

/** Bedanya cuma huruf dan jarak, jadi tetap jelas di printer struk yang hitam putih. Garis kotak cuma ada di Bingkai, buat yang memang suka. */
const GAYA = {
  biasa: { kepala: 'text-center', nama: 'text-xl font-extrabold tracking-[-0.03em]', baris: 'grid gap-3', total: 'border-t border-garis pt-4', jumlah: 'text-2xl font-extrabold tracking-[-0.03em]' },
  lembut: { kepala: 'rounded-2xl bg-krem px-3 py-5 text-center', nama: 'text-xl font-extrabold tracking-[-0.03em]', baris: 'grid gap-3 px-4', total: 'rounded-2xl bg-krem p-4', jumlah: 'text-2xl font-extrabold tracking-[-0.03em]' },
  tebal: { kepala: 'text-center', nama: 'text-[1.75rem] leading-[1.1] font-extrabold tracking-[-0.04em] uppercase', baris: 'grid gap-3', total: 'border-t border-garis pt-4', jumlah: 'text-3xl font-extrabold tracking-[-0.04em]' },
  rapi: { kepala: '', nama: 'text-2xl font-bold tracking-[-0.03em]', baris: 'grid [&>li]:border-b [&>li]:border-garis [&>li]:py-2.5', total: '', jumlah: 'text-xl font-bold' },
  bingkai: { kepala: 'rounded-2xl border border-teks px-3 py-4 text-center', nama: 'text-xl font-extrabold tracking-[-0.03em]', baris: 'grid gap-3 px-4', total: 'rounded-2xl border border-teks p-4', jumlah: 'text-2xl font-extrabold tracking-[-0.03em]' },
} as const;
export type GayaStruk = keyof typeof GAYA;

export type BentukStruk = 'halus' | 'gerigi';
export type IsiLembar = {
  gaya?: GayaStruk; bentuk?: BentukStruk; logo?: string; nama: string; tagline?: string; ket: string; /** Status di bawah kepala nota. */ status?: ReactNode;
  baris: { judul: string; ket?: string; nilai: string }[]; total: [label: string, nilai: string][];
  /** Yang ada tautannya bisa ditekan di nota digital. */ sosmed?: { nama: string; isi: string; url?: string }[]; penutup?: string; children?: ReactNode;
};
const BESAR = ['Total', 'Uang kembali', 'Sisanya'];

/** Isi nota yang sama di layar kasir, di kertas, dan di nota digital. */
function IsiLembarNota({ gaya = 'biasa', logo, nama, tagline, ket, status, baris, total, sosmed = [], penutup, children }: Omit<IsiLembar, 'bentuk'>) {
  const g = GAYA[gaya];
  return <>
    <div className={g.kepala}>
      {/* Dikali warnanya, supaya latar putih logo nggak kelihatan kotak di gaya Lembut. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- gambarnya udah menempel di alamatnya */}
      {logo && <img src={logo} alt={`Logo ${nama}`} className={`mb-3 max-h-20 max-w-40 object-contain mix-blend-multiply ${gaya === 'rapi' ? '' : 'mx-auto'}`} />}
      <p className={`break-words ${g.nama}`}>{nama}</p>
      {tagline && <p className="break-words">{tagline}</p>}
      <p className="pt-1 text-[0.9375rem] break-words whitespace-pre-line text-sekunder">{ket}</p>
      {status && <div className="pt-3">{status}</div>}
    </div>
    <ul className={`mt-5 ${g.baris}`}>
      {baris.map((b, i) => <li key={i} className="flex justify-between gap-4"><span className="min-w-0 break-words"><b>{b.judul}</b>{b.ket && <span className="block text-[0.9375rem] text-sekunder">{b.ket}</span>}</span><span className="whitespace-nowrap">{b.nilai}</span></li>)}
    </ul>
    <dl className={`mt-5 grid gap-2 ${g.total}`}>
      {total.map(([l, n]) => <div key={l} className="flex items-baseline justify-between gap-4"><dt>{l}</dt><dd className={BESAR.includes(l) ? g.jumlah : 'font-bold'}>{n}</dd></div>)}
    </dl>
    {children}
    {penutup && <p className="pt-6 text-center break-words">{penutup}</p>}
    {sosmed.length > 0 && <ul className="grid justify-items-center gap-0.5 pt-4 text-center text-[0.9375rem] text-sekunder">{sosmed.map((x) => <li key={x.nama} className="max-w-full break-words">{x.nama} {x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer nofollow" className="font-bold text-teks underline-offset-4 pointer-fine:hover:underline">{x.isi}</a> : <b className="text-teks">{x.isi}</b>}</li>)}</ul>}
  </>;
}

/** Nota digital yang dibuka pelanggan. */
export function LembarNota({ bentuk = 'halus', ...isi }: IsiLembar) {
  return bentuk === 'gerigi'
    ? <div className="mx-auto w-full max-w-[400px] drop-shadow-[0_10px_18px_rgb(20_38_31/0.12)]"><div className="animate-naik bg-white px-6 py-10 tabular-nums" style={{ mask: GERIGI_DUA, WebkitMask: GERIGI_DUA }}><IsiLembarNota {...isi} /></div></div>
    : <div className="animate-naik rounded-[2rem] bg-white p-7 tabular-nums sm:p-9"><IsiLembarNota {...isi} /></div>;
}

/** Nota yang keluar dari celah printer, buat layar kasir dan contoh di pengaturan. */
export function Struk({ bentuk = 'halus', ...isi }: IsiLembar) {
  const tepi = bentuk === 'gerigi' ? { mask: GERIGI, WebkitMask: GERIGI } : undefined;
  return (
    <div className="rounded-3xl bg-krem p-5 pb-7">
      <div data-hiasan className="mx-auto h-3.5 max-w-[350px] rounded-full bg-teks" />
      <div className="mx-auto -mt-2 w-[calc(100%-28px)] max-w-[322px] overflow-hidden">
        <div className={`animate-[turun_900ms_var(--lepas)_backwards] bg-white px-5 pt-9 tabular-nums ${tepi ? 'pb-9' : 'rounded-b-[1.75rem] pb-7'}`} style={tepi}><IsiLembarNota {...isi} /></div>
      </div>
    </div>
  );
}
