import type { ReactNode } from 'react';

const GERIGI = 'conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 12px 100%';

/** Struk atas nama usaha pelanggan, dengan tepi bawah bergerigi halus. */
export function Struk({ nama, ket, baris, total, children }: { nama: string; ket: string; baris: { judul: string; ket?: string; nilai: string }[]; total: [label: string, nilai: string][]; children?: ReactNode }) {
  return (
    <div className="rounded-3xl bg-krem p-5 pb-7">
      <div data-hiasan className="mx-auto h-3.5 max-w-[350px] rounded-full bg-teks" />
      <div className="mx-auto -mt-2 w-[calc(100%-28px)] max-w-[322px] overflow-hidden">
        <div className="animate-[turun_900ms_var(--lepas)_backwards] bg-white px-5 pt-9 pb-9 tabular-nums" style={{ mask: GERIGI, WebkitMask: GERIGI }}>
          <p className="text-center text-xl font-extrabold tracking-[-0.03em]">{nama}</p>
          <p className="text-center text-[0.9375rem] text-sekunder">{ket}</p>
          <ul className="mt-5 grid gap-3">
            {baris.map((b, i) => <li key={i} className="flex justify-between gap-4"><span><b>{b.judul}</b>{b.ket && <span className="block text-[0.9375rem] text-sekunder">{b.ket}</span>}</span><span className="whitespace-nowrap">{b.nilai}</span></li>)}
          </ul>
          <dl className="mt-5 grid gap-2 border-t-2 border-dashed border-garis pt-4">
            {total.map(([l, n]) => <div key={l} className="flex items-baseline justify-between gap-4"><dt>{l}</dt><dd className={l !== 'Total' ? 'font-bold' : 'text-2xl font-extrabold tracking-[-0.03em]'}>{n}</dd></div>)}
          </dl>
          {children}
        </div>
      </div>
    </div>
  );
}
